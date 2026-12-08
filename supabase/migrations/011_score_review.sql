-- 011_score_review.sql — Phát hiện điểm bất thường (U.5.6). Chạy SAU 010. Chạy lại nhiều lần an toàn.
--
-- Mỗi điểm mới được so với phân bố điểm gần đây của cùng game + mode (z-score).
-- Điểm có z > ngưỡng KHÔNG bị chặn: vẫn ghi, người chơi vẫn thấy trong hồ sơ của mình, nhưng bị ẩn khỏi
-- bảng xếp hạng công khai cho tới khi admin duyệt (tab "🚩 Điểm cần duyệt" ở /admin).
-- Ngưỡng chỉnh trong public.server_settings:
--   anomaly_z (mặc định 3.5), anomaly_min_samples (30), anomaly_window_days (30)

alter table public.game_scores add column if not exists review_status text not null default 'ok';
do $$ begin
  alter table public.game_scores add constraint game_scores_review_status_chk
    check (review_status in ('ok', 'pending', 'approved', 'rejected'));
exception when duplicate_object then null; end $$;
alter table public.game_scores add column if not exists review_reason text;
alter table public.game_scores add column if not exists review_z numeric;
alter table public.game_scores add column if not exists reviewed_at timestamptz;
alter table public.game_scores add column if not exists reviewed_by uuid;
create index if not exists game_scores_review_pending on public.game_scores (created_at desc) where review_status = 'pending';
create index if not exists game_scores_game_mode_time on public.game_scores (game_id, mode, created_at desc);

insert into public.server_settings (key, value) values
  ('anomaly_z', '3.5'::jsonb),
  ('anomaly_min_samples', '30'::jsonb),
  ('anomaly_window_days', '30'::jsonb)
on conflict (key) do nothing;

create or replace function public._setting_num(p_key text, p_default numeric) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select case jsonb_typeof(value) when 'number' then (value #>> '{}')::numeric end
                     from public.server_settings where key = p_key), p_default)
$$;
revoke all on function public._setting_num(text, numeric) from public, anon, authenticated;

-- ───────────── Trigger: chấm z-score khi ghi điểm ─────────────
create or replace function public._score_anomaly_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_n integer;
  v_mean numeric;
  v_sd numeric;
  v_z numeric;
  v_thr numeric := public._setting_num('anomaly_z', 3.5);
  v_min integer := public._setting_int('anomaly_min_samples', 30);
  v_days integer := public._setting_int('anomaly_window_days', 30);
begin
  if new.score <= 0 then return new; end if;
  -- 500 điểm gần nhất (đã hợp lệ) của cùng game + mode trong cửa sổ thời gian, không tính chính người này
  select count(*), avg(score), stddev_samp(score) into v_n, v_mean, v_sd
    from (select score from public.game_scores
           where game_id = new.game_id and mode = new.mode
             and review_status in ('ok', 'approved')
             and user_id <> new.user_id
             and created_at > now() - make_interval(days => greatest(v_days, 1))
           order by created_at desc
           limit 500) t;
  if v_n < greatest(v_min, 2) then return new; end if;
  if v_sd is null or v_sd = 0 then
    v_z := case when new.score > v_mean then 99 else 0 end;   -- mọi người cùng điểm mà người này vượt hẳn
  else
    v_z := (new.score - v_mean) / v_sd;
  end if;
  if v_z > v_thr then
    new.review_status := 'pending';
    new.review_z := round(v_z, 2);
    new.review_reason := format('z=%s (TB %s, ĐLC %s, n=%s)', round(v_z, 2), round(v_mean, 1), round(coalesce(v_sd, 0), 1), v_n);
  end if;
  return new;
end $$;
revoke all on function public._score_anomaly_check() from public, anon, authenticated;

drop trigger if exists game_scores_anomaly on public.game_scores;
create trigger game_scores_anomaly before insert on public.game_scores
  for each row execute function public._score_anomaly_check();

