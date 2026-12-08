-- 010_game_sessions.sql — Phiên chơi do máy chủ cấp (U.3.2) + giới hạn tần suất theo người dùng (U.3.4)
-- Chạy SAU 001..009. Chạy lại nhiều lần an toàn.
--
-- Luồng:
--   1. Người chơi đã đăng nhập bắt đầu ván → client gọi start_game_session(p_game, p_mode) → nhận { token, seed, expires_at }.
--   2. Hết ván → submit_game_score(..., p_session := token [, p_log := nhật ký thao tác rút gọn]).
--      Server kiểm tra: token đúng chủ, đúng game (và đúng mode nếu lúc tạo có mode), chưa dùng, chưa hết hạn,
--      thời gian thực từ lúc cấp token đủ dài so với điểm (game_limits.max_score_per_sec, min_session_sec).
--      Mỗi token chỉ ghi được 1 lần.
--   3. Triển khai cuốn chiếu: mặc định token KHÔNG bắt buộc (bản client cũ vẫn ghi điểm được), nhưng có token thì
--      luôn bị kiểm tra. Khi mọi client đã gửi token, bật bắt buộc:
--        update public.server_settings set value = 'true'::jsonb where key = 'require_game_session';
--   Khách (chưa đăng nhập) không gọi RPC nào — vẫn chơi offline hoàn toàn.

