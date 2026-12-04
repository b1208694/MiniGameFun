-- MiniGame Hub 3D - Trang quản trị: cấu hình dùng chung (bật/tắt game, theme sự kiện, thông báo) + thống kê truy cập.
-- Chạy sau 001..006. Client chỉ dùng ANON KEY; mọi thao tác ghi cấu hình / đọc thống kê kiểm tra is_admin() ở server.
--
-- Cấp quyền admin cho một tài khoản (chạy trong SQL Editor với quyền owner, KHÔNG đưa vào client):
--   insert into public.app_admins (user_id)
--   select id from auth.users where email = 'email-admin@example.com'
--   on conflict do nothing;

-- ───────────── Quyền admin ─────────────
create table if not exists public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.app_admins enable row level security;
revoke all on public.app_admins from anon, authenticated;
-- Không có policy nào: client không đọc/ghi trực tiếp được; chỉ qua is_admin() bên dưới.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.app_admins a where a.user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- ───────────── Cấu hình dùng chung ─────────────
-- key = 'site'; value = { games: {id:{enabled,note}}, events:[...], announcement:{...} } (xem src/js/site-config.js)
create table if not exists public.app_config (
  key        text primary key check (char_length(key) <= 40),
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  constraint app_config_size check (pg_column_size(value) <= 65536)
);
alter table public.app_config enable row level security;

-- Quyền bảng tường minh (không phụ thuộc cài đặt "Grant API access to new tables automatically" của Supabase)
revoke all on public.app_config from anon, authenticated;
grant select on public.app_config to anon, authenticated;
grant insert, update, delete on public.app_config to authenticated;   -- vẫn bị RLS chặn nếu không phải admin

drop policy if exists app_config_read on public.app_config;
create policy app_config_read on public.app_config for select to anon, authenticated using (true);

drop policy if exists app_config_write on public.app_config;
create policy app_config_write on public.app_config for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create or replace function public.app_config_touch()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;
drop trigger if exists app_config_touch on public.app_config;
create trigger app_config_touch before insert or update on public.app_config
  for each row execute function public.app_config_touch();

-- ───────────── Thống kê truy cập ─────────────
create table if not exists public.site_events (
  id         bigint generated always as identity primary key,
  day        date not null default current_date,
  kind       text not null check (kind in ('visit', 'play')),
  game_id    text check (game_id is null or char_length(game_id) <= 32),
  visitor    text not null check (char_length(visitor) between 8 and 64),
  created_at timestamptz not null default now()
);
create index if not exists site_events_day_kind on public.site_events (day, kind);
create index if not exists site_events_day_game on public.site_events (day, game_id) where kind = 'play';
create index if not exists site_events_visitor_day on public.site_events (visitor, day, kind);
alter table public.site_events enable row level security;
revoke all on public.site_events from anon, authenticated;
-- Không có policy: không ai đọc/ghi trực tiếp; ghi qua track_event, đọc qua admin_stats.

-- Ghi 1 lượt truy cập / lượt chơi (ẩn danh). Chống spam: 1 'visit'/người/ngày, tối đa 120 'play'/người/giờ.
create or replace function public.track_event(p_kind text, p_game text, p_visitor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind not in ('visit', 'play') then return; end if;
  if p_visitor is null or char_length(p_visitor) < 8 or char_length(p_visitor) > 64 then return; end if;
  if p_game is not null and (char_length(p_game) > 32 or p_game !~ '^[a-z0-9_]+$') then return; end if;

  if p_kind = 'visit' then
    if exists (select 1 from public.site_events where visitor = p_visitor and day = current_date and kind = 'visit') then
      return;
    end if;
    insert into public.site_events (kind, visitor) values ('visit', p_visitor);
  else
    if (select count(*) from public.site_events
        where visitor = p_visitor and kind = 'play' and created_at > now() - interval '1 hour') >= 120 then
      return;
    end if;
    insert into public.site_events (kind, game_id, visitor) values ('play', p_game, p_visitor);
  end if;
end;
$$;
grant execute on function public.track_event(text, text, text) to anon, authenticated;

-- Số liệu cho trang quản trị (chỉ admin).
create or replace function public.admin_stats(p_days integer default 14)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d integer := greatest(1, least(coalesce(p_days, 14), 120));
  result jsonb;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'daily', coalesce((
      select jsonb_agg(row_to_json(t) order by t.day) from (
        select g.day::text as day,
               coalesce(count(*) filter (where e.kind = 'visit'), 0) as visits,
               coalesce(count(distinct e.visitor), 0) as visitors,
               coalesce(count(*) filter (where e.kind = 'play'), 0) as plays
        from generate_series(current_date - (d - 1), current_date, interval '1 day') as g(day)
        left join public.site_events e on e.day = g.day::date
        group by g.day
      ) t), '[]'::jsonb),
    'games', coalesce((
      select jsonb_agg(row_to_json(t) order by t.plays desc) from (
        select game_id, count(*) as plays
        from public.site_events
        where kind = 'play' and day > current_date - d and game_id is not null
        group by game_id
      ) t), '[]'::jsonb),
    'totals', jsonb_build_object(
      'visitors_total', (select count(distinct visitor) from public.site_events),
      'visitors_today', (select count(distinct visitor) from public.site_events where day = current_date),
      'plays_today',    (select count(*) from public.site_events where day = current_date and kind = 'play'),
      'plays_total',    (select count(*) from public.site_events where kind = 'play')
    )
  ) into result;
  return result;
end;
$$;
grant execute on function public.admin_stats(integer) to authenticated;

-- Dọn dữ liệu cũ (gợi ý chạy theo lịch, ví dụ pg_cron hằng tuần): giữ 180 ngày.
-- delete from public.site_events where day < current_date - 180;
