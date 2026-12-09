-- MiniGame Hub 3D - 6D.2: Thử thách hằng ngày, phần máy chủ. Chạy sau 017.
-- Tài khoản đăng nhập nhận XP nhiệm vụ ngày qua RPC claim_daily_mission; nhiệm vụ được kiểm theo dữ liệu
-- điểm THẬT trong game_scores của người đó (không tin tiến độ client). Ngày tính theo giờ Việt Nam (Asia/Ho_Chi_Minh).
-- Mã nhiệm vụ (p_mission, trùng id trong src/js/daily.js):
--   plays_N         : chơi N ván bất kỳ trong ngày (N = 2..4)
--   play_<game>     : chơi ít nhất 1 ván game đó trong ngày
--   score_<game>    : đạt điểm mục tiêu của game đó trong ngày (bảng mục tiêu bên dưới, khớp SCORE_GOAL ở client)
-- Mỗi nhiệm vụ nhận 1 lần/ngày, 30 XP; tổng XP nhiệm vụ <= 200/ngày. XP nhiệm vụ nằm chung trần 1000 XP/ngày
-- của submit_game_score (cộng cả XP ván chơi lẫn XP nhiệm vụ hôm nay) nên không vượt trần hiện có.
-- Giới hạn còn lại: client chọn mã nhiệm vụ nào để nhận (không dựng lại bộ sinh seed ở SQL); trần 200 XP/ngày và
-- yêu cầu điểm thật bó phạm vi gian lận.

create table if not exists public.daily_challenge_claims (
  user_id     uuid not null references auth.users(id) on delete cascade,
  day         date not null,
  mission_key text not null check (char_length(mission_key) <= 40),
  xp          integer not null default 0 check (xp >= 0),
  claimed_at  timestamptz not null default now(),
  primary key (user_id, day, mission_key)
);

alter table public.daily_challenge_claims enable row level security;
revoke all on public.daily_challenge_claims from anon, authenticated;
grant select on public.daily_challenge_claims to authenticated;
drop policy if exists daily_claims_own_read on public.daily_challenge_claims;
create policy daily_claims_own_read on public.daily_challenge_claims for select to authenticated
  using (user_id = auth.uid());

create or replace function public.claim_daily_mission(p_day date, p_mission text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c_xp constant integer := 30;
  c_day_cap constant integer := 200;
  c_total_cap constant integer := 1000;
  vn_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  m text := lower(coalesce(p_mission, ''));
  g text; n integer; goal integer; ok boolean := false;
  claimed_today integer; score_xp integer; room integer; gain integer; new_xp integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_day is null or p_day <> vn_today then raise exception 'wrong_day' using errcode = '22023'; end if;

  if m ~ '^plays_[2-4]$' then
    n := substring(m from 7)::integer;
    select count(*) >= n into ok from public.game_scores
     where user_id = uid and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = p_day;
  elsif m ~ '^play_[a-z0-9]+$' then
    g := substring(m from 6);
    select exists (select 1 from public.game_scores where user_id = uid and game_id = g
                    and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = p_day) into ok;
  elsif m ~ '^score_[a-z0-9]+$' then
    g := substring(m from 7);
    goal := case g when 'ghepthe' then 800 when 'tienganh1v1' then 400 when 'caro1v1' then 20
                   when 'hoctoan' then 300 when 'ransanmoi' then 300 when 'noitu' then 30
                   when 'chemtraicay' then 400 end;
    if goal is not null then
      select coalesce(max(score), 0) >= goal into ok from public.game_scores
       where user_id = uid and game_id = g and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = p_day;
    end if;
  else
    raise exception 'unknown_mission' using errcode = '22023';
  end if;
  if not ok then raise exception 'mission_not_completed' using errcode = '22023'; end if;

  -- Khóa theo người dùng để hai lần gọi song song không vượt trần
  perform 1 from public.profiles where id = uid for update;

  if exists (select 1 from public.daily_challenge_claims where user_id = uid and day = p_day and mission_key = m) then
    return jsonb_build_object('xp_granted', 0, 'already', true,
      'day_xp', (select coalesce(sum(xp), 0) from public.daily_challenge_claims where user_id = uid and day = p_day));
  end if;

  select coalesce(sum(xp), 0) into claimed_today from public.daily_challenge_claims where user_id = uid and day = p_day;
  select coalesce(sum(xp_gained), 0) into score_xp from public.game_scores
   where user_id = uid and (created_at at time zone 'Asia/Ho_Chi_Minh')::date = p_day;
  room := greatest(0, c_total_cap - score_xp - claimed_today);
  gain := least(c_xp, greatest(0, c_day_cap - claimed_today), room);

  insert into public.daily_challenge_claims (user_id, day, mission_key, xp) values (uid, p_day, m, gain);
  if gain > 0 then
    update public.profiles set xp = xp + gain, level = public.level_from_xp(xp + gain), updated_at = now()
     where id = uid returning xp into new_xp;
  else
    select xp into new_xp from public.profiles where id = uid;
  end if;
  return jsonb_build_object('xp_granted', gain, 'already', false, 'xp', new_xp, 'day_xp', claimed_today + gain);
end $$;
revoke all on function public.claim_daily_mission(date, text) from public, anon;
grant execute on function public.claim_daily_mission(date, text) to authenticated;

create or replace function public.get_daily_claims(p_day date default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'day', d.day,
    'claims', coalesce((select jsonb_agg(jsonb_build_object('mission', c.mission_key, 'xp', c.xp) order by c.claimed_at)
                          from public.daily_challenge_claims c where c.user_id = auth.uid() and c.day = d.day), '[]'::jsonb))
  from (select coalesce(p_day, (now() at time zone 'Asia/Ho_Chi_Minh')::date) as day) d
  where auth.uid() is not null;
$$;
revoke all on function public.get_daily_claims(date) from public, anon;
grant execute on function public.get_daily_claims(date) to authenticated;
