// Kiểm tra migration Supabase bằng PGlite (Postgres chạy trong Node, không cần máy chủ, KHÔNG chạm Supabase thật).
// Chạy toàn bộ supabase/migrations 001→012 với stub auth của Supabase (auth.uid(), auth.users, vai trò anon/authenticated),
// rồi thử RPC của U.3.2 (phiên chơi), U.3.4 (giới hạn tần suất), U.5.6 (duyệt điểm), U.6.4 (mùa giải tuần).
// Chạy: npm i --no-save @electric-sql/pglite && npm run test:sql
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

let PGlite;
try { ({ PGlite } = await import('@electric-sql/pglite')); }
catch (_) { console.error('Thiếu @electric-sql/pglite. Cài tạm: npm i --no-save @electric-sql/pglite'); process.exit(2); }

const dir = process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../../supabase/migrations/');
const db = new PGlite();
await db.exec(`
create role anon; create role authenticated; create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true),'')::uuid $$;
grant usage on schema public to anon, authenticated;
`);
const files = fs.readdirSync(dir).filter((f) => /^0(0\d|1[012])_.*\.sql$/.test(f)).sort();
let fail = 0;
const runAll = async (label) => {
  for (const f of files) {
    try { await db.exec(fs.readFileSync(path.join(dir, f), 'utf8').replace(/create extension[^;]*;/ig, '')); console.log(label, 'ok', f); }
    catch (e) { fail++; console.log(label, 'FAIL', f, e.message); }
  }
};
await runAll('pass1');

