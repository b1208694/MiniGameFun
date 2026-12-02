-- MiniGame Hub 3D - Phase 3: schema, RLS, RPC
-- Chạy trong Supabase SQL Editor (hoặc `supabase db push`).
-- Client chỉ dùng ANON KEY; mọi ghi điểm đi qua RPC security definer.

create extension if not exists pgcrypto;

-- ───────────── Bảng ─────────────
create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  username        text unique,
  display_name    text not null default 'Người Chơi',
  avatar_id       text not null default '🧑‍🚀',
  xp              integer not null default 0 check (xp >= 0),
  level           integer not null default 1 check (level >= 1),
  coins           integer not null default 0 check (coins >= 0),
  guest_imported  boolean not null default false,
  updated_at      timestamptz not null default now(),
  constraint display_name_len check (char_length(display_name) between 1 and 24)
);

create table if not exists public.game_limits (
  game_id        text primary key,
  max_score      integer not null,
  max_duration   integer not null default 3600
);

insert into public.game_limits (game_id, max_score) values
  ('ghepthe', 1000), ('tienganh1v1', 5000), ('caro1v1', 200), ('hoctoan', 5000),
  ('ransanmoi', 5000), ('noitu', 1000), ('chemtraicay', 5000)
on conflict (game_id) do nothing;

create table if not exists public.game_scores (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  game_id       text not null references public.game_limits(game_id),
  mode          text not null default 'default' check (char_length(mode) <= 32),
  score         integer not null check (score >= 0),
  is_win        boolean not null default false,
  duration_sec  integer not null default 0 check (duration_sec >= 0),
  xp_gained     integer not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists game_scores_user_game_idx on public.game_scores (user_id, game_id, created_at desc);
create index if not exists game_scores_game_time_idx on public.game_scores (game_id, created_at desc, score desc);

create table if not exists public.user_game_stats (
  user_id      uuid not null references public.profiles(id) on delete cascade,
  game_id      text not null references public.game_limits(game_id),
  best_score   integer not null default 0,
  total_wins   integer not null default 0,
  total_plays  integer not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (user_id, game_id)
);

create table if not exists public.achievements (
  id        text primary key,
  game_id   text references public.game_limits(game_id),
  kind      text not null check (kind in ('plays', 'wins', 'metric')),
  target    integer not null check (target > 0),
  title     text not null
);

insert into public.achievements (id, game_id, kind, target, title) values
  ('first_play',  null,          'plays',  1,  'Khởi Động'),
  ('caro_master', 'caro1v1',     'wins',   10, 'Kỳ Thủ Caro'),
  ('word_chain',  'noitu',       'metric', 20, 'Vua Nối Từ'),
  ('sheep_clear', 'ghepthe',     'metric', 2,  'Bậc Thầy Ghép Thẻ'),
  ('fruit_combo', 'chemtraicay', 'metric', 10, 'Kiếm Khách Hoa Quả'),
  ('math_genius', 'hoctoan',     'metric', 30, 'Thần Đồng Toán Học')
on conflict (id) do nothing;

create table if not exists public.user_achievements (
  user_id        uuid not null references public.profiles(id) on delete cascade,
  achievement_id text not null references public.achievements(id),
  progress       integer not null default 0,
  unlocked_at    timestamptz,
  primary key (user_id, achievement_id)
);

-- ───────────── RLS ─────────────
alter table public.profiles          enable row level security;
alter table public.game_limits       enable row level security;
alter table public.game_scores       enable row level security;
alter table public.user_game_stats   enable row level security;
alter table public.achievements      enable row level security;
alter table public.user_achievements enable row level security;

create policy "profiles: doc ho so cua minh" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles: sua ho so cua minh" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "game_scores: doc diem cua minh" on public.game_scores
  for select using (auth.uid() = user_id);
create policy "user_game_stats: doc cua minh" on public.user_game_stats
  for select using (auth.uid() = user_id);
create policy "achievements: ai cung doc" on public.achievements
  for select using (true);
create policy "game_limits: ai cung doc" on public.game_limits
  for select using (true);
create policy "user_achievements: doc cua minh" on public.user_achievements
  for select using (auth.uid() = user_id);

-- Không có policy insert/delete cho client: chỉ RPC (security definer) được ghi.
-- Client chỉ được sửa display_name và avatar_id (không tự sửa xp/level/coins).
revoke all on public.profiles, public.game_scores, public.user_game_stats, public.user_achievements from anon, authenticated;
grant select on public.profiles, public.game_scores, public.user_game_stats, public.user_achievements to authenticated;
grant update (display_name, avatar_id) on public.profiles to authenticated;
grant select on public.achievements, public.game_limits to anon, authenticated;

-- ───────────── Tự tạo hồ sơ khi đăng ký ─────────────
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data->>'display_name', ''),
                  nullif(new.raw_user_meta_data->>'full_name', ''),
                  nullif(split_part(new.email, '@', 1), ''), 'Người Chơi'), 24)
  ) on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────── Hàm nội bộ ─────────────
create or replace function public.level_from_xp(p_xp integer) returns integer
language sql immutable as $$ select 1 + floor(sqrt(greatest(p_xp, 0) / 100.0))::integer $$;

