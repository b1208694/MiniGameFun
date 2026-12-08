// Kiểm tra migration bằng PGlite (Postgres chạy trong Node, không cần Supabase thật).
// Chạy: npm run test:sql
// - Dựng khung tối thiểu của Supabase (schema auth, auth.users, auth.uid(), vai anon/authenticated).
// - Chạy lần lượt mọi file supabase/migrations/*.sql theo thứ tự tên.
// - Kiểm tra chức năng của 014_online_matches.sql (xác nhận trận hai phía, bạn bè, RLS).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, 'supabase', 'migrations');

const db = new PGlite({ extensions: { pgcrypto } });

await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin;
  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now()
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid(), auth.role() to anon, authenticated;
`);

const files = fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
for (const f of files) {
  try {
    await db.exec(fs.readFileSync(path.join(DIR, f), 'utf8'));
    console.log('  ✓', f);
  } catch (e) {
    console.error('  ✗', f, '-', e.message);
    process.exit(1);
  }
}
console.log(`[sql] đã chạy ${files.length} migration`);
if (!files.includes('014_online_matches.sql')) { console.log('[sql] chưa có 014, bỏ qua kiểm tra chức năng'); process.exit(0); }

/* ───────────── Kiểm tra chức năng 014 ───────────── */
const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const users = {};
for (const n of ['an', 'binh', 'chi']) {
  users[n] = (await one(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [`${n}@example.test`, { display_name: n.toUpperCase() }])).id;
}
// Chạy như người dùng đã đăng nhập (vai authenticated + claim sub) để RLS/grant có hiệu lực
async function as(name, sql, params) {
  await db.exec(`reset role;`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [name ? users[name] : '']);
  await db.exec(name ? `set role authenticated;` : `set role anon;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec(`reset role;`); }
}
const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const report = (who, matchId, role, w, game = 'caro1v1', tamper) => {
  const summary = JSON.stringify({ g: game, m: matchId, w });
  return as(who, `select public.report_online_match($1, $2, $3, $4, $5) as r`, [matchId, game, role, summary, tamper || sha(summary)]).then((r) => r[0].r);
};
const expectError = async (p, re) => { await assert.rejects(p, re); };

// 1. Hai phía báo giống nhau → xác nhận, người thắng đúng
const m1 = sha('caro1v1|caro-vui-1|g-x|1');
assert.equal((await report('an', m1, 'host', 'host')).status, 'pending');
assert.equal((await report('binh', m1, 'guest', 'host')).status, 'confirmed');
let row = await one(`select * from public.online_matches where match_id = $1`, [m1]);
assert.equal(row.host_user, users.an);
assert.equal(row.guest_user, users.binh);
assert.equal(row.winner_user, users.an);
assert.equal(row.is_draw, false);
assert.equal((await report('an', m1, 'host', 'host')).status, 'confirmed', 'báo lại: không lỗi, vẫn xác nhận');

// 2. Hai phía báo khác nhau → không ghi trận
const m2 = sha('m2');
await report('an', m2, 'host', 'host');
assert.equal((await report('binh', m2, 'guest', 'guest')).status, 'mismatch');
assert.equal((await one(`select count(*)::int as n from public.online_matches where match_id = $1`, [m2])).n, 0);

// 3. Một tài khoản báo cả hai vai → không xác nhận
const m3 = sha('m3');
await report('an', m3, 'host', 'draw');
assert.equal((await report('an', m3, 'guest', 'draw')).status, 'pending');
assert.equal((await one(`select count(*)::int as n from public.online_matches where match_id = $1`, [m3])).n, 0);

// 4. Người thứ ba chen vào vai đã có người báo → conflict
assert.equal((await report('chi', m1, 'guest', 'host')).status, 'conflict');