let checks = 0, bad = 0;
const q = async (s, p) => { const r = await db.query(s, p); return r.rows; };
const as = async (uid, fn) => {
  await db.exec(`set role authenticated; select set_config('request.uid', '${uid || ''}', false);`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.uid', '', false);`); }
};
const expectOk = async (name, fn) => { checks++; try { const r = await fn(); console.log('  OK  ', name, JSON.stringify(r).slice(0, 220)); return r; } catch (e) { bad++; console.log('  BAD ', name, '->', e.message); } };
const expectErr = async (name, re, fn) => { checks++; try { const r = await fn(); bad++; console.log('  BAD ', name, 'expected error', re, 'got', JSON.stringify(r).slice(0, 200)); } catch (e) { if (re.test(e.message)) console.log('  OK  ', name, '->', e.message); else { bad++; console.log('  BAD ', name, 'wrong error', e.message); } } };
const assert = (name, cond, info) => { checks++; if (cond) console.log('  OK  ', name); else { bad++; console.log('  BAD ', name, info === undefined ? '' : JSON.stringify(info)); } };

// Người dùng
const users = [];
for (let i = 0; i < 40; i++) {
  const r = await q(`insert into auth.users(email, raw_user_meta_data) values ($1, $2) returning id`, [`u${i}@x.vn`, { display_name: 'Người ' + i }]);
  users.push(r[0].id);
}
const [A, B, ADMIN] = users;
await q(`insert into public.app_admins(user_id) values ($1)`, [ADMIN]);

const submit = (game, mode, score, extra = '') => q(`select public.submit_game_score('${game}', '${mode}', ${score}, false, 30, '{}'::jsonb${extra}) as r`).then((r) => r[0].r);
const start = (game, mode = null) => q(`select public.start_game_session($1, $2) as r`, [game, mode]).then((r) => r[0].r);
const backdate = (token, sec) => q(`update public.game_sessions set started_at = now() - make_interval(secs => ${sec}) where id = $1`, [token]);
const unRate = () => q(`update public.game_scores set created_at = created_at - interval '10 seconds'`);

console.log('\n== U.3.2 phiên chơi ==');
await expectErr('anon không gọi được start_game_session', /permission denied|not_authenticated/, async () => {
  await db.exec(`set role anon;`); try { return await start('ghepthe'); } finally { await db.exec('reset role'); }
});
await expectOk('khách cũ: submit không token (6 tham số) vẫn chạy', () => as(A, () => submit('hoctoan', 'speed', 100)));
await unRate();
const s1 = await expectOk('start_game_session', () => as(A, () => start('hoctoan')));
assert('token + seed', s1 && s1.token && Number.isFinite(Number(s1.seed)));
await expectErr('too_fast: 3000 điểm ngay lập tức', /too_fast/, () => as(A, () => submit('hoctoan', 'speed', 3000, `, '${s1.token}'::uuid`)));
await backdate(s1.token, 60);
const ok1 = await expectOk('submit có token sau 60s', () => as(A, () => submit('hoctoan', 'speed', 3000, `, '${s1.token}'::uuid, '[[1,2],[3,4]]'::jsonb`)));
assert('verified=true', ok1 && ok1.verified === true, ok1);
const row = await q(`select session_id, seed, action_log, replay_status from public.game_scores where id = $1`, [ok1 && ok1.score_id]);
assert('lưu seed + log + replay_status=pending (game có seed)', row[0] && row[0].seed == s1.seed && Array.isArray(row[0].action_log) && row[0].replay_status === 'pending', row[0]);
await unRate();
await expectErr('dùng token lần 2 bị từ chối', /session_used/, () => as(A, () => submit('hoctoan', 'speed', 10, `, '${s1.token}'::uuid`)));
const s2 = await as(A, () => start('hoctoan'));
await expectErr('token của người khác', /invalid_session/, () => as(B, () => submit('hoctoan', 'speed', 10, `, '${s2.token}'::uuid`)));
await expectErr('token sai game', /invalid_session/, () => as(A, () => submit('noitu', 'vs_bot', 10, `, '${s2.token}'::uuid`)));
const s3 = await as(A, () => start('noitu', 'vs_bot'));
await backdate(s3.token, 60);
await expectErr('token sai mode', /invalid_session/, () => as(A, () => submit('noitu', 'online', 10, `, '${s3.token}'::uuid`)));
await q(`update public.game_sessions set expires_at = now() - interval '1 minute' where id = $1`, [s2.token]);
await expectErr('token hết hạn', /session_expired/, () => as(A, () => submit('hoctoan', 'speed', 10, `, '${s2.token}'::uuid`)));
const s4 = await as(A, () => start('ghepthe'));
await backdate(s4.token, 20);
const ok4 = await expectOk('duration client báo > thời gian thật bị cắt', () => as(A, () => q(`select public.submit_game_score('ghepthe','level1',100,true,3000,'{}'::jsonb,'${s4.token}'::uuid) as r`).then((r) => r[0].r)));
const d4 = await q(`select duration_sec from public.game_scores where id = $1`, [ok4 && ok4.score_id]);
assert('duration_sec ≤ 21', d4[0] && d4[0].duration_sec <= 21, d4[0]);
await unRate();
await q(`update public.server_settings set value = 'true'::jsonb where key = 'require_game_session'`);
await expectErr('bật bắt buộc: không token bị từ chối', /session_required/, () => as(A, () => submit('caro1v1', 'vs_bot', 10)));
await q(`update public.server_settings set value = 'false'::jsonb where key = 'require_game_session'`);
const tables = await q(`select has_table_privilege('authenticated', 'public.game_sessions', 'select') as s, has_table_privilege('authenticated', 'public.server_settings', 'select') as ss`);
assert('client không đọc được game_sessions/server_settings', !tables[0].s && !tables[0].ss, tables[0]);

console.log('\n== U.3.4 giới hạn tần suất ==');
await q(`update public.server_settings set value = '3'::jsonb where key = 'rate_achievement_per_hour'`);
for (let i = 0; i < 3; i++) await as(B, () => q(`select public.report_achievement('word_chain', ${i + 1})`));
await expectErr('report_achievement lần 4 trong giờ bị chặn', /rate_limited/, () => as(B, () => q(`select public.report_achievement('word_chain', 5)`)));
await q(`update public.server_settings set value = '2'::jsonb where key = 'rate_score_per_hour'`);
await as(B, () => submit('caro1v1', 'vs_bot', 10)); await unRate();
await as(B, () => submit('noitu', 'vs_bot', 10)); await unRate();
await expectErr('submit lần 3 trong giờ (khác game) bị chặn', /rate_limited/, () => as(B, () => submit('ransanmoi', 'vs_bot', 10)));
await q(`update public.server_settings set value = '120'::jsonb where key = 'rate_score_per_hour'`);
await q(`delete from public.rpc_rate`);

console.log('\n== U.5.6 điểm bất thường ==');
// 35 người chơi chemtraicay classic điểm ~100±10
for (let i = 3; i < 38; i++) { await as(users[i], () => submit('chemtraicay', 'classic', 90 + (i % 21))); }
await unRate();
await as(users[38], () => submit('chemtraicay', 'classic', 115));
await as(users[39], () => submit('chemtraicay', 'classic', 1400));
const st = await q(`select id, review_status, review_z from public.game_scores where id in (select max(id) from public.game_scores where user_id = any($1) group by user_id) order by id`, [[users[38], users[39]]]);
assert('điểm thường không bị đánh dấu', st[0] && st[0].review_status === 'ok', st);
assert('điểm 1400 bị đánh dấu pending', st[1] && st[1].review_status === 'pending', st);
const lb = await as(B, () => q(`select * from public.get_leaderboard_by_difficulty('chemtraicay', 'all', null, 100)`));
assert('điểm chờ duyệt bị ẩn khỏi BXH', !lb.some((r) => r.user_id === users[39]), lb.slice(0, 3));
const lb0 = await as(B, () => q(`select * from public.get_leaderboard('chemtraicay', 'all', 100)`));
assert('get_leaderboard cũng ẩn', !lb0.some((r) => r.user_id === users[39]));
await expectErr('người thường không xem được hàng chờ', /forbidden/, () => as(B, () => q(`select public.admin_list_flagged_scores()`)));
await expectErr('người thường không duyệt được', /forbidden/, () => as(B, () => q(`select public.admin_review_score(1, true)`)));
const queue = await expectOk('admin xem hàng chờ', () => as(ADMIN, () => q(`select public.admin_list_flagged_scores('pending', 50) as r`).then((r) => r[0].r)));
assert('hàng chờ có 1 mục', queue && queue.pending_total === 1 && queue.items.length === 1, queue);
const xpBefore = (await q(`select xp from public.profiles where id = $1`, [users[39]]))[0].xp;
await expectOk('admin từ chối', () => as(ADMIN, () => q(`select public.admin_review_score($1, false, 'quá cao') as r`, [st[1].id]).then((r) => r[0].r)));
const after = await q(`select p.xp, g.best_score from public.profiles p join public.user_game_stats g on g.user_id = p.id and g.game_id = 'chemtraicay' where p.id = $1`, [users[39]]);
assert('từ chối: trừ XP + tính lại kỷ lục', after[0].xp < xpBefore && after[0].best_score === 0, { xpBefore, after: after[0] });
await expectOk('admin duyệt lại (approve)', () => as(ADMIN, () => q(`select public.admin_review_score($1, true) as r`, [st[1].id]).then((r) => r[0].r)));
const lb2 = await as(B, () => q(`select * from public.get_leaderboard_by_difficulty('chemtraicay', 'all', null, 100)`));
assert('đã duyệt: hiện lại trên BXH, đứng đầu', lb2[0] && lb2[0].user_id === users[39], lb2[0]);

console.log('\n== U.6.4 mùa giải tuần ==');
const ws = (await q(`select public.season_week_start(0) as a, public.season_week_start(1) as b, extract(isodow from public.season_week_start(0) at time zone 'Asia/Ho_Chi_Minh') as dow, to_char(public.season_week_start(0) at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') as hm`))[0];
assert('tuần bắt đầu Thứ Hai 00:00 giờ VN', Number(ws.dow) === 1 && ws.hm === '00:00', ws);
const wk = await as(B, () => q(`select * from public.get_weekly_leaderboard('chemtraicay', null, 0, 5)`));
assert('BXH tuần này có dữ liệu', wk.length > 0 && wk[0].week_start, wk[0]);
// Đưa điểm hoctoan của A sang tuần trước + 1 điểm pending tuần trước
await q(`update public.game_scores set created_at = public.season_week_start(1) + interval '2 days' where game_id = 'hoctoan'`);
await q(`insert into public.game_scores(user_id, game_id, mode, score, review_status, created_at) values ($1, 'hoctoan', 'speed', 4999, 'pending', public.season_week_start(1) + interval '1 day')`, [B]);
const prev = await as(B, () => q(`select * from public.get_weekly_leaderboard('hoctoan', null, 1, 5)`));
assert('BXH tuần trước: A đứng đầu, điểm pending của B không tính', prev[0] && prev[0].user_id === A && !prev.some((r) => r.user_id === B), prev);
const cur = await as(B, () => q(`select * from public.get_weekly_leaderboard('hoctoan', null, 0, 5)`));
assert('tuần này không còn điểm hoctoan', cur.length === 0, cur);
await expectErr('người thường không trao huy hiệu', /forbidden/, () => as(B, () => q(`select public.award_weekly_season(1)`)));
await expectErr('anon không gọi được award', /permission denied/, async () => { await db.exec('set role anon'); try { return await q(`select public.award_weekly_season(1)`); } finally { await db.exec('reset role'); } });
await expectErr('không trao cho tuần đang diễn ra', /week_not_finished/, () => q(`select public.award_weekly_season(0)`));
const aw = await expectOk('cron (postgres) trao huy hiệu tuần trước', () => q(`select public.award_weekly_season(1) as r`).then((r) => r[0].r));
const aw2 = await q(`select public.award_weekly_season(1) as r`).then((r) => r[0].r);
assert('gọi lại không tạo trùng', aw && aw.awarded > 0 && aw2.awarded === 0, { aw, aw2 });
const badges = await as(B, () => q(`select board, rank, user_id from public.season_badges order by board, rank`));
assert('A có huy hiệu hoctoan hạng 1', badges.some((b) => b.board === 'hoctoan' && b.rank === 1 && b.user_id === A), badges);
await expectOk('admin trao tay', () => as(ADMIN, () => q(`select public.award_weekly_season(1) as r`).then((r) => r[0].r)));

console.log('\n== Chạy lại toàn bộ migration (idempotent) ==');
files.splice(0, files.findIndex((f) => f.startsWith('010')));
await runAll('pass2');
const cnt = await q(`select count(*)::int as n from public.game_scores`);
assert('dữ liệu còn nguyên sau khi chạy lại', cnt[0].n > 40, cnt[0]);

console.log(`\nMigration lỗi: ${fail}. Kiểm tra: ${checks}, sai: ${bad}`);
process.exit(fail || bad ? 1 : 0);
