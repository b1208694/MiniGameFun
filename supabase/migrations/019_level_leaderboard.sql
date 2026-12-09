-- 019_level_leaderboard.sql — BXH theo màn (6I.3). Chạy SAU 017. Chạy lại nhiều lần an toàn.
--
-- KHÔNG thêm bảng: điểm mỗi ván đã lưu sẵn cột `game_scores.mode` (Ghép Thẻ gửi `level1..level7`,
-- trần điểm từng mode đã có trong game_mode_limits từ 002 nên không cần thêm dòng giới hạn: các màn
-- của khu mới vẫn chơi trên cấp độ khó 1..7). Các RPC BXH cũ chỉ lọc theo meta.diff, nên thêm một RPC chỉ-đọc
-- lọc theo mode, cùng quy tắc với get_weekly_leaderboard: chỉ điểm hợp lệ (ok/approved), tuần Thứ Hai 00:00 giờ VN.
-- p_period: 'week' (tuần p_week_offset, 0 = tuần này) hoặc 'all'.
create or replace function public.get_leaderboard_by_mode(
  p_game_id text,
  p_mode text,
  p_period text default 'week',
  p_week_offset integer default 0,
  p_limit integer default 20
) returns table (
  rank bigint, user_id uuid, display_name text, avatar_id text, value bigint, wins bigint
)
language sql stable security definer set search_path = public as $$
  with w as (
    select public.season_week_start(least(greatest(coalesce(p_week_offset, 0), 0), 52)) as ws
  ), agg as (
    select s.user_id, max(s.score) as value, count(*) filter (where s.is_win) as wins
      from public.game_scores s, w
     where s.game_id = p_game_id
       and s.mode = left(coalesce(p_mode, ''), 32)
       and s.review_status in ('ok', 'approved')
       and (p_period = 'all' or (s.created_at >= w.ws and s.created_at < w.ws + interval '7 days'))
     group by s.user_id
  )
  select rank() over (order by a.value desc), a.user_id, p.display_name, p.avatar_id, a.value::bigint, a.wins
    from agg a
    join public.profiles p on p.id = a.user_id
   where a.value > 0
   order by a.value desc, a.user_id
   limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;
revoke all on function public.get_leaderboard_by_mode(text, text, text, integer, integer) from public;
grant execute on function public.get_leaderboard_by_mode(text, text, text, integer, integer) to anon, authenticated;
