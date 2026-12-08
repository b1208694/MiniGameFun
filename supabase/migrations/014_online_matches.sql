-- MiniGame Hub 3D - U.3.3 (xác nhận kết quả trận online, nền cho Elo 6D.5/K.8) + U.6.5 (bạn bè).
-- Chạy sau 001..009 (độc lập với 010..013, 015). Client chỉ dùng ANON KEY + token đăng nhập;
-- mọi ghi dữ liệu đi qua RPC security definer, bảng không cho client ghi trực tiếp.
--
-- Xác nhận trận: mỗi phía (đã đăng nhập) gửi report_online_match(match_id, game, role, summary, hash).
--   summary = JSON chuẩn do client tạo: {"g":<game>,"m":<match_id>,"w":"host"|"guest"|"draw"}
--   hash    = hex SHA-256 của summary (server tính lại để kiểm tra).
--   match_id do hai phía tự tính giống nhau (SHA-256 của game|id chủ phòng|id khách|thứ tự ván).
-- Trận chỉ được ghi vào online_matches khi có ĐÚNG hai báo cáo, hai tài khoản khác nhau, hai vai khác nhau, cùng hash.
-- Lưu ý: một người dùng hai tài khoản vẫn tự xác nhận được; đây là lớp nền, Elo cần thêm giới hạn riêng.

