# 🎮 MiniGame Hub 3D

Nền tảng Web Game 3D độc lập (Cloudflare Pages + Supabase), hỗ trợ PWA và đóng gói Android APK (Capacitor). **Hiện không có quảng cáo** (`APP_CONFIG.adsEnabled = false`).

> AI Agent / lập trình viên: đọc [AGENTS.md](./AGENTS.md) rồi [PLAN_3D_REDESIGN.md](./PLAN_3D_REDESIGN.md) (Mục 6 – checklist) trước khi làm.

## Cấu trúc
- `src/` – mã nguồn Portal + 7 game con (`src/games/<tên>/`, dùng chung `src/games/shared/`). **Đây là nguồn chính duy nhất.**
- `public/` – tài nguyên tĩnh (manifest, sw.js, icon).
- `src/games/shared/` – module dùng chung cho cả 7 game: `safe-storage.js` (localStorage an toàn), `game-theme.css`/`responsive-base.css`, `mini-game-bridge.js` (postMessage Portal ↔ game), `sfx.js` (âm thanh, nhạc, giọng đọc), `fx.js`/`motion.js` (hiệu ứng, giảm chuyển động), `result-screen.js/.css` (màn kết quả), `how-to-play.js/.css` (modal Cách chơi).
- `public/ASSETS.md` – nguồn + giấy phép mọi tài nguyên bên ngoài; thêm tài nguyên mới thì ghi vào đây (chỉ dùng giấy phép cho phép thương mại).
- `scripts/` – `dev.mjs`, `build.mjs`, `check.mjs` (kiểm cú pháp JS), `smoke.mjs` (kiểm liên kết trong dist/).
- `dist/` – kết quả build (không sửa tay).
- `legacy/` – mã Blogger cũ (GamePortal, Game*, dist_pages, tài liệu AdSense). Chỉ để tham khảo, **không build, không cập nhật**.

## Lệnh
```
npm run dev      # http://127.0.0.1:4173
npm run check    # node --check mọi file JS
npm run build    # check rồi xuất ra dist/
npm run test:smoke  # sau build: kiểm liên kết tĩnh trong dist/
npm run preview  # chạy thử dist/
```

## 7 game
ghepthe · tienganh1v1 · caro1v1 · hoctoan · ransanmoi · noitu · chemtraicay

## Bật đăng nhập & bảng xếp hạng (Supabase)
1. Tạo project Supabase, chạy `supabase/migrations/001_init.sql` trong SQL Editor.
2. Điền `supabase.url` và `supabase.anonKey` (chỉ ANON key, **không bao giờ** dùng `service_role`) trong `src/js/config.js`.
3. Bật Email (và Google nếu muốn) ở Authentication → Providers; thêm domain site vào Redirect URLs.
Chưa cấu hình thì mọi game vẫn chạy ở chế độ Khách (LocalStorage).

## Thêm game mới
1. Tạo `src/games/<tên>/` (index.html, css/, js/); nạp `../shared/` (safe-storage, game-theme, mini-game-bridge, sfx…) thay vì chép lại.
2. Gắn `MiniGameBridge` để báo điểm/thoát về Portal; game phải chạy được ở chế độ Khách.
3. Đăng ký game trong `src/js/games-data.js` (thẻ, danh mục) và kiểm `api-client.js`, `leaderboard-ui.js` (luật điểm/BXH theo game); thêm vào `scripts/smoke.mjs` (mảng GAMES).
4. Chạy `npm run build` rồi `npm run test:smoke`, thử ở 390×844, 800×360, 768×1024, 1024×768.
