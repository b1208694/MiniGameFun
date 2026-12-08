# Vận hành: phiên chơi, chống spam, duyệt điểm, mùa giải tuần

Áp dụng cho migration `010_game_sessions.sql`, `011_score_review.sql`, `012_weekly_season.sql` (U.3.2, U.3.4, U.5.6, U.6.4).

## 1. Chạy migration
Chạy lần lượt 010 → 011 → 012 trong Supabase SQL Editor (sau 001–009). Chạy lại nhiều lần an toàn.
Bản client cũ vẫn ghi điểm được ngay sau khi chạy (token phiên chơi chưa bắt buộc).

## 2. Phiên chơi (U.3.2)
- Người chơi đã đăng nhập: Portal tự xin `start_game_session` khi game sẵn sàng / bắt đầu ván, gửi token kèm điểm. Khách không gọi mạng.
- Khi đa số người chơi đã dùng bản client mới (xem tỉ lệ `game_scores.session_id is not null` theo ngày), bật bắt buộc:
  ```sql
  update public.server_settings set value = 'true'::jsonb where key = 'require_game_session';
  ```
- Tinh chỉnh tốc độ điểm hợp lý theo game: `game_limits.max_score_per_sec`, `game_limits.min_session_sec`.
- Chấm lại bằng nhật ký thao tác: `supabase/functions/rescore-replay/` (TODO, chưa deploy).

## 3. Giới hạn tần suất (U.3.4)
Theo người dùng, mỗi giờ (sửa trong `server_settings`): `rate_score_per_hour` (120), `rate_achievement_per_hour` (300),
`rate_session_per_hour` (240). Cùng với giới hạn cũ của 002: 1 lần ghi điểm / 5 giây / game, trần 1.000 XP/ngày.

## 4. Captcha Turnstile cho đăng ký/đăng nhập email (U.3.4)
1. Cloudflare Dashboard → Turnstile → Add widget: domain của web (và `localhost` nếu cần thử), Widget mode **Invisible**.
   Lấy **Site key** và **Secret key**.
2. Supabase Dashboard → Authentication → Attack Protection (Bot and Abuse Protection) → bật **Enable Captcha protection**,
   chọn provider **Turnstile by Cloudflare**, dán **Secret key**, lưu.
3. Điền Site key vào `APP_CONFIG.turnstileSiteKey` (`src/js/config.js`), build + deploy.
   Thứ tự quan trọng: deploy client có site key **trước hoặc cùng lúc** bật Captcha ở Supabase — khi đã bật, Supabase đòi token
   cho cả đăng ký, đăng nhập mật khẩu và quên mật khẩu (client đã gửi token cho cả 3). Đăng nhập Google không bị ảnh hưởng.
4. CSP trong `public/_headers` đã cho phép `https://challenges.cloudflare.com` ở `script-src` và `frame-src`.

## 5. Điểm bất thường (U.5.6)
- Điểm có z-score > `anomaly_z` (3.5) so với 500 điểm gần nhất cùng game + mode (≥ `anomaly_min_samples` = 30 mẫu, trong
  `anomaly_window_days` = 30 ngày) được đánh dấu `review_status = 'pending'`: vẫn ghi, bị ẩn khỏi mọi BXH công khai.
- Duyệt ở `/admin` → tab **🚩 Điểm cần duyệt**. Từ chối: trừ XP ván đó, tính lại kỷ lục của người chơi.

## 6. Mùa giải tuần (U.6.4)
- Tuần bắt đầu Thứ Hai 00:00 giờ Việt Nam. RPC `get_weekly_leaderboard` (cổng: nút "Tuần Này" / "Tuần Trước").
- Trao huy hiệu Top 3 tự động: Dashboard → Database → Extensions → bật `pg_cron`, rồi chạy:
  ```sql
  select cron.schedule('mg-weekly-season', '5 17 * * 0', $$select public.award_weekly_season(1)$$);
  ```
  (17:05 Chủ Nhật UTC = 00:05 Thứ Hai giờ VN.) Hoặc bấm "Trao huy hiệu tuần trước" ở tab duyệt điểm trang admin.