// 5. Hòa
const m4 = sha('m4');
await report('chi', m4, 'guest', 'draw', 'noitu');
assert.equal((await report('binh', m4, 'host', 'draw', 'noitu')).status, 'confirmed');
row = await one(`select * from public.online_matches where match_id = $1`, [m4]);
assert.equal(row.is_draw, true);
assert.equal(row.winner_user, null);

// 6. Dữ liệu sai bị từ chối
await expectError(report('an', sha('m5'), 'host', 'host', 'caro1v1', sha('khác')), /bad_hash/);
await expectError(as('an', `select public.report_online_match($1, 'caro1v1', 'host', $2, $3)`, [sha('m6'), JSON.stringify({ g: 'caro1v1', m: sha('khác'), w: 'host' }), sha(JSON.stringify({ g: 'caro1v1', m: sha('khác'), w: 'host' }))]), /bad_summary/);
await expectError(report('an', sha('m7'), 'host', 'lol'), /bad_summary/);
await expectError(report('an', 'abc', 'host', 'host'), /bad_match_id/);
await expectError(report(null, sha('m8'), 'host', 'host'), /permission denied|not_authenticated/);

// 7. RLS: chỉ thấy trận của mình, báo cáo của mình
assert.equal((await as('chi', `select * from public.online_matches`)).length, 1, 'chi chỉ thấy trận hòa m4');
assert.equal((await as('an', `select * from public.online_matches`)).length, 1);
assert.ok((await as('binh', `select * from public.online_match_reports`)).every((r) => r.reporter === users.binh));
await expectError(as('an', `insert into public.online_matches (match_id, game_id, host_user, guest_user) values ('x', 'caro1v1', $1, $2)`, [users.an, users.binh]), /permission denied/);

// 8. Bạn bè
const codeAn = (await as('an', `select public.get_my_friend_code() as c`))[0].c;
assert.match(codeAn, /^[A-HJ-NP-Z2-9]{8}$/);
assert.equal((await as('an', `select public.get_my_friend_code() as c`))[0].c, codeAn, 'mã ổn định');
assert.equal((await as('binh', `select public.add_friend_by_code($1) as r`, [codeAn.toLowerCase()]))[0].r.status, 'ok');
assert.equal((await as('an', `select public.add_friend_by_code($1) as r`, [codeAn]))[0].r.status, 'self');
assert.equal((await as('chi', `select public.add_friend_by_code('ZZZZZZZZ') as r`))[0].r.status, 'not_found');
assert.equal((await as('chi', `select public.add_friend_by_code('<script>') as r`))[0].r.status, 'not_found');
await db.query(`insert into public.user_game_stats (user_id, game_id, best_score, total_wins, total_plays) values ($1, 'caro1v1', 100, 3, 5), ($1, 'noitu', 0, 0, 1)`, [users.an]);
const fl = await as('binh', `select * from public.list_friends()`);
assert.equal(fl.length, 1);
assert.equal(fl[0].friend_id, users.an);
assert.equal(fl[0].display_name, 'AN');
assert.deepEqual(fl[0].best, { caro1v1: 100 });
assert.deepEqual(Object.keys(fl[0]).sort(), ['avatar_id', 'best', 'display_name', 'friend_id', 'level', 'since'], 'chỉ trường công khai');
assert.equal((await as('an', `select * from public.list_friends()`)).length, 1, 'quan hệ hai chiều');
assert.equal((await as('chi', `select * from public.list_friends()`)).length, 0);
assert.equal((await as('chi', `select * from public.friend_codes`)).length, 0, 'không đọc được mã của người khác');
await expectError(as('chi', `select * from public.friend_add_attempts`), /permission denied/);
await expectError(as(null, `select * from public.list_friends()`), /permission denied/);
await as('binh', `select public.remove_friend($1)`, [users.an]);
assert.equal((await as('an', `select * from public.list_friends()`)).length, 0, 'xóa cả hai chiều');

console.log('[sql] 014_online_matches: mọi kiểm tra chức năng đều đạt');
await db.close();
