-- 005: chiến tích riêng từng game (6D.3), dạng metric. Khớp ACHIEVEMENTS trong src/js/api-client.js.
-- Chạy lại nhiều lần an toàn. RPC report_achievement dùng sẵn (giá trị tối đa = target * 3).
insert into public.achievements (id, game_id, kind, target, title) values
  ('sheep_lvl7', 'ghepthe', 'metric', 7, 'Huyền Thoại Ghép Thẻ'),
  ('sheep_pure', 'ghepthe', 'metric', 1, 'Ghép Thẻ Thuần Túy'),
  ('caro_hard', 'caro1v1', 'metric', 1, 'Hạ Bot Caro Khó'),
  ('snake_hard', 'ransanmoi', 'metric', 1, 'Thuần Phục Rồng Lửa'),
  ('fruit_score', 'chemtraicay', 'metric', 300, 'Cơn Lốc Trái Cây')
on conflict (id) do nothing;
