// Kiểm tra migration 016_ai_hints.sql (U.5.5) bằng PGlite: nạp 001..016, thử hạn mức/ngày, hoàn lượt, quyền, quản trị.
// Chạy: npm run test:sql (không cần mạng, không đụng Supabase thật)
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
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text,
    raw_user_meta_data jsonb not null default '{}'::jsonb, created_at timestamptz not null default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'anon') $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid(), auth.role() to anon, authenticated;
`);
const files = fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
assert.ok(files.includes('016_ai_hints.sql'), 'thiếu 016_ai_hints.sql');
for (const f of files) {
  try { await db.exec(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch (e) { console.error('  ✗', f, '-', e.message); process.exit(1); }
}
console.log(`[sql] 016: đã chạy ${files.length} migration (001..${files.at(-1).slice(0, 3)})`);

const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const users = {};
for (const n of ['an', 'binh', 'admin']) {
  users[n] = (await one(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [`${n}@example.test`, { display_name: n }])).id;
}
await db.query(`insert into public.app_admins (user_id) values ($1)`, [users.admin]);
async function as(name, sql, params) {
  await db.exec(`reset role;`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [name ? users[name] : '']);
  await db.exec(name ? `set role authenticated;` : `set role anon;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec(`reset role;`); }
}
const take = async (who) => (await as(who, `select public.ai_hint_take() as r`))[0].r;

// Mặc định 8 lượt/ngày
const r1 = await take('an');
assert.deepEqual([r1.ok, r1.used, r1.limit, r1.remaining], [true, 1, 8, 7]);
for (let i = 0; i < 7; i++) assert.equal((await take('an')).ok, true);
const over = await take('an');
assert.deepEqual([over.ok, over.used, over.remaining], [false, 8, 0], 'hết hạn mức thì từ chối, không tăng thêm');
assert.equal((await take('binh')).used, 1, 'hạn mức tính riêng từng người');

// Hoàn lượt khi mô hình lỗi
await as('an', `select public.ai_hint_refund()`);
assert.equal((await take('an')).ok, true, 'sau hoàn lượt dùng được lại');
assert.equal((await take('an')).ok, false);
await as('binh', `select public.ai_hint_refund()`);
await as('binh', `select public.ai_hint_refund()`);
assert.equal((await one(`select used from public.ai_hint_usage where user_id = $1`, [users.binh])).used, 0, 'hoàn không xuống âm');

// Quản trị chỉnh hạn mức qua app_config 'ai_hints'
await db.query(`insert into public.app_config (key, value) values ('ai_hints', '{"daily_limit": 2}'::jsonb)`);
assert.equal((await take('binh')).limit, 2);
await db.query(`update public.app_config set value = '{"daily_limit": 9999}'::jsonb where key = 'ai_hints'`);
assert.equal((await take('binh')).limit, 50, 'trần 50');

// Quyền
await assert.rejects(as(null, `select public.ai_hint_take()`), /permission denied/, 'anon không gọi được');
await assert.rejects(as('an', `select * from public.ai_hint_usage`), /permission denied/, 'không đọc trực tiếp bảng');
await assert.rejects(as('an', `update public.ai_hint_usage set used = 0`), /permission denied/, 'không sửa trực tiếp bảng');
await assert.rejects(as('an', `select public.ai_hint_daily_limit()`), /permission denied/, 'hàm nội bộ');
await assert.rejects(as('an', `select * from public.admin_ai_hint_stats()`), /Chỉ quản trị viên/);
await assert.rejects(as(null, `select * from public.admin_ai_hint_stats()`), /permission denied/);
const st = await as('admin', `select * from public.admin_ai_hint_stats()`);
assert.equal(st.length, 1);
assert.equal(Number(st[0].users), 2);

console.log('[sql] 016_ai_hints: mọi kiểm tra đều đạt');
await db.close();
