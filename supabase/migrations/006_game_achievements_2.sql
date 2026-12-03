-- 006: chiến tích riêng cho Toán, Tiếng Anh, Nối Từ (6D.3), dạng metric. Khớp ACHIEVEMENTS trong src/js/api-client.js.
-- Chạy lại nhiều lần an toàn. RPC report_achievement dùng sẵn (giá trị tối đa = target * 3).
insert into public.achievements (id, game_id, kind, target, title) values
  ('math_perfect', 'hoctoan', 'metric', 1, 'Ván Toán Hoàn Hảo'),
  ('math_bot_hard', 'hoctoan', 'metric', 1, 'Hạ Sư Tử Toán Học'),
  ('eng_bot_hard', 'tienganh1v1', 'metric', 1, 'Hạ Thỏ Nhanh'),
  ('eng_perfect', 'tienganh1v1', 'metric', 1, 'Tai Thính Mắt Tinh'),
  ('noitu_hard_win', 'noitu', 'metric', 1, 'Chuẩn Từng Dấu'),
  ('noitu_streak_40', 'noitu', 'metric', 40, 'Chuỗi Từ Siêu Dài')
on conflict (id) do nothing;
