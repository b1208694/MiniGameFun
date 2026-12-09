// Kiểm tra Thử thách hằng ngày (018_daily_challenges.sql) bằng PGlite. Chạy: npm run test:sql
// XP nhiệm vụ chỉ cấp khi dữ liệu điểm thật của chính người đó trong ngày (giờ VN) đáp ứng, mỗi nhiệm vụ một lần/ngày,
// có trần theo ngày và không vượt trần 1000 XP/ngày chung với XP ván chơi; client không ghi trực tiếp được.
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
for (const f of fs.readdirSync(DIR).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) {
  await db.exec(fs.readFileSync(path.join(DIR, f), 'utf8'));
}

const one = async (sql, params) => (await db.query(sql, params)).rows[0];
const users = {};
for (const n of ['an', 'binh']) {
  users[n] = (await one(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`, [`${n}@example.test`, { display_name: n.toUpperCase() }])).id;
}
async function as(name, sql, params) {
  await db.exec(`reset role;`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [name ? users[name] : '']);
  await db.exec(name ? `set role authenticated;` : `set role anon;`);
  try { return (await db.query(sql, params)).rows; } finally { await db.exec(`reset role;`); }
}
const today = (await one(`select (now() at time zone 'Asia/Ho_Chi_Minh')::date::text as d`)).d;
const yesterday = (await one(`select ((now() at time zone 'Asia/Ho_Chi_Minh')::date - 1)::text as d`)).d;
const claim = (who, mission, day) => as(who, `select public.claim_daily_mission($1::date, $2) as r`, [day || today, mission]).then((r) => r[0].r);
const addScore = (who, game, score, xp = 0, ago = '0 seconds') => db.query(
  `insert into public.game_scores (user_id, game_id, score, xp_gained, created_at) values ($1, $2, $3, $4, now() - $5::interval)`,
  [users[who], game, score, xp, ago]);
const xpOf = async (n) => (await one(`select xp from public.profiles where id = $1`, [users[n]])).xp;

// 1. Chưa có điểm: không nhận được; mã lạ / sai ngày / anon bị từ chối
await assert.rejects(claim('an', 'play_ghepthe'), /mission_not_completed/);
await assert.rejects(claim('an', 'bogus'), /unknown_mission/);
await assert.rejects(claim('an', 'play_ghepthe', yesterday), /wrong_day/);
await assert.rejects(claim('an', 'play_ghepthe', '2999-01-01'), /wrong_day/);
await assert.rejects(as(null, `select public.claim_daily_mission($1::date, 'play_ghepthe')`, [today]), /permission denied/);
assert.equal(await xpOf('an'), 0);

// 2. Chơi game X: có điểm hôm nay thì nhận 30 XP, lần hai trả 0
await addScore('an', 'ghepthe', 100);
const r1 = await claim('an', 'play_ghepthe');
assert.equal(r1.xp_granted, 30);
assert.equal(r1.already, false);
assert.equal(await xpOf('an'), 30);
const r1b = await claim('an', 'play_ghepthe');
assert.equal(r1b.xp_granted, 0);
assert.equal(r1b.already, true);
assert.equal(await xpOf('an'), 30, 'nhận lại không cộng thêm');
await assert.rejects(claim('an', 'play_noitu'), /mission_not_completed/, 'chưa chơi game đó');

// 3. Điểm hôm qua không tính (ván cách 2 ngày)
await addScore('an', 'noitu', 999, 0, '2 days');
await assert.rejects(claim('an', 'play_noitu'), /mission_not_completed/);
await assert.rejects(claim('an', 'score_noitu'), /mission_not_completed/);

// 4. Chơi N ván: cần đủ N dòng điểm hôm nay (đã có 1)
await assert.rejects(claim('an', 'plays_2'), /mission_not_completed/);
await addScore('an', 'caro1v1', 5);
assert.equal((await claim('an', 'plays_2')).xp_granted, 30);
await assert.rejects(claim('an', 'plays_4'), /mission_not_completed/);
await assert.rejects(claim('an', 'plays_9'), /unknown_mission/, 'N ngoài 2..4');

// 5. Đạt điểm: dùng điểm lớn nhất; dưới mục tiêu thì từ chối
await assert.rejects(claim('an', 'score_caro1v1'), /mission_not_completed/, '5 < 20');
await addScore('an', 'caro1v1', 25);
assert.equal((await claim('an', 'score_caro1v1')).xp_granted, 30);
await assert.rejects(claim('an', 'score_zzz'), /mission_not_completed/, 'game không có mục tiêu');

// 6. Điểm của người khác không giúp được mình
await assert.rejects(claim('binh', 'play_ghepthe'), /mission_not_completed/);
assert.equal(await xpOf('binh'), 0);

// 7. Trần 200 XP/ngày cho nhiệm vụ: 3 đã nhận = 90; nhận thêm tới 200 rồi chững (nhiệm vụ cuối chỉ còn 20)
for (const g of ['tienganh1v1', 'hoctoan', 'ransanmoi', 'chemtraicay']) await addScore('an', g, 1);
let total = 90;
for (const g of ['tienganh1v1', 'hoctoan', 'ransanmoi', 'chemtraicay']) {
  const r = await claim('an', 'play_' + g);
  total += r.xp_granted;
}
assert.equal(total, 200, 'tối đa 200 XP nhiệm vụ/ngày');
assert.equal(await xpOf('an'), 200);
await addScore('an', 'noitu', 31);
assert.equal((await claim('an', 'score_noitu')).xp_granted, 0, 'vượt trần: ghi nhận nhưng 0 XP');
assert.equal(await xpOf('an'), 200);

// 8. Không vượt trần 1000 XP/ngày chung với XP ván chơi
await addScore('binh', 'ghepthe', 900, 990);
const rb = await claim('binh', 'play_ghepthe');
assert.equal(rb.xp_granted, 10, 'chỉ còn 10 XP trong trần ngày');
assert.equal(await xpOf('binh'), 10);
await addScore('binh', 'noitu', 40, 0);
assert.equal((await claim('binh', 'play_noitu')).xp_granted, 0, 'đã chạm trần');

// 9. get_daily_claims: chỉ thấy của mình
const gc = (await as('an', `select public.get_daily_claims($1::date) as r`, [today]))[0].r;
assert.equal(gc.day, today);
assert.ok(gc.claims.length >= 7 && gc.claims.every((c) => typeof c.mission === 'string'));
assert.equal((await as('binh', `select public.get_daily_claims() as r`))[0].r.claims.length, 2);
await assert.rejects(as(null, `select public.get_daily_claims()`), /permission denied/);

// 10. Client không ghi trực tiếp; chỉ đọc dòng của mình
await assert.rejects(as('an', `insert into public.daily_challenge_claims (user_id, day, mission_key, xp) values ($1, $2, 'x', 999)`, [users.an, today]), /permission denied/);
await assert.rejects(as('an', `update public.daily_challenge_claims set xp = 999`), /permission denied/);
await assert.rejects(as('an', `delete from public.daily_challenge_claims`), /permission denied/);
await assert.rejects(as(null, `select * from public.daily_challenge_claims`), /permission denied/);
const own = await as('an', `select distinct user_id from public.daily_challenge_claims`);
assert.deepEqual(own.map((r) => r.user_id), [users.an], 'RLS: chỉ thấy dòng của mình');

console.log('[sql] Thử thách hằng ngày: đạt');