-- ───────────── Cài đặt phía máy chủ (client không đọc/ghi được) ─────────────
create table if not exists public.server_settings (
  key        text primary key check (char_length(key) <= 64),
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.server_settings enable row level security;
revoke all on public.server_settings from anon, authenticated;

insert into public.server_settings (key, value) values
  ('require_game_session', 'false'::jsonb),
  ('session_ttl_minutes', '120'::jsonb)
on conflict (key) do nothing;

create or replace function public._setting_bool(p_key text, p_default boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select case jsonb_typeof(value) when 'boolean' then (value #>> '{}')::boolean end
                     from public.server_settings where key = p_key), p_default)
$$;
revoke all on function public._setting_bool(text, boolean) from public, anon, authenticated;

create or replace function public._setting_int(p_key text, p_default integer) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce((select case jsonb_typeof(value) when 'number' then (value #>> '{}')::numeric::integer end
                     from public.server_settings where key = p_key), p_default)
$$;
revoke all on function public._setting_int(text, integer) from public, anon, authenticated;

-- ───────────── Giới hạn tốc độ ghi điểm theo game ─────────────
-- max_score_per_sec: điểm tối đa có thể kiếm được mỗi giây chơi thật (rộng tay, chỉ để chặn điểm "tức thì").
-- min_session_sec : ván có điểm > 0 phải kéo dài ít nhất chừng này giây (tính từ lúc cấp token).
alter table public.game_limits add column if not exists max_score_per_sec numeric not null default 50;
alter table public.game_limits add column if not exists min_session_sec integer not null default 3;
alter table public.game_limits add column if not exists seeded boolean not null default false;

update public.game_limits set max_score_per_sec = v.rate, min_session_sec = v.min_sec, seeded = v.seeded
from (values
  ('ghepthe',      40::numeric, 8, true),   -- màn 7 tối đa 4.830 điểm → ít nhất ~2 phút
  ('tienganh1v1',  40,          10, false),
  ('caro1v1',      10,          8, false),
  ('hoctoan',     100,          5, true),   -- Chạy 60 giây tối đa ~5.000 điểm
  ('ransanmoi',    30,          10, false),
  ('noitu',         4,          8, false),
  ('chemtraicay',  40,          5, true)
) as v(game_id, rate, min_sec, seeded)
where public.game_limits.game_id = v.game_id;

-- ───────────── Bảng phiên chơi ─────────────
create table if not exists public.game_sessions (
  id          uuid primary key default gen_random_uuid(),   -- chính là token (ngẫu nhiên 122 bit)
  user_id     uuid not null references public.profiles(id) on delete cascade,
  game_id     text not null references public.game_limits(game_id),
  mode        text check (mode is null or char_length(mode) <= 32),
  seed        bigint not null,
  started_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz,
  score_id    bigint
);
create index if not exists game_sessions_user_time on public.game_sessions (user_id, started_at desc);
create index if not exists game_sessions_expires on public.game_sessions (expires_at);
alter table public.game_sessions enable row level security;
revoke all on public.game_sessions from anon, authenticated;
-- Không có policy: client chỉ thao tác qua RPC.

alter table public.game_scores add column if not exists session_id uuid;
alter table public.game_scores add column if not exists seed bigint;
-- Nhật ký thao tác rút gọn (chỉ game có seed: ghepthe, hoctoan, chemtraicay) để Edge Function chấm lại mẫu ngẫu nhiên.
-- Xem supabase/functions/rescore-replay/index.ts (TODO, chưa deploy).
alter table public.game_scores add column if not exists action_log jsonb;
alter table public.game_scores add column if not exists replay_status text;
do $$ begin
  alter table public.game_scores add constraint game_scores_replay_status_chk
    check (replay_status is null or replay_status in ('pending', 'ok', 'mismatch', 'skipped'));
exception when duplicate_object then null; end $$;
create index if not exists game_scores_replay_pending on public.game_scores (created_at) where replay_status = 'pending';

-- ───────────── Giới hạn tần suất theo người dùng (U.3.4) ─────────────
-- 002 đã có: 1 lần ghi điểm / 5 giây / game và trần 1.000 XP/ngày. Bổ sung trần theo giờ cho mọi RPC ghi.
create table if not exists public.rpc_rate (
  user_id      uuid not null,
  bucket       text not null,
  window_start timestamptz not null,
  n            integer not null default 0,
  primary key (user_id, bucket, window_start)
);
alter table public.rpc_rate enable row level security;
revoke all on public.rpc_rate from anon, authenticated;

-- true nếu còn được gọi (tối đa p_max lần trong mỗi cửa sổ giờ).
create or replace function public._rate_take(p_user uuid, p_bucket text, p_max integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare cur integer;
begin
  insert into public.rpc_rate (user_id, bucket, window_start, n) values (p_user, p_bucket, date_trunc('hour', now()), 1)
  on conflict (user_id, bucket, window_start) do update set n = public.rpc_rate.n + 1
  returning n into cur;
  if random() < 0.01 then delete from public.rpc_rate where window_start < now() - interval '1 day'; end if;
  return cur <= p_max;
end $$;
revoke all on function public._rate_take(uuid, text, integer) from public, anon, authenticated;

insert into public.server_settings (key, value) values
  ('rate_score_per_hour', '120'::jsonb),
  ('rate_achievement_per_hour', '300'::jsonb),
  ('rate_session_per_hour', '240'::jsonb)
on conflict (key) do nothing;

-- ───────────── RPC: bắt đầu phiên chơi ─────────────
create or replace function public.start_game_session(p_game text, p_mode text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_mode text := nullif(left(coalesce(p_mode, ''), 32), '');
  s public.game_sessions;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not exists (select 1 from public.game_limits where game_id = p_game) then raise exception 'unknown_game'; end if;
  if not public._rate_take(uid, 'session', public._setting_int('rate_session_per_hour', 240)) then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  insert into public.game_sessions (user_id, game_id, mode, seed, expires_at)
  values (uid, p_game, v_mode, floor(random() * 2147483647)::bigint,
          now() + make_interval(mins => greatest(5, public._setting_int('session_ttl_minutes', 120))))
  returning * into s;

  -- Dọn phiên cũ thỉnh thoảng (≈2% số lần gọi)
  if random() < 0.02 then delete from public.game_sessions where expires_at < now() - interval '2 days'; end if;

  return jsonb_build_object('token', s.id, 'seed', s.seed, 'expires_at', s.expires_at, 'started_at', s.started_at);
end $$;
revoke all on function public.start_game_session(text, text) from public, anon;
grant execute on function public.start_game_session(text, text) to authenticated;

-- ───────────── RPC: ghi điểm (mở rộng 002, tương thích ngược) ─────────────
-- Thêm 2 tham số tùy chọn p_session, p_log. Client cũ gọi 6 tham số vẫn chạy (PostgREST dùng giá trị mặc định).
-- Phải xóa bản 6 tham số để PostgREST không gặp 2 hàm trùng khớp.
drop function if exists public.submit_game_score(text, text, integer, boolean, integer, jsonb);

create or replace function public.submit_game_score(
  p_game_id text, p_mode text, p_score integer, p_is_win boolean,
  p_duration_sec integer default 0, p_meta jsonb default '{}'::jsonb,
  p_session uuid default null, p_log jsonb default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lim public.game_limits;
  sess public.game_sessions;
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
  v_elapsed numeric;
  v_need numeric;
  v_log jsonb;
  v_score_id bigint;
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

  -- Phiên chơi (U.3.2)
  if p_session is null then
    if public._setting_bool('require_game_session', false) then
      raise exception 'session_required' using errcode = '28000';
    end if;
  else
    select * into sess from public.game_sessions where id = p_session for update;
    if not found or sess.user_id <> uid or sess.game_id <> p_game_id
       or (sess.mode is not null and sess.mode <> v_mode) then
      raise exception 'invalid_session' using errcode = '22023';
    end if;
    if sess.used_at is not null then raise exception 'session_used' using errcode = '22023'; end if;
    if sess.expires_at < now() then raise exception 'session_expired' using errcode = '22023'; end if;
    v_elapsed := extract(epoch from (now() - sess.started_at));
    if p_score > 0 then
      v_need := greatest(lim.min_session_sec, p_score / nullif(lim.max_score_per_sec, 0));
      -- 2 giây dung sai cho độ trễ mạng
      if v_elapsed + 2 < v_need then raise exception 'too_fast' using errcode = '22023'; end if;
    end if;
    -- Thời lượng client báo không được dài hơn thời gian thật
    if p_duration_sec > v_elapsed + 5 then p_duration_sec := floor(v_elapsed)::integer; end if;
  end if;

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

  -- Rate limit: tối đa 1 lần / 5 giây / game (002) + trần theo giờ cho mọi game (U.3.4)
  if exists (select 1 from public.game_scores
             where user_id = uid and game_id = p_game_id and created_at > now() - interval '5 seconds') then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  if not public._rate_take(uid, 'score', public._setting_int('rate_score_per_hour', 120)) then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  -- Nhật ký thao tác: chỉ nhận với game có seed + có phiên, mảng JSON, tối đa ~16 KB
  if p_log is not null and sess.id is not null and lim.seeded
     and jsonb_typeof(p_log) = 'array' and pg_column_size(p_log) <= 16384 then
    v_log := p_log;
  end if;

  gain := 10 + case when v_win then 20 else 0 end + least(p_score / 10, 100);

  -- Trần XP mỗi ngày: quá 1000 XP/ngày thì không cộng thêm (điểm vẫn được ghi)
  select coalesce(sum(xp_gained), 0) into today_xp from public.game_scores
   where user_id = uid and created_at >= date_trunc('day', now());
  if today_xp >= 1000 then gain := 0; end if;

  insert into public.game_scores (user_id, game_id, mode, score, is_win, duration_sec, xp_gained, meta,
                                  session_id, seed, action_log, replay_status)
  values (uid, p_game_id, v_mode, p_score, v_win, p_duration_sec, gain, v_meta,
          sess.id, sess.seed, v_log, case when v_log is not null then 'pending' end)
  returning id into v_score_id;

  if sess.id is not null then
    update public.game_sessions set used_at = now(), score_id = v_score_id where id = sess.id;
  end if;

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
                            'new_best', new_best, 'unlocked', to_jsonb(unlocked),
                            'score_id', v_score_id, 'verified', sess.id is not null);
end $$;

revoke all on function public.submit_game_score(text, text, integer, boolean, integer, jsonb, uuid, jsonb) from public, anon;
grant execute on function public.submit_game_score(text, text, integer, boolean, integer, jsonb, uuid, jsonb) to authenticated;

-- ───────────── RPC: báo tiến độ chiến tích (001 + trần theo giờ) ─────────────
create or replace function public.report_achievement(p_key text, p_value integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); a public.achievements; u boolean;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into a from public.achievements where id = p_key and kind = 'metric';
  if not found then raise exception 'unknown_achievement'; end if;
  if p_value is null or p_value < 0 or p_value > a.target * 3 then raise exception 'value_out_of_range'; end if;
  if not public._rate_take(uid, 'achievement', public._setting_int('rate_achievement_per_hour', 300)) then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  u := public._set_progress(uid, p_key, p_value);
  return jsonb_build_object('key', p_key, 'unlocked', u);
end $$;
grant execute on function public.report_achievement(text, integer) to authenticated;
