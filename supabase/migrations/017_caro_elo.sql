-- MiniGame Hub 3D - 6D.5 + K.8: Elo cho Caro online, chỉ tính từ trận đã được HAI phía xác nhận (014).
-- Chạy sau 014. Elo cập nhật ngay trong SQL bằng trigger trên public.online_matches (bảng chỉ được ghi bởi
-- report_online_match khi hai báo cáo khớp), tuyệt đối không nhận con số Elo từ client.
--   - Hệ số K = 40 cho 10 trận đầu của người chơi, 32 sau đó. Điểm gốc 1200, sàn 100.
--   - Cùng một cặp người chơi: chỉ 5 trận đầu trong 24 giờ được tính Elo (chống đổi điểm qua lại).
--   - host = guest (hai tab cùng tài khoản) không bao giờ được tính (bảng online_matches đã cấm, trigger kiểm lại).
--   - Giới hạn còn lại: một người dùng hai tài khoản khác nhau vẫn tự đấu với mình được (tối đa 5 trận/ngày/cặp).

create table if not exists public.elo_ratings (
  user_id    uuid not null references auth.users(id) on delete cascade,
  game_id    text not null references public.game_limits(game_id),
  rating     integer not null default 1200 check (rating >= 100),
  games      integer not null default 0 check (games >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, game_id)
);
create index if not exists elo_ratings_board_idx on public.elo_ratings (game_id, rating desc);

-- Nhật ký từng trận (mỗi trận xác nhận chỉ tính một lần; cũng là cơ sở đếm giới hạn theo cặp).
create table if not exists public.elo_match_log (
  match_id    text primary key references public.online_matches(match_id) on delete cascade,
  game_id     text not null,
  host_user   uuid not null,
  guest_user  uuid not null,
  counted     boolean not null,
  host_delta  integer not null default 0,
  guest_delta integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists elo_match_log_pair_idx on public.elo_match_log (game_id, host_user, guest_user, created_at desc);

alter table public.elo_ratings enable row level security;
alter table public.elo_match_log enable row level security;
revoke all on public.elo_ratings, public.elo_match_log from anon, authenticated;
grant select on public.elo_ratings to anon, authenticated;
drop policy if exists elo_ratings_public_read on public.elo_ratings;
create policy elo_ratings_public_read on public.elo_ratings for select to anon, authenticated using (true);
-- elo_match_log: không có policy => client không đọc/ghi được.

create or replace function public.apply_online_match_elo() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_cap constant integer := 5;
  a_id uuid; b_id uuid;           -- a = người có id nhỏ hơn (thứ tự khóa cố định, tránh deadlock)
  ra public.elo_ratings; rb public.elo_ratings;
  prior integer;
  sa numeric; ea numeric;
  ka integer; kb integer;
  da integer; db integer;
begin
  if new.game_id <> 'caro1v1' or new.host_user = new.guest_user then return new; end if;

  -- Số trận đã TÍNH giữa hai người này (hai chiều) trong 24 giờ trước trận này
  select count(*) into prior from public.elo_match_log l
   where l.game_id = new.game_id and l.counted
     and ((l.host_user = new.host_user and l.guest_user = new.guest_user)
       or (l.host_user = new.guest_user and l.guest_user = new.host_user))
     and l.created_at > new.confirmed_at - interval '24 hours';
  if prior >= c_cap then
    insert into public.elo_match_log (match_id, game_id, host_user, guest_user, counted)
    values (new.match_id, new.game_id, new.host_user, new.guest_user, false) on conflict do nothing;
    return new;
  end if;

  a_id := least(new.host_user, new.guest_user);
  b_id := greatest(new.host_user, new.guest_user);
  insert into public.elo_ratings (user_id, game_id) values (a_id, new.game_id), (b_id, new.game_id)
  on conflict do nothing;
  select * into ra from public.elo_ratings where user_id = a_id and game_id = new.game_id for update;
  select * into rb from public.elo_ratings where user_id = b_id and game_id = new.game_id for update;

  -- sa = kết quả của a (1 thắng, 0.5 hòa, 0 thua)
  sa := case when new.is_draw then 0.5 when new.winner_user = a_id then 1 else 0 end;
  ea := 1 / (1 + power(10, (rb.rating - ra.rating)::numeric / 400));
  ka := case when ra.games < 10 then 40 else 32 end;
  kb := case when rb.games < 10 then 40 else 32 end;
  da := round(ka * (sa - ea))::integer;
  db := round(kb * (ea - sa))::integer;

  update public.elo_ratings set rating = greatest(100, rating + da), games = games + 1, updated_at = now()
   where user_id = a_id and game_id = new.game_id;
  update public.elo_ratings set rating = greatest(100, rating + db), games = games + 1, updated_at = now()
   where user_id = b_id and game_id = new.game_id;

  insert into public.elo_match_log (match_id, game_id, host_user, guest_user, counted, host_delta, guest_delta)
  values (new.match_id, new.game_id, new.host_user, new.guest_user, true,
          case when new.host_user = a_id then da else db end,
          case when new.guest_user = a_id then da else db end)
  on conflict do nothing;
  return new;
end $$;
revoke all on function public.apply_online_match_elo() from public, anon, authenticated;

drop trigger if exists online_matches_elo on public.online_matches;
create trigger online_matches_elo after insert on public.online_matches
  for each row execute function public.apply_online_match_elo();

create or replace function public.get_elo_leaderboard(p_game text default 'caro1v1', p_limit integer default 20)
returns table (rank bigint, user_id uuid, display_name text, avatar_id text, rating integer, games integer)
language sql stable security definer set search_path = public as $$
  select rank() over (order by r.rating desc, r.games desc), r.user_id,
         coalesce(p.display_name, 'Người Chơi'), coalesce(p.avatar_id, '🧑‍🚀'), r.rating, r.games
    from public.elo_ratings r
    left join public.profiles p on p.id = r.user_id
   where r.game_id = coalesce(p_game, 'caro1v1') and r.games > 0
   order by 1, p.display_name
   limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;
revoke all on function public.get_elo_leaderboard(text, integer) from public;
grant execute on function public.get_elo_leaderboard(text, integer) to anon, authenticated;
