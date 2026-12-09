// Kiểm tra BXH theo màn (019_level_leaderboard.sql) bằng PGlite. Chạy: npm run test:sql
// RPC chỉ-đọc, lọc theo game_scores.mode (Ghép Thẻ: level1..level7), tuần giờ VN, bỏ điểm chờ duyệt, không thêm bảng.
import fs from 'node:fs';
import path from 'node:path';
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
const tableCount = async () => (await db.query(`select count(*)::int n from pg_tables where schemaname = 'public'`)).rows[0].n;
const files = fs.readdirSync(DIR).filter((x) => /^\d+_.*\.sql$/.test(x)).sort();
let before = -1;
for (const f of files) {
  if (f.startsWith('019_')) before = await tableCount();
  await db.exec(fs.readFileSync(path.join(DIR, f), 'utf8'));
}
assert.ok(before >= 0, 'phải có migration 019');
assert.equal(await tableCount(), before, '019 không được thêm bảng');

const users = {};
for (const n of ['an', 'binh', 'chi']) {
  users[n] = (await db.query(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [`${n}@example.test`, { display_name: n.toUpperCase() }])).rows[0].id;
}
const add = (u, mode, score, review = 'ok', ageDays = 0) => db.query(
  `insert into public.game_scores (user_id, game_id, mode, score, is_win, xp_gained, review_status, created_at)
   values ($1, 'ghepthe', $2, $3, true, 10, $4, now() - make_interval(days => $5))`, [users[u], mode, score, review, ageDays]);
await add('an', 'level3', 1500);
await add('an', 'level3', 1800);
await add('binh', 'level3', 1700);
await add('binh', 'level2', 1400);
await add('chi', 'level7', 4000);
await add('chi', 'level3', 2000, 'pending');
await add('chi', 'level3', 900, 'ok', 40);

async function as(name, sql, params) {
  await db.exec(`reset role;`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [name ? users[name] : '']);
  await db.exec(name ? `set role authenticated;` : `set role anon;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec(`reset role;`); }
}

// level3, tuần này: an (max 1800) > binh (1700); điểm chờ duyệt và điểm cũ của chi không vào bảng tuần
const week = await as(null, `select * from public.get_leaderboard_by_mode('ghepthe', 'level3', 'week', 0, 10)`);
assert.deepEqual(week.map((r) => [r.display_name, Number(r.value), Number(r.rank)]), [['AN', 1800, 1], ['BINH', 1700, 2]]);
assert.deepEqual(Object.keys(week[0]).sort(), ['avatar_id', 'display_name', 'rank', 'user_id', 'value', 'wins']);
// mọi thời đại: có điểm 40 ngày trước của chi, điểm chờ duyệt vẫn bị loại
const all = await as('binh', `select * from public.get_leaderboard_by_mode('ghepthe', 'level3', 'all', 0, 10)`);
assert.deepEqual(all.map((r) => r.display_name), ['AN', 'BINH', 'CHI']);
assert.equal(Number(all[2].value), 900);
// mode khác tách riêng
assert.deepEqual((await as(null, `select display_name from public.get_leaderboard_by_mode('ghepthe', 'level7', 'week', 0, 10)`)).map((r) => r.display_name), ['CHI']);
assert.equal((await as(null, `select * from public.get_leaderboard_by_mode('ghepthe', 'level5', 'week', 0, 10)`)).length, 0, 'mode chưa có điểm');
assert.equal((await as(null, `select * from public.get_leaderboard_by_mode('caro1v1', 'level3', 'week', 0, 10)`)).length, 0, 'game khác');
assert.equal((await as('an', `select * from public.get_leaderboard_by_mode('ghepthe', 'level3', 'week', 0, 1)`)).length, 1, 'p_limit có tác dụng');
// client vẫn không đọc thẳng điểm của người khác
assert.equal((await as('chi', `select * from public.game_scores where user_id = $1`, [users.an])).length, 0, 'RLS vẫn chặn');
console.log('[sql] BXH theo màn: đạt');
