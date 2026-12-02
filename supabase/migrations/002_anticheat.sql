-- MiniGame Hub 3D - Phase 6A: chống gian lận điểm (chạy SAU 001_init.sql)
-- - Trần điểm theo từng mode (khớp công thức điểm đã chốt trong từng game)
-- - Chỉ chấp nhận meta.diff hợp lệ; thắng do bỏ cuộc hoặc quá nhanh không tính thắng
-- - Trần XP mỗi ngày để hạn chế farm
-- Lưu ý: điểm vẫn do client báo; đây là lớp giới hạn, không phải xác thực tuyệt đối.

alter table public.game_scores add column if not exists meta jsonb not null default '{}'::jsonb;

alter table public.game_limits add column if not exists min_win_duration integer not null default 3;

-- Trần tổng theo game (bằng trần lớn nhất của các mode bên dưới)
update public.game_limits set max_score = v.max_score, min_win_duration = v.min_win
from (values
  ('ghepthe',     4830, 8),
  ('tienganh1v1', 1600, 20),
  ('caro1v1',      100, 10),
  ('hoctoan',     1200, 10),
  ('ransanmoi',   1200, 15),
  ('noitu',        120, 8),
  ('chemtraicay', 1500, 0)
) as v(game_id, max_score, min_win)
where public.game_limits.game_id = v.game_id;

create table if not exists public.game_mode_limits (
  game_id   text not null references public.game_limits(game_id),
  mode      text not null,
  max_score integer not null check (max_score >= 0),
  primary key (game_id, mode)
);
alter table public.game_mode_limits enable row level security;
create policy "game_mode_limits: ai cung doc" on public.game_mode_limits for select using (true);
revoke all on public.game_mode_limits from anon, authenticated;
grant select on public.game_mode_limits to anon, authenticated;

insert into public.game_mode_limits (game_id, mode, max_score) values
  ('ghepthe', 'level1', 870),  ('ghepthe', 'level2', 1530), ('ghepthe', 'level3', 2190),
  ('ghepthe', 'level4', 2850), ('ghepthe', 'level5', 3510), ('ghepthe', 'level6', 4170),
  ('ghepthe', 'level7', 4830),
  ('tienganh1v1', 'vs_bot', 1600),
  ('caro1v1', 'vs_bot', 100), ('caro1v1', 'online_p2p', 100),
  ('hoctoan', 'zen', 300), ('hoctoan', 'ai', 300), ('hoctoan', 'speed', 1200),
  ('ransanmoi', 'vs_bot', 1200), ('ransanmoi', 'online_p2p', 900),
  ('noitu', 'vs_bot', 120), ('noitu', 'online', 90),
  ('chemtraicay', 'classic', 1500), ('chemtraicay', 'timed', 600)
on conflict (game_id, mode) do update set max_score = excluded.max_score;

create or replace function public.submit_game_score(
  p_game_id text, p_mode text, p_score integer, p_is_win boolean,
  p_duration_sec integer default 0, p_meta jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lim public.game_limits;
  mode_cap integer;
  prev_best integer;
  new_best boolean;
  gain integer;
  today_xp integer;
  new_xp integer;
  unlocked text[] := '{}';
  wins integer;
  a record;
  v_mode text := left(coalesce(p_mode, 'default'), 32);
  v_diff text;
  v_meta jsonb;
  v_win boolean := coalesce(p_is_win, false);
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  select * into lim from public.game_limits where game_id = p_game_id;
  if not found then raise exception 'unknown_game'; end if;

  -- Trần theo mode (nếu mode chưa khai báo thì dùng trần của game)
  select max_score into mode_cap from public.game_mode_limits where game_id = p_game_id and mode = v_mode;
  if p_score is null or p_score < 0 or p_score > coalesce(mode_cap, lim.max_score) then
    raise exception 'score_out_of_range';
  end if;
  if p_duration_sec is null or p_duration_sec < 0 or p_duration_sec > lim.max_duration then p_duration_sec := 0; end if;

  -- Chỉ giữ các khóa meta đã biết
  v_diff := coalesce(p_meta->>'diff', '');
  if v_diff not in ('', 'easy', 'medium', 'hard') then v_diff := ''; end if;
  v_meta := jsonb_build_object(
    'diff', v_diff,
    'usedUndo', coalesce((p_meta->>'usedUndo')::boolean, false),
    'usedHint', coalesce((p_meta->>'usedHint')::boolean, false),
    'byForfeit', coalesce((p_meta->>'byForfeit')::boolean, false)
  );

  -- Thắng do bỏ cuộc, hoặc ván kết thúc nhanh bất thường => không tính thắng
  if (v_meta->>'byForfeit')::boolean then v_win := false; end if;
  if v_win and p_duration_sec > 0 and p_duration_sec < lim.min_win_duration then v_win := false; end if;

  -- Rate limit: tối đa 1 lần / 5 giây / game
  if exists (select 1 from public.game_scores
             where user_id = uid and game_id = p_game_id and created_at > now() - interval '5 seconds') then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  gain := 10 + case when v_win then 20 else 0 end + least(p_score / 10, 100);

  -- Trần XP mỗi ngày: quá 1000 XP/ngày thì không cộng thêm (điểm vẫn được ghi)
  select coalesce(sum(xp_gained), 0) into today_xp from public.game_scores
   where user_id = uid and created_at >= date_trunc('day', now());
  if today_xp >= 1000 then gain := 0; end if;

  insert into public.game_scores (user_id, game_id, mode, score, is_win, duration_sec, xp_gained, meta)
  values (uid, p_game_id, v_mode, p_score, v_win, p_duration_sec, gain, v_meta);

  select best_score into prev_best from public.user_game_stats where user_id = uid and game_id = p_game_id;
  new_best := p_score > coalesce(prev_best, 0);

  insert into public.user_game_stats (user_id, game_id, best_score, total_wins, total_plays)
  values (uid, p_game_id, p_score, case when v_win then 1 else 0 end, 1)
  on conflict (user_id, game_id) do update
    set best_score = greatest(public.user_game_stats.best_score, excluded.best_score),
        total_wins = public.user_game_stats.total_wins + excluded.total_wins,
        total_plays = public.user_game_stats.total_plays + 1,
        updated_at = now();

  update public.profiles
     set xp = xp + gain, level = public.level_from_xp(xp + gain),
         coins = coins + case when gain = 0 then 0 when v_win then 5 else 1 end, updated_at = now()
   where id = uid returning xp into new_xp;

  if public._set_progress(uid, 'first_play', 1) then unlocked := unlocked || 'first_play'::text; end if;
  for a in select id from public.achievements where kind = 'wins' and game_id = p_game_id loop
    select total_wins into wins from public.user_game_stats where user_id = uid and game_id = p_game_id;
    if public._set_progress(uid, a.id, wins) then unlocked := unlocked || a.id; end if;
  end loop;

  return jsonb_build_object('xp_gained', gain, 'xp', new_xp, 'level', public.level_from_xp(new_xp),
                            'best_score', greatest(p_score, coalesce(prev_best, 0)),
                            'new_best', new_best, 'unlocked', to_jsonb(unlocked));
end $$;

grant execute on function public.submit_game_score(text, text, integer, boolean, integer, jsonb) to authenticated;
