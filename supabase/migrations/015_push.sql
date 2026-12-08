-- 015_push.sql — Thông báo đẩy tự nguyện (Web Push) nhắc chuỗi ngày sắp đứt và thử thách ngày mới (U.6.3)
-- Mặc định TẮT: chỉ có dòng trong bảng này khi chính người chơi bấm bật ở Hồ sơ. Tối đa 1 thông báo/ngày/thiết bị.
-- Client chỉ dùng ANON KEY + token đăng nhập; chỉ đọc/xóa được đăng ký CỦA MÌNH (RLS), ghi qua RPC bên dưới.
-- Hàm dành cho máy chủ gửi (push_due_reminders, push_mark_sent, push_remove) chỉ service_role gọi được —
-- Edge Function supabase/functions/send-reminders dùng khóa service_role đặt trong biến môi trường của Supabase, KHÔNG nằm trong mã client.
-- Chạy sau 001..009 (phụ thuộc auth.users).

-- ───────────── Bảng đăng ký ─────────────
create table if not exists public.push_subscriptions (
  id              bigint generated always as identity primary key,
  user_id         uuid not null references auth.users(id) on delete cascade,
  endpoint        text not null unique,
  p256dh          text not null,
  auth            text not null,
  user_agent      text,
  streak          integer not null default 0 check (streak >= 0 and streak <= 100000),
  last_active_day date,                 -- ngày (giờ VN) hoàn thành thử thách ngày gần nhất, do client báo
  last_sent_at    timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint push_endpoint_len check (char_length(endpoint) between 20 and 1000 and endpoint ~ '^https://'),
  constraint push_keys_len check (char_length(p256dh) between 20 and 200 and char_length(auth) between 8 and 100)
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, delete on public.push_subscriptions to authenticated;

drop policy if exists push_subscriptions_select_own on public.push_subscriptions;
create policy push_subscriptions_select_own on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
drop policy if exists push_subscriptions_delete_own on public.push_subscriptions;
create policy push_subscriptions_delete_own on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());
-- Không có policy insert/update: ghi chỉ qua save_push_subscription / touch_push_state (kiểm tra dữ liệu ở server).

-- ───────────── RPC cho người chơi ─────────────
-- Lưu/đổi đăng ký của thiết bị này. Cùng endpoint đổi tài khoản → chuyển sang tài khoản hiện tại.
create or replace function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text,
  p_user_agent text default null, p_streak integer default 0, p_last_day date default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Cần đăng nhập' using errcode = '28000'; end if;
  if p_endpoint is null or p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 then
    raise exception 'Địa chỉ đăng ký không hợp lệ' using errcode = '22023';
  end if;
  if p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{20,200}={0,2}$' or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{8,100}={0,2}$' then
    raise exception 'Khóa đăng ký không hợp lệ' using errcode = '22023';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent, streak, last_active_day)
  values (uid, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 200),
          least(greatest(coalesce(p_streak, 0), 0), 100000), p_last_day)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, streak = excluded.streak,
        last_active_day = excluded.last_active_day, updated_at = now();

  -- Mỗi tài khoản tối đa 5 thiết bị: bỏ đăng ký cũ nhất
  delete from public.push_subscriptions
  where id in (
    select id from public.push_subscriptions where user_id = uid
    order by created_at desc offset 5
  );
end;
$$;
revoke all on function public.save_push_subscription(text, text, text, text, integer, date) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text, integer, date) to authenticated;

-- Tắt nhắc nhở trên thiết bị này (chỉ xóa được đăng ký của chính mình)
create or replace function public.delete_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;
revoke all on function public.delete_push_subscription(text) from public, anon;
grant execute on function public.delete_push_subscription(text) to authenticated;

-- Client báo chuỗi ngày + ngày hoạt động gần nhất để máy chủ biết chuỗi nào sắp đứt
create or replace function public.touch_push_state(p_endpoint text, p_streak integer, p_last_day date)
returns void
language sql
security definer
set search_path = public
as $$
  update public.push_subscriptions
     set streak = least(greatest(coalesce(p_streak, 0), 0), 100000), last_active_day = p_last_day, updated_at = now()
   where endpoint = p_endpoint and user_id = auth.uid();
$$;
revoke all on function public.touch_push_state(text, integer, date) from public, anon;
grant execute on function public.touch_push_state(text, integer, date) to authenticated;

-- ───────────── Hàm cho máy chủ gửi (chỉ service_role) ─────────────
-- Trả các đăng nhắc nhở đến hạn: cách lần gửi trước >= 20 giờ (tối đa 1/ngày) và hôm nay (giờ VN) chưa hoàn thành thử thách.
--   kind = 'streak': có chuỗi và ngày hoạt động gần nhất là HÔM QUA (hôm nay không làm thì đứt chuỗi)
--   kind = 'daily' : còn lại (thử thách ngày mới)
create or replace function public.push_due_reminders(p_limit integer default 500)
returns table (id bigint, endpoint text, p256dh text, auth text, kind text, streak integer)
language sql
security definer
set search_path = public
as $$
  with today as (select (now() at time zone 'Asia/Ho_Chi_Minh')::date as d)
  select s.id, s.endpoint, s.p256dh, s.auth,
         case when s.streak > 0 and s.last_active_day = (select d from today) - 1 then 'streak' else 'daily' end,
         s.streak
    from public.push_subscriptions s
   where (s.last_sent_at is null or s.last_sent_at < now() - interval '20 hours')
     and (s.last_active_day is null or s.last_active_day < (select d from today))
   order by s.last_sent_at nulls first
   limit least(greatest(coalesce(p_limit, 500), 1), 2000);
$$;
revoke all on function public.push_due_reminders(integer) from public, anon, authenticated;
grant execute on function public.push_due_reminders(integer) to service_role;

create or replace function public.push_mark_sent(p_ids bigint[])
returns void
language sql
security definer
set search_path = public
as $$
  update public.push_subscriptions set last_sent_at = now() where id = any(p_ids);
$$;
revoke all on function public.push_mark_sent(bigint[]) from public, anon, authenticated;
grant execute on function public.push_mark_sent(bigint[]) to service_role;

-- Xóa đăng ký đã hết hạn (dịch vụ push trả 404/410)
create or replace function public.push_remove(p_ids bigint[])
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions where id = any(p_ids);
$$;
revoke all on function public.push_remove(bigint[]) from public, anon, authenticated;
grant execute on function public.push_remove(bigint[]) to service_role;
