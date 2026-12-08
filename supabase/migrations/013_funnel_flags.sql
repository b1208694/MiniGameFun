-- 013_funnel_flags.sql — Feature flags (U.7.4) + phễu sản phẩm ẩn danh & retention D1/D7 (U.7.3)
-- Chạy sau 001..009 (cần app_config, is_admin, telemetry_take). Client chỉ dùng ANON KEY.

-- ───────────── U.7.4: Feature flags nằm trong app_config 'site' → value.flags ─────────────
-- value.flags = { "<tên>": { "on": boolean, "pct": 0..100 } }  (đọc công khai như phần còn lại của app_config)
create or replace function public.app_config_check_flags()
returns trigger language plpgsql as $$
declare
  f jsonb := new.value -> 'flags';
  k text;
  v jsonb;
begin
  if new.key <> 'site' or f is null then return new; end if;
  if jsonb_typeof(f) <> 'object' then raise exception 'flags_invalid' using errcode = '22023'; end if;
  if (select count(*) from jsonb_object_keys(f)) > 50 then raise exception 'flags_too_many' using errcode = '22023'; end if;
  for k, v in select * from jsonb_each(f) loop
    if k !~ '^[a-z][a-z0-9_]{0,39}$' then raise exception 'flag_name_invalid: %', k using errcode = '22023'; end if;
    if jsonb_typeof(v) <> 'object' or jsonb_typeof(v -> 'on') is distinct from 'boolean' then
      raise exception 'flag_value_invalid: %', k using errcode = '22023';
    end if;
    if v ? 'pct' and (jsonb_typeof(v -> 'pct') <> 'number' or (v ->> 'pct')::numeric not between 0 and 100) then
      raise exception 'flag_pct_invalid: %', k using errcode = '22023';
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists app_config_check_flags on public.app_config;
create trigger app_config_check_flags before insert or update on public.app_config
  for each row execute function public.app_config_check_flags();

-- Cờ mặc định đã biết: realtime_rooms (tắt). Chỉ thêm khi chưa có khối flags.
insert into public.app_config (key, value)
values ('site', jsonb_build_object('flags', jsonb_build_object('realtime_rooms', jsonb_build_object('on', false, 'pct', 0))))
on conflict (key) do update
  set value = public.app_config.value || jsonb_build_object('flags', jsonb_build_object('realtime_rooms', jsonb_build_object('on', false, 'pct', 0)))
  where not (public.app_config.value ? 'flags');

-- ───────────── U.7.3: Phễu ẩn danh ─────────────
-- Mỗi (ngày, khách, bước, game) tối đa 1 dòng. Không lưu IP, không lưu định danh nào ngoài mã khách ngẫu nhiên.
create table if not exists public.funnel_events (
  day     date not null default current_date,
  visitor text not null check (visitor ~ '^[a-z0-9]{8,64}$'),
  step    text not null check (step in ('lobby_open', 'game_open', 'round_start', 'round_end', 'replay')),
  game_id text not null default '' check (game_id ~ '^[a-z0-9_]{0,32}$'),
  primary key (day, visitor, step, game_id)
);
create index if not exists funnel_events_visitor on public.funnel_events (visitor, day);
alter table public.funnel_events enable row level security;
revoke all on public.funnel_events from anon, authenticated;

-- Ngày đầu tiên máy chủ thấy khách này (để tính D1/D7).
create table if not exists public.funnel_visitors (
  visitor   text primary key check (visitor ~ '^[a-z0-9]{8,64}$'),
  first_day date not null default current_date
);
create index if not exists funnel_visitors_first_day on public.funnel_visitors (first_day);
alter table public.funnel_visitors enable row level security;
revoke all on public.funnel_visitors from anon, authenticated;

create or replace function public.track_funnel(p_step text, p_game text, p_visitor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.telemetry_take(p_visitor, 60) then return; end if;
  if p_step is null or p_step not in ('lobby_open', 'game_open', 'round_start', 'round_end', 'replay') then return; end if;
  if coalesce(p_game, '') !~ '^[a-z0-9_]{0,32}$' then return; end if;
  insert into public.funnel_visitors (visitor) values (p_visitor) on conflict do nothing;
  insert into public.funnel_events (visitor, step, game_id) values (p_visitor, p_step, coalesce(p_game, ''))
  on conflict do nothing;
end;
$$;
grant execute on function public.track_funnel(text, text, text) to anon, authenticated;

-- Số liệu cho admin: số người duy nhất ở từng bước + retention D1/D7 theo tuần gia nhập.
create or replace function public.admin_funnel(p_days integer default 14)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d integer := greatest(1, least(coalesce(p_days, 14), 90));
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'steps', coalesce((
      select jsonb_agg(row_to_json(t) order by t.ord) from (
        select s.step, s.ord,
               (select count(distinct e.visitor) from public.funnel_events e where e.step = s.step and e.day > current_date - d)::integer as visitors
        from (values ('lobby_open', 1), ('game_open', 2), ('round_start', 3), ('round_end', 4), ('replay', 5)) as s(step, ord)
      ) t), '[]'::jsonb),
    'cohorts', coalesce((
      select jsonb_agg(row_to_json(t) order by t.week desc) from (
        select date_trunc('week', v.first_day)::date::text as week,
               count(*)::integer as size,
               count(*) filter (where v.first_day + 1 <= current_date and exists (
                 select 1 from public.funnel_events e where e.visitor = v.visitor and e.day = v.first_day + 1))::integer as d1,
               count(*) filter (where v.first_day + 1 <= current_date)::integer as d1_eligible,
               count(*) filter (where v.first_day + 7 <= current_date and exists (
                 select 1 from public.funnel_events e where e.visitor = v.visitor and e.day = v.first_day + 7))::integer as d7,
               count(*) filter (where v.first_day + 7 <= current_date)::integer as d7_eligible
        from public.funnel_visitors v
        where v.first_day > current_date - (d + 28)
        group by 1
        order by 1 desc
        limit 12
      ) t), '[]'::jsonb)
  );
end;
$$;
grant execute on function public.admin_funnel(integer) to authenticated;

-- Dọn dữ liệu cũ (gợi ý chạy theo lịch): delete from public.funnel_events where day < current_date - 180;
