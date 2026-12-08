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
npm run lint     # ESLint (lỗi thật = exit 1, cảnh báo cho phép)
npm run build    # check rồi xuất ra dist/
npm run test:smoke  # sau build: kiểm liên kết tĩnh trong dist/
npm run test:e2e    # build rồi chạy E2E Playwright (Portal + 7 game, 4 khung hình) bằng Chrome cài sẵn
npm run test:e2e:ui # mở giao diện Playwright để xem từng bước
npm run preview  # chạy thử dist/
npm run typecheck   # tsc checkJs cho games/shared + vài file js/ (kiểu Bridge: types/bridge.d.ts)
npm run size        # sau build: ngân sách dung lượng (size-budget.json), vượt = exit 1
npm run test:rls    # nạp supabase/migrations vào PGlite, kiểm RLS/quyền (scripts/rls-expectations.json)
npm run test:visual # visual regression (opt-in, VISUAL=1), xem bên dưới
npm run changelog   # in mục CHANGELOG từ git log kể từ tag gần nhất (xem RELEASE.md)
```

### Visual regression (U.1.4)
`tests/e2e/visual.spec.mjs` chụp sảnh Portal và màn kết quả ván (desktop 1366x800 + phone 390x844) bằng `toHaveScreenshot`.
Chỉ chạy khi `VISUAL=1` (`npm run test:visual`), CI bỏ qua vì Windows và Linux render chữ khác nhau.
Ảnh chuẩn là bản **Windows** (`*-win32.png`) nằm trong `tests/e2e/visual.spec.mjs-snapshots/`. Sau khi cố ý đổi giao diện:
`npm run build && npm run test:visual -- --update-snapshots`, xem ảnh mới rồi commit. Máy khác (macOS/Linux) tự sinh ảnh chuẩn riêng, đừng commit chúng.

## 7 game
ghepthe · tienganh1v1 · caro1v1 · hoctoan · ransanmoi · noitu · chemtraicay

## Bật đăng nhập & bảng xếp hạng (Supabase)
1. Tạo project Supabase, chạy `supabase/migrations/001_init.sql` trong SQL Editor.
2. Điền `supabase.url` và `supabase.anonKey` (chỉ ANON key, **không bao giờ** dùng `service_role`) trong `src/js/config.js`.
3. Bật Email (và Google nếu muốn) ở Authentication → Providers; thêm domain site vào Redirect URLs.
Chưa cấu hình thì mọi game vẫn chạy ở chế độ Khách (LocalStorage).

## Trang quản trị (`/admin/`)
Thống kê truy cập (người truy cập/lượt chơi theo ngày, theo game), bật/tắt game (hiện "Đang bảo trì"), theme + nền theo sự kiện (có ngày bắt đầu/kết thúc), thông báo toàn cổng.
- **Chưa có Supabase:** mở `/admin/` chạy "chế độ cục bộ" (lưu trong trình duyệt đó, có nút tạo dữ liệu mẫu) để thử giao diện.
- **Có Supabase:** chạy thêm `supabase/migrations/007_admin_console.sql`, đăng nhập ở cổng game, rồi cấp quyền admin trong SQL Editor:
  `insert into public.app_admins (user_id) select id from auth.users where email = 'email-admin@example.com' on conflict do nothing;`
  Cấu hình lưu ở bảng `app_config` (ai cũng đọc được, chỉ admin ghi qua RLS); lượt truy cập ghi qua RPC `track_event`, số liệu đọc qua `admin_stats` (chỉ admin).
- Tắt game chặn cả ở cổng lẫn khi mở thẳng `games/<tên>/index.html` (`games/shared/site-guard.js`, nạp trong `<head>` của mỗi game; game mới cũng cần thêm dòng này). Đây là chặn ở phía giao diện, người rành kỹ thuật vẫn có thể vượt qua; muốn chặn tuyệt đối phải chặn ở máy chủ.

## Thêm game mới
1. Tạo `src/games/<tên>/` (index.html, css/, js/); nạp `../shared/` (safe-storage, game-theme, mini-game-bridge, sfx…) thay vì chép lại.
2. Gắn `MiniGameBridge` để báo điểm/thoát về Portal; game phải chạy được ở chế độ Khách.
3. Đăng ký game trong `src/js/games-data.js` (thẻ, danh mục) và kiểm `api-client.js`, `leaderboard-ui.js` (luật điểm/BXH theo game); thêm vào `scripts/smoke.mjs` (mảng GAMES).
4. Thêm id game vào `GAMES` trong `tests/e2e/helpers.mjs`. Chạy `npm run build`, `npm run test:smoke` rồi `npm run test:e2e`, thử ở 390×844, 800×360, 768×1024, 1024×768.
