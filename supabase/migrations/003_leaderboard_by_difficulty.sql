-- Public leaderboard RPC with optional difficulty filtering from validated score metadata.
-- Keeps score/profile tables protected by RLS; callers only receive the same public
-- aggregate fields as get_leaderboard, never raw score metadata.
create or replace function public.get_leaderboard_by_difficulty(
  p_game_id text default 'all',
  p_period text default 'week',
  p_diff text default null,
  p_limit integer default 20
) returns table (
  rank bigint, user_id uuid, display_name text, avatar_id text, value bigint, wins bigint
)
language sql stable security definer set search_path = public as $$
  with agg as (
    select s.user_id,
           case when p_game_id = 'all' then sum(s.xp_gained) else max(s.score) end as value,
           count(*) filter (where s.is_win) as wins
      from public.game_scores s
     where (p_game_id = 'all' or s.game_id = p_game_id)
       and (p_diff is null or s.meta->>'diff' = p_diff)
       and (p_period = 'all' or s.created_at >= date_trunc('week', now()))
     group by s.user_id
  )
  select rank() over (order by a.value desc), a.user_id,
         p.display_name, p.avatar_id, a.value::bigint, a.wins
    from agg a
    join public.profiles p on p.id = a.user_id
   order by a.value desc, a.user_id
   limit least(greatest(p_limit, 1), 100)
$$;

revoke all on function public.get_leaderboard_by_difficulty(text, text, text, integer) from public;
grant execute on function public.get_leaderboard_by_difficulty(text, text, text, integer) to anon, authenticated;
