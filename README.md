# 🎮 MiniGame Hub 3D

Nền tảng Web Game 3D độc lập (Cloudflare Pages + Supabase), hỗ trợ PWA và đóng gói Android APK (Capacitor). **Hiện không có quảng cáo** (`APP_CONFIG.adsEnabled = false`).

> AI Agent / lập trình viên: đọc [AGENTS.md](./AGENTS.md) rồi [PLAN_3D_REDESIGN.md](./PLAN_3D_REDESIGN.md) (Mục 6 – checklist) trước khi làm.

## Cấu trúc
- `src/` – mã nguồn Portal + 7 game con (`src/games/<tên>/`, dùng chung `src/games/shared/`). **Đây là nguồn chính duy nhất.**
- `public/` – tài nguyên tĩnh (manifest, sw.js, icon).
- `scripts/` – `dev.mjs`, `build.mjs`.
- `dist/` – kết quả build (không sửa tay).
- `legacy/` – mã Blogger cũ (GamePortal, Game*, dist_pages, tài liệu AdSense). Chỉ để tham khảo, **không build, không cập nhật**.

## Lệnh
```
npm run dev      # http://127.0.0.1:4173
npm run build    # xuất ra dist/
npm run preview  # chạy thử dist/
```

## 7 game
ghepthe · tienganh1v1 · caro1v1 · hoctoan · ransanmoi · noitu · chemtraicay

## Bật đăng nhập & bảng xếp hạng (Supabase)
1. Tạo project Supabase, chạy `supabase/migrations/001_init.sql` trong SQL Editor.
2. Điền `supabase.url` và `supabase.anonKey` (chỉ ANON key, **không bao giờ** dùng `service_role`) trong `src/js/config.js`.
3. Bật Email (và Google nếu muốn) ở Authentication → Providers; thêm domain site vào Redirect URLs.
Chưa cấu hình thì mọi game vẫn chạy ở chế độ Khách (LocalStorage).
