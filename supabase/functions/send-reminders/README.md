# send-reminders — nhắc nhở Web Push (U.6.3)

Mã nguồn Edge Function (Deno). **Chưa triển khai.** Tính năng ở phía web tự ẩn cho tới khi
`APP_CONFIG.vapidPublicKey` (`src/js/config.js`) được điền.

Quy tắc: người chơi tự bật ở Hồ sơ (mặc định tắt); chỉ nhắc chuỗi ngày sắp đứt hoặc thử thách ngày mới;
máy chủ chặn gửi quá 1 lần/20 giờ cho mỗi thiết bị (`push_due_reminders` trong `015_push.sql`).

## Các bước thủ công (theo thứ tự)

1. Chạy migration `supabase/migrations/015_push.sql` trong SQL Editor.
2. Sinh cặp khóa VAPID (một lần): `npx web-push generate-vapid-keys`.
   - Khóa **công khai** → `vapidPublicKey` trong `src/js/config.js` rồi deploy lại web.
   - Khóa **riêng** → chỉ đặt vào secrets bên dưới, không bao giờ vào mã client hay Git.
3. Đặt secrets:
   ```
   supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com \
     CRON_SECRET=<chuoi-ngau-nhien-dai> SITE_URL=https://minigamehub.tnhweb.workers.dev
   ```
4. Triển khai: `supabase functions deploy send-reminders --no-verify-jwt`
   (hàm tự kiểm tra `Authorization: Bearer <CRON_SECRET>`, nên tắt kiểm tra JWT mặc định).
5. Đặt lịch bằng pg_cron + pg_net (Database → Extensions bật `pg_cron`, `pg_net`; lưu secret vào Vault):
   ```sql
   select vault.create_secret('<CRON_SECRET>', 'cron_secret');
   -- 12:00 UTC = 19:00 giờ Việt Nam, mỗi ngày
   select cron.schedule('send-reminders', '0 12 * * *', $$
     select net.http_post(
       url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/send-reminders',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
       body    := '{}'::jsonb)
   $$);
   -- Gỡ lịch: select cron.unschedule('send-reminders');
   ```
6. Thử: gọi tay `curl -X POST -H "Authorization: Bearer <CRON_SECRET>" https://<PROJECT_REF>.supabase.co/functions/v1/send-reminders`
   → trả `{ "due": n, "sent": n, "removed": n, "failed": n }`.

## Ghi chú

- Chuỗi ngày hiện lưu cục bộ (`mg_daily`); client báo `streak` + `last_active_day` qua RPC `touch_push_state`
  mỗi lần mở Portal, nên máy chủ chỉ biết đến lần mở gần nhất (có thể trễ nếu người chơi lâu không mở).
- Đăng ký hết hạn (404/410) được xóa tự động; mỗi tài khoản tối đa 5 thiết bị.

## Ứng dụng Android (Capacitor) — chưa làm

Web Push không chạy trong WebView của APK. Muốn nhắc nhở trong APK cần thêm (không thuộc phạm vi hiện tại, chưa thêm phụ thuộc native):
- plugin `@capacitor/push-notifications` + tạo dự án Firebase (FCM), thêm `google-services.json` vào `android/app/`;
- bảng lưu FCM token riêng (hoặc mở rộng `push_subscriptions`) và nhánh gửi qua FCM HTTP v1 trong hàm này;
- Android 13+ cần xin quyền `POST_NOTIFICATIONS`.
Trong lúc đó `push-ui.js` ẩn mục bật nhắc nhở khi `PushManager` không có sẵn.
