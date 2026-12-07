-- 009_client_telemetry.sql — Báo lỗi JS phía người chơi (U.7.1) + Web Vitals thực tế (U.7.2)
-- Ẩn danh: chỉ lưu mã khách ngẫu nhiên (mg_visitor_id, giống track_event), trang, thông điệp lỗi rút gọn, loại thiết bị.
-- Client tôn trọng Do Not Track (src/js/telemetry.js). Đọc số liệu: chỉ admin qua admin_telemetry().

-- ───────────── Giới hạn tần suất chung cho các RPC ghi ẩn danh ─────────────
create table if not exists public.telemetry_rate (
  visitor text not null,
  hour    timestamptz not null,
  n       integer not null default 0,
  primary key (visitor, hour)
);
alter table public.telemetry_rate enable row level security;
revoke all on public.telemetry_rate from anon, authenticated;

-- Trả về true nếu còn được ghi (tối đa p_max lượt/giờ/khách).
create or replace function public.telemetry_take(p_visitor text, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  cur integer;
begin
  if p_visitor is null or p_visitor !~ '^[a-z0-9]{8,64}$' then return false; end if;
  insert into public.telemetry_rate (visitor, hour, n) values (p_visitor, date_trunc('hour', now()), 1)
  on conflict (visitor, hour) do update set n = public.telemetry_rate.n + 1
  returning n into cur;
  -- Dọn bảng đếm cũ thỉnh thoảng (≈1% số lần gọi)
  if random() < 0.01 then delete from public.telemetry_rate where hour < now() - interval '2 days'; end if;
  return cur <= p_max;
end;
$$;
revoke all on function public.telemetry_take(text, integer) from public, anon, authenticated;

-- ───────────── Lỗi JS (gộp trùng theo ngày) ─────────────
create table if not exists public.client_errors (
  id         bigint generated always as identity primary key,
  day        date not null default current_date,
  page       text not null check (char_length(page) <= 64),
  message    text not null check (char_length(message) <= 300),
  source     text not null default '' check (char_length(source) <= 200),
  line       integer not null default 0,
  device     text not null default 'desktop' check (device in ('mobile', 'tablet', 'desktop')),
  app_ver    text not null default '' check (char_length(app_ver) <= 16),
  hits       integer not null default 1,
  visitors   text[] not null default '{}',
  last_seen  timestamptz not null default now(),
  unique (day, page, message, source, line, device)
);
create index if not exists client_errors_day on public.client_errors (day);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from anon, authenticated;

create or replace function public.report_error(
  p_page text, p_message text, p_source text, p_line integer, p_device text, p_version text, p_visitor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.telemetry_take(p_visitor, 30) then return; end if;
  if p_page is null or p_page !~ '^[a-z0-9_/.-]{1,64}$' then return; end if;
  if p_message is null or char_length(p_message) = 0 then return; end if;
  if p_device not in ('mobile', 'tablet', 'desktop') then p_device := 'desktop'; end if;

  insert into public.client_errors as e (page, message, source, line, device, app_ver, visitors)
  values (p_page, left(p_message, 300), left(coalesce(p_source, ''), 200), greatest(0, coalesce(p_line, 0)),
          p_device, left(coalesce(p_version, ''), 16), array[p_visitor])
  on conflict (day, page, message, source, line, device) do update
    set hits = e.hits + 1,
        last_seen = now(),
        app_ver = excluded.app_ver,
        visitors = case when p_visitor = any(e.visitors) or cardinality(e.visitors) >= 50
                        then e.visitors else e.visitors || p_visitor end;
end;
$$;
grant execute on function public.report_error(text, text, text, integer, text, text, text) to anon, authenticated;

-- ───────────── Web Vitals (mỗi lượt xem trang 1 dòng) ─────────────
create table if not exists public.web_vitals (
  id         bigint generated always as identity primary key,
  day        date not null default current_date,
  page       text not null check (char_length(page) <= 64),
  device     text not null check (device in ('mobile', 'tablet', 'desktop')),
  lcp        real check (lcp is null or lcp between 0 and 60000),
  inp        real check (inp is null or inp between 0 and 60000),
  cls        real check (cls is null or cls between 0 and 100),
  fcp        real check (fcp is null or fcp between 0 and 60000),
  ttfb       real check (ttfb is null or ttfb between 0 and 60000),
  created_at timestamptz not null default now()
);
create index if not exists web_vitals_day on public.web_vitals (day, device);
alter table public.web_vitals enable row level security;
revoke all on public.web_vitals from anon, authenticated;

create or replace function public.report_vitals(
  p_page text, p_device text, p_lcp real, p_inp real, p_cls real, p_fcp real, p_ttfb real, p_visitor text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.telemetry_take(p_visitor, 40) then return; end if;
  if p_page is null or p_page !~ '^[a-z0-9_/.-]{1,64}$' then return; end if;
  if p_device not in ('mobile', 'tablet', 'desktop') then return; end if;
  insert into public.web_vitals (page, device, lcp, inp, cls, fcp, ttfb)
  values (p_page, p_device,
          case when p_lcp between 0 and 60000 then p_lcp end,
          case when p_inp between 0 and 60000 then p_inp end,
          case when p_cls between 0 and 100 then p_cls end,
          case when p_fcp between 0 and 60000 then p_fcp end,
          case when p_ttfb between 0 and 60000 then p_ttfb end);
end;
$$;
grant execute on function public.report_vitals(text, text, real, real, real, real, real, text) to anon, authenticated;

-- ───────────── Số liệu cho trang quản trị (chỉ admin) ─────────────
create or replace function public.admin_telemetry(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d integer := greatest(1, least(coalesce(p_days, 7), 90));
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'errors', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select page, message, source, line, device,
               sum(hits)::integer as hits,
               (select count(distinct v) from public.client_errors e2, unnest(e2.visitors) v
                 where e2.page = e.page and e2.message = e.message and e2.source = e.source
                   and e2.line = e.line and e2.day > current_date - d)::integer as people,
               max(last_seen) as last_seen, max(app_ver) as app_ver
        from public.client_errors e
        where day > current_date - d
        group by page, message, source, line, device
        order by sum(hits) desc
        limit 50
      ) t), '[]'::jsonb),
    'vitals', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select device, count(*)::integer as views,
               percentile_cont(0.75) within group (order by lcp)  as lcp_p75,
               percentile_cont(0.75) within group (order by inp)  as inp_p75,
               percentile_cont(0.75) within group (order by cls)  as cls_p75,
               percentile_cont(0.75) within group (order by fcp)  as fcp_p75,
               percentile_cont(0.75) within group (order by ttfb) as ttfb_p75
        from public.web_vitals
        where day > current_date - d
        group by device
        order by device
      ) t), '[]'::jsonb)
  );
end;
$$;
grant execute on function public.admin_telemetry(integer) to authenticated;
