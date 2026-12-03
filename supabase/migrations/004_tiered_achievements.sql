-- 004: chiến tích bậc thang theo số ván thắng (6D.3). Khớp WIN_TIERS/WIN_GAMES trong src/js/api-client.js.
-- Chạy lại nhiều lần an toàn (on conflict do nothing). Logic mở khóa dùng sẵn vòng lặp kind = 'wins' trong submit_game_score.
insert into public.achievements (id, game_id, kind, target, title) values
  ('win_ghepthe_10', 'ghepthe', 'wins', 10, 'Ghép Thẻ Đồng'),
  ('win_ghepthe_25', 'ghepthe', 'wins', 25, 'Ghép Thẻ Bạc'),
  ('win_ghepthe_50', 'ghepthe', 'wins', 50, 'Ghép Thẻ Vàng'),
  ('win_tienganh1v1_10', 'tienganh1v1', 'wins', 10, 'Tiếng Anh Đồng'),
  ('win_tienganh1v1_25', 'tienganh1v1', 'wins', 25, 'Tiếng Anh Bạc'),
  ('win_tienganh1v1_50', 'tienganh1v1', 'wins', 50, 'Tiếng Anh Vàng'),
  ('win_caro1v1_25', 'caro1v1', 'wins', 25, 'Caro Bạc'),
  ('win_caro1v1_50', 'caro1v1', 'wins', 50, 'Caro Vàng'),
  ('win_hoctoan_10', 'hoctoan', 'wins', 10, 'Học Toán Đồng'),
  ('win_hoctoan_25', 'hoctoan', 'wins', 25, 'Học Toán Bạc'),
  ('win_hoctoan_50', 'hoctoan', 'wins', 50, 'Học Toán Vàng'),
  ('win_ransanmoi_10', 'ransanmoi', 'wins', 10, 'Rắn Săn Mồi Đồng'),
  ('win_ransanmoi_25', 'ransanmoi', 'wins', 25, 'Rắn Săn Mồi Bạc'),
  ('win_ransanmoi_50', 'ransanmoi', 'wins', 50, 'Rắn Săn Mồi Vàng'),
  ('win_noitu_10', 'noitu', 'wins', 10, 'Nối Từ Đồng'),
  ('win_noitu_25', 'noitu', 'wins', 25, 'Nối Từ Bạc'),
  ('win_noitu_50', 'noitu', 'wins', 50, 'Nối Từ Vàng'),
  ('win_chemtraicay_10', 'chemtraicay', 'wins', 10, 'Chém Trái Cây Đồng'),
  ('win_chemtraicay_25', 'chemtraicay', 'wins', 25, 'Chém Trái Cây Bạc'),
  ('win_chemtraicay_50', 'chemtraicay', 'wins', 50, 'Chém Trái Cây Vàng')
on conflict (id) do nothing;
