# game-hint (U.5.5, tùy chọn)

Trợ lý gợi ý trong game. **Mặc định TẮT, chưa deploy.** Chỉ người đã đăng nhập dùng được, có hạn mức/ngày.

## Bật lên (thủ công, theo thứ tự)
1. Chạy migration `supabase/migrations/016_ai_hints.sql`.
2. `supabase secrets set ANTHROPIC_API_KEY=...` (khóa nằm trong Supabase, không vào mã nguồn). Tùy chọn: `AI_HINT_MODEL`, `AI_HINT_ORIGINS=https://<tên miền Portal>`.
3. `supabase functions deploy game-hint`.
4. Hạn mức/ngày (mặc định 8, tối đa 50): `app_config` key `ai_hints` → `{"daily_limit": 8}`.
5. Bật cờ `ai_hints` (`{"on": true, "pct": 10}` để thử dần) trong cấu hình `site` → `flags` (U.7.4).

## Kiểm soát chi phí
- Mô hình nhỏ (`claude-haiku-5-5`), `effort: low`, `max_tokens: 600`, đầu vào ≤ 40 ký tự, một lượt = một gợi ý ≤ 160 ký tự.
- Hạn mức/người/ngày kiểm ở cơ sở dữ liệu (nguyên tử); lỗi mô hình hoàn lại lượt. Theo dõi bằng RPC `admin_ai_hint_stats()`.
- Tắt khẩn cấp: đặt cờ `ai_hints` về `on: false` (client ẩn nút) và/hoặc `daily_limit` = 0.

## Giới hạn đã biết
- Lọc PII chỉ là mẫu phổ biến (email, số điện thoại, liên kết); client chỉ gửi từ trong game, không gửi chữ người chơi gõ tự do.
- Chưa kiểm thử gọi Claude thật (cần khóa) — chỉ kiểm thử bộ lọc (`tests/ai-hints-filters.test.mjs`) và migration (`tests/sql/ai-hints.test.mjs`).
