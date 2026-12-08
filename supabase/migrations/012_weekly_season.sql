-- 012_weekly_season.sql — Mùa giải tuần (U.6.4). Chạy SAU 011. Chạy lại nhiều lần an toàn.
--
-- Tuần bắt đầu Thứ Hai 00:00 giờ Việt Nam (Asia/Ho_Chi_Minh). Chỉ tính điểm hợp lệ
-- (review_status 'ok' hoặc 'approved' — điểm chờ duyệt/bị từ chối ở 011 không được tính).
-- Top 3 mỗi bảng (từng game + bảng XP tổng 'all') nhận huy hiệu mùa (bảng season_badges).
--
-- Trao huy hiệu tự động bằng pg_cron (Dashboard → Database → Extensions → bật pg_cron), chạy 00:05 thứ Hai giờ VN
-- (= 17:05 Chủ Nhật UTC), trao cho tuần VỪA KẾT THÚC (p_week_offset = 1):
--   select cron.schedule('mg-weekly-season', '5 17 * * 0', $$select public.award_weekly_season(1)$$);
-- Gỡ lịch: select cron.unschedule('mg-weekly-season');
-- Admin cũng có thể gọi tay từ trang quản trị / SQL Editor: select public.award_weekly_season(1);
-- Gọi lại nhiều lần cho cùng tuần không tạo huy hiệu trùng.

create or replace function public.season_week_start(p_week_offset integer default 0) returns timestamptz
language sql stable set search_path = public as $$
  select (date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh')
          - make_interval(weeks => greatest(coalesce(p_week_offset, 0), 0)))
         at time zone 'Asia/Ho_Chi_Minh'
$$;
grant execute on function public.season_week_start(integer) to anon, authenticated;

-- ───────────── BXH tuần ─────────────
create or replace function public.get_weekly_leaderboard(
  p_game_id text default 'all',
  p_diff text default null,
  p_week_offset integer default 0,
  p_limit integer default 20
) returns table (
  rank bigint, user_id uuid, display_name text, avatar_id text, value bigint, wins bigint,
  week_start timestamptz, week_end timestamptz
)
language sql stable security definer set search_path = public as $$
  with w as (
    select public.season_week_start(least(greatest(coalesce(p_week_offset, 0), 0), 52)) as ws
  ), agg as (
    select s.user_id,
           case when p_game_id = 'all' then sum(s.xp_gained) else max(s.score) end as value,
           count(*) filter (where s.is_win) as wins
      from public.game_scores s, w
     where (p_game_id = 'all' or s.game_id = p_game_id)
       and s.review_status in ('ok', 'approved')
       and (p_diff is null or s.meta->>'diff' = p_diff)
       and s.created_at >= w.ws and s.created_at < w.ws + interval '7 days'
     group by s.user_id
  )
  select rank() over (order by a.value desc), a.user_id, p.display_name, p.avatar_id, a.value::bigint, a.wins,
         w.ws, w.ws + interval '7 days'
    from agg a
    join public.profiles p on p.id = a.user_id
    cross join w
   where a.value > 0
   order by a.value desc, a.user_id
   limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;
revoke all on function public.get_weekly_leaderboard(text, text, integer, integer) from public;
grant execute on function public.get_weekly_leaderboard(text, text, integer, integer) to anon, authenticated;

-- ───────────── Huy hiệu mùa ─────────────
create table if not exists public.season_badges (
  week_start timestamptz not null,
  board      text not null,               -- game_id hoặc 'all' (bảng XP tổng)
  user_id    uuid not null references public.profiles(id) on delete cascade,
  rank       integer not null check (rank between 1 and 3),
  value      bigint not null default 0,
  awarded_at timestamptz not null default now(),
  primary key (week_start, board, user_id)
);
create index if not exists season_badges_user on public.season_badges (user_id, week_start desc);
alter table public.season_badges enable row level security;
revoke all on public.season_badges from anon, authenticated;
grant select on public.season_badges to anon, authenticated;
drop policy if exists "season_badges: ai cung doc" on public.season_badges;
create policy "season_badges: ai cung doc" on public.season_badges for select using (true);

-- Trao huy hiệu cho Top 3 của tuần (p_week_offset = 1: tuần trước). Chỉ admin hoặc tác vụ nền (pg_cron chạy
-- bằng quyền postgres, không có auth.uid()). anon không được cấp quyền gọi.
create or replace function public.award_weekly_season(p_week_offset integer default 1)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_ws timestamptz := public.season_week_start(least(greatest(coalesce(p_week_offset, 1), 0), 52));
  v_count integer := 0;
  n integer;
  b text;
begin
  if auth.uid() is not null and not coalesce(public.is_admin(), false) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Không trao cho tuần đang diễn ra
  if v_ws + interval '7 days' > now() then raise exception 'week_not_finished'; end if;

  for b in select 'all' union all select game_id from public.game_limits loop
    insert into public.season_badges (week_start, board, user_id, rank, value)
    select v_ws, b, l.user_id, l.rank::integer, l.value
      from public.get_weekly_leaderboard(b, null, p_week_offset, 10) l
     where l.rank <= 3
    on conflict (week_start, board, user_id) do nothing;
    get diagnostics n = row_count;
    v_count := v_count + n;
  end loop;
  return jsonb_build_object('week_start', v_ws, 'awarded', v_count);
end $$;
revoke all on function public.award_weekly_season(integer) from public, anon;
grant execute on function public.award_weekly_season(integer) to authenticated;
