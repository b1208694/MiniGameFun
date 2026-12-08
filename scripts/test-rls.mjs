// U.3.5: Kiểm tra RLS/quyền tự động. Nạp mọi supabase/migrations/*.sql (theo thứ tự tên) vào PGlite (Postgres chạy trong Node)
// với bản giả tối thiểu của schema `auth` + vai trò anon/authenticated/service_role của Supabase, rồi khẳng định:
//  1) mọi bảng trong schema public đều BẬT RLS;
//  2) anon / authenticated chỉ có đúng quyền trong scripts/rls-expectations.json (mặc định: không quyền gì), kiểm tra cả
//     bằng thực thi câu lệnh thật dưới vai trò đó;
//  3) bảng app_config: người dùng thường không ghi được dù có quyền bảng (RLS chặn), admin thì ghi được;
//  4) hàm SECURITY DEFINER: có search_path cố định; hàm admin_* từ chối anon và người không phải admin;
//     hàm nội bộ không ai gọi được; hàm anon được gọi phải nằm trong danh sách khai báo.
// Chạy: npm run test:rls   (không cần mạng, không đụng Supabase thật)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIG_DIR = path.join(ROOT, 'supabase', 'migrations');
const exp = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'rls-expectations.json'), 'utf8'));

const USER_A = '00000000-0000-4000-8000-00000000000a'; // người dùng thường
const ADMIN = '00000000-0000-4000-8000-0000000000ad';

process.on('uncaughtException', (e) => { console.error('[rls] Lỗi: ' + (e && e.message)); process.exit(1); });
const db = new PGlite({ extensions: { pgcrypto } });
const failures = [];
let passed = 0;
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
// Cảnh báo = lỗ hổng 'phòng thủ chiều sâu' (quyền thừa nhưng RLS / kiểm tra trong hàm vẫn chặn). Dùng --strict để coi là lỗi.
const STRICT = process.argv.includes('--strict');
const warnings = [];
const warnIf = (cond, msg) => { if (cond) passed++; else if (STRICT) failures.push(msg); else warnings.push(msg); };

