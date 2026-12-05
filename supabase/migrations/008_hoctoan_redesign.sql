-- 008: Toán Nhanh Trí (thiết kế lại game hoctoan). Chạy lại nhiều lần an toàn.
-- Cách tính điểm mới: mỗi câu đúng lần đầu = (10 + thưởng nhanh tối đa 5 + thưởng chuỗi tối đa 5) x2 khi Cơn sốt
--   => tối đa 40 điểm/câu.
--   journey (Hành trình, tối đa 20 câu/màn; màn Gom số tối đa 10 lượt x 15) : 20 x 40 = 800
--   daily   (Thử thách hôm nay, 20 câu cùng đề)                             : 800
--   zen     (Luyện tự do, tối đa 20 câu)                                      : 800
--   ai      (Đấu Bot kéo co 60 giây: 10 điểm/câu đúng + 100 khi thắng)         : ~700 -> 800
--   speed   (Chạy 60 giây, không giới hạn số câu)                             : ~4800 -> 5000
-- Khớp MAX_SCORE trong src/js/api-client.js.

update public.game_limits set max_score = 5000, min_win_duration = 6 where game_id = 'hoctoan';

insert into public.game_mode_limits (game_id, mode, max_score) values
  ('hoctoan', 'journey', 800),
  ('hoctoan', 'daily', 800),
  ('hoctoan', 'zen', 800),
  ('hoctoan', 'ai', 800),
  ('hoctoan', 'speed', 5000)
on conflict (game_id, mode) do update set max_score = excluded.max_score;

-- Chiến tích mới (dạng metric, gửi qua RPC report_achievement).
insert into public.achievements (id, game_id, kind, target, title) values
  ('math_boss', 'hoctoan', 'metric', 1, 'Hạ Boss Toán'),
  ('math_stars_60', 'hoctoan', 'metric', 60, 'Nhà Thám Hiểm Đảo Số')
on conflict (id) do nothing;

-- Đổi tên chiến tích Bot cho khớp bot mới (Cú Mèo, Rồng Lửa).
update public.achievements set title = 'Hạ Cú Mèo Toán Học' where id = 'math_bot_hard';
