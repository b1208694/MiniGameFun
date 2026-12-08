// Kiểm tra Elo Caro online (017_caro_elo.sql) bằng PGlite. Chạy: npm run test:sql
// Elo chỉ đổi khi trận được hai phía xác nhận (report_online_match), có giới hạn theo cặp/ngày và không tính tự đấu.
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
for (const f of fs.readdirSync(DIR).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) {
  await db.exec(fs.readFileSync(path.join(DIR, f), 'utf8'));
}

const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const users = {};
for (const n of ['an', 'binh', 'chi', 'dung']) {
  users[n] = (await one(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [`${n}@example.test`, { display_name: n.toUpperCase() }])).id;
}
async function as(name, sql, params) {
  await db.exec(`reset role;`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [name ? users[name] : '']);
  await db.exec(name ? `set role authenticated;` : `set role anon;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec(`reset role;`); }
}
const sha = (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex');
const report = (who, matchId, role, w, tamper) => {
  const summary = JSON.stringify({ g: 'caro1v1', m: matchId, w });
  return as(who, `select public.report_online_match($1, 'caro1v1', $2, $3, $4) as r`, [matchId, role, summary, tamper || sha(summary)]).then((r) => r[0].r);
};
/** Trận đủ hai phía xác nhận; host = người host, winner: 'host' | 'guest' | 'draw'. */
async function confirmed(host, guest, winner, id) {
  await report(host, id, 'host', winner);
  const r = await report(guest, id, 'guest', winner);
  assert.equal(r.status, 'confirmed');
}
const rating = async (n) => (await db.query(`select rating, games from public.elo_ratings where user_id = $1 and game_id = 'caro1v1'`, [users[n]])).rows[0];

// 1. Chưa có trận: không ai có Elo
assert.equal((await db.query(`select * from public.elo_ratings`)).rows.length, 0);

// 2. Báo cáo chưa đủ / sai khớp → không đổi
const mp = sha('pending');
await report('an', mp, 'host', 'host');
assert.equal(await rating('an'), undefined, 'mới một phía báo: chưa có Elo');
const mm = sha('mismatch');
await report('an', mm, 'host', 'host');
assert.equal((await report('binh', mm, 'guest', 'guest')).status, 'mismatch');
assert.equal((await db.query(`select * from public.elo_ratings`)).rows.length, 0, 'báo lệch: không đổi Elo');
assert.equal((await db.query(`select * from public.elo_match_log`)).rows.length, 0);

// 3. Trận xác nhận: người mới K=40, hai người ngang nhau => +20 / -20 đối xứng
await confirmed('an', 'binh', 'host', sha('w1'));
assert.deepEqual(await rating('an'), { rating: 1220, games: 1 });
assert.deepEqual(await rating('binh'), { rating: 1180, games: 1 });
// báo lại cùng trận không cộng thêm
await report('an', sha('w1'), 'host', 'host');
assert.deepEqual(await rating('an'), { rating: 1220, games: 1 });

// 4. Guest thắng, người thắng có Elo thấp hơn nhận nhiều hơn; tổng điểm hai bên giữ nguyên (cùng K)
await confirmed('an', 'binh', 'guest', sha('w2'));
const a2 = await rating('an'), b2 = await rating('binh');
assert.ok(b2.rating > 1180 && a2.rating < 1220);
assert.equal(a2.rating + b2.rating, 2400, 'đối xứng: tổng Elo không đổi');

// 5. Hòa giữa hai người ngang điểm: không đổi; chi vs dung hòa
await confirmed('chi', 'dung', 'draw', sha('d1'));
assert.deepEqual(await rating('chi'), { rating: 1200, games: 1 });
assert.deepEqual(await rating('dung'), { rating: 1200, games: 1 });

// 6. Tự đấu (hai tab cùng tài khoản) không đổi Elo
const ms = sha('self');
await report('chi', ms, 'host', 'host');
const rs = await report('chi', ms, 'guest', 'host');
assert.notEqual(rs.status, 'confirmed');
assert.deepEqual(await rating('chi'), { rating: 1200, games: 1 });
// ghi thẳng host = guest bị bảng chặn
await assert.rejects(db.query(`insert into public.online_matches (match_id, game_id, host_user, guest_user) values ($1, 'caro1v1', $2, $2)`, [sha('self2'), users.chi]));

// 7. Giới hạn theo cặp: an-binh đã có 2 trận tính; thêm 3 trận nữa là đủ 5, trận thứ 6 không tính
for (let i = 3; i <= 5; i++) await confirmed('an', 'binh', 'host', sha('w' + i));
const before = [await rating('an'), await rating('binh')];
assert.equal(before[0].games, 5);
await confirmed('an', 'binh', 'host', sha('w6'));
assert.deepEqual([await rating('an'), await rating('binh')], before, 'trận thứ 6 trong ngày không đổi Elo');
const log6 = await one(`select counted from public.elo_match_log where match_id = $1`, [sha('w6')]);
assert.equal(log6.counted, false);
// chiều ngược (binh host) cũng tính chung cặp
await confirmed('binh', 'an', 'host', sha('w7'));
assert.deepEqual([await rating('an'), await rating('binh')], before, 'đổi vai vẫn là cùng cặp');
// cặp khác vẫn tính bình thường
await confirmed('an', 'dung', 'host', sha('w8'));
assert.equal((await rating('an')).games, 6);

// 8. Trận cũ hơn 24 giờ không chiếm hạn mức
await db.query(`update public.elo_match_log set created_at = now() - interval '2 days' where match_id like '%' and counted`);
await db.query(`update public.online_matches set confirmed_at = now() - interval '2 days'`);
await confirmed('an', 'binh', 'host', sha('w9'));
assert.equal((await rating('an')).games, 7, 'sang ngày mới: lại được tính');

// 9. Bảng xếp hạng Elo: đúng thứ tự, anon + authenticated gọi được
const board = await as(null, `select * from public.get_elo_leaderboard('caro1v1', 10)`);
assert.ok(board.length >= 4);
for (let i = 1; i < board.length; i++) assert.ok(board[i - 1].rating >= board[i].rating, 'giảm dần theo Elo');
assert.equal(Number(board[0].rank), 1);
assert.deepEqual(Object.keys(board[0]).sort(), ['avatar_id', 'display_name', 'games', 'rank', 'rating', 'user_id']);
assert.equal((await as('chi', `select * from public.get_elo_leaderboard('caro1v1', 2)`)).length, 2, 'p_limit có tác dụng');
assert.equal((await as('chi', `select * from public.get_elo_leaderboard('noitu', 10)`)).length, 0, 'game khác chưa có Elo');

// 10. Client không ghi được Elo
await assert.rejects(as('an', `update public.elo_ratings set rating = 3000 where user_id = $1`, [users.an]), /permission denied/);
await assert.rejects(as('an', `insert into public.elo_ratings (user_id, game_id, rating) values ($1, 'noitu', 3000)`, [users.an]), /permission denied/);
await assert.rejects(as('an', `delete from public.elo_ratings`), /permission denied/);
await assert.rejects(as('an', `select * from public.elo_match_log`), /permission denied/);
await assert.rejects(as('an', `select public.apply_online_match_elo()`), /permission denied/);
assert.ok((await as(null, `select * from public.elo_ratings`)).length >= 4, 'bảng Elo đọc công khai');

console.log('[sql] Elo Caro: đạt');