-- ───────────── Bảng xếp hạng công khai: bỏ điểm chờ duyệt / bị từ chối ─────────────
create or replace function public.get_leaderboard(
  p_game_id text default 'all', p_period text default 'week', p_limit integer default 20
) returns table (rank bigint, user_id uuid, display_name text, avatar_id text, value bigint, wins bigint)
language sql stable security definer set search_path = public as $$
  with agg as (
    select s.user_id,
           case when p_game_id = 'all' then sum(s.xp_gained) else max(s.score) end as value,
           count(*) filter (where s.is_win) as wins
      from public.game_scores s
     where (p_game_id = 'all' or s.game_id = p_game_id)
       and s.review_status in ('ok', 'approved')
       and (p_period = 'all' or s.created_at >= date_trunc('week', now()))
     group by s.user_id)
  select rank() over (order by a.value desc), a.user_id, p.display_name, p.avatar_id, a.value::bigint, a.wins
    from agg a join public.profiles p on p.id = a.user_id
   order by a.value desc, a.user_id
   limit least(greatest(p_limit, 1), 100)
$$;
grant execute on function public.get_leaderboard(text, text, integer) to anon, authenticated;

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
       and s.review_status in ('ok', 'approved')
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

-- ───────────── Admin: danh sách điểm cần duyệt ─────────────
create or replace function public.admin_list_flagged_scores(p_status text default 'pending', p_limit integer default 50)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not coalesce(public.is_admin(), false) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('pending', 'approved', 'rejected') then p_status := 'pending'; end if;
  return jsonb_build_object(
    'pending_total', (select count(*) from public.game_scores where review_status = 'pending'),
    'items', coalesce((
      select jsonb_agg(row_to_json(t)) from (
        select s.id, s.user_id, p.display_name, s.game_id, s.mode, s.score, s.is_win, s.duration_sec,
               s.review_z as z, s.review_reason as reason, s.review_status as status,
               s.session_id is not null as verified, s.replay_status, s.created_at, s.reviewed_at,
               (select count(*) from public.game_scores x where x.user_id = s.user_id and x.review_status = 'rejected') as user_rejected,
               (select max(x.score) from public.game_scores x
                 where x.user_id = s.user_id and x.game_id = s.game_id and x.id <> s.id
                   and x.review_status in ('ok', 'approved')) as user_prev_best
          from public.game_scores s
          left join public.profiles p on p.id = s.user_id
         where s.review_status = p_status
         order by case when p_status = 'pending' then s.created_at end asc,
                  s.reviewed_at desc nulls last, s.created_at desc
         limit least(greatest(coalesce(p_limit, 50), 1), 200)
      ) t), '[]'::jsonb)
  );
end $$;
revoke all on function public.admin_list_flagged_scores(text, integer) from public, anon;
grant execute on function public.admin_list_flagged_scores(text, integer) to authenticated;

-- ───────────── Admin: duyệt / từ chối ─────────────
-- Từ chối: điểm không lên BXH, trừ lại XP ván đó, tính lại kỷ lục của người chơi ở game đó.
create or replace function public.admin_review_score(p_score_id bigint, p_approve boolean, p_note text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s public.game_scores;
  v_status text := case when p_approve then 'approved' else 'rejected' end;
  v_best integer;
begin
  if not coalesce(public.is_admin(), false) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into s from public.game_scores where id = p_score_id for update;
  if not found then raise exception 'not_found'; end if;
  if s.review_status = v_status then return jsonb_build_object('id', s.id, 'status', v_status, 'changed', false); end if;

  update public.game_scores
     set review_status = v_status, reviewed_at = now(), reviewed_by = auth.uid(),
         review_reason = case when nullif(trim(coalesce(p_note, '')), '') is null then review_reason
                              else left(coalesce(review_reason || ' | ', '') || trim(p_note), 300) end
   where id = s.id;

  if v_status = 'rejected' and s.review_status <> 'rejected' then
    update public.profiles
       set xp = greatest(0, xp - s.xp_gained), level = public.level_from_xp(greatest(0, xp - s.xp_gained)), updated_at = now()
     where id = s.user_id;
  elsif v_status = 'approved' and s.review_status = 'rejected' then
    update public.profiles
       set xp = xp + s.xp_gained, level = public.level_from_xp(xp + s.xp_gained), updated_at = now()
     where id = s.user_id;
  end if;

  select coalesce(max(score), 0) into v_best from public.game_scores
   where user_id = s.user_id and game_id = s.game_id and review_status <> 'rejected';
  update public.user_game_stats set best_score = v_best, updated_at = now()
   where user_id = s.user_id and game_id = s.game_id;

  return jsonb_build_object('id', s.id, 'status', v_status, 'changed', true);
end $$;
revoke all on function public.admin_review_score(bigint, boolean, text) from public, anon;
grant execute on function public.admin_review_score(bigint, boolean, text) to authenticated;