-- ───────────── Trận online đã xác nhận ─────────────
create table if not exists public.online_match_reports (
  match_id    text not null check (match_id ~ '^[0-9a-f]{64}$'),
  reporter    uuid not null references auth.users(id) on delete cascade,
  role        text not null check (role in ('host', 'guest')),
  game_id     text not null references public.game_limits(game_id),
  winner      text not null check (winner in ('host', 'guest', 'draw')),
  summary_hash text not null check (summary_hash ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz not null default now(),
  primary key (match_id, reporter),
  unique (match_id, role)
);
create index if not exists online_match_reports_reporter_idx on public.online_match_reports (reporter, created_at desc);

create table if not exists public.online_matches (
  match_id     text primary key,
  game_id      text not null references public.game_limits(game_id),
  host_user    uuid not null references auth.users(id) on delete cascade,
  guest_user   uuid not null references auth.users(id) on delete cascade,
  winner_user  uuid references auth.users(id) on delete set null,   -- null = hòa
  is_draw      boolean not null default false,
  confirmed_at timestamptz not null default now(),
  check (host_user <> guest_user)
);
create index if not exists online_matches_host_idx on public.online_matches (host_user, confirmed_at desc);
create index if not exists online_matches_guest_idx on public.online_matches (guest_user, confirmed_at desc);

alter table public.online_match_reports enable row level security;
alter table public.online_matches enable row level security;
revoke all on public.online_match_reports, public.online_matches from anon, authenticated;
grant select on public.online_match_reports, public.online_matches to authenticated;

drop policy if exists online_match_reports_own on public.online_match_reports;
create policy online_match_reports_own on public.online_match_reports for select to authenticated
  using (reporter = auth.uid());
drop policy if exists online_matches_mine on public.online_matches;
create policy online_matches_mine on public.online_matches for select to authenticated
  using (auth.uid() in (host_user, guest_user));

create or replace function public.report_online_match(
  p_match_id text, p_game_id text, p_role text, p_summary text, p_hash text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  s jsonb;
  v_winner text;
  other public.online_match_reports;
  mine public.online_match_reports;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_match_id is null or p_match_id !~ '^[0-9a-f]{64}$' then raise exception 'bad_match_id'; end if;
  if p_role not in ('host', 'guest') then raise exception 'bad_role'; end if;
  if p_summary is null or char_length(p_summary) > 300 then raise exception 'bad_summary'; end if;
  if not exists (select 1 from public.game_limits where game_id = p_game_id) then raise exception 'unknown_game'; end if;

  -- Hash phải đúng là SHA-256 của summary; summary phải khớp match_id/game và có người thắng hợp lệ
  if p_hash is null or p_hash <> encode(sha256(convert_to(p_summary, 'UTF8')), 'hex') then raise exception 'bad_hash'; end if;
  begin
    s := p_summary::jsonb;
  exception when others then
    raise exception 'bad_summary';
  end;
  v_winner := s->>'w';
  if s->>'m' is distinct from p_match_id or s->>'g' is distinct from p_game_id
     or v_winner not in ('host', 'guest', 'draw') then
    raise exception 'bad_summary';
  end if;

  -- Hai phía báo gần như cùng lúc: khóa theo match_id để phía sau luôn thấy báo cáo của phía trước
  perform pg_advisory_xact_lock(hashtext('online_match:' || p_match_id));

  -- Giới hạn: 120 báo cáo / giờ / tài khoản
  if (select count(*) from public.online_match_reports
       where reporter = uid and created_at > now() - interval '1 hour') >= 120 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  select * into mine from public.online_match_reports where match_id = p_match_id and reporter = uid;
  if found then
    return jsonb_build_object('status', case when exists (select 1 from public.online_matches where match_id = p_match_id)
                                             then 'confirmed' else 'pending' end);
  end if;

  begin
    insert into public.online_match_reports (match_id, reporter, role, game_id, winner, summary_hash)
    values (p_match_id, uid, p_role, p_game_id, v_winner, p_hash);
  exception when unique_violation then
    -- Vai này đã có người khác báo (hai tab cùng vai / giả mạo): không ghi
    return jsonb_build_object('status', 'conflict');
  end;

  select * into other from public.online_match_reports
   where match_id = p_match_id and reporter <> uid
   order by created_at limit 1;
  if not found then return jsonb_build_object('status', 'pending'); end if;

  if other.role = p_role or other.game_id <> p_game_id or other.summary_hash <> p_hash then
    return jsonb_build_object('status', 'mismatch');
  end if;

  insert into public.online_matches (match_id, game_id, host_user, guest_user, winner_user, is_draw)
  values (
    p_match_id, p_game_id,
    case when p_role = 'host' then uid else other.reporter end,
    case when p_role = 'guest' then uid else other.reporter end,
    case v_winner when 'host' then (case when p_role = 'host' then uid else other.reporter end)
                  when 'guest' then (case when p_role = 'guest' then uid else other.reporter end)
                  else null end,
    v_winner = 'draw'
  ) on conflict (match_id) do nothing;
  return jsonb_build_object('status', 'confirmed');
end $$;
revoke all on function public.report_online_match(text, text, text, text, text) from public, anon;
grant execute on function public.report_online_match(text, text, text, text, text) to authenticated;

-- ───────────── Bạn bè (U.6.5) ─────────────
-- Mã bạn bè: 8 ký tự (bỏ I, O, 0, 1 cho dễ đọc), tạo khi người chơi mở mục Bạn bè lần đầu.
create table if not exists public.friend_codes (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  code       text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_at timestamptz not null default now()
);

-- Quan hệ bạn bè lưu hai chiều (A→B và B→A) để truy vấn đơn giản.
create table if not exists public.friendships (
  user_id    uuid not null references auth.users(id) on delete cascade,
  friend_id  uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);
create index if not exists friendships_friend_idx on public.friendships (friend_id);

-- Nhật ký thử mã (chống dò mã)
create table if not exists public.friend_add_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  at      timestamptz not null default now()
);
create index if not exists friend_add_attempts_idx on public.friend_add_attempts (user_id, at desc);

alter table public.friend_codes enable row level security;
alter table public.friendships enable row level security;
alter table public.friend_add_attempts enable row level security;
revoke all on public.friend_codes, public.friendships, public.friend_add_attempts from anon, authenticated;
grant select on public.friend_codes, public.friendships to authenticated;

drop policy if exists friend_codes_own on public.friend_codes;
create policy friend_codes_own on public.friend_codes for select to authenticated using (user_id = auth.uid());
drop policy if exists friendships_own on public.friendships;
create policy friendships_own on public.friendships for select to authenticated using (user_id = auth.uid());
-- friend_add_attempts: không có policy => client không đọc/ghi được.

create or replace function public.get_my_friend_code() returns text
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_code text;
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i integer;
  tries integer := 0;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select code into v_code from public.friend_codes where user_id = uid;
  if found then return v_code; end if;
  loop
    tries := tries + 1;
    v_code := '';
    for i in 1..8 loop
      v_code := v_code || substr(abc, 1 + floor(random() * 32)::integer, 1);
    end loop;
    begin
      insert into public.friend_codes (user_id, code) values (uid, v_code);
      return v_code;
    exception when unique_violation then
      -- trùng mã (hoặc vừa tạo ở tab khác): đọc lại hoặc thử mã khác
      select code into v_code from public.friend_codes where user_id = uid;
      if found then return v_code; end if;
      if tries >= 5 then raise exception 'code_generation_failed'; end if;
    end;
  end loop;
end $$;

create or replace function public.add_friend_by_code(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  v_code text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  fid uuid;
  p public.profiles;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if (select count(*) from public.friend_add_attempts where user_id = uid and at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  insert into public.friend_add_attempts (user_id) values (uid);

  if v_code !~ '^[A-HJ-NP-Z2-9]{8}$' then return jsonb_build_object('status', 'not_found'); end if;
  select user_id into fid from public.friend_codes where code = v_code;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if fid = uid then return jsonb_build_object('status', 'self'); end if;
  if (select count(*) from public.friendships where user_id = uid) >= 100 then
    return jsonb_build_object('status', 'limit');
  end if;

  insert into public.friendships (user_id, friend_id) values (uid, fid), (fid, uid)
  on conflict do nothing;
  select * into p from public.profiles where id = fid;
  return jsonb_build_object('status', 'ok', 'friend',
    jsonb_build_object('id', fid, 'display_name', coalesce(p.display_name, 'Người Chơi'), 'avatar_id', coalesce(p.avatar_id, '🧑‍🚀')));
end $$;

create or replace function public.remove_friend(p_friend uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  delete from public.friendships
   where (user_id = uid and friend_id = p_friend) or (user_id = p_friend and friend_id = uid);
  return jsonb_build_object('status', 'ok');
end $$;

-- Danh sách bạn + kỷ lục từng game. Chỉ trả trường công khai (tên, avatar, cấp, kỷ lục), không có email/id đăng nhập khác.
create or replace function public.list_friends()
returns table (friend_id uuid, display_name text, avatar_id text, level integer, best jsonb, since timestamptz)
language sql stable security definer set search_path = public as $$
  select f.friend_id,
         coalesce(p.display_name, 'Người Chơi'),
         coalesce(p.avatar_id, '🧑‍🚀'),
         coalesce(p.level, 1),
         coalesce((select jsonb_object_agg(s.game_id, s.best_score)
                     from public.user_game_stats s
                    where s.user_id = f.friend_id and s.best_score > 0), '{}'::jsonb),
         f.created_at
    from public.friendships f
    left join public.profiles p on p.id = f.friend_id
   where f.user_id = auth.uid()
   order by p.display_name
   limit 100;
$$;

revoke all on function public.get_my_friend_code() from public, anon;
revoke all on function public.add_friend_by_code(text) from public, anon;
revoke all on function public.remove_friend(uuid) from public, anon;
revoke all on function public.list_friends() from public, anon;
grant execute on function public.get_my_friend_code() to authenticated;
grant execute on function public.add_friend_by_code(text) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.list_friends() to authenticated;

-- Dọn dữ liệu cũ (gợi ý chạy theo lịch, ví dụ pg_cron hằng ngày):
--   delete from public.online_match_reports where created_at < now() - interval '30 days';
--   delete from public.friend_add_attempts where at < now() - interval '1 day';