-- Trả về true nếu chiến tích vừa được mở khóa lần đầu.
create or replace function public._set_progress(p_user uuid, p_key text, p_value integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare a public.achievements; was_unlocked timestamptz;
begin
  select * into a from public.achievements where id = p_key;
  if not found then return false; end if;
  select unlocked_at into was_unlocked from public.user_achievements
   where user_id = p_user and achievement_id = p_key;
  insert into public.user_achievements (user_id, achievement_id, progress, unlocked_at)
  values (p_user, p_key, least(greatest(p_value, 0), a.target),
          case when p_value >= a.target then now() end)
  on conflict (user_id, achievement_id) do update
    set progress = greatest(public.user_achievements.progress, excluded.progress),
        unlocked_at = coalesce(public.user_achievements.unlocked_at, excluded.unlocked_at);
  return p_value >= a.target and was_unlocked is null;
end $$;
revoke all on function public._set_progress(uuid, text, integer) from public, anon, authenticated;

-- ───────────── RPC: ghi điểm ─────────────
create or replace function public.submit_game_score(
  p_game_id text, p_mode text, p_score integer, p_is_win boolean,
  p_duration_sec integer default 0, p_meta jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  lim public.game_limits;
  prev_best integer;
  new_best boolean;
  gain integer;
  new_xp integer;
  unlocked text[] := '{}';
  wins integer;
  a record;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;

  select * into lim from public.game_limits where game_id = p_game_id;
  if not found then raise exception 'unknown_game'; end if;
  if p_score is null or p_score < 0 or p_score > lim.max_score then raise exception 'score_out_of_range'; end if;
  if p_duration_sec is null or p_duration_sec < 0 or p_duration_sec > lim.max_duration then p_duration_sec := 0; end if;

  -- Rate limit: tối đa 1 lần / 5 giây / game
  if exists (select 1 from public.game_scores
             where user_id = uid and game_id = p_game_id and created_at > now() - interval '5 seconds') then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  gain := 10 + case when p_is_win then 20 else 0 end + least(p_score / 10, 100);

  insert into public.game_scores (user_id, game_id, mode, score, is_win, duration_sec, xp_gained)
  values (uid, p_game_id, left(coalesce(p_mode, 'default'), 32), p_score, coalesce(p_is_win, false), p_duration_sec, gain);

  select best_score into prev_best from public.user_game_stats where user_id = uid and game_id = p_game_id;
  new_best := p_score > coalesce(prev_best, 0);

  insert into public.user_game_stats (user_id, game_id, best_score, total_wins, total_plays)
  values (uid, p_game_id, p_score, case when p_is_win then 1 else 0 end, 1)
  on conflict (user_id, game_id) do update
    set best_score = greatest(public.user_game_stats.best_score, excluded.best_score),
        total_wins = public.user_game_stats.total_wins + excluded.total_wins,
        total_plays = public.user_game_stats.total_plays + 1,
        updated_at = now();

  update public.profiles
     set xp = xp + gain, level = public.level_from_xp(xp + gain),
         coins = coins + case when p_is_win then 5 else 1 end, updated_at = now()
   where id = uid returning xp into new_xp;

  -- Chiến tích tự động: plays / wins
  if public._set_progress(uid, 'first_play', 1) then unlocked := unlocked || 'first_play'::text; end if;
  for a in select id from public.achievements where kind = 'wins' and game_id = p_game_id loop
    select total_wins into wins from public.user_game_stats where user_id = uid and game_id = p_game_id;
    if public._set_progress(uid, a.id, wins) then unlocked := unlocked || a.id; end if;
  end loop;

  return jsonb_build_object('xp_gained', gain, 'xp', new_xp, 'level', public.level_from_xp(new_xp),
                            'best_score', greatest(p_score, coalesce(prev_best, 0)),
                            'new_best', new_best, 'unlocked', to_jsonb(unlocked));
end $$;

-- ───────────── RPC: báo tiến độ chiến tích dạng metric ─────────────
create or replace function public.report_achievement(p_key text, p_value integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); a public.achievements; u boolean;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select * into a from public.achievements where id = p_key and kind = 'metric';
  if not found then raise exception 'unknown_achievement'; end if;
  if p_value is null or p_value < 0 or p_value > a.target * 3 then raise exception 'value_out_of_range'; end if;
  u := public._set_progress(uid, p_key, p_value);
  return jsonb_build_object('key', p_key, 'unlocked', u);
end $$;

-- ───────────── RPC: bảng xếp hạng ─────────────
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
       and (p_period = 'all' or s.created_at >= date_trunc('week', now()))
     group by s.user_id)
  select rank() over (order by a.value desc), a.user_id, p.display_name, p.avatar_id, a.value::bigint, a.wins
    from agg a join public.profiles p on p.id = a.user_id
   order by a.value desc, a.user_id
   limit least(greatest(p_limit, 1), 100)
$$;

-- ───────────── RPC: nhập tiến độ khách (một lần) ─────────────
create or replace function public.import_guest_progress(p_best jsonb, p_xp integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); done boolean; r record; lim public.game_limits; gain integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select guest_imported into done from public.profiles where id = uid for update;
  if done then return jsonb_build_object('imported', false); end if;

  for r in select key as k, (value #>> '{}')::integer as v
             from jsonb_each(coalesce(p_best, '{}'::jsonb)) loop
    select * into lim from public.game_limits where game_id = r.k;
    if found and r.v > 0 then
      insert into public.user_game_stats (user_id, game_id, best_score)
      values (uid, r.k, least(r.v, lim.max_score))
      on conflict (user_id, game_id) do update
        set best_score = greatest(public.user_game_stats.best_score, excluded.best_score);
    end if;
  end loop;

  gain := least(greatest(coalesce(p_xp, 0), 0), 1000);
  update public.profiles
     set xp = xp + gain, level = public.level_from_xp(xp + gain), guest_imported = true, updated_at = now()
   where id = uid;
  return jsonb_build_object('imported', true, 'xp', gain);
end $$;

grant execute on function public.submit_game_score(text, text, integer, boolean, integer, jsonb) to authenticated;
grant execute on function public.report_achievement(text, integer) to authenticated;
grant execute on function public.import_guest_progress(jsonb, integer) to authenticated;
grant execute on function public.get_leaderboard(text, text, integer) to anon, authenticated;
