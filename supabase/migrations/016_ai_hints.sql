-- 016_ai_hints.sql — Hạn mức/ngày cho Trợ lý gợi ý trong game (U.5.5, tùy chọn, MẶC ĐỊNH TẮT bằng cờ "ai_hints")
-- Edge Function supabase/functions/game-hint xác thực JWT người chơi rồi gọi ai_hint_take() BẰNG TOKEN CỦA NGƯỜI ĐÓ
-- (auth.uid() lấy từ token, không tin tham số). Hết hạn mức → hàm trả ok=false, function không gọi mô hình.
-- Gọi mô hình lỗi → function gọi ai_hint_refund() để trả lại lượt.
-- Bảng chỉ ghi qua hàm SECURITY DEFINER; client không có quyền trực tiếp (xem scripts/rls-expectations.json: không khai báo = không quyền).
-- Hạn mức đọc từ app_config key 'ai_hints' → value.daily_limit (mặc định 8, tối đa 50). Ngày tính theo giờ Việt Nam.
-- Chạy sau 001..015 (cần auth.users, app_config, is_admin).

create table if not exists public.ai_hint_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  used    integer not null default 0 check (used >= 0 and used <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index if not exists ai_hint_usage_day_idx on public.ai_hint_usage (day);

alter table public.ai_hint_usage enable row level security;
revoke all on public.ai_hint_usage from anon, authenticated;
-- Cố ý không có policy nào: anon/authenticated không đọc/ghi trực tiếp được; chỉ hàm SECURITY DEFINER bên dưới.

create or replace function public.ai_hint_daily_limit()
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select least(greatest(coalesce(
    (select (c.value ->> 'daily_limit')::integer from public.app_config c
      where c.key = 'ai_hints' and (c.value ->> 'daily_limit') ~ '^[0-9]{1,4}$'),
    8), 0), 50);
$$;
revoke all on function public.ai_hint_daily_limit() from public, anon, authenticated;

-- Lấy một lượt gợi ý. Trả { ok, used, limit, remaining }. Chưa đăng nhập → lỗi.
create or replace function public.ai_hint_take()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  lim integer := public.ai_hint_daily_limit();
  n integer;
begin
  if uid is null then raise exception 'Cần đăng nhập' using errcode = '28000'; end if;
  insert into public.ai_hint_usage as u (user_id, day, used) values (uid, d, 0)
    on conflict (user_id, day) do nothing;
  -- Cộng nguyên tử và chỉ khi còn hạn mức (hai yêu cầu song song không vượt được)
  update public.ai_hint_usage u set used = u.used + 1, updated_at = now()
    where u.user_id = uid and u.day = d and u.used < lim
    returning u.used into n;
  if n is null then
    select u.used into n from public.ai_hint_usage u where u.user_id = uid and u.day = d;
    return jsonb_build_object('ok', false, 'used', coalesce(n, 0), 'limit', lim, 'remaining', 0);
  end if;
  return jsonb_build_object('ok', true, 'used', n, 'limit', lim, 'remaining', greatest(lim - n, 0));
end;
$$;
revoke all on function public.ai_hint_take() from public, anon;
grant execute on function public.ai_hint_take() to authenticated;

-- Trả lại 1 lượt khi gọi mô hình thất bại (không âm)
create or replace function public.ai_hint_refund()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if uid is null then raise exception 'Cần đăng nhập' using errcode = '28000'; end if;
  update public.ai_hint_usage u set used = greatest(u.used - 1, 0), updated_at = now()
    where u.user_id = uid and u.day = d;
end;
$$;
revoke all on function public.ai_hint_refund() from public, anon;
grant execute on function public.ai_hint_refund() to authenticated;

-- Quản trị: số lượt dùng theo ngày (30 ngày gần nhất) để theo dõi chi phí
create or replace function public.admin_ai_hint_stats()
returns table (day date, users bigint, hints bigint)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not coalesce(public.is_admin(), false) then
    raise exception 'Chỉ quản trị viên' using errcode = '42501';
  end if;
  return query
    select u.day, count(*)::bigint, coalesce(sum(u.used), 0)::bigint
    from public.ai_hint_usage u
    where u.day >= (now() at time zone 'Asia/Ho_Chi_Minh')::date - 30
    group by u.day order by u.day desc;
end;
$$;
revoke all on function public.admin_ai_hint_stats() from public, anon;
grant execute on function public.admin_ai_hint_stats() to authenticated;