// ── Bản giả Supabase ──
await db.exec(`
  create extension if not exists pgcrypto;
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role', true), '') $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);
// Dòng alter default privileges mô phỏng Supabase mặc định cấp ALL cho đối tượng mới trong public: migration phải tự revoke.

// ── Nạp migration ──
const files = fs.existsSync(MIG_DIR) ? fs.readdirSync(MIG_DIR).filter((f) => f.endsWith('.sql')).sort() : [];
if (!files.length) { console.error('[rls] Không có file nào trong supabase/migrations/'); process.exit(1); }
for (const f of files) {
  try {
    await db.exec(fs.readFileSync(path.join(MIG_DIR, f), 'utf8'));
  } catch (e) {
    console.error(`[rls] Migration ${f} lỗi khi nạp vào PGlite: ${e.message}\n(nếu migration dùng tính năng chỉ có trên Supabase, thêm bản giả vào phần "Bản giả Supabase" của scripts/test-rls.mjs)`);
    process.exit(1);
  }
}
console.log(`[rls] Đã nạp ${files.length} migration: ${files[0]} ... ${files[files.length - 1]}`);

/** Chạy SQL dưới vai trò (và JWT sub) cho trước trong giao dịch rồi rollback. Trả về {rows, error}. */
async function as(role, sub, sql) {
  await db.exec('begin');
  try {
    await db.exec(`set local role ${role}; select set_config('request.jwt.claim.sub', '${sub || ''}', true);`);
    const r = await db.query(sql);
    return { rows: r.rows, error: null };
  } catch (e) {
    return { rows: [], error: e };
  } finally {
    await db.exec('rollback');
  }
}
const denied = (r) => r.error && (r.error.code === '42501' || /permission denied|row-level security/i.test(r.error.message));

// ── 1) Bảng public phải bật RLS ──
const tables = (await db.query(`
  select c.relname as name, c.relrowsecurity as rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r', 'p') order by 1`)).rows;
for (const t of tables) ok(t.rls, `Bảng public.${t.name} CHƯA bật RLS (thêm: alter table public.${t.name} enable row level security;)`);

// ── 2) Quyền anon/authenticated theo khai báo ──
const OPS = ['select', 'insert', 'update', 'delete'];
const policies = (await db.query(`select tablename, cmd, roles::text[] as roles from pg_policies where schemaname = 'public'`)).rows;
const identityCols = {};
for (const r of (await db.query(`select table_name, column_name from information_schema.columns where table_schema = 'public' and (is_identity = 'YES' or is_generated = 'ALWAYS')`)).rows) (identityCols[r.table_name] ||= []).push(r.column_name);
for (const t of tables) {
  const want = exp.tables[t.name] || { anon: [], authenticated: [] };
  const cols = (await db.query(`select column_name from information_schema.columns where table_schema='public' and table_name=$1 order by ordinal_position`, [t.name])).rows.map((r) => r.column_name);
  for (const role of ['anon', 'authenticated']) {
    const allowed = new Set(want[role] || []);
    for (const op of OPS) {
      const priv = (await db.query(`select has_table_privilege($1, $2, $3) or ($4 and has_any_column_privilege($1, $2, $3)) as p`, [role, `public.${t.name}`, op.toUpperCase(), op !== 'delete'])).rows[0].p;
      if (allowed.has(op)) { ok(priv, `${role} cần có quyền ${op.toUpperCase()} trên public.${t.name} (theo rls-expectations.json) nhưng không có`); continue; }
      if (!priv) {
        // Không có quyền: thực thi thật phải bị từ chối (cột sinh tự động/identity không dùng được cho UPDATE)
        const col = cols.find((c) => !(identityCols[t.name] || []).includes(c));
        const sql = {
          select: `select 1 from public.${t.name} limit 1`,
          insert: `insert into public.${t.name} default values`,
          update: col && `update public.${t.name} set ${col} = ${col} where false`,
          delete: `delete from public.${t.name} where false`,
        }[op];
        if (sql) {
          const r = await as(role, role === 'authenticated' ? USER_A : '', sql);
          ok(denied(r), `${role} chạy được ${op.toUpperCase()} trên public.${t.name} dù không có quyền (lỗi nhận được: ${r.error ? r.error.message : 'không lỗi'})`);
        }
        passed++;
        continue;
      }
      // Có quyền mà không khai báo: lỗi nếu không có RLS chặn; chỉ cảnh báo nếu bật RLS và KHÔNG có policy nào cho lệnh này
      const cmdOk = policies.some((p) => p.tablename === t.name && (p.cmd === 'ALL' || p.cmd === op.toUpperCase()) && p.roles.some((r) => r === role || r === 'public'));
      const hint = `thêm 'revoke ${op} on public.${t.name} from ${role};' hoặc khai báo trong scripts/rls-expectations.json`;
      if (op === 'select' || cmdOk || !t.rls) ok(false, `${role} có quyền ${op.toUpperCase()} trên public.${t.name} ngoài khai báo (${hint})`);
      else warnIf(false, `${role} có quyền ${op.toUpperCase()} thừa trên public.${t.name} (RLS đang chặn vì không có policy; ${hint})`);
    }
  }
}

// ── 3) app_config: RLS chặn ghi với người không phải admin ──
if (tables.some((t) => t.name === 'app_config')) {
  await db.exec(`insert into auth.users(id, email) values ('${USER_A}','a@test'), ('${ADMIN}','admin@test') on conflict do nothing;
    insert into public.app_admins(user_id) values ('${ADMIN}') on conflict do nothing;
    insert into public.app_config(key, value) values ('site', '{}'::jsonb) on conflict do nothing;`);
  const ins = await as('authenticated', USER_A, `insert into public.app_config(key, value) values ('x', '{}')`);
  ok(denied(ins), 'Người dùng thường INSERT được vào app_config (RLS phải chặn)');
  const upd = await as('authenticated', USER_A, `update public.app_config set value = '{"hack":1}' where key = 'site' returning key`);
  ok(!upd.error && upd.rows.length === 0, 'Người dùng thường UPDATE được app_config (RLS phải chặn)');
  const del = await as('authenticated', USER_A, `delete from public.app_config where key = 'site' returning key`);
  ok(!del.error && del.rows.length === 0, 'Người dùng thường DELETE được app_config (RLS phải chặn)');
  const adm = await as('authenticated', ADMIN, `update public.app_config set value = '{"ok":1}' where key = 'site' returning key`);
  ok(!adm.error && adm.rows.length === 1, 'Admin không UPDATE được app_config (đối chứng của test)');
  const rd = await as('anon', '', `select count(*)::int as n from public.app_config`);
  ok(!rd.error, 'anon không đọc được app_config');
}

// ── 4) Hàm SECURITY DEFINER ──
const fns = (await db.query(`
  select p.proname as name, p.oid, pg_get_function_identity_arguments(p.oid) as ident, p.pronargs, p.pronargdefaults,
         (select array_agg(format_type(t, null)) from unnest(p.proargtypes::oid[]) t) as argtypes,
         p.proconfig as config
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prokind = 'f' and p.prosecdef order by 1`)).rows;
const execPriv = async (role, oid) => (await db.query(`select has_function_privilege($1, $2::oid, 'EXECUTE') as p`, [role, oid])).rows[0].p;
const anonOk = new Set(exp.anonCallableFunctions);
const internal = new Set(exp.internalFunctions);
for (const f of fns) {
  const label = `public.${f.name}(${f.ident})`;
  ok((f.config || []).some((c) => /^search_path=/.test(c)), `${label} là SECURITY DEFINER nhưng thiếu 'set search_path' (nguy cơ chiếm quyền)`);
  const anonExec = await execPriv('anon', f.oid);
  const authExec = await execPriv('authenticated', f.oid);
  if (internal.has(f.name)) {
    ok(!anonExec && !authExec, `${label} là hàm nội bộ nhưng anon/authenticated vẫn EXECUTE được (revoke ... from public, anon, authenticated)`);
    continue;
  }
  if (!anonOk.has(f.name)) warnIf(!anonExec, `${label} cho anon EXECUTE (mặc định của PostgreSQL: EXECUTE cấp cho PUBLIC) nhưng chưa khai báo trong anonCallableFunctions; nên 'revoke execute on function ... from public, anon' rồi grant lại cho authenticated`);
  if (f.name.startsWith('admin_')) {
    warnIf(!anonExec, `${label} (admin_*) không được cho anon EXECUTE`);
    const allDefault = f.pronargdefaults === f.pronargs;
    const args = allDefault ? '' : (f.argtypes || []).map((t) => `null::${t}`).join(', ');
    const call = `select public.${f.name}(${args})`;
    for (const [role, sub, who] of [['anon', '', 'anon'], ['authenticated', USER_A, 'người dùng không phải admin']]) {
      const r = await as(role, sub, call);
      ok(!!r.error, `${label} KHÔNG từ chối ${who}`);
    }
    if (allDefault) {
      const r = await as('authenticated', ADMIN, call);
      ok(!r.error, `${label} lỗi khi admin gọi (đối chứng của test): ${r.error && r.error.message}`);
    }
  }
}

// ── Kết quả ──
console.log(`[rls] ${tables.length} bảng, ${fns.length} hàm security definer, ${passed} khẳng định đạt, ${warnings.length} cảnh báo, ${failures.length} lỗi`);
for (const m of warnings) console.warn('  ! CẢNH BÁO: ' + m);
if (failures.length) {
  for (const m of failures) console.error('  x ' + m);
  process.exit(1);
}
console.log('[rls] RLS/quyền đạt yêu cầu.');
