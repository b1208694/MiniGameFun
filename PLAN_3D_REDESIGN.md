# 🎮 KẾ HOẠCH CHI TIẾT: TÁI THIẾT KẾ MINIGAME HUB 3D & KIẾN TRÚC ĐA NỀN TẢNG

> **Tài liệu chuẩn hóa cho cả con người và mọi AI Agent (Codex, Claude Code, Antigravity, Cursor...)**
> Mọi AI Agent khi tham gia phát triển dự án này **BẮT BUỘC** đọc [AGENTS.md](./AGENTS.md) trước, sau đó kiểm tra Checklist tiến độ ở **Mục 6** (Phase 0–5), **Mục 7** (Phase 6A–6G: cải thiện 7 game), **Mục 8** (hạ tầng, kiểm thử, việc tồn đọng) và **Mục 9** (bảng theo dõi tổng quan + thứ tự đề xuất) của tài liệu này để tiếp tục đúng bước đang dở.

---

## 1. Phân Tích & Chốt Hướng Đi Kiến Trúc Tốt Nhất

### 1.1. Hosting & Backend cho Game (Hướng đi tối ưu dài hạn)
- **Lựa chọn đề xuất:** **Cloudflare Pages (Frontend) + Supabase (Backend: Auth, PostgreSQL, Realtime, Edge Functions)**
- **Lý do tối ưu cho mảng Game so với Blogger hoặc chỉ dùng NoSQL:**
  1. **Chi phí 0đ & Không giới hạn băng thông:** Cloudflare Pages phục vụ static/SPA qua CDN toàn cầu, không giới hạn bandwidth, hỗ trợ HTTPS và `sw.js` ở root scope.
  2. **Bảng xếp hạng (Leaderboard) & Chiến tích chuẩn SQL:** PostgreSQL xử lý truy vấn Top Tuần / Top Tháng / Mọi Thời Đại, tính hạng người chơi (`RANK() OVER`), và lọc theo từng game nhanh và chính xác hơn nhiều so với NoSQL.
  3. **Chống gian lận điểm số (Anti-cheat cơ bản):** Dùng Supabase Postgres RPC (`submit_game_score`) để kiểm tra phiên đăng nhập, giới hạn tốc độ gửi điểm (rate limit), và kiểm tra ngưỡng điểm hợp lệ của từng game ở phía server thay vì cho client tự ghi thẳng vào database.
  4. **Dễ mở rộng cho Game Multiplayer sau này:** Supabase có sẵn **Realtime** (Broadcast/Presence) để nâng cấp ghép phòng online thay thế hoặc bổ trợ cho PeerJS P2P hiện tại.
  5. **Tách lớp qua Adapter:** Toàn bộ lời gọi API đều đi qua một module trung gian `shared/js/api-client.js`, giúp dễ dàng đổi hoặc mở rộng backend trong tương lai mà không phải sửa code 7 game con.

### 1.2. Kiến Trúc Đồ Họa 3D: Hybrid 3D (CSS 3D Tactile + Selective WebGL)
Kết hợp cả 2 hướng để vừa đạt hiệu ứng 3D ấn tượng, vừa giữ tốc độ 60fps trên điện thoại tầm trung và file APK nhẹ:
- **Lớp 1 – CSS 3D Tactile Arcade (Mặc định cho toàn bộ UI):**
  - Dùng `perspective`, `transform-style: preserve-3d`, `translateZ`, đổ bóng đa tầng (tạo độ dày khối vật lý cho nút bấm và thẻ game), viền sáng bevel, hiệu ứng nhấn lún khi chạm (`:active`), và hiệu ứng nghiêng 3D nhẹ theo chuột/cảm ứng.
  - Phù hợp hoàn hảo cho: Header nổi, Card game 3D, Bục vinh quang Top 1-2-3, Tủ huy hiệu chiến tích, Modal, Tab bar.
- **Lớp 2 – WebGL / Three.js Chọn Lọc (Progressive Enhancement):**
  - Dùng Three.js (nạp nhẹ qua ES module hoặc bundle cục bộ cho APK) cho **Sân khấu 3D ở Hero Banner** (linh vật/biểu tượng 3D xoay tương tác, hạt không gian nổi) và **Hiệu ứng ăn mừng / Cúp 3D** khi đạt thành tích mới.
  - **Cơ chế Adaptive Quality:** Tự động giảm mật độ hạt hoặc chuyển về CSS 3D fallback nếu thiết bị yếu (`hardwareConcurrency <= 4`), người dùng bật `prefers-reduced-motion`, hoặc tắt trong Cài đặt.

### 1.3. Đóng Gói Ứng Dụng: PWA + Capacitor Android APK
- **Lựa chọn tốt nhất:** Dùng chung **1 codebase Web chuẩn** cho cả:
  1. **PWA (Cài trực tiếp từ Web):** Nâng cấp `GamePortal/manifest.webmanifest` và `GamePortal/sw.js` để cache app shell + 7 game con, cho phép cài lên màn hình chính iOS/Android/Desktop và chơi offline.
  2. **Capacitor (`@capacitor/core` + `@capacitor/android`):** Đóng gói toàn bộ web bundle thành ứng dụng Android gốc (`.apk` để cài trực tiếp hoặc `.aab` đưa lên Google Play).
- **Vì sao Capacitor tốt hơn TWA/Bubblewrap cho dự án game:**
  - Chơi **offline 100%** ngay trong APK mà không phụ thuộc mạng hay trình duyệt Chrome trên máy người dùng.
  - Truy cập trực tiếp API native: **Immersive Fullscreen** (ẩn thanh trạng thái/điều hướng khi chơi), **Orientation Lock** (tự khóa ngang/dọc theo từng game), **Haptics** (rung phản hồi khi chém trái cây, thắng ván), **Keep Awake** (không tắt màn hình khi đang đấu).
  - Dễ tích hợp AdMob SDK hoặc In-App Features sau này nếu phát hành trên Store.

### 1.4. Chiến Lược Quảng Cáo (Ad-Free Trước, AdSense Sau)
- **Giai đoạn hiện tại:** Gỡ bỏ hoàn toàn các khối `.ads-banner-container`, mã placeholder AdSense, và bài viết `.seo-portal-section` dài dòng khỏi giao diện sảnh & màn hình chơi game để tối ưu 100% không gian 3D và trải nghiệm App/APK.
- **Chuẩn bị sẵn cho tương lai:**
  - Tách các trang nội dung chính sách (`Giới thiệu`, `Bảo mật`, `Điều khoản`, `Liên hệ`) thành modal/drawer hoặc trang phụ gọn gàng (`/about.html`, `/privacy.html`).
  - Giữ biến cấu hình `APP_CONFIG.adsEnabled = false` và tách biệt nhận diện môi trường (`isNativeApp()` cho APK vs Web) để sau này chỉ bật AdSense trên bản Web khi đã hoàn thiện sản phẩm.

---

## 2. Phân Tích Hiện Trạng & Điểm Cần Khắc Phục Ngay

> **Cập nhật 2026-12-01:** đây là phân tích BAN ĐẦU (trước khi làm). Phụ thuộc Blogger đã gỡ (mã cũ nằm ở `legacy/`), lỗi mất không gian trên tablet đã sửa (Phase 1). Hiện trạng và việc còn lại xem **Mục 8–9**.

Từ việc kiểm tra mã nguồn hiện tại (`GamePortal/` và 7 game con):
1. **Phụ thuộc Blogger Legacy:** `GamePortal/build_blogger_portal.py` đang nhúng Base64 toàn bộ game vào `blogger_portal_template.xml` và chạy qua `iframe.srcdoc`. Trên hosting mới, các game con sẽ được load trực tiếp qua đường dẫn chuẩn (ví dụ: `/games/caro/index.html`) giúp tải nhanh hơn, cache được bằng Service Worker, và giao tiếp `postMessage` cùng origin an toàn.
2. **Lỗi mất không gian trên Tablet & Mobile (`GamePortal/css/style.css`):**
   - Quy tắc `body.is-playing` ẩn `.portal-header`, `.category-nav-bar`, `.portal-footer` hiện đang nằm bên trong `@media (max-width: 768px)`. Do đó trên **Tablet (769px–1200px)**, thanh header, danh mục, footer và padding vẫn hiển thị làm khung game bị thu nhỏ đáng kể.
   - Thanh `.player-control-bar` cố định phía trên luôn chiếm `~58px` chiều cao trên điện thoại.
   - Chưa xử lý `env(safe-area-inset-top/bottom/left/right)` cho màn hình tai thỏ và thanh cử chỉ.

---

## 3. Thiết Kế Giao Diện 3D & Không Gian Chơi Edge-to-Edge

### 3.1. Hệ Thống Giao Diện Sảnh 3D (3D Arcade Lobby)
- **Màu sắc & Chủ đề:** Nền không gian tối sâu hiện đại (`#0B1021` → `#151B3B`) kết hợp ánh sáng neon dịu (Indigo `#6366F1`, Cyan `#22D3EE`, Amber `#FBBF24`, Emerald `#34D399`) để các khối thẻ game 3D nổi bật rõ rệt (hỗ trợ chuyển đổi Light/Dark theme trong Cài đặt).
- **Floating 3D Header:**
  - Logo 3D + Tên cổng game.
  - Ô tìm kiếm dạng glassmorphism.
  - **Player HUD Pill:** Hiển thị Avatar 3D, Tên người chơi, Level/XP, Tổng điểm/Coin (hoặc nút **Đăng nhập / Chơi ngay** nếu đang ở chế độ Khách).
  - Nút Cài App (PWA) & Cài đặt (Âm thanh, Hiệu ứng 3D).
- **Bottom 3D Dock (Mobile & Tablet) / Side Rail (Desktop):**
  - 4 tab chính: `🎮 Sảnh Game` | `🏆 Đua Top` | `🎖️ Chiến Tích` | `👤 Hồ Sơ`.
- **Hero 3D Stage:**
  - Sân khấu nổi giới thiệu game tiêu điểm / Thử thách hàng ngày (Daily Challenge), tích hợp cảnh WebGL Three.js nhẹ (có nút tắt hiệu ứng 3D nặng nếu cần).
- **3D Game Cartridges (Thẻ Game Nổi Khối):**
  - Hiệu ứng chiều dày 3D, icon/artwork nổi lớp trên (`translateZ`), badge trạng thái, hiển thị trực tiếp **Kỷ lục cá nhân (Best Score)** và **Số người đã chơi / Hạng của bạn** ngay trên thẻ.

### 3.2. Giao Diện Chơi Game Rộng Hơn (Edge-to-Edge Viewport)
- **Áp dụng đồng bộ cho cả Phone & Tablet (`<= 1366px` hoặc mọi thiết bị cảm ứng `pointer: coarse`, và tùy chọn Theater/Fullscreen trên Desktop):**
  - Khi `body.is-playing`: Ẩn hoàn toàn Header, Navigation Bar, Footer; container đạt `width: 100vw; height: 100dvh;` với `padding: env(safe-area-inset-*)` và `overscroll-behavior: none`.
- **Floating Collapsible HUD thay cho `.player-control-bar`:**
  - Thay dải thanh ngang `58px` bằng 1 **Floating Pill nhỏ gọn** neo ở góc trên (mặc định tự mờ nhẹ hoặc thu gọn thành nút tròn `🎮 / ⚙️` sau 3 giây không chạm).
  - Bấm vào để mở nhanh menu nổi: `⬅️ Về Sảnh`, `🔄 Chơi Lại`, `⛶ Toàn Màn Hình`, `🔊 Bật/Tắt Tiếng`, `🏆 Bảng Xếp Hạng Nhanh`.
  - Diện tích hiển thị game thực tế đạt **97–100% màn hình** trên cả điện thoại dọc, điện thoại ngang và iPad/Android Tablet.

---

## 4. Giao Thức Cầu Nối `MiniGameBridge` & Dữ Liệu

### 4.1. Chuẩn `postMessage` giữa Portal và 7 Game Con
Tất cả 7 game con (`GameGhepThe`, `GameHocTiengAnh1v1`, `GameCaro`, `GameHocToan`, `GameRanSanMoi`, `GameNoiTu`, `GameChemTraiCay`) sẽ nhúng 1 file dùng chung nhẹ `mini-game-bridge.js`:

- **Game → Portal:**
  - `{ type: "PORTAL_BACK" }` (giữ tương thích ngược)
  - `{ type: "GAME_READY", payload: { gameId, version } }`
  - `{ type: "GAME_SCORE", payload: { gameId, mode, score, isWin, durationSec, meta } }`
  - `{ type: "GAME_ACHIEVEMENT", payload: { gameId, achievementKey, value } }`
- **Portal → Game:**
  - `{ type: "PORTAL_USER_CONTEXT", payload: { uid, displayName, avatarId, isGuest, soundEnabled, theme } }`

### 4.2. Schema Dữ Liệu Supabase (PostgreSQL)
1. `profiles`: `id (uuid, FK auth.users)`, `username`, `display_name`, `avatar_id`, `xp`, `level`, `coins`, `updated_at`.
2. `game_scores`: `id`, `user_id`, `game_id`, `mode`, `score`, `is_win`, `duration_sec`, `created_at`.
3. `leaderboards` (hoặc Materialized/Indexed View + bảng tổng hợp `user_game_stats`): `user_id`, `game_id`, `best_score`, `total_wins`, `total_plays`, `updated_at`.
4. `achievements` & `user_achievements`: danh mục huy hiệu toàn hệ thống và tiến độ/trạng thái mở khóa của từng người chơi.
5. **RPC Function `submit_game_score(...)`:** Kiểm tra `auth.uid()`, kiểm tra rate-limit (ví dụ không quá 1 lần/5 giây/game), ghi lịch sử, cập nhật `best_score`, cộng XP/Coin và tự động mở khóa các chiến tích đạt điều kiện.

---

## 5. Cấu Trúc Thư Mục Mục Tiêu

> **Cập nhật 2026-12-01:** cấu trúc thực tế khác sơ đồ dưới đây ở một số chỗ: game nằm ở `src/games/<tên>/` (tên thư mục là `ghepthe`, `tienganh1v1`, `caro1v1`, `hoctoan`, `ransanmoi`, `noitu`, `chemtraicay`); mã dùng chung ở `src/games/shared/` (`mini-game-bridge.js`, `safe-storage.js`, `game-theme.css`, `responsive-base.css`, `sfx.js`, `fx.js`); tài nguyên ở `public/assets/` (`emoji3d/`, `fonts/`, `sfx/`, `jingles/`, `icons/`) kèm `public/ASSETS.md`; thư viện ngoài ở `public/vendor/`; SQL ở `supabase/migrations/001_init.sql`, `002_anticheat.sql`; chưa có `capacitor.config.json` và thư mục `android/` (Phase 4).

> Lưu ý: Giữ nguyên các thư mục cũ hoặc đóng gói sạch vào cấu trúc chuẩn web app để dễ build cả Hosting lẫn Capacitor APK.

```text
MiniGameFun/
├── AGENTS.md                       # Hướng dẫn chuẩn cho mọi AI Agent (Codex, Claude Code, Antigravity...)
├── PLAN_3D_REDESIGN.md             # Tài liệu kế hoạch & checklist tiến độ (file này)
├── package.json                    # Quản lý build tool (Vite / Capacitor CLI)
├── capacitor.config.json           # Cấu hình đóng gói Android APK
├── public/                         # Assets tĩnh root (icons, sw.js, manifest.webmanifest, .well-known)
├── src/                            # Mã nguồn Portal 3D mới (hoặc nâng cấp trực tiếp từ GamePortal/)
│   ├── index.html
│   ├── css/
│   │   ├── tokens-3d.css           # Biến màu, shadow 3D, bevel, safe-area
│   │   ├── layout-3d.css           # Grid, Bottom Dock, Floating HUD, Edge-to-Edge player
│   │   └── components-3d.css       # Card 3D, Button 3D, Podium, Trophy Cabinet
│   ├── js/
│   │   ├── config.js               # APP_CONFIG (adsEnabled: false, Supabase URL/AnonKey)
│   │   ├── api-client.js           # Adapter kết nối Supabase + fallback LocalStorage cho Guest
│   │   ├── auth-ui.js              # Đăng nhập Google / Email / Chơi thử (Guest)
│   │   ├── leaderboard-ui.js       # Bảng xếp hạng 3D Podium & lọc theo game/thời gian
│   │   ├── achievements-ui.js      # Tủ chiến tích 3D & Toast thông báo mở khóa
│   │   ├── stage-3d.js             # Hero WebGL/Three.js nhẹ có Adaptive Quality fallback
│   │   ├── bridge-host.js          # Lắng nghe MiniGameBridge từ iframe các game con
│   │   └── portal.js               # Điều phối chính
│   └── games/                      # 7 game con (copy/link sạch, bỏ ads.js & blogger_template.xml)
│       ├── shared/mini-game-bridge.js
│       ├── ghepthe/
│       ├── tienganh1v1/
│       ├── caro1v1/
│       ├── hoctoan/
│       ├── ransanmoi/
│       ├── noitu/
│       └── chemtraicay/
├── supabase/
│   └── migrations/                 # SQL schema, RLS policies, RPC submit_game_score
└── android/                        # Thư mục Capacitor Android project (tạo ở Phase 4)
```

---

## 6. Lộ Trình Thực Hiện & Checklist Tiến Độ

> **Quy tắc cập nhật:** Khi hoàn thành mỗi mục, AI Agent hoặc lập trình viên đánh dấu `[x]` và ghi ngắn gọn ngày + ghi chú nếu có thay đổi.

### Phase 0: Chuẩn Bị Nền Tảng & Tách Khỏi Blogger
- [x] **0.1.** Khởi tạo `package.json` và cấu trúc thư mục web chuẩn (`src/`, `public/`, `src/games/shared/`) mà không làm hỏng dữ liệu gốc. *(2026-12-01: Thêm `scripts/dev.mjs`, `scripts/build.mjs`, copy 7 game vào `src/games/`)*
- [x] **0.2.** Thiết lập `APP_CONFIG` (`adsEnabled: false`, hỗ trợ môi trường Web/PWA/Capacitor) và dọn bỏ hoàn toàn khối AdSense & SEO dài khỏi trang chủ Portal mới. *(2026-12-01: `src/js/config.js`, gỡ `googlesyndication` khỏi Portal và 7 game trong `src/games/`; 2026-12-01 bổ sung: `ads.js` của 7 game thành stub không quảng cáo, gỡ khối banner/side-ad, đổi link chia sẻ khỏi blogspot, chuyển mã Blogger cũ sang `legacy/`)*
- [x] **0.3.** Tách nội dung Giới thiệu, Chính sách bảo mật, Điều khoản thành modal/trang phụ gọn nhẹ. *(2026-12-01: `#info-modal` trong `src/index.html` & `src/js/portal.js`)*
- [x] **Tiêu chí xong Phase 0:** Đã build thành công `dist/` qua `npm run build`, pass `node --check` toàn bộ JS và xác nhận đủ 7 game tĩnh tại `dist/games/*/index.html` không còn `googlesyndication` hay `srcdoc` Base64. *(Lưu ý: do sandbox chặn loopback HTTP client, bạn có thể chạy `npm run dev` và mở `http://127.0.0.1:4173` để test tương tác trực tiếp trên trình duyệt).*

### Phase 1: Mở Rộng Không Gian Chơi Trên Điện Thoại & Máy Tính Bảng (Edge-to-Edge)
- [x] **1.1.** Sửa triệt để logic `body.is-playing`: áp dụng chế độ ẩn header/nav/footer toàn màn hình cho cả **Mobile & Tablet** (tới `1366px` và thiết bị cảm ứng), dùng `100dvh` + `env(safe-area-inset-*)`. *(2026-12-01: Cập nhật `src/css/style.css`)*
- [x] **1.2.** Thay thanh `.player-control-bar` cố định `58px` bằng **Floating Collapsible HUD** (pill nổi góc trên, tự thu gọn khi chơi). *(2026-12-01: `#player-hud` trong `src/index.html`, `src/css/style.css`, `src/js/portal.js`)*
- [x] **1.3.** Kiểm tra & tinh chỉnh CSS responsive bên trong cả 7 game con để tương thích tỷ lệ màn hình dọc/ngang trên Phone (20:9) và Tablet (4:3), nút chạm tối thiểu `44x44px`. *(2026-12-01: `src/games/shared/responsive-base.css` + `viewport-fit=cover` cho cả 7 game)*
- [ ] **Tiêu chí xong Phase 1:** Test giả lập viewport iPhone (390x844), iPad (768x1024 & 1024x768), Android Tablet ngang/dọc — vùng chơi game chiếm >= 96% diện tích màn hình, không bị thanh cuộn thừa hay cắt góc. *(Đã verify build `dist/` & cú pháp; cần bạn test visual trực tiếp trên trình duyệt qua `npm run dev`).* *(2026-12-01: đã xem ảnh 390×844, 800×360, 1024×768, 768×1024 cho nhiều màn của cả 7 game qua Browser pane; CÒN: iPad thật, điện thoại ngang mọi màn, đo vùng chơi ≥96% (T.4))*

### Phase 2: Thiết Kế Lại Toàn Bộ Layout Theo Phong Cách 3D (Hybrid 3D)
- [x] **2.1.** Xây dựng `tokens-3d.css` & `components-3d.css`: bảng màu không gian 3D, nút bấm nổi có độ dày vật lý, thẻ game 3D cartridge với `perspective` & hiệu ứng nghiêng nhẹ. *(2026-12-01: `src/css/tokens-3d.css`, `src/css/components-3d.css`)*
- [x] **2.2.** Thiết kế lại **Floating 3D Header**, **Bottom 3D Tab Bar** (cho Mobile/Tablet) và **Player HUD Pill**. *(2026-12-01: `src/css/layout-3d.css`, `#bottom-dock`, `#btn-hud-profile` trong `src/index.html`)*
- [x] **2.3.** Xây dựng **Hero 3D Stage** (`stage-3d.js`) dùng Three.js nhẹ có cơ chế tự động giảm tải/fallback về CSS 3D trên máy cấu hình thấp hoặc `prefers-reduced-motion`. *(2026-12-01: `src/js/stage-3d.js`)*
- [x] **2.4.** Thiết kế giao diện 3D cho **Bảng Xếp Hạng (3D Podium Top 1-2-3)**, **Tủ Chiến Tích (3D Trophy Shelf)** và **Hồ Sơ Người Chơi**. *(2026-12-01: `src/js/leaderboard-ui.js`, `src/js/achievements-ui.js`)*
- [ ] **Tiêu chí xong Phase 2:** Giao diện sảnh 3D mượt ở 60fps trên mobile/desktop, chuyển tab mượt mà, không bị vỡ layout ở mọi kích thước màn hình. *(Đã verify `npm run build` & `node --check`; cần test tương tác trên trình duyệt qua `npm run dev`).* *(2026-12-01: giao diện đã đổi sang Candy Pop và xem ảnh sảnh/Đua Top/modal ở desktop và mobile; CÒN: đo 60fps trên máy yếu, xem lại tab Chiến Tích/Hồ Sơ (T.5))*

### Phase 3: Hệ Thống Login, Đua Top & Chiến Tích (Supabase + MiniGameBridge)
- [x] **3.1.** Viết SQL migration (`supabase/migrations/001_init.sql`): các bảng `profiles`, `game_scores`, `user_game_stats`, `achievements`, `user_achievements`, bật RLS và viết RPC `submit_game_score`. *(2026-12-01: `supabase/migrations/001_init.sql` (+ `game_limits`, RPC `get_leaderboard`, `report_achievement`, `import_guest_progress`); CHƯA chạy thử trên Supabase thật)*
- [x] **3.2.** Xây dựng `api-client.js` & `auth-ui.js`: hỗ trợ Đăng nhập Google, Email/Password và **Chơi thử (Guest Mode với LocalStorage, có thể nâng cấp lên tài khoản thật giữ nguyên điểm)**. *(2026-12-01: `src/js/api-client.js` (fetch thuần, không cần thư viện), `auth-ui.js`; Email/Google/Khách + nhập tiến độ Khách; đã test mock, chưa test với Supabase thật)*
- [x] **3.3.** Xây dựng `shared/mini-game-bridge.js` + `bridge-host.js` và tích hợp hook gửi `GAME_SCORE` / `GAME_ACHIEVEMENT` vào từng game: *(2026-12-01: `src/games/shared/mini-game-bridge.js` (tự nhận gameId, tự GAME_READY) + `src/js/bridge-host.js` (kiểm tra origin, iframe, gameId))*
  - [x] `GameGhepThe`
  - [x] `GameHocTiengAnh1v1`
  - [x] `GameCaro`
  - [x] `GameHocToan`
  - [x] `GameRanSanMoi`
  - [x] `GameNoiTu`
  - [x] `GameChemTraiCay`
- [x] **3.4.** Kết nối dữ liệu thật vào màn hình **Đua Top** (lọc theo game, theo tuần/mọi thời đại) và **Thông báo 3D Toast** khi phá kỷ lục hoặc mở khóa chiến tích mới. *(2026-12-01: BXH thật qua `get_leaderboard` (khách: chỉ thành tích cục bộ, bỏ người chơi giả), `toast-3d.js`)*
- [x] **3.5.** *(2026-12-04: project `minigamehub` Sydney, migration 001–007 chạy OK, config.js đã điền, Email + Google chạy, deploy Cloudflare `minigamehub.tnhweb.workers.dev`, admin đã cấp quyền; Google đang ở chế độ Testing – thêm email vào Test users, công khai khi có tên miền riêng)* Thiết lập Supabase thật: tạo project, chạy `001_init.sql` rồi `002_anticheat.sql`, điền `supabase.url`/`anonKey` vào `src/js/config.js`, bật Email (và Google) ở Authentication → Providers, thêm domain vào Redirect URLs; test đăng ký/đăng nhập/ghi điểm/BXH (xem T.2). Không bao giờ dùng `service_role` ở client.
- [ ] **Tiêu chí xong Phase 3:** Người chơi đăng nhập được, chơi xong một ván game bất kỳ sẽ tự động lưu điểm lên server, cập nhật BXH và mở khóa huy hiệu.

### Phase 4: PWA Offline & Đóng Gói Android APK (Capacitor)
- [x] **4.1.** Hoàn thiện `manifest.webmanifest` (đủ bộ icon `192x192`, `512x512` maskable) và `sw.js` (precache App Shell + 7 game con để chơi offline). *(2026-12-01: icon 192/512/maskable trong `public/assets/icons/`; `sw.js` precache 114 file theo phiên bản nội dung do `scripts/build.mjs` sinh; test offline thật trên Chrome: tắt server vẫn mở được Portal + Nối Từ + từ điển. 2026-12-01: PeerJS 1.5.4 và Three 0.170.0 đã chép về public/vendor/, không còn phụ thuộc CDN trừ Google Fonts)* *(2026-12-01: sau đó font cũng đã chép về `public/assets/fonts/`, Portal không còn phụ thuộc CDN nào; precache hiện 233 mục (cần kiểm lại offline: T.6))*
- [ ] **4.2.** Cài đặt và cấu hình Capacitor (`capacitor.config.json`, `@capacitor/android`), cấu hình Immersive Fullscreen, StatusBar, Splash Screen và Haptics. *(2026-12-04 (một phần): đã có `capacitor.config.json` + dependency, xem H.4. CÒN `npx cap add android`, immersive fullscreen/Haptics trong mã native, ảnh splash và icon adaptive: cần cài gói và Android SDK)*
- [ ] **4.3.** Build thử file `.apk` debug/release, kiểm tra thực tế trên điện thoại & máy tính bảng Android (xoay màn hình, offline mode, đăng nhập, âm thanh Web Audio/Web Speech).
- [ ] **Tiêu chí xong Phase 4:** Cài được App từ trình duyệt (PWA) và cài được file `.apk` chạy ổn định trên thiết bị Android thật.

### Phase 5: Triển Khai Production & Chuẩn Bị Tương Lai (AdSense Ready)
- [ ] **5.1.** Deploy lên **Cloudflare Pages** (kết nối Git, cấu hình headers bảo mật & cache).
  - [ ] **5.1a** Thêm `public/_headers` (cache, header bảo mật, CSP — xem H.3) và `public/_redirects` nếu cần.
  - [ ] **5.1b** Kiểm tra sau deploy: Service Worker cập nhật đúng phiên bản (cache cũ bị xóa), manifest/icon, offline, đăng nhập Google với domain thật.
- [ ] **5.2.** Kiểm thử toàn diện (Lighthouse PWA, tốc độ tải, cross-browser iOS Safari / Android Chrome / Desktop).
- [ ] **5.3.** *(Tùy chọn giai đoạn sau)* Khi sẵn sàng bật AdSense trên bản Web: kích hoạt `APP_CONFIG.adsEnabled = true`, kiểm tra lại trang Chính sách & giới thiệu công khai.


---

## 7. Phase 6 – Cải Thiện 7 Game Con (kế hoạch từ đợt review 2026-12-01)

> Chi tiết lý do, vị trí lỗi và ý tưởng: xem [KE_HOACH_CAI_THIEN_7_GAME.md](./KE_HOACH_CAI_THIEN_7_GAME.md) (mục A–E). Mã mục (A4, B3…) trỏ về tài liệu đó.
> **Thứ tự bắt buộc:** 6A làm **trước khi bật Supabase thật** (hoàn tất tiêu chí Phase 3), vì thưởng/BXH vô nghĩa nếu điểm còn farm được. 6B là nền tảng cho 6C–6F. Phase 4 (APK) và Phase 5 (deploy) có thể chạy song song với 6B–6D, nhưng **ảnh bìa/icon (6E) nên xong trước khi build APK bản phát hành**.
> Mức: **S** ≤ nửa ngày · **M** 1–3 ngày · **L** > 3 ngày. Mỗi task tự kiểm bằng `npm run build` + `node --check`, và chơi thử thật trong trình duyệt (hoặc ghi rõ "chưa chạy thử").

### Phase 6A: Chặn Gian Lận & Sửa Lỗi Nặng
**Dùng chung**
- [x] **6A.1** `shared/safe-storage.js`: bọc `localStorage` bằng try/catch, nạp ở cả 7 game; thay mọi `localStorage.getItem/setItem` trực tiếp (Ghép Thẻ, Tiếng Anh `audio.js`, Toán, Caro `selectSkin`). *(A5 · S)* *(2026-12-01: `shared/safe-storage.js` thay localStorage bằng bộ nhớ RAM khi bị chặn, nạp đầu `<head>` cả 7 game; đã test mô phỏng)*
- [x] **6A.2** Gọi `MiniGameBridge.startRound()` ở hàm bắt đầu ván của cả 7 game để `durationSec` đúng. *(A3 · S)* *(2026-12-01: cả 7 game gọi `startRound()`; xác nhận chạy thật ở Caro, Toán, Rắn, Nối Từ)*
- [x] **6A.3** Server: sửa `submit_game_score` — trần điểm theo `mode`/độ khó (bảng `game_limits` thêm cột theo mode), nhận `meta.diff`; client thêm `meta:{diff, usedUndo, usedHint}`; chỉ cộng `isWin` khi thắng thật. *(A4 · M)* *(2026-12-01: `supabase/migrations/002_anticheat.sql` (trần theo mode, meta, thắng bỏ cuộc/quá nhanh không tính, trần XP 1000/ngày); CHƯA chạy trên Postgres/Supabase thật)*
- [x] **6A.4** Điểm theo độ khó + BXH tách theo độ khó (Caro, Nối Từ, Chém Trái Cây, Rắn, Toán, Tiếng Anh). *(A4 · M)* *(2026-12-01 (một phần): điểm theo độ khó đã làm ở cả game và `meta.diff` đã lưu; 2026-12-02: thêm migration `003_leaderboard_by_difficulty.sql` (RPC `get_leaderboard_by_difficulty`), `getLeaderboard({difficulty})` và bộ chọn độ khó ở BXH Portal; CẦN chạy 003 trên Supabase thật và thử với dữ liệu live)*
- [x] **6A.5** Hủy toàn bộ timer khi thoát/chơi lại (token ván) ở Tiếng Anh, Toán, Caro, Ghép Thẻ. *(A6 · S)* *(2026-12-01: token ván + hủy timer ở Tiếng Anh, Toán, Caro, Ghép Thẻ; chạy thật ở Caro/Toán)*
- [x] **6A.6** `shared/p2p-guard.js` + áp dụng cho Caro, Rắn, Nối Từ: chỉ nhận 1 kết nối, kiểm tra kiểu/phạm vi/lượt dữ liệu peer, hủy peer khi rời phòng, báo "đối thủ tạm vắng" khi tab ẩn, timeout kết nối, mã phòng dài hơn, thêm TURN. *(A7 · M)* *(2026-12-01 (một phần): bảo vệ P2P làm riêng trong Caro, Rắn, Nối Từ (không có module chung); 2026-12-02: thêm điểm cấu hình TURN (mảng rỗng, cần điền máy chủ + credential khi triển khai), thông báo 'đối thủ tạm vắng' ở Caro/Nối Từ, mã phòng 8 ký tự ở Rắn/Nối Từ (vẫn nhận mã 6 số cũ); CHƯA thử P2P giữa hai máy thật, chưa có máy chủ TURN; không có module `p2p-guard.js` chung)*
- [x] **6A.7** Xóa quảng cáo còn sót: banner `ads-slot-banner` ở Toán, chữ AdSense trong chính sách Ghép Thẻ, comment AdSense ở các game. *(A8 · S)* *(2026-12-01: đã gỡ banner/comment AdSense; còn vài luật CSS chết `.ads-banner-footer`, `.ad-label` (vô hại))*

**Từng game**
- [x] **6A.8 Ghép Thẻ:** gửi điểm thật `this.score` (+ bonus thời gian/power-up); chặn `?level=N` nhảy màn chưa mở khóa; sửa Undo trừ lượt sai; chống gửi điểm lần hai sau hồi sinh; sửa chữ cứng "Màn 2". *(S)* *(2026-12-01: điểm thật trần 870→4830 theo màn, khóa `?level=`, undo, gửi một lần; chưa chơi thật hết màn)*
- [x] **6A.9 Tiếng Anh:** chỉ dừng timer/bot ở nhánh đúng (hiện dừng trước khi biết đúng/sai); hủy `nextRound` khi về menu; thêm `</div>` thừa và ẩn màn Flashcard khi chơi. *(S)* *(2026-12-01: sửa timer/khóa thẻ sai, hủy nextRound, màn flashcard; ván bắt đầu được, chưa chơi trọn ván)*
- [x] **6A.10 Caro:** kiểm tra nước đi từ peer (kiểu, 0..14, ô trống, lượt, `player` suy ra từ vai); chặn người thứ 3; bỏ qua dữ liệu khi `gameMode !== 'online_p2p'`; rematch có xác nhận; hủy timer bot khi "Ván mới"; thống nhất luật 6+ quân với chữ hướng dẫn; điểm theo cấp độ, dùng undo thì không tính điểm. *(M)* *(2026-12-01: kiểm tra nước đi peer, người thứ 3, rematch xác nhận, heartbeat, mã 8 số, điểm theo cấp độ; test điểm/undo thật, CHƯA test P2P giữa 2 máy)*
- [x] **6A.11 Toán:** hủy timer bot/split; sửa bàn phím số âm và so sánh số "07"; không tính `correctCount` khi sai rồi bấm lại; chỉ cấp `math_genius` ở mức độ ≥ trung bình; dedupe câu sai. *(M)* *(2026-12-01: timer, phím số âm, chỉ tính câu đúng lần đầu, điểm theo độ khó; chạy trọn ván zen: 150 điểm, 1 lần gửi)*
- [x] **6A.12 Rắn:** sửa khai thác kẹo rơi (tổng giá trị = điểm bị trừ); `Number.isFinite` + kẹp `angle`, kiểm tra `skin`/dữ liệu peer; không `isWin` khi thắng do đối thủ rời; kênh PeerJS tin cậy cho `match_start`/`game_over`; ẩn modal kết quả khi đấu lại; chống `endMatch` gọi hai lần. *(M)* *(2026-12-01: kẹo rơi, dữ liệu peer, thắng oan, endMatch một lần; test vs_bot gửi 1 lần, CHƯA test online)*
- [x] **6A.13 Nối Từ:** xác thực nước đi online bằng `Dict.resolve`; chỉ nhận `hello` khi ở phòng chờ và `peer.destroy()` khi rời; deadline dự phòng chống treo ván; chỉ gửi số từ của người chơi + `meta:{diff,rule}`. *(M)* *(2026-12-01: xác thực từ online, chống treo ván, điểm theo từ của người chơi; test vs_bot gửi 1 lần (7 từ = 10 điểm), CHƯA test online)*
- [x] **6A.14 Chém Trái Cây:** theo dõi con trỏ theo `pointerId` (đa chạm); flush combo trước khi tính điểm; không tính mất mạng khi quả sinh lệch ngoài biên; kỷ lục và `submitScore.mode` theo `mode+độ khó`; pause cả khi `pagehide`. *(M)* *(2026-12-01: đa chạm theo pointerId, flush combo, kỷ lục theo độ khó; vuốt đa chạm giả lập không lỗi, chưa test thiết bị cảm ứng)*
- [ ] **Tiêu chí xong 6A:** không còn lỗi mức CAO trong KE_HOACH mục B; mỗi game có kịch bản thử "làm giả" (gửi dữ liệu xấu / thoát giữa ván / hai tab) được ghi lại và không còn cộng điểm bất thường; SQL migration cập nhật chạy được trên Supabase thật.

### Phase 6B: Nền Tảng Dùng Chung (Theme, Khung Màn, Âm Thanh, Hiệu Ứng)
- [x] **6B.1** `shared/game-theme.css`: token màu/viền/bóng/font, nút, thẻ, chip, modal theo Candy Pop + một màu nhấn mỗi game; token chuyển động (120/220/400ms, đường cong). *(D1.1, E1.1 · M)* *(2026-12-01: `shared/game-theme.css` (token `--cp-*`, nút/thẻ/chip/modal, nền chấm bi) + `css/candy.css` riêng từng game với màu nhấn riêng; token chuyển động đầy đủ chưa có)*
- [x] **6B.2** Khung màn chuẩn *Menu → Chơi → Kết quả*; chuyển bài SEO/luật chơi vào modal "Cách chơi" ở cả 7 game. *(D1.2 · M)* *(2026-12-02: modal "Cách chơi" (`HowToPlay` dùng chung) đã nối vào 7 game, Ghép Thẻ giữ modal riêng; khung Menu→Chơi→Kết quả đã có phần Kết quả (`ResultScreen`), màn Menu mỗi game vẫn giữ bố cục riêng. Menu 7 game vừa một màn hình ở 390×844 và 1024×768 (đã đo; màn ngang thấp như 800×360 vẫn cuộn trong khung). Caro thiếu `.hidden` nên menu hiện nhầm khối ẩn, đã sửa; Toán gập "Tùy chọn thêm" trên điện thoại)*
- [x] **6B.3** Màn kết quả chung (`shared/result-screen.js`): sao, điểm, so kỷ lục, XP, chiến tích mới, nút Chơi lại / Về sảnh / Chia sẻ; nhận dữ liệu từ phản hồi `submitScore` (Portal gửi lại `GAME_SCORE_RESULT`). *(D1.3 · M)* *(2026-12-02: `shared/result-screen.js/.css` (`ResultScreen.show/hide/isOpen`: sao, điểm đếm tăng, so kỷ lục, XP/lên cấp, chiến tích mới, Chơi lại/Về sảnh/Chia sẻ, tự nhận `portal-score-result` đến sớm hoặc trễ, vẫn chạy khi không có Portal) đã nối vào cả 7 game, giữ modal cũ làm fallback; đã xem ảnh ở 390×844, 800×360, 768×1024 bằng dữ liệu mẫu trong Hoc Toan; 2026-12-02 đã chơi thật đến hết ván (đường THUA) ở cả 7 game + "Chơi lại" ở Caro/Chém/Nối Từ/Rắn/Tiếng Anh, và trong Portal thật (Rắn) màn kết quả nhận đúng "+XP" và so kỷ lục; phát hiện và sửa 2 lỗi sập do 6B.9 (Caro thiếu `playShared`, Chém Trái Cây gán vào getter `isMuted`) mà `node --check` không bắt được; CHƯA thử đường THẮNG/kỷ lục mới/lên cấp/chiến tích, online/rematch/đối thủ rời, đăng nhập thật))*
- [x] **6B.4** `shared/sfx.js`: một `AudioContext`, bus âm lượng, bộ giọng chuẩn; đồng bộ với `PORTAL_USER_CONTEXT.soundEnabled`; cài đặt nhạc/hiệu ứng/giọng đọc trong Hồ sơ Portal; tự tắt khi ẩn. *(D5.1, D5.2 · M)* *(2026-12-01 (một phần): `shared/sfx.js` (một AudioContext, bus, mẫu CC0 tải lười + âm tổng hợp dự phòng, bật/tắt dùng chung qua localStorage, rung); Portal đã dùng; 7 game đã nạp file nhưng 2026-12-02: 7 game đã ủy quyền sang `Sfx.play` (6B.9), `audio.js` riêng chỉ còn là dự phòng khi không có `Sfx`; Hồ sơ Portal có thêm hàng "Âm thanh": công tắc Nhạc, Giọng đọc (`Sfx.setVoiceEnabled`, Toán và Tiếng Anh tôn trọng) và thanh Âm lượng; đã thử bật/tắt + lưu localStorage và chặn đọc ở Tiếng Anh; CHƯA nghe thử bằng loa, chưa thử giọng đọc Toán; hiện game chưa phát nhạc nền nên công tắc Nhạc mới chỉ lưu cài đặt)*
- [x] **6B.5** `shared/fx.js`: bể hạt/confetti dùng chung, preset (pháo giấy, tia sáng, sao, kẹo), giới hạn hạt theo thiết bị; thay 4 bản confetti riêng. *(E4 · M)* *(2026-12-01 (một phần): `shared/fx.js` (confetti, nổ hạt, sao, chữ bay, rung, nảy, tự hạ chất lượng theo FPS, tôn trọng giảm chuyển động); Portal đã dùng; 2026-12-02: 4 bản confetti riêng (Caro, Ghép Thẻ, Toán, Tiếng Anh) đã thay bằng `FX.preset` trong 6B.10; Caro còn thẻ `#confetti-container` rỗng trong HTML)*
- [x] **6B.6** Công tắc hiệu ứng 3 mức (Đầy đủ/Gọn/Tắt) đọc từ `prefers-reduced-motion` + cài đặt Portal, truyền qua `PORTAL_USER_CONTEXT`; `shared` helper `Motion.level()`. *(E1.2 · M)* *(2026-12-02: `shared/motion.js` (Motion.level/set, 3 mức, mặc định theo prefers-reduced-motion, tương thích khóa cũ `mg_fx_3d`), lựa chọn trong Hồ sơ Portal, FX/rung/CSS đọc Motion, `fxLevel` truyền qua `PORTAL_USER_CONTEXT`; CHƯA thử trên trình duyệt))*
- [x] **6B.7** Tự hạ chất lượng theo FPS + tạm dừng animation/canvas khi tab/iframe ẩn. *(E1.4, E1.5 · M)* *(2026-12-02: tạm dừng canvas FX và animation CSS khi tab/iframe ẩn (class `is-hidden`); tự hạ hạt theo FPS đã có sẵn trong `fx.js`; vòng lặp riêng của từng game chưa đụng; CHƯA thử trên trình duyệt))*
- [x] **6B.8** Chép font (Nunito, Baloo 2) và ảnh `blogger.googleusercontent.com` của Ghép Thẻ vào `public/`; bỏ phụ thuộc Google Fonts; thêm vào precache. *(A11 · S)* *(2026-12-01 (một phần): font Baloo 2 + Nunito đã chép về `public/assets/fonts/`, gỡ hoàn toàn Google Fonts khỏi Portal và 7 game; 2026-12-02: 7 ảnh level1–7 đã chép về `public/assets/ghepthe/`, game.js dùng đường dẫn nội bộ, precache 238→246; còn `og:image` của Ghép Thẻ trỏ ảnh banner_facebook trên Blogger vì thẻ chia sẻ cần URL tuyệt đối)*
- [x] **6B.9** Nối `Sfx` vào 7 game: thay/ủy quyền `audio.js` riêng của từng game cho `Sfx.play(...)` (click, đúng, sai, combo, thắng, thua), đồng bộ bật/tắt tiếng với Portal; giữ giọng đọc Web Speech của Tiếng Anh/Toán riêng; nhạc nền tự giảm khi có giọng đọc. *(D5.1 · M)* *(2026-12-02: `audio.js` của cả 7 game ủy quyền sang `Sfx.play` khi có tên âm, giữ Web Audio cũ làm dự phòng, đồng bộ bật/tắt với Sfx; Toán/Tiếng Anh vẫn dùng Web Speech và `Sfx.duck`. CHƯA nghe thử trên trình duyệt/thiết bị)*
- [x] **6B.10** Nối `FX` vào 7 game: thay 4 bản confetti riêng (Caro, Ghép Thẻ, Toán, Tiếng Anh) bằng `FX.preset('win'|'record')`, thêm `FX.pop/shake/floatText` ở các điểm đúng/sai/combo; tôn trọng `prefers-reduced-motion` và công tắc hiệu ứng. *(E4 · M)* *(2026-12-02: đã nối FX vào cả 7 game; bỏ 4 bản confetti riêng ở Caro, Ghép Thẻ, Toán, Tiếng Anh (Caro giữ hàm `triggerConfetti` rút gọn gọi `FX.preset('win')`, thẻ `#confetti-container` còn trong HTML nhưng không dùng); công tắc hiệu ứng 3 mức vẫn chờ 6B.6. CHƯA xem hiệu ứng trên trình duyệt/thiết bị yếu, chưa đo FPS)*
- [x] **6B.11** Chốt một giá trị `--portal-hud-offset` đúng bằng độ rộng thật của HUD nổi Portal (~85px, tốt nhất đo bằng JS rồi truyền qua bridge) và bỏ các phần cộng thêm 12–30px trong từng `candy.css`. *(K.1 · S)* *(2026-12-02: Portal đo nút thu gọn của HUD nổi CHỈ khi HUD đã thu gọn và đo lại khi class/kích thước đổi (`hudOffset` kẹp 56–120px, mặc định 84px; ~84px ở hầu hết game, Caro ~108px vì biểu tượng game rộng hơn); đã bỏ các phần cộng thêm 6–30px bên trái trong 7 `candy.css`; đã đo trong Portal thật ở 390×844 cả 7 game và 800×360 (Ghép Thẻ, Tiếng Anh): không phần tử nào của game chồng lên HUD, trừ dòng thông báo giọng đọc của Toán chạm HUD ~6px khi máy không có giọng Việt; CHƯA đo 768×1024/1024×768 và các màn đang chơi/kết quả ở từng game)*
- [x] **6B.12** Hợp đồng bridge hai chiều: Portal gửi lại `GAME_SCORE_RESULT` (XP, kỷ lục, chiến tích mới) cho game; game hiển thị trên màn kết quả chung (6B.3); thêm `PORTAL_FX_LEVEL`. *(M)* *(2026-12-02: Portal gửi `GAME_SCORE_RESULT` đúng iframe vừa nộp điểm + `PORTAL_FX_LEVEL`; game hiển thị qua màn kết quả chung (6B.3)))*
- [ ] **Tiêu chí xong 6B:** cả 7 game dùng chung theme/khung/sfx/fx/result; tắt hiệu ứng ở Portal thì game cũng tắt; không tăng quá 150KB tổng gói shared.

### Phase 6C: Mobile Edge-to-Edge & Bố Cục Từng Game
- [x] **6C.1** Class `in-portal` trong `responsive-base.css`: ẩn header/SEO/footer, `100dvh`, safe-area; `--portal-hud-offset` do bridge đặt; HUD game chừa chỗ cho HUD nổi của Portal. *(A1, A2 · M)* *(2026-12-01 (một phần): cờ `in-portal` đặt sớm ở `safe-storage.js`, các game dùng `100dvh` + safe-area; LƯU Ý `--portal-hud-offset`=56px nhưng HUD Portal thực tế ~85px nên từng game tự cộng thêm 12–30px)* *(2026-12-02: `--portal-hud-offset` do bridge đo thật (6B.11), `in-portal` + `100dvh` + safe-area ở `responsive-base.css`/`game-theme.css`; menu 7 game vừa màn hình ở 390×844 và 1024×768 (6B.2))*
- [x] **6C.2** Khả năng tiếp cận: bỏ `user-scalable=no`, `aria-label`/`aria-live`, nút ≥ 44px, `prefers-reduced-motion`. *(A9 · S)* *(2026-12-02: Portal + 7 game bỏ `user-scalable=no`/`maximum-scale`, nút chỉ có biểu tượng có `aria-label`, vùng trạng thái/toast `aria-live`, modal `role="dialog"`, nút/ô chạm ≥44px (đo bằng script ở 390×844: không còn nút nhỏ hơn 44px trừ ô cờ Caro và checkbox Toán nằm trong nhãn lớn), có `prefers-reduced-motion`; CHƯA thử với trình đọc màn hình thật)*
- [x] **6C.3** **Ghép Thẻ:** bàn ~70% chiều cao, tên màn + tiến độ, gom chip vào menu ⚙️, khay + power-up cố định đáy, đo lại kích thước bàn khi xoay (`ResizeObserver`). *(S–M)* *(2026-12-01: giao diện Candy Pop + bàn lớn hơn, chừa HUD; xem ảnh 390×844, 800×360, 1024×768, 768×1024)*
- [x] **6C.4** **Tiếng Anh:** thẻ hình lớn + nút loa giữa; bố cục ngang 2 người đối diện đầy đủ; ẩn chữ theo cấp độ (Dễ/Vừa/Khó). *(M)* *(2026-12-01: giao diện Candy Pop, split_screen xoay đối diện; xem ảnh 390×844, 800×360, 1024×768 (chưa ẩn chữ theo cấp độ))*
- [x] **6C.5** **Caro:** bàn theo `min(vw,vh)`, chạm 2 lần xem trước, zoom/pan, thanh "Lượt của ai" nổi, chấm nước vừa đi. *(M)* *(2026-12-01: giao diện + bàn cờ theo `min(vw, vh)`, 3 cột khi ngang; 2026-12-02: chạm 2 lần xem trước + nút xác nhận đã làm, thử bằng click giả lập ở con trỏ thô; chưa có zoom/pan)*
- [x] **6C.6** **Toán:** bàn phím số lớn dưới cùng, hình minh họa nhóm đồ vật cho lớp nhỏ, nút ≥ 44px. *(S)* *(2026-12-01: giao diện + phím số 3D; xem ảnh 390×844 và 800×360)*
- [x] **6C.7** **Rắn:** joystick nổi nửa trái + nút tăng tốc nửa phải, HUD giữa-trên, canvas dùng `devicePixelRatio`, edge-to-edge tablet/ngang. *(M)* *(2026-12-01 (một phần): giao diện + edge-to-edge + HUD dời sang phải; CHƯA làm joystick nổi/dpr (kích thước joystick giữ như cũ))* *(2026-12-02: joystick nổi nửa trái (hiện tại điểm chạm, thả thì ẩn), nút tăng tốc nửa phải, HUD giữa-trên, canvas theo `devicePixelRatio` (tối đa 2); đã thử bằng sự kiện giả lập ở 375×812 (tâm joystick đúng điểm chạm, hướng rắn đổi theo kéo); CHƯA thử trên cảm ứng thật)*
- [x] **6C.8** **Nối Từ:** `100dvh` + xử lý bàn phím ảo (`visualViewport`), thu gọn danh sách chuỗi, ô nhập dính trên bàn phím, bỏ autofocus mỗi lượt. *(M)* *(2026-12-01: giao diện + `100dvh`, chuỗi từ cuộn trong, ô nhập dưới; chưa thử bàn phím ảo thật)*
- [x] **6C.9** **Chém Trái Cây:** canvas `100dvh`, HUD hai góc chừa chỗ Portal, menu chế độ bằng thẻ lớn, xử lý xoay màn hình giữa ván. *(M)* *(2026-12-01: `.stage` lấp đầy `100dvh`, HUD overlay; chưa xử lý nút âm thanh trong ván)*
- [ ] **6C.10** Chụp/đo lại **cả 7 game** ở 390×844, 800×360, 768×1024, 1024×768 cho đủ các màn (menu, đang chơi, kết quả, modal, online/phòng chờ); ghi vào file này màn nào còn tràn/chồng HUD. Hiện nhiều màn mới xem ở một vài kích thước. *(T.4 · M)* *(2026-12-02 (một phần): đã đo bằng script menu + đang chơi cả 7 game ở 390×844, 800×360, 768×1024, 1024×768 trong Portal: đang chơi không tràn/không chồng HUD; sửa Ghép Thẻ 1024×768 bị Portal HUD che nút chủ đề/thanh thời gian. Menu ngang 800×360 của Tiếng Anh, Toán, Rắn, Nối Từ phải cuộn dọc (chấp nhận); menu Toán 390×844 không tràn ngang (phần "off2" chỉ là nội dung dưới màn, cuộn được); 2026-12-03: `ResultScreen` (Toán, Rắn, Chém, Nối Từ) vừa màn ở 390×844 và 800×360, nút ≥45px. 2026-12-03: `#screen-gameover` của Tiếng Anh và Caro vừa màn ở 800×360, nút ≥51px (Caro có thanh cuộn dọc nhỏ bên phải). 2026-12-03: modal cửa hàng Toán, modal kết quả Rắn/Nối Từ vừa màn 800×360, nút ≥44px (quét tự động, Tiếng Anh/Chém không có modal ẩn dạng này). CHƯA đo: online/phòng chờ)* *(2026-12-04: màn phòng chờ online (`#screen-room`, kèm hộp mã phòng) của Rắn và Nối Từ đo ở 390×844, 800×360, 1024×768 (Rắn thêm 768×1024): không phần tử nào tràn ngang, nút ≥44px; ở 800×360 màn cuộn dọc (chấp nhận). Dùng cách bỏ ẩn màn bằng JS, chưa nối P2P thật; 2026-12-04: `#online-panel` của Caro (kèm hộp mã phòng) đo ở 4 kích thước: không tràn ngang, nút/ô nhập ≥44px, cuộn dọc ở màn thấp)*
- [x] **6C.11** Sửa các lỗi giao diện đã biết: K.2 (toast che hub split), K.3 (tên bị cắt, thanh thời gian thiếu mức vàng), K.4 (nút âm thanh trong ván Chém Trái Cây), K.5 (nút "Về Sảnh Chính" của Rắn). *(S–M)* *(2026-12-02: K.2 toast "hết giờ" Tiếng Anh chuyển vào hub và canh giữa; K.3 Nối Từ tên không còn bị cắt, thanh thời gian xanh→vàng→đỏ (đã xem); K.4 Chém có nút âm thanh trong ván (đã bấm thử, đồng bộ `Sfx`); K.5 đọc mã nút "Về Sảnh Chính": handler gắn đúng, CHƯA bấm ở màn kết quả thật)*
- [ ] **6C.12** Ghép Thẻ: bàn lớn hơn khi viewport thấp; xem ảnh modal thắng/hồi sinh/chủ đề/chia sẻ, bục chờ có thẻ, màn 2–6 (K.6). *(S–M)* *(2026-12-02 (một phần): header gọn khi màn thấp, modal vừa màn hình và cuộn trong, bàn chạy ở 390×844, 390×600, 800×360; bố cục ngang 800×360 đã làm (bàn trái, khay + power-up phải, thẻ ~45px) và né Portal HUD ở 1024×768; 2026-12-03: 7 modal (chủ đề, hướng dẫn, riêng tư, thua, thắng, quảng cáo thưởng, chia sẻ) nằm trọn trong màn 800×360, cuộn bên trong khi dài, nút ≥44px (đã sửa nút 43px/37px); thắng đã xem ảnh. 390×844 cũng nằm trọn màn, nút ≥44px; 2026-12-03: phát hiện bàn 800×360 chỉ cao ~193px (thẻ ~24px) vì `grid-row: 1 / -1` chỉ phủ 3 hàng; đổi thành `1 / span 5` → bàn cao 352px, thẻ ~45px ở màn 1, 3, 5, 7 (đã xem ảnh màn 7); 1024×768: thẻ ~68px, không tràn, không chồng HUD (màn 1, 7; đã xem ảnh). Việc 6C.12 coi như xong về bố cục, chỉ còn chưa xem modal ở 1024×768)* *(2026-12-04: màn 2, 4, 6 đã đo: 18/36/66 thẻ đều nằm trọn màn hình, không tràn ngang; 800×360 thẻ ~45px (màn 4, 6, tải mới), 390×844 ~54px, 1024×768 ~68px (màn 2), 768×1024 ~54px (màn 2); chưa xem ảnh, chưa đo modal ở 1024×768, bục chờ có thẻ chưa đo)*
- [ ] **6C.13** Thử bàn phím ảo thật của Nối Từ (iOS/Android) và đa chạm Chém Trái Cây, joystick Rắn trên cảm ứng. *(T.4 · S)*
- [x] **6C.14** HUD nổi của Portal trên điện thoại hiện đủ 4 nút (Về Sảnh, Chơi Lại, Chia Sẻ, Toàn MH): dưới 700px HUD xuống 2 hàng (tên game trên, 4 nút chia đều có nhãn dưới), thu gọn thì còn một nút tròn; hàng chọn phạm vi số/bảng cửu chương/độ khó bot của Toán xuống dòng thay vì tràn khỏi thẻ. *(2026-12-01: `src/css/theme-candy.css`, `src/games/hoctoan/css/candy.css`; đã đo ở 390px và 360px: 4 nút nằm trọn trong màn hình; quét 6 game còn lại ở 360px không còn phần tử nào tràn ngang ở màn đầu)*
- [ ] **Tiêu chí xong 6C:** test iPhone 390×844, iPad 768×1024/1024×768, điện thoại ngang ~800×360: vùng chơi ≥ 96% màn hình, không thanh cuộn thừa, không HUD che nhau, nút chạm ≥ 44px.

### Phase 6D: Giữ Chân Người Chơi (Thử Thách, Chiến Tích, Kỷ Lục)
- [x] **6D.1** Kỷ lục cá nhân hiển thị trên thẻ game và màn kết quả ("+120 so với kỷ lục"). *(S)* *(2026-12-03: thẻ game Portal đã có "🏆 Kỷ lục: N điểm"; màn kết quả chung giờ ghi "Kỷ lục mới! +120 so với kỷ lục cũ" khi game truyền `best` là kỷ lục trước ván; đã thử bằng `ResultScreen.show` giả, CHƯA thử bằng ván thật của từng game — một số game có thể chưa truyền `best`)*
- [ ] **6D.2** Thử thách hằng ngày: seed theo ngày, mỗi game khai báo 2–3 nhiệm vụ; tiến độ + chuỗi ngày + thưởng XP trong Portal (bảng `daily_challenges`, RPC). *(A12 · M)* *(2026-12-03 (một phần, phía client): `src/js/daily.js` + `css/daily.css` — thẻ "Thử thách hôm nay" ở Sảnh, 3 nhiệm vụ sinh theo seed ngày (chơi N ván, chơi 1 game, đạt điểm ở 1 game), chuỗi ngày, thưởng XP 50 + 10×chuỗi (tối đa 7) CHỈ cho hồ sơ Khách; đã thử: 3 lần nộp điểm giả hoàn thành nhiệm vụ, XP và chuỗi đúng. 2026-12-03: thẻ ở 390px không tràn (đã xem ảnh); chuỗi giữ khi hoàn thành hôm qua, về 0 khi cách 3 ngày (đã thử bằng dữ liệu giả). CÒN: bảng `daily_challenges` + RPC để tài khoản đăng nhập nhận XP, nhiệm vụ riêng từng game, thử đúng lúc qua nửa đêm)*
- [x] **6D.3** Chiến tích bậc thang (10/25/50, đồng/bạc/vàng) và chiến tích mới theo từng game (qua màn 7, không dùng power-up, hạ bot Khó, 100 kẹo…). *(S–M)* *(2026-12-03 (một phần): 20 chiến tích bậc thang theo số ván thắng (7 game × Đồng 10/Bạc 25/Vàng 50, Caro dùng `caro_master` làm Đồng) trong `api-client.js`; `supabase/migrations/004_tiered_achievements.sql` thêm hàng tương ứng — CHƯA chạy trên Supabase thật; đã thử chế độ Khách: 25 ván thắng Caro mở khóa Đồng và Bạc, tab Chiến Tích hiển thị 26 thẻ; 2026-12-03: thêm 5 chiến tích riêng từng game (metric, báo qua `unlockAchievement`): `sheep_lvl7` (qua Màn 7), `sheep_pure` (thắng màn không dùng hoàn tác/trợ giúp), `caro_hard` (hạ Bot Caro Khó), `snake_hard` (hạ Bot Rắn Rồng Lửa), `fruit_score` (300 điểm một ván Chém Trái Cây); `supabase/migrations/005_game_achievements.sql` — CHƯA chạy trên Supabase thật; đã thử Khách: báo 5 khóa → cả 5 mở khóa, tab hiện 31 thẻ, `fruit_score` báo 5000 bị kẹp về 300; CHƯA chơi ván thật để kích hoạt từng cái; 2026-12-03: thêm 6 chiến tích cho Toán (`math_perfect`, `math_bot_hard`), Tiếng Anh (`eng_bot_hard`, `eng_perfect`), Nối Từ (`noitu_hard_win`, `noitu_streak_40`) + `supabase/migrations/006_game_achievements_2.sql` (CHƯA chạy trên Supabase thật); Codex gắn lệnh báo vào game.js (chỉ thêm dòng, đã đọc diff, `check.mjs` 0 lỗi); CHƯA chơi ván thật để kích hoạt từng cái. Cả 7 game giờ đều có chiến tích riêng)*
- [x] **6D.4** Lưu tiến trình: màn đã mở khóa (Ghép Thẻ), nút "Tiếp tục". *(S)* *(2026-12-03 (một phần): Ghép Thẻ lưu `sheep_last_level` và tự vào màn gần nhất nếu đã mở khóa (đã thử 2 trường hợp: mở/chưa mở); 2026-12-03 (Codex viết, Claude sửa chữ hỏng và kiểm tra): nút "Chọn màn" ở header Ghép Thẻ mở hộp thoại có "Tiếp tục (Màn N)" (chỉ khi N>1) và danh sách chơi lại các màn đã mở khóa; đã thử ở 390×844: nút 44px, Tiếp tục/chọn màn 2 chạy đúng. 2026-12-03: nút "Chơi tiếp: <tóm tắt>" (lưu cài đặt ván gần nhất khi bắt đầu ván) đã có ở Chém Trái Cây, Nối Từ, Toán, Tiếng Anh (Codex viết, Claude sửa chữ hỏng và thử Toán + Tiếng Anh: nút 47px, bấm vào chạy đúng cài đặt cũ; Chém Trái Cây/Nối Từ mới chạy `node --check`, chưa thử bằng ván). Rắn Săn Mồi (Codex viết, lưu độ khó/luật/skin) và Caro (Claude viết, lưu độ khó) đã thử thật: lưu khi bắt đầu ván, tải lại thấy nút đúng nhãn, bấm vào vào ván đúng cài đặt. Các game không có chế độ online/2 người trong nút này. CÒN: thử Chém Trái Cây và Nối Từ bằng ván thật. 2026-12-05: Toán bỏ nút "Chơi tiếp", thay bằng "Tiếp tục" Hành trình và bảng Luyện tự do nhớ cài đặt (6J.1))*
- [ ] **6D.5** Elo online cho Caro (cần server xác nhận kết quả hai phía) + BXH Elo. *(M)*
- [x] **6D.6** Ôn tập lặp lại ngắt quãng + "Ôn từ sai" (Tiếng Anh); ôn câu sai có giải thích (Toán). *(M)* *(2026-12-03 (một phần, Tiếng Anh): `tienganh1v1/js/review.js` ghi từ người chơi 1 trả lời sai/hết giờ khi đấu Bot; ~40% vòng sau ưu tiên từ đó, vòng hiện "🔁 Ôn lại"; đúng 3 lần liên tiếp thì bỏ khỏi danh sách. Đã thử: ép 40 từ cần ôn, ván 8 vòng có 4 vòng ôn lại; logic đúng/sai/xóa đúng. Toán: màn kết quả đã liệt kê câu sai kèm đáp án từ trước, nay thêm lời giải ngắn "💡" (Việt/Anh, theo phép tính, dạng so sánh, số còn thiếu) — đã chơi thật 1 ván, thấy lời giải trong danh sách; chưa xem ảnh ở 390px, chưa thử bản tiếng Anh. 2026-12-03 (Codex viết, Claude sửa và kiểm tra): Tiếng Anh có nút "Ôn từ sai (N)" ở menu theo chủ đề, hộp liệt kê từ + nút "Luyện các từ này" (ván Bot chỉ lấy từ cần ôn), chế độ 2 người cũng ghi nhận; Toán: màn kết quả chung có nút "Làm lại các câu sai" (thêm `extraAction` cho `ResultScreen`), lượt ôn không tính điểm, kết thúc "Đã sửa X/Y câu". Đã thử thật: Toán sai 3 câu rồi sửa 3/3; Tiếng Anh ép 6 từ cần ôn, mở hộp 6 dòng, ván luyện lấy đúng từ trong danh sách. CHƯA thử: bản tiếng Anh của Toán, ảnh ở đúng 390px (khung thử lệch 610px), Tiếng Anh chế độ 2 người bằng ván thật, ôn lặp lại theo lịch ngày)*
- [ ] **Tiêu chí xong 6D:** người chơi có lý do quay lại mỗi ngày (nhiệm vụ + chuỗi), thấy rõ tiến bộ (kỷ lục, chiến tích bậc thang), tất cả đồng bộ với tài khoản khi đăng nhập.

### Phase 6E: Hình Ảnh, Icon & Âm Thanh
- [ ] **6E.1** Ảnh bìa mỗi game (~800×450 WebP < 60KB, cùng phong cách) cho thẻ Portal và `og:image`. *(D3.2 · M)*
- [ ] **6E.2** Bộ SVG/sprite icon thống nhất cho nút, power-up, chiến tích; giữ emoji cho nội dung học nhưng **kiểm duyệt từ vựng** (stomach 🤰, eraser, sharpener, dress/skirt, jacket/coat, tractor/bulldozer…). *(D3.3 · L)* *(2026-12-01 (một phần): 55 emoji 3D (Fluent Emoji, MIT) dùng ở Portal: thẻ game, dock, hero, avatar, chiến tích, BXH, toast; trong game vẫn dùng emoji hệ thống; chưa kiểm duyệt từ vựng Tiếng Anh hết)*
- [ ] **6E.3** Icon ứng dụng: adaptive icon (lớp trước + nền), themed icon Android 13, ảnh splash, `shortcuts` trong manifest mở thẳng từng game. *(D4 · M)* *(2026-12-03 (một phần): manifest có `shortcuts` mở thẳng 7 game (icon SVG; CHƯA thử trên Android thật, Chrome có thể đòi PNG); CÒN adaptive icon, themed icon, splash)*
- [ ] **6E.4** Icon từng game (SVG 96×96) + huy hiệu chiến tích 3 bậc + favicon động theo game. *(D4 · M)* *(2026-12-03 (một phần): 7 icon game SVG 96×96 tự vẽ trong `public/assets/gameicons/` (ghi ASSETS.md) + favicon động đổi theo game khi chơi, trả lại khi về Sảnh — đã thử trong Browser pane (đổi/trả đúng); CÒN huy hiệu chiến tích 3 bậc; icon vẽ đơn giản, nên chỉnh tay Ghép Thẻ/Caro cho đẹp hơn)*
- [ ] **6E.5** Bộ linh vật/nhân vật chung (SVG) cho menu, kết quả, bot. *(D3.1 · L)* *(2026-12-03 (một phần): linh vật "Kẹo" 4 tư thế SVG tự vẽ trong `public/assets/mascot/` (ghi trong ASSETS.md), đã gắn vào hero Portal (vẫy tay, nhún nhẹ) và màn kết quả chung (thắng = cổ vũ, thua = buồn) — đã xem ảnh desktop và màn kết quả giả ở Toán; đã gắn thêm vào banner chào của Caro/Nối Từ/Rắn/Chém Trái Cây và menu Tiếng Anh (xem ảnh Caro, Nối Từ, Tiếng Anh ở 390px); chưa xem trên mobile)* — **2026-12-03 (thêm):** Kẹo vẫy tay ở thanh chào của Toán, Kẹo suy nghĩ ở hộp "Chọn màn chơi" của Ghép Thẻ, Kẹo buồn thay emoji ở hộp thua cũ của Ghép Thẻ (`.mascot-bar-left::before`, `#level-select-modal`, `#game-over-icon` trong `shared/juicy.css`); màn tải Portal dùng Kẹo suy nghĩ (6F.5); đã xem ảnh Toán và hộp chọn màn Ghép Thẻ. Ghi chú: Ghép Thẻ không có menu riêng (vào thẳng ván). CÒN: linh vật cho bot (Gấu AI/Thỏ-Cáo-Sư Tử vẫn là emoji), chưa xem trên mobile/hộp thua thật.
- [ ] **6E.6** Nhạc nền vòng lặp ngắn (≤ 150KB mỗi bài, giấy phép rõ ràng), tự giảm khi có giọng đọc; cùng một âm giai cho hiệu ứng. *(D5.3, D5.4 · M)* *(2026-12-01 (một phần): đã có 9 jingle CC0 (win/up/lose) và 23 hiệu ứng CC0 trong `public/assets`; CHƯA có nhạc nền dài; jingle được phân loại tự động, cần nghe lại)*
- [ ] **6E.7** Giọng đọc thu sẵn ~50 từ cơ bản + câu cổ vũ làm dự phòng offline; banner khi máy thiếu giọng. *(D5.5 · L)*
- [x] **6E.8** Rung (web + Capacitor Haptics) có công tắc; âm thanh không gian cho Rắn/Chém Trái Cây. *(D5.7, D5.8 · S–M)* — **2026-12-03:** `shared/sfx.js`: công tắc rung `mg_haptic_on` (`Sfx.isHapticsEnabled/setHapticsEnabled`), `vibrate` dùng Capacitor Haptics nếu có (`Capacitor.Plugins.Haptics`) rồi mới tới `navigator.vibrate`, tôn trọng giảm chuyển động; nút "Rung" trong Hồ sơ; `Sfx.panFor(x,width)` + giới hạn 8 âm chồng nhau (trừ jingle thắng/thua); Rắn: ăn mồi pan theo vị trí + rung khi chết; Chém Trái Cây: chém/bom/trượt pan theo vị trí quả + rung khi chạm bom. Đã thử: nút bật/tắt + lưu, tắt thì chặn rung, giá trị pan, hai game chạy không lỗi. CHƯA thử: nghe pan bằng tai nghe, rung trên điện thoại/APK thật (plugin Haptics chưa cài trong Capacitor), pan tiếng thua/va chạm của Rắn (đang ở giữa).
- [ ] **6E.9** Nghe lại 9 jingle trong `public/assets/jingles` (đang phân loại tự động theo cao độ, chưa nghe bằng tai), đổi tên/tuyển lại cho đúng cảm xúc thắng/lên cấp/thua. *(S)*
- [ ] **6E.10** Dùng emoji 3D ở trong game (nút, power-up, thẻ chọn chế độ) thay emoji hệ thống; kiểm duyệt toàn bộ từ vựng Tiếng Anh (K.9). *(M)*
- [ ] **6E.11** Tìm nhạc nền vòng lặp CC0/CC-BY (kiểm tra giấy phép từng trang trên OpenGameArt hoặc nguồn tương đương), nén ≤ 150KB, thêm vào `public/assets/music/` và `ASSETS.md`. *(M)*
- [ ] **6E.12** Mỗi lần thêm tài nguyên bên ngoài: cập nhật `public/ASSETS.md` (nguồn, URL, giấy phép, chỉnh sửa) và giữ nguyên văn giấy phép cần kèm theo (MIT, CC-BY…). *(quy tắc thường trực)*
- [ ] **Tiêu chí xong 6E:** mọi tài nguyên có nguồn/giấy phép ghi trong `public/ASSETS.md`; thẻ Portal dùng ảnh bìa riêng; ảnh và âm thanh nằm trong precache và chạy offline; tổng dung lượng gói được ghi lại.

### Phase 6F: Hiệu Ứng & Chuyển Động
- [x] **6F.1** Ngân sách hiệu năng: chỉ animate `transform`/`opacity`; thanh thời gian dùng `scaleX`; `contain`/`will-change` có chọn lọc. *(E1.3 · S)* *(2026-12-03: 39 chỗ `transition: all` đổi thành danh sách thuộc tính (transform/opacity/màu/viền/bóng); thanh thời gian Ghép Thẻ, Nối Từ, Tiếng Anh, thanh tải Nối Từ và 4 thanh quảng cáo chuyển sang `scaleX`; đã thử Ghép Thẻ và Tiếng Anh (scaleX đổi theo thời gian, bề rộng vẽ đúng tỉ lệ), Nối Từ chỉ `node --check`. NGOẠI LỆ có chủ ý: thanh VS của Toán (chia % giữa hai người) vẫn animate width; keyframe `filter`/`box-shadow`/`background` (legend-pulse, match-boom, urgent-bar-pulse, pulse-ring, cp-pulse, ntStripe) chỉ vẽ lại, chưa đổi; chưa đo FPS trên máy yếu (T.5))*
- [x] **6F.2** Màn kết quả có hiệu ứng: sao nảy lần lượt, điểm đếm tăng, lên cấp bùng sáng, ruy băng "Kỷ lục!". *(E4 · M)* *(2026-12-03 (một phần): sao nảy lần lượt và điểm đếm tăng đã có từ trước; thêm ruy băng vàng "Kỷ lục mới!" (`.rs-record.is-new`) và bùng sáng "Lên cấp!" (`.rs-level.is-up`), chỉ animate transform/opacity, tắt khi Motion=off hoặc prefers-reduced-motion; đã thử bằng dữ liệu giả, class + animation được áp, ảnh chụp thấy ruy băng nhưng nhỏ/mờ; CHƯA thử ván thật)* — **Chốt 2026-12-03:** ruy băng "Kỷ lục mới!" làm nổi hơn (viền mực, bóng cứng, vệt sáng quét, chữ lớn), tắt khi reduced-motion/fx off/rs-static; đã thử bằng `ResultScreen.show` với dữ liệu kỷ lục giả trên Toán (ảnh chụp rõ, animation áp). CHƯA thử qua ván thật phá kỷ lục.
- [x] **6F.3** Toast mở khóa chiến tích dạng huy hiệu xoay 3D + âm thanh + rung. *(E4 · S)* *(2026-12-03: toast `kind: "gold"` có huy hiệu vàng tròn xoay `rotateY` (`.toast-3d-badge`, chỉ animate transform), tắt khi `data-fx-level="off"` hoặc prefers-reduced-motion; âm thanh `level` + rung đã có sẵn ở `portal.js`. Đã thử bằng toast giả trên Browser pane (animation áp đúng, ảnh thấy huy hiệu); CHƯA thử bằng mở khóa thật, chưa thử trên điện thoại)*
- [x] **6F.4** Hiệu ứng từng game: Caro, Tiếng Anh, Toán, Nối Từ (nhóm S), rồi Ghép Thẻ, Rắn, Chém Trái Cây (nhóm M) theo bảng E3. *(S–M mỗi game)* — **Một phần (2026-12-03):** Codex xong nhóm S (Caro: thả quân + gợn sóng, 5 ô thắng sáng lần lượt, chấm nước cuối; Tiếng Anh: thẻ đúng phóng + viền sáng, sai rung, điểm bay; Toán: đáp án đúng nảy/sai rung, câu hỏi trượt vào; Nối Từ: âm tiết hiện lần lượt, ô nhập rung khi sai, đồng hồ đỏ nháy 5s cuối). Đã kiểm tra cú pháp + 4 game tải không lỗi; CHƯA xem hiệu ứng khi chơi thật. Nhóm M: Ghép Thẻ (thẻ bay vào khay, 12 hạt khi ghép, khay trượt, đồng hồ đỏ 10s cuối), Rắn (nhịp phình + hạt bay về đầu, vệt tốc độ, vỡ thân khi chết, rung nhẹ), Chém Trái Cây (vệt theo combo, nửa quả văng, giọt nước, vòng nổ bom + rung, hit-stop 70ms). Đã thử: 7 game tải, Ghép Thẻ bấm thẻ ra hiệu ứng, Rắn/Chém chạy 2,5s không lỗi. CHƯA xem hiệu ứng khi chơi thật và FPS máy yếu.
- [x] **6F.5** Portal: View Transitions (thẻ → khung chơi, tab), thẻ vào lần lượt + FLIP khi lọc, chỉ báo dock trượt, HUD co dãn, màn tải có linh vật. *(E2 · M)* — **Hoàn tất 2026-12-03:** thẻ vào lần lượt (stagger 50ms) + FLIP khi lọc/tìm; đổi tab, thẻ→khung chơi và về Sảnh dùng View Transitions (fallback không hiệu ứng); pill dock trượt (`.dock-pill`, cập nhật khi resize); HUD chơi bung/co bằng scale; màn tải có linh vật Kẹo (`keo-think.svg`) + thanh chạy. Tắt khi reduced-motion / fx off. Đã thử Browser pane: pill dịch đúng ô, FLIP chạy animation khi lọc, mở game ra màn tải + HUD, về Sảnh OK. CHƯA thử: mobile thật, FLIP khi lọc trên lưới nhiều hàng, cảm nhận mượt của View Transition trên máy yếu.
- [x] **6F.6** Hero/nền: nghiêng theo con trỏ/con quay (có công tắc), parallax nền nhẹ, hiệu ứng theo mùa cấu hình được. *(E5 · M)* — **2026-12-03:** `src/js/hero-fx.js` + khối cuối `src/css/juicy.css`: hero nghiêng ≤3° và parallax mascot/chữ theo con trỏ (máy cảm ứng dùng con quay, iOS chỉ xin quyền khi bấm công tắc), nút `🌀 Nghiêng` bật/tắt lưu localStorage; tự tắt khi reduced-motion, fx off, đang chơi. Đã thử trên Browser pane (nghiêng, parallax, công tắc, lưu). CHƯA thử: con quay trên điện thoại thật. CHƯA làm: hiệu ứng theo mùa, tạm dừng mây nền khi đang chơi chưa kiểm chứng.
- [x] **6F.7** Lớp giao diện "juicy" lấy cảm hứng ảnh Boom Tốc Chiến: nút bóng (gradient sáng + cạnh dưới cứng + vệt sáng quét khi rê), khung viền kép, tiêu đề chữ viền dày, nền trời + mây trôi chậm. *(2026-12-03: `src/css/juicy.css` (Portal), `src/games/shared/juicy.css` (cp-*, màn kết quả) nối vào cả 7 game, khối "juicy" cuối `css/candy.css` từng game (Codex viết, Claude khôi phục chữ Việt bị hỏng). Đã xem ảnh Portal desktop+mobile 390px và menu cả 7 game ở 390px: không vỡ bố cục. CHƯA: đo FPS máy yếu (mây + vệt sáng), xem màn chơi/kết quả/modal từng game, tiêu đề chữ viền ở game nền sáng bị bỏ qua, chưa thêm linh vật/ảnh nền minh họa như ảnh mẫu (thuộc 6E.5))*
- [ ] **Tiêu chí xong 6F:** 60fps trên máy Android tầm thấp ở Chế độ Đầy đủ, mức Gọn/Tắt hoạt động đúng; không có nhấp nháy > 3 lần/giây; phản hồi đúng/sai luôn có dấu hiệu ngoài chuyển động.

### Phase 6G: Chiều Sâu Từng Game (Tùy Chọn, Sau Khi Xong 6A–6D)
- [ ] **6G.1 Ghép Thẻ:** màn hằng ngày cùng seed, chấm 1–3 sao, sinh bàn bảo đảm giải được, chế độ vô tận, chủ đề mở bằng XP. *(M–L)* *(2026-12-03 (một phần): "Màn hằng ngày" — nút trong hộp Chọn màn, bàn level 3 sinh từ PRNG gieo theo ngày địa phương nên mọi người cùng một bàn, chủ đề cố định, giữ sinh theo bộ ba nên giải được; 0 sao khi thua, 2 sao khi thắng, 3 sao khi thắng với ≤1 lần xáo/hoàn tác và còn >40% thời gian; lưu kết quả tốt nhất theo ngày (`ghepthe_daily_YYYY-MM-DD`); điểm gửi BXH dùng id `level3` sẵn có. Codex làm; tôi sửa chữ không dấu thành tiếng Việt có dấu. Đã thử trong Browser pane: nút hiện, mở 2 lần cho đúng cùng một bàn 27 thẻ, không lỗi. CHƯA chơi hết một ván daily, CHƯA kiểm tra điểm daily có làm lệch BXH level3 hay không; CÒN chủ đề mở bằng XP)* *(2026-12-04: sao của màn thường (đã tính ở màn kết quả: ≥50% thời gian còn = 3 sao, ≥25% = 2, còn lại 1) nay được LƯU tốt nhất theo màn (`ghepthe_stars`) và hiện ★☆ trong hộp Chọn màn; thêm chế độ "♾️ Vô tận" (nút trong Chọn màn): vượt vòng liên tiếp, mỗi 2 vòng lên một cấp màn (tối đa màn 7), thua là kết thúc, không hồi sinh, hiện kỷ lục `ghepthe_endless_best` trên máy, KHÔNG gửi điểm lên BXH Portal. Đã thử trong Browser pane bằng gọi hàm thắng/thua: lưu 3 sao màn 1, nút hiện ★★★, Vô tận qua vòng 1→2 đúng, kết thúc ra màn kết quả 1 vòng/kỷ lục 1, không lỗi console; `npm run build` + smoke PASS. Chưa chơi tay một ván thật, chưa chỉnh độ khó vòng)* *(2026-12-04: chủ đề mở theo cấp người chơi: Ẩm thực Việt và Thú cưng cấp 1, Trái cây cấp 3, Tiệm bánh cấp 5; chủ đề bị khóa mờ đi, ghi "Mở ở cấp N", bấm vào có thông báo; chủ đề đang dùng mà bị khóa thì về mặc định. Cấp lấy từ `PORTAL_USER_CONTEXT` (đã thêm `level`, `xp` ở `bridge-host.js`) qua helper mới `shared/unlocks.js`; chạy độc lập không có Portal thì không khóa gì. Đã thử trong Browser pane bằng cách giả lập cấp 1 và 5 và xác nhận Portal thật gửi `level: 1`; không lỗi console; build + smoke PASS. Chỉ là mở giao diện phía máy khách, không ảnh hưởng điểm/BXH)*
- [ ] **6G.2 Tiếng Anh:** chế độ nghe–gõ/xếp chữ, nghe–chọn nghĩa Việt. *(M)* ~~chế độ phụ huynh~~ (bỏ: game cho mọi đối tượng) *(2026-12-03 (một phần): chế độ solo "Nghe và chọn nghĩa" — đọc một từ bằng giọng sẵn có, chọn nghĩa tiếng Việt (có emoji) trong 4 đáp án cùng chủ đề, 10 câu không giới hạn thời gian, nút Nghe lại, chọn chủ đề bằng bộ chọn sẵn, câu sai đưa vào ôn từ (`WordReview`), kết thúc bằng màn kết quả chung với sao theo độ chính xác, có chữ thay thế khi máy thiếu giọng đọc; không gửi BXH. Codex làm. Đã thử trong Browser pane: bấm chế độ vào thẳng đấu trường 1/10, chơi hết 10 câu ra màn kết quả (1 sao do bấm đại), không lỗi. CHƯA nghe giọng thật, CHƯA thử nhánh không có giọng đọc, "Chơi tiếp" chưa nhớ chế độ này; CÒN xếp chữ; bỏ chế độ phụ huynh)* *(2026-12-04: chế độ "Nghe và gõ từ" (nút mới trong menu, dùng chung khung `listening-arena`): đọc một từ, hiện emoji + nghĩa tiếng Việt và ô gạch chân theo số chữ cái (lộ chữ đầu), người chơi gõ từ tiếng Anh, không phân biệt hoa/thường và dấu câu, 10 câu không giới hạn thời gian, sai thì hiện đáp án đúng 1,8 giây rồi sang câu mới và ghi vào ôn từ (`WordReview`), kết thúc bằng màn kết quả chung. Đã chơi đủ 10 câu trong Browser pane ở 390×844 (gõ HOA vẫn đúng, câu sai ghi 1 từ cần ôn, 9/10 = 90%), không lỗi console; build + smoke PASS. Sửa luôn chữ "bé" còn sót ở ghi chú thiếu giọng đọc. CHƯA nghe giọng thật, chưa thử trên bàn phím ảo thật; "Tên Của Các Bạn Nhỏ" ở menu vẫn còn chữ nhắm trẻ em cần cân nhắc đổi)* *(2026-12-04: chế độ "Xếp chữ" (nút mới, dùng chung `listening-arena`): đọc từ, hiện emoji + nghĩa Việt, các chữ cái bị xáo thành ô bấm, bấm lần lượt để ghép, nút "Xóa chữ cuối"; 10 câu, sai hiện đáp án đúng 1,8 giây và ghi `WordReview`, kết thúc bằng màn kết quả chung. Đã thử ở 390×844: ghép đúng "kite" → báo đúng, ghép sai "france" → báo đáp án, không lỗi console; build + smoke PASS. CHƯA nghe giọng thật, chưa chơi hết 10 câu bằng tay)*
- [ ] **6G.3 Caro:** chọn luật (Freestyle/đúng 5/chặn 2 đầu), replay, gợi ý có giới hạn, AI alpha-beta trong Web Worker. *(M–L)* *(2026-12-03 (một phần): chọn luật Tự do / Đúng 5 / Chặn 2 đầu cho chơi với Bot và cùng máy (online P2P luôn Tự do, không đổi tin nhắn mạng), lưu localStorage `caro_rule`, nằm trong "Chơi tiếp" và tóm tắt kết quả; hàm thắng của bàn và của Bot dùng chung luật. Codex làm; tôi sửa nhãn "Chặn" bị viết nhầm "Èn". Đã thử hàm thắng trong Browser pane với 6 thế (5 mở, 6 liền, 5 bị chặn hai đầu/một đầu, 5 sát mép, 4 quân) × 3 luật đều đúng; online bỏ qua luật. CHƯA chơi thật với Bot dưới luật Đúng 5/Chặn 2 đầu; CÒN AI alpha-beta Web Worker)* *(2026-12-04: nút 💡 Gợi Ý khi đấu Bot: tối đa 3 lần/ván, bot cấp Khó tính nước cho X, ô nhấp nháy 3,5 giây; dùng gợi ý thì ván không tính điểm Portal (như Hoàn tác, `usedHint` gửi trong meta); tách `showEndResult()` và thêm nút "Xem lại ván" ở màn kết quả: phát lại từng nước mỗi 0,42 giây rồi tô đường thắng và mở lại màn kết quả. Đã thử trong Browser pane: gợi ý hiện 1 ô và trừ lượt (3→2), xem lại ván 9 nước ra đủ 9 quân + tô 5 ô thắng, không lỗi console; `npm run build` + smoke PASS. Chưa xem ảnh bàn lúc ô gợi ý nhấp nháy, chưa thử cảm ứng/online (online không có gợi ý, replay dùng được)*) *(2026-12-04: Rồng Lửa (Khó) tính nước bằng tìm kiếm alpha-beta lặp sâu 2→6 tầng, tối đa 1,2 giây, chạy trong Web Worker (`js/ai-worker.js`, dùng chung `ai-bot.js` nên giữ cùng luật Tự do/Đúng 5/Chặn 2 đầu); lỗi hoặc thiếu Worker thì quay về bản heuristic cũ; hủy ván/đổi màn thì bỏ kết quả Worker cũ (`botToken`). Đo bằng Node: thế "chặn ba hở" và "nối ba hở thành bốn hở" đều đúng, ~340 ms/nước, thắng bản cũ 4/4 ván thử (mẫu nhỏ, bản cũ gần như tất định). Đã chơi vài nước thật trong Browser pane (Worker trả nước, ~0,7–0,9 giây gồm cả độ trễ giả), không lỗi console; build + smoke PASS, precache 266 mục. CHƯA thử trên máy yếu/điện thoại thật, chưa đo độ khó cảm nhận với người chơi)*
- [ ] **6G.4 Toán:** lộ trình lớp 1–5, bảng cửu chương, toán đố song ngữ. *(M–L)* ~~báo cáo phụ huynh~~ (bỏ) *(2026-12-03 (một phần): chế độ "Bảng cửu chương" — chọn bảng 2–9 hoặc tất cả, 10 câu trắc nghiệm không giới hạn thời gian, tiến độ x/10, sao theo độ chính xác (≥90% 3 sao, ≥70% 2 sao), tái dùng ôn câu sai và màn kết quả; điểm báo lên Portal dưới id chế độ `zen` sẵn có. Codex làm, đã thử trong Browser pane: bấm chế độ hiện bộ chọn bảng, chọn bảng 7 → câu "7 × 7 = ?". CHƯA chơi hết một vòng 10 câu, CHƯA thử bản tiếng Anh; bỏ báo cáo phụ huynh)* *(2026-12-04: lộ trình lớp 1–5: hàng nút "🎓 Lộ trình: Lớp 1…5" trong cài đặt, bấm là áp bộ cấu hình (L1 +− 0–10; L2 +− 0–100; L3 +−×÷ 0–100; L4 +−×÷ 0–1000 trộn dạng bài; L5 +−×÷ 0–1000 toán đố), cập nhật luôn nút phép tính/phạm vi/dạng bài; chỉ là gợi ý luyện tập, chưa có khóa mở theo lớp. Đã thử trong Browser pane: lớp 1/3/5 đúng cấu hình, vào chơi lớp 5 ra câu toán đố 704 − 16, không lỗi console)* *(2026-12-04: toán đố song ngữ: thêm dạng bài "Toán đố (câu chuyện ngắn)" trong danh sách Dạng bài: biến phép + − × ÷ thành câu chuyện tiếng Việt hoặc tiếng Anh theo ngôn ngữ đang chọn (6 tên, 6 đồ vật), đáp án vẫn là số nên dùng chung chọn/bàn phím, giải thích câu sai, ôn câu sai; câu chuyện được đọc to khi bật giọng đọc; chữ câu hỏi nhỏ hơn cho vừa 390px. Đã kiểm 1200 câu sinh ngẫu nhiên (2 ngôn ngữ × 4 phép, 0–20, cho phép âm): đáp án đúng, nằm trong lựa chọn, lựa chọn không trùng, không có "thêm 0/còn lại 0"; xem ảnh ở 390×844; build + smoke PASS. Chưa nghe giọng đọc câu chuyện, chưa chơi hết 10 câu, chế độ 2 người cùng máy chưa xem với câu dài)*
- [ ] **6G.5 Rắn:** bão thu hẹp bản đồ, power-up, skin mở bằng XP, sinh tồn 3–6 người. *(M–L)* *(2026-12-03 (một phần): tùy chọn "Bão thu hẹp" chỉ cho đấu Bot (ẩn/tắt ở online P2P): sau 20 giây vùng an toàn co 6% nửa bản đồ mỗi 10 giây tới tối thiểu 35%, rắn ngoài vùng mất 1 đốt/giây và bị loại nếu hết đốt, bot quay về giữa khi ra gần mép, viền vùng nhấp nháy (tĩnh khi giảm chuyển động), lưu `localStorage` và trong "Chơi tiếp". Codex làm; tôi đổi nhãn "Storm" thành "Bão thu hẹp". Đã thử: bật công tắc lưu được, bắt đầu ván 2,5 giây không lỗi. CHƯA chơi quá 20 giây để thấy bão co/rắn mất đốt; CÒN skin mở bằng XP, sinh tồn 3–6 người)* *(2026-12-04: power-up chỉ đấu Bot (tắt ở online P2P vì chưa đồng bộ): 🧲 Nam châm 6 giây hút kẹo trong 260px, 🛡️ Khiên 4 giây (dùng `invulnerable`, nên bot cũng không bị loại bởi va chạm rắn trong lúc đó); sinh lần đầu ở giây 8, mỗi 14 giây, tối đa 2 vật phẩm; vẽ vật phẩm + vòng nét đứt khi có nam châm; toast khi nhặt. Đã chơi thật trong trình duyệt: vật phẩm tự sinh, nhặt được cả hai loại, toast và hiệu ứng hiển thị đúng, không lỗi console; `npm run build` + smoke PASS. Chưa thử trên cảm ứng, chưa cân bằng độ khó)* *(2026-12-04: skin mở theo cấp: Cá Voi và Sâu Kẹo cấp 1, Gấu Trúc cấp 3, Rồng Lửa cấp 5; cùng cơ chế `Unlocks` như Ghép Thẻ, skin đã lưu bị khóa thì về Cá Voi, "Chơi tiếp" cũng kiểm tra. Đã thử giả lập cấp 1/5 trong Browser pane, không lỗi console; build + smoke PASS. CÒN chế độ sinh tồn 3–6 người)* *(2026-12-04: chế độ "Hỗn Chiến 3–6 Rắn" (offline): bạn + 2–5 Bot xếp vòng tròn, chết là hết, ai sống sót cuối cùng thắng; chọn tổng số rắn 3/4/5/6 (lưu `snake_brawl_count`), dùng độ khó Bot và skin sẵn có, có power-up, rắn bị loại rơi kẹo bằng đúng số điểm đang có; HUD hiện "Còn lại N"; màn kết quả có hạng/tổng, lý do, rắn thắng. Va chạm tổng quát cho N rắn (`checkBrawlCollisions`), mỗi Bot né rắn gần nhất. Đã thử trong Browser pane: 6 rắn chạy, rắn của bạn đụng tường ra "Hạng 6/6", chạy tự động 76 giây ra "Hạng 5/6" (Bot 2 bị loại trước), ép loại hết Bot ra "Sống sót cuối cùng 1/6"; 1v1 với Bot vẫn như cũ; build + smoke PASS. Chế độ này KHÔNG gửi điểm/XP lên Portal (chưa có luật chống gian lận cho chế độ mới); Bot ít giết nhau nên ván có thể dài; chưa cân bằng, chưa thử cảm ứng; đã bỏ chữ "1 Phòng 2 Người" ở menu)*
- [ ] **6G.6 Nối Từ:** đua chuỗi solo 60 giây, giải nghĩa, chủ đề từ, từ điển phân cấp độ. *(M–L)* *(2026-12-03 (một phần): chế độ solo "Đua chuỗi 60 giây" — từ khởi đầu ngẫu nhiên, từ hợp lệ +1 chuỗi/+1 điểm (≥3 tiếng +2), từ sai rung ô nhập không kết thúc, mỗi từ dùng một lần, nút Bỏ qua (tối đa 3, trừ 1 giây), kết quả hiện chuỗi và danh sách từ, "Chơi tiếp" nhớ chế độ; không gửi BXH (không dùng id đối kháng). Codex làm; đã thử trong Browser pane: bắt đầu → đồng hồ 59, từ sai rung, Bỏ qua đổi từ và đếm 2, nhập từ đúng ra từ mới. CHƯA chơi hết 60 giây/màn kết quả; CÒN giải nghĩa, từ điển phân cấp độ)* *(2026-12-04: "Chủ đề thưởng" cho Solo 60 giây: 3 chủ đề 🐾 Động vật (39 từ), 🍎 Trái cây & rau (40), 🍜 Ăn uống (32) trong `js/themes.js`, tự biên soạn và đã lọc chỉ giữ từ CÓ trong từ điển 56k; từ đúng chủ đề +2 điểm cùng thông báo, kết quả hiện số từ đúng chủ đề, lựa chọn lưu `noitu_theme`, hàng chọn chỉ hiện khi chọn Solo. Đã thử trong Browser pane (390×844): lưới 2×2 nút ≥44px, chọn lưu được, "cá heo" được +3 (1+2) kèm thông báo, không lỗi console; build + smoke PASS. Đã thử nghĩ chủ đề Địa danh nhưng từ điển chỉ có 6/53 tên tỉnh nên bỏ. KHÔNG làm giải nghĩa vì từ điển hiện chỉ có từ, chưa có nghĩa: cần nguồn dữ liệu nghĩa có giấy phép thương mại, ghi vào ASSETS.md. Chưa chơi tay đủ 60 giây)* *(2026-12-04: "Vốn từ" Đầy đủ (56k+) / Thông dụng (~8k từ, dùng danh sách rút gọn có sẵn): lọc cả bot, kiểm tra từ người chơi (báo "từ ít gặp"), gợi ý và chọn từ khởi đầu; lưu `noitu_vocab`; ẩn ở chế độ Online để hai bên cùng từ điển. Đã thử trong Browser pane: nối "học" có 67 từ ở Đầy đủ, 14 ở Thông dụng; từ ít gặp bị từ chối, từ thông dụng được nhận; Solo chạy được; không lỗi console; build + smoke PASS. Lưu ý: danh sách thông dụng là mẫu nên vài từ quen như "học bổng" bị coi là ít gặp. Vẫn chưa làm: giải nghĩa, chủ đề Địa danh)*
- [ ] **6G.7 Chém Trái Cây:** power-up, chế độ Zen, skin lưỡi kiếm, boss, độ khó tăng theo thời gian. *(M–L)* *(2026-12-03 (một phần): chế độ Zen 90 giây — không bom, không mất mạng, nhịp ~70% cổ điển, combo và quả vàng vẫn có, điểm báo Portal dưới id `timed`, "Chơi tiếp" nhận mode zen. Codex làm, đã thử trong Browser pane: chọn Zen → HUD đếm 90 giây, ẩn mạng, không lỗi. CHƯA chơi hết ván; CÒN skin lưỡi kiếm, boss, độ khó tăng theo thời gian)* *(2026-12-04: power-up cả 3 chế độ: ❄️ Đóng băng (vật phẩm bay chậm còn 40% trong 4 giây) và ✨ Nhân đôi điểm quả 6 giây; xuất hiện thay cho một quả thường với xác suất 6%, cách nhau tối thiểu 12 giây; chém vật phẩm không cộng điểm, để rơi không mất mạng; có nhãn đếm ngược trên canvas. Đã thử trong Browser pane (Zen) bằng chém giả lập: đóng băng bật 4 giây, nhân đôi cho +2 mỗi quả, không lỗi console; `npm run build` + smoke PASS. CHƯA thấy vật phẩm tự xuất hiện khi chơi liên tục, chưa thử cảm ứng, chưa cân bằng)* *(2026-12-04: (1) Lưỡi kiếm mở theo cấp: Băng cấp 1, Lửa cấp 3, Neon cấp 5, Cầu vồng cấp 8 (cùng `Unlocks`, lưu `fruit_blade`); (2) chế độ Cổ Điển tăng độ khó mỗi 30 giây, tối đa cấp 6: bom thêm 8% mỗi cấp, đợt trái cây lớn hơn, hiện "⚡ Tăng tốc! Cấp N" và nhãn cấp trên sân; (3) Boss quả khổng lồ ở Cổ Điển (giây 40 rồi mỗi 45 giây): cần 5 nhát, có thanh máu, hạ boss được +15 điểm, để rơi không mất mạng. Đã thử trong Browser pane (390×844): khóa/mở lưỡi kiếm, boss xuất hiện, 5 nhát hạ boss (+16 điểm, mạng không đổi), vệt Lửa vẽ đúng; không lỗi console; build + smoke PASS. Đã sửa luôn lỗi trong lúc làm: nút lưỡi kiếm dùng nhầm class độ khó nên bấm vào làm hỏng độ khó. CHƯA chơi cân bằng độ khó lâu dài, chưa thử thật trên cảm ứng)*
- [x] **6H.1 Đối tượng & tên người chơi (2026-12-03, theo yêu cầu):** game cho mọi đối tượng — bỏ chế độ/hướng dẫn phụ huynh và mọi chữ "bé", "ba mẹ", "Trẻ Em" trong giao diện/SEO/tên game ("Học Toán Vui Nhộn", "English Duel 1v1", danh mục "Học Tập & Giáo Dục"; id nội bộ `kids`, khóa `kidsMath_*` giữ nguyên; từ điển/ từ vựng như "Em Bé" không đổi). Tên người chơi 1 lấy từ tài khoản (đăng ký bắt buộc tên hiển thị); khách tự có tên "Khách ####" và được hỏi đặt tên một lần (nút dùng tên tự động), đổi tên ở Hồ sơ (`✏️ Đổi tên`); trong Portal ô tên người chơi 1 của 6 game bị khoá và lấy từ tài khoản (`src/games/shared/player-name.js`), mở game độc lập thì tự điền và vẫn sửa được; ô người chơi 2 cùng máy giữ nguyên. Đã thử Browser pane: hộp đặt tên hiện cho khách mới, lưu tên → HUD/Caro/Tiếng Anh nhận đúng tên và khoá ô; Noi Từ/Toán/Chém/Rắn điền sẵn tên. CHƯA thử đăng ký/đăng nhập thật (Supabase), đổi tên khi đang đăng nhập, tên trong trận online P2P, bản tiếng Anh của Toán.
- [x] **6H.2 Kiểm tra tổng thể bằng Antigravity (2026-12-03):** `npm run check` (64 JS, 0 lỗi), `npm run build` (dist, precache 264 mục) và `npm run test:smoke` (8 HTML, 182 liên kết, 0 lỗi) đều PASS — tôi chạy lại sau các sửa của Antigravity. Antigravity thử trình duyệt ở Khách, 1280×800 và 390×844: Portal + 7 game không lỗi console, đặt tên, các chế độ mới (Toán cửu chương, Chém Zen, Nối Từ đua chuỗi, Caro 3 luật, Rắn bão >24s, Ghép Thẻ daily, Tiếng Anh nghe-chọn) đều chạy. Đã sửa: chữ chính sách bảo mật ("mọi người chơi"), lỗi FLIP/hiện thẻ khi xoá ô tìm kiếm, `.category-pill` không còn bị ép dẹt ở 390px, lỗi chính tả "Đưa chuỗi" → "Đua chuỗi". Ghi chú còn lại: màn câu hỏi/kết quả của Tiếng Anh và màn kết quả Nối Từ căn lệch trái ở 1280×800; chưa xác minh hộp đặt tên tự bật ở lần vào đầu tiên trên Antigravity (tôi đã thử được ở phiên trước); chưa thử Supabase thật, thiết bị thật, online P2P.

### Phase 6I: Ghép Thẻ — Sảnh Chọn Chủ Đề & Bản Đồ Màn (theo yêu cầu 2026-12-05)
> Thiết kế đã duyệt: `design/ghepthe-lobby-mockup.html`. Mỗi chủ đề là một "khu" có 12 màn trên bản đồ (màn 6 và 12 là màn trùm), mở khu bằng tổng sao. Luồng: Cổng game → Sảnh → Bản đồ khu → Bảng trước màn → Chơi → Kết quả → về bản đồ.
- [x] **6I.1 MVP sảnh:** dữ liệu khu/màn (`js/worlds.js`), lưu sao theo khu-màn và chuyển dữ liệu cũ (`sheep_unlocked`, `ghepthe_stars`); màn Sảnh (băng chủ đề vuốt ngang, nút "Chơi tiếp", Thử thách ngày, Vô tận); Bản đồ 12 màn; bảng trước màn (mục tiêu 3 sao); nối thắng/thua/kết quả với khu-màn; điểm gửi Portal vẫn dùng id `level1..7` theo cấp độ khó nên không cần đổi trần điểm server. *(M)* *(2026-12-05: `js/worlds.js` (4 khu × 12 màn, cấp khó răng cưa 1-2-3-2-4-5-3-4-5-4-6-7, màn 6/12 trùm: +1 loại thẻ, 85% thời gian; khu Trái cây cần 20 sao, Tiệm bánh 45; tiến độ `ghepthe_progress`, khu gần nhất `ghepthe_last_world`), `js/lobby.js` + `css/lobby.css` (sảnh, bản đồ tự xoay ngang khi màn rộng, bảng trước màn), `game.js` thêm `startStage`/`stageVictory`/`replayCurrent`, bàn mỗi màn cố định theo seed. Sao màn khu: qua màn +1, còn ≥30% thời gian +1, không trợ giúp/hoàn tác +1. Nút "Chọn màn" thành "🗺️ Bản đồ", bỏ nút đổi chủ đề trong lúc chơi (chủ đề gắn với khu, mở bằng sao thay vì cấp Portal). `meta` gửi thêm `world`, `stage` (server bỏ qua khóa lạ). `ResultScreen` nhận thêm `lobbyLabel`. Đã thử trong Browser pane: chơi tay hết màn 1 (3 sao, mở màn 2), cùng seed ra cùng bàn, màn khóa chuyển về bản đồ, mở bản đồ giữa ván thì dừng đồng hồ + nút "Quay lại ván đang chơi", thua gửi `level2` + meta, chuyển dữ liệu cũ 5 màn → 11 sao, thắng màn trùm báo mở khu Trái cây; bố cục 390×844, 800×360, 1024×768 và trong Portal (né HUD); không lỗi console; build + smoke PASS (precache 280). CHƯA chơi tay màn 2–12, chưa thử thiết bị cảm ứng thật, chưa có xu/trợ giúp mang theo, bộ sưu tập (6I.3); Thử thách ngày vẫn cố định chủ đề Ẩm thực Việt; link `?level=N` cũ vẫn vào chế độ 7 màn cũ)*
- [x] **6I.2 Cơ chế mới theo khu:** thẻ úp, thẻ đóng băng, chồng thẻ, màn trùm (khay 6 ô); bàn có hình theo chủ đề; xem trước hình bàn ở bảng trước màn; sinh bàn chắc chắn giải được. *(L)*
  - *Ghi chú:* `js/board-gen.js` (hàm thuần, dùng chung cho ván chơi và ảnh xem trước): 7 bố cục cổ điển + 5 mặt nạ hình (bát phở, dấu chân, quả dâu, bánh kem, vương miện); gán loại thẻ theo một thứ tự gỡ dựng sẵn nên bàn luôn có lời giải (`tiles.solution`). Thẻ đóng băng chỉ đặt ở thẻ chắc chắn tan được trước lúc cần gỡ. Luật theo khu (`GTWorlds.stageRules`): Thú cưng = thẻ úp, Trái cây = +đóng băng, Bánh ngọt = +chồng thẻ; luật mới ra mắt ở màn 2 (có hộp "Luật mới"), màn 6/9 bàn hình chủ đề, màn 12 vương miện + khay 6 ô. Thử thách ngày, vô tận và 7 cấp cũ giữ nguyên (khay 7, không luật mới).
  - *Đã kiểm:* mô phỏng 400 bàn theo luật thật (gồm tan băng, khay 6/7) không bàn nào kẹt; trong trình duyệt chơi hết bàn Bánh ngọt màn 6 (60 thẻ) và Ẩm thực màn 12 (khay 6) theo lời giải; bấm thẻ băng bị chặn + toast; hoàn tác trả lại chồng thẻ; xáo giữ cờ úp/băng; ảnh xem trước khớp bàn thật; 390×844 và 800×360 không tràn; build + smoke OK. *Chưa kiểm:* máy cảm ứng thật, chơi tay từng màn của cả 4 khu, độ khó cảm nhận thực tế.
- [ ] **6I.3 Giữ chân:** xu kiếm bằng cách chơi + mang trợ giúp vào màn, rương sao, bộ sưu tập thẻ, thêm khu (Tết & Lễ hội, Biển xanh, Vũ trụ, Thể thao), BXH theo màn. *(L)*

### Phase 6J: Toán — Thiết Kế Lại "Toán Nhanh Trí" (theo yêu cầu 2026-12-05)

Thiết kế đã duyệt: artifact "Toán Nhanh Trí — thiết kế lại" (7 khung: Sảnh, Bản đồ, Đang chơi, Gom số, Đấu Bot, Kết quả, Tablet 2 người).

- [x] **6J.1 Làm lại game Toán theo thiết kế.** *(L)* *(2026-12-05: viết lại `src/games/hoctoan/` — `index.html`, `css/app.css` (bỏ `style.css`/`responsive.css`/`candy.css`/`js/ads.js`), `js/game.js` (lớp `MathRush`), `js/i18n.js`, `js/ai-bot.js`; thêm `js/question-bank.js` (19 dạng câu: tính, tìm số thiếu, so sánh, chọn dấu, đúng/sai, cân bằng, toán đố, phân số, %, thập phân, tính nhẩm; mọi đáp án không âm) và `js/journey-data.js` (5 đảo × 12 màn, màn 6 Gom số, màn 12 Boss 3 tim). Chế độ: Hành trình (sao theo khu-màn, mở màn kế khi đạt ≥60%), Thử thách hôm nay (20 câu cùng seed, chuỗi ngày), Chạy 60 giây (4 cấp tốc độ), Đấu Bot kéo co (4 bot: Sóc Nâu, Cáo Lanh, Cú Mèo, Rồng Lửa), 2 người 1 máy (ngồi đối diện), Luyện tự do (thay nút "Chơi tiếp" cũ của 6D.4 — bảng luyện tự nhớ cài đặt), Làm lại câu sai. Điểm: (10 + nhanh ≤5 + chuỗi ≤5) × Cơn sốt 2; vật phẩm Đóng băng/Bỏ 2/Đổi câu mua bằng sao. Giữ khóa `kidsMath_*` (sao, ngôn ngữ, bạn đồng hành). Mode gửi Portal: `journey`, `daily`, `speed`, `ai`, `zen`; chiến tích mới `math_boss`, `math_stars_60`. Migration `supabase/migrations/008_hoctoan_redesign.sql` (trần journey/daily/zen/ai 800, speed 5000, tổng 5000; `min_win_duration` 6), `api-client.js` MAX_SCORE hoctoan 5000 + 2 chiến tích; tên thẻ game "Toán Nhanh Trí (Việt – Anh)". Sửa luôn lỗi dùng chung ở `shared/mini-game-bridge.js`: mở game độc lập (không trong iframe) mà đổi cỡ/xoay màn hình thì `html.is-hidden` bật và mọi animation đứng ở khung đầu.)*
  - *Đã kiểm (Browser pane):* sảnh, bản đồ, chơi màn 1 tới kết quả (2 sao, danh sách câu sai), màn Gom số tới hết, màn Boss mất hết tim, Đấu Bot thắng bằng bàn phím (800×360), 2 người 1 máy 15 vòng (1024×768), Chạy 60 giây, cửa hàng, đổi tiếng Anh; trong Portal ở 390×844: nhận tên/cấp, gửi điểm Chạy 60 giây (nguồn local, +66 XP đúng công thức); không lỗi console (trừ cảnh báo `navigator.vibrate` của trình duyệt trước khi chạm); check + build + smoke OK.
  - *Chưa kiểm:* migration 008 chưa chạy trên Supabase thật; chưa chơi tay các đảo 2–5 và các dạng câu bàn phím ở màn khó; giọng đọc chưa nghe thử; chưa thử thiết bị cảm ứng thật.

---

## 8. Hạ Tầng, Kiểm Thử & Việc Tồn Đọng (cập nhật 2026-12-01)

> Gom các việc **chưa thuộc phase nào ở trên** nhưng bắt buộc để sản phẩm ổn định và phát hành được: hạ tầng dự án, kiểm thử thật, và các lỗi/nợ kỹ thuật đã biết. Chưa làm mục nào dưới đây trừ khi có ghi chú.

### Phase H: Hạ Tầng Dự Án
- [x] **H.1** (2026-12-03: repo đã có, thêm `android/build`, `supabase/.temp` vào `.gitignore`) `git init`, thêm `.gitignore` (`node_modules/`, `dist/`, `android/build`, `*.log`, `.env*`, `supabase/.temp`), commit đầu tiên. Hiện thư mục **không phải git repo** nên không có lịch sử/rollback. *(S)*
- [x] **H.2** (2026-12-03: xong cả `npm run check` và `npm run test:smoke` = `scripts/smoke.mjs` kiểm liên kết tương đối trong dist/; smoke chỉ tĩnh, không mở trình duyệt) Thêm script `npm run check` (chạy `node --check` mọi `.js` trừ `data/`) và `npm run test:smoke`; chạy `check` trước `build`. *(S)* *(2026-12-03 (một phần): `scripts/check.mjs` + `npm run check`, `npm run build` chạy check trước (59 file, 0 lỗi); CHƯA có `test:smoke`)*
- [x] **H.3** (2026-12-03: `public/_headers` có cache + header bảo mật + CSP cho phép `'unsafe-inline'` vì còn script/style inline; đã thử Portal + 7 game qua server giả lập CSP, console không báo vi phạm. CHƯA thử trên Cloudflare thật; `/assets/*` cache 7 ngày vì tên file không có hash; connect-src chỉ cho `*.supabase.co` và `0.peerjs.com` — đổi nếu dùng host khác) `public/_headers` cho Cloudflare Pages: cache (`/assets/*` dài hạn, `sw.js` và `index.html` không cache), header bảo mật (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`), CSP. **Lưu ý CSP:** `emoji3d.js` đang dùng thuộc tính `onerror` inline và nhiều chỗ dùng style inline — phải cho phép hoặc refactor trước khi bật CSP chặt. *(M)*
- [x] **H.4** `capacitor.config.json` + `package.json` thêm `@capacitor/*` (Phase 4.2). *(M)* *(2026-12-04: thêm `capacitor.config.json` (appId `asia.jienielab.minigamehub`, `webDir: dist`, splash/status bar tối) và `package.json` có `@capacitor/*` ^7 + script `cap:sync`/`cap:open`. CHỈ kiểm tra được JSON hợp lệ và build/smoke vẫn PASS; CHƯA `npm install`, chưa chạy `cap add android`, phiên bản `^7` chưa kiểm chứng với registry)*
- [x] **H.5** (2026-12-03: giữ `legacy/` chỉ để tham khảo, đã ghi trong `README.md`) Quyết định số phận `legacy/` (giữ tham khảo hay xóa hẳn khỏi repo) và ghi vào `README.md`. *(S)*
- [x] **H.6** (2026-12-03: README có mô tả `shared/`, `ASSETS.md`, lệnh mới, cách thêm game; bước đăng ký game trỏ tới `src/js/games-data.js`, `api-client.js`, `leaderboard-ui.js`) Cập nhật `README.md`: mô tả `shared/` (safe-storage, game-theme, sfx, fx), `public/ASSETS.md`, quy trình thêm tài nguyên, quy trình thêm game mới theo kiến trúc mới (thay mục Blogger cũ). *(S)*
- [x] **H.7** (2026-12-03: bỏ 2 `</div>` thừa của Caro (dòng ở khối SEO, không đổi DOM vì trình duyệt vốn bỏ qua); GIỮ `ads.js` stub có chủ ý vì game còn gọi `adsMgr`/`adManager`/`AdsManager` và cờ `adsEnabled` để mở lại quảng cáo sau. Trước đó: bỏ CSS chết `.ads-banner-footer`/`.ad-label` của Tiếng Anh và Caro, xóa `favicon_b64.txt`; CÒN `ads.js` stub, 2 thẻ `</div>` thừa của Caro; `.ad-label` Ghép Thẻ vẫn dùng ở modal quảng cáo thưởng) Dọn nợ nhỏ: các luật CSS chết `.ads-banner-footer`/`.ad-label`, 2 thẻ `</div>` thừa trong khối SEO của Caro, `ads.js` stub còn được nạp ở cả 7 game (có thể bỏ hẳn khi không còn hàm gọi), `public/assets/favicon_b64.txt` không dùng. *(S)*
- [ ] **H.8** Sau khi chạy xong Phase 3/6A: cập nhật trạng thái từng mục trong [KE_HOACH_CAI_THIEN_7_GAME.md](./KE_HOACH_CAI_THIEN_7_GAME.md) (hiện tài liệu đó chỉ là kết quả review, không theo dõi tiến độ — tiến độ nằm ở file này). *(S)*

### Phase T: Kiểm Thử Thật (chưa có phần nào chạy trên thiết bị thật)
- [ ] **T.1** Test P2P hai tab/hai máy cho **Caro, Rắn, Nối Từ**: tạo phòng, vào phòng, người thứ 3, ngắt kết nối giữa ván, đấu lại, mã phòng; ghi kết quả vào file này. *(M)*
- [ ] **T.2** *(đã xong: chạy SQL, đăng ký, Google, admin; còn: ghi điểm, BXH, chiến tích, ca bị từ chối)* Chạy `001_init.sql` + `002_anticheat.sql` trên **Postgres/Supabase thật**, sửa lỗi cú pháp/logic nếu có; test lần lượt: đăng ký, đăng nhập Email, Google, nhập tiến độ Khách, ghi điểm, BXH tuần/mọi thời đại, mở khóa chiến tích, các trường hợp bị từ chối (`score_out_of_range`, `rate_limited`, trần XP). *(M)*
- [ ] **T.3** Viết bộ **smoke test tự động** (Node + trình duyệt headless, hoặc script dùng Browser pane) cho 7 game: tải trang không lỗi JS, bắt đầu ván với bot, kết thúc ván → `submitScore` đúng 1 lần với điểm trong trần. (Đã làm tay cho Caro, Toán, Rắn, Nối Từ ở 2026-12-01.) *(M)*
- [ ] **T.4** Test thiết bị thật: iPhone Safari, Android Chrome tầm thấp, iPad, điện thoại ngang (viewport, bàn phím ảo Nối Từ, đa chạm Chém Trái Cây, joystick Rắn, âm thanh autoplay/mute, rung, Web Speech thiếu giọng). *(M)*
- [ ] **T.5** Lighthouse (PWA, hiệu năng, trợ năng) cho Portal; đo FPS ở chế độ Đầy đủ/Gọn/Tắt trên Android tầm thấp. *(S–M)*
- [ ] **T.6** Kiểm tra offline sau các đợt thay đổi gần đây: tắt mạng, mở Portal + từng game (đặc biệt asset mới: font, emoji 3D, mp3), xác nhận precache 233 mục đủ. *(S)*

### Việc tồn đọng/lỗi đã biết (từ review và kiểm tra 2026-12-01)
- [x] **K.1** (xong cùng 6B.11) `--portal-hud-offset` = 56px nhưng HUD nổi của Portal rộng ~70–85px; từng game đang tự cộng thêm 12–30px. Chốt một giá trị chung (xem 6B.11). *(S)*
- [x] **K.2** Tiếng Anh split_screen: toast "hết giờ" che hub giữa. *(S)*
- [x] **K.3** Nối Từ: tên người chơi bị cắt ở 390px ("Bạn ..."); thanh thời gian chỉ xanh → đỏ (thiếu mức vàng) vì JS chưa thêm class cảnh báo giữa chừng. *(S)*
- [x] **K.4** Chém Trái Cây: nút bật/tắt âm thanh bị ẩn khi đang chơi (nằm ở header). *(S)*
- [x] **K.5** (2026-12-03: bấm thật bằng chuột ở màn kết quả của một ván thật — rắn đâm tường — nút "Về sảnh" đưa về menu; lỗi cũ do cách bấm) Rắn: một lượt thử cho thấy nút "Về Sảnh Chính" không về menu khi bấm bằng JS — cần xác nhận là lỗi thật hay do cách bấm. *(S)*
- [x] **K.6** (2026-12-03: bàn ngang thấp đã sửa, 7 modal đã xem, màn 1/3/5/7 đã đo, banner theo màn đã chép về `public/assets/ghepthe/`; chưa xem riêng màn 2, 4, 6 và bục chờ có thẻ) Ghép Thẻ: bàn quá nhỏ khi viewport thấp (~530px); chưa xem modal thắng/hồi sinh/chủ đề/chia sẻ, bục chờ có thẻ, màn 2–6. Ảnh `blogger.googleusercontent.com` (banner theo màn) chưa chép về. *(S–M)*
- [ ] **K.7** Hero 3D (Three.js 690KB) chỉ phục vụ một khối ở banner: cân nhắc thay bằng bản CSS/SVG hoặc dựng bản Three rút gọn để giảm precache/APK. *(M)*
- [ ] **K.8** BXH và thử thách đều dựa điểm do client tự báo; hai tab cùng máy vẫn farm được điểm thắng online trong trần (cần xác nhận kết quả từ hai phía cùng Elo — 6D.5). *(L)*
- [ ] **K.9** Danh sách từ vựng Tiếng Anh còn emoji gây nhầm (sausage/hot dog, dress/skirt, jacket/coat, tractor/bulldozer…); từ điển Nối Từ còn từ cổ/Hán–Việt gây tranh cãi. *(M)* *(2026-12-04: Tiếng Anh: bỏ 4 từ trùng emoji trong cùng chủ đề (Sausage, Bulldozer, Skirt, Coat), đổi emoji Waterfall thành 🏞️ để không trùng Sea; bỏ chữ "bé" trong chú thích đầu file; bộ từ giờ 303 từ. Đã chạy build + smoke PASS. CÒN rà các cặp dễ nhầm không trùng emoji và từ cổ/Hán–Việt trong từ điển Nối Từ)*

---

## 9. Bảng Theo Dõi Tổng Quan (cập nhật 2026-12-01)

> Ký hiệu: ✅ xong và đã kiểm · ◐ làm một phần hoặc chưa kiểm trên thiết bị/máy chủ thật · ☐ chưa bắt đầu.

| Phase | Nội dung | Trạng thái | Việc còn lại chính |
|---|---|---|---|
| 0 | Tách Blogger, `APP_CONFIG`, bỏ quảng cáo | ✅ | — |
| 1 | Edge-to-edge điện thoại/tablet | ◐ | Test iPad 768×1024 & 1024×768, điện thoại ngang cho mọi màn (T.4) |
| 2 | Giao diện 3D Portal (đã đổi sang Candy Pop) | ◐ | Đo 60fps trên máy yếu (T.5), kiểm tra tab Chiến Tích/Hồ Sơ |
| 3 | Đăng nhập, BXH, chiến tích (Supabase) | ◐ | 3.5 + T.2: chạy SQL & test với Supabase thật |
| 4 | PWA offline + Capacitor APK | ◐ | 4.2, 4.3, H.4, 6E.3; 4.1 đã xong |
| 5 | Deploy Cloudflare Pages | ☐ | H.3, 5.1, 5.2 |
| 6A | Chặn gian lận & lỗi nặng | ◐ 14/14 | T.1, T.2 (kịch bản thử làm giả, Supabase thật) |
| 6B | Nền tảng dùng chung | ◐ | 6B.2, 6B.3, 6B.6–6B.12 xong; 6B.5 xong; 6B.4 xong; gói shared 57KB (<150KB) |
| 6C | Mobile edge-to-edge & bố cục game | ◐ | 6C.10 (chưa đo màn kết quả/modal/online), 6C.12 (modal + màn 2–6 chưa xem), 6C.13 (cần thiết bị thật); 6C.5 chưa có zoom/pan |
| 6D | Giữ chân người chơi | ☐ | Toàn bộ |
| 6E | Hình ảnh, icon, âm thanh | ◐ | Đã có emoji 3D (Portal), font, 23 hiệu ứng + 9 jingle CC0; còn 6E.1, 6E.3–6E.5, 6E.7, 6E.9–6E.11 |
| 6F | Hiệu ứng & chuyển động | ☐ | `shared/fx.js` đã có; cần nối vào game (6B.10) rồi 6F.* |
| 6G | Chiều sâu từng game | ☐ | Sau 6A–6D |
| H | Hạ tầng dự án | ☐ | H.1–H.8 |
| T | Kiểm thử thật | ☐ | T.1–T.6 |

### Thứ tự thực hiện đề xuất
1. **Nền móng an toàn:** H.1 (git), H.2 (`npm run check`), rồi T.2 + 3.5 (chạy SQL thật) và T.1 (P2P) để đóng 6A và Phase 3.
2. **Hoàn thiện giao diện đã làm:** K.1–K.6, 6B.11, 6C.10–6C.13.
3. **Nối module dùng chung vào game:** 6B.9 (Sfx), 6B.10 (FX), 6B.3 (màn kết quả chung) → 6F.2–6F.4.
4. **Giữ chân người chơi:** 6D.1–6D.4.
5. **Phát hành:** H.3, 4.2–4.3 (APK), 5.1–5.2, T.4, T.5.
6. **Chiều sâu:** 6G.* và 6E còn lại khi có tài nguyên/designer.

- 2026-12-04: Ghép Thẻ — thay âm chúc mừng qua màn (trước đây ResultScreen phát ngẫu nhiên 1 trong 4 jingle `win_*` chưa nghe thử) bằng fanfare tổng hợp: arpeggio Đô trưởng + hợp âm ngân có vang nhẹ (`ghepthe/js/audio.js` `playWin`); `ResultScreen.show` thêm tuỳ chọn `customSound`. Cần nghe thử bằng tai.

- 2026-12-04: Nối Từ — luật Dễ (bỏ qua dấu thanh) khiến bot nối lệch dấu (phận→phấn, thú→thủ...) trông như sai. Bot nay ưu tiên nối ĐÚNG dấu, chỉ lệch dấu khi không còn từ đúng dấu (`noitu/js/ai-bot.js`). Luật Khó không đổi.

- 2026-12-04: English Duel — thẻ chủ đề có vạch đen cắt ngang (do `.theme-icon` là khối rộng bị gắn đổ bóng đen + gloss) → bỏ bóng/gloss cho `.theme-icon`. Làm gloss dùng chung (`--j-gloss`, `--j-inner-bot` trong `css/juicy.css` và `games/shared/juicy.css`) mượt hơn, bỏ vạch cứng giữa và lớp tối đáy.

- 2026-12-04: Quét toàn bộ 8 trang bằng script (chữ có viền/đổ bóng đen dày). Sửa Học Toán (tiêu đề + tiêu đề mục), Caro (tiêu đề), Portal (`.section-title`, `.hero-title`) → bỏ viền dày/đổ bóng đen; chữ trên nền sáng dùng màu mực. Ghép Thẻ, Chém Trái Cây, Nối Từ, Rắn, English Duel không còn lỗi theo script.

- 2026-12-04: Quét lần 2 gồm cả phần tử đang ẩn (modal/màn kết quả). Sửa tiêu đề màn kết quả dùng chung `.rs-title` (vàng trên thẻ trắng + viền đen → tím/cam đậm, không viền) và modal Ghép Thẻ (`#win-title`, `#game-over-title`, `.modal-card h2/h3`). Chưa quét được các phần tử chỉ sinh khi đang chơi (popup điểm, HUD).

- 2026-12-04: Bỏ ô nhập tên người chơi 1 ở mọi game (Caro, Chém Trái Cây, Nối Từ (cả ô tên phòng), Rắn, Học Toán, English Duel). Tên lấy từ `shared/player-name.js`: tài khoản Portal → hồ sơ khách dùng chung (`mg_guest_profile`) → "Khách ####"; đổi tên / đăng nhập ở tab Hồ sơ của Portal, dùng chung cho mọi game. Ô tên người chơi 2 (chơi 2 người cùng máy) vẫn giữ. `PlayerName.apply` nay luôn ghi đè ô (không còn tên cũ lưu riêng `eng_name1`/`kidsMath_name1`).

- 2026-12-04: Rắn Săn Mồi — mỗi skin vẽ thành con vật riêng (chỉ đổi hình vẽ, không đổi va chạm): Cá Voi (đầu to, vây ngực, tia nước, vây đuôi chữ V, thân thon + dải bụng), Gấu Trúc (mặt có tai, mảng mắt), Rồng Lửa (sừng, mõm, gai lưng, đuôi nhọn, phun lửa khi tăng tốc), Sâu Kẹo (hai râu). Code ở `ransanmoi/js/renderer.js` (`_drawHead`, `_drawTail`). Thân vẫn là chuỗi đốt nên chưa phải hình thú nguyên con.

- 2026-12-04: Rắn Săn Mồi — chuột khó điều khiển: góc rẽ trước tính từ tâm màn hình và chỉ cập nhật khi chuột di chuyển. Nay tính từ vị trí thật của đầu rắn tới con trỏ, mỗi khung hình (vùng chết 14px); tốc độ quay chung tăng 4.8 → 6.5 rad/s (áp dụng cả bot để công bằng).

- 2026-12-04: Rắn Săn Mồi — nguyên nhân thật khiến chuột "không đi theo": `#joystick-zone` phủ nửa trái canvas nên mọi `pointermove`/click chuột ở nửa trái không tới canvas (và click chuột còn kích hoạt nhầm cần điều khiển ảo). Nay chuột nghe ở cấp `window`, cần điều khiển bỏ qua `pointerType==='mouse'`; click tăng tốc chỉ khi bấm lên canvas/vùng chơi. Bài học: thử bằng sự kiện giả gửi thẳng vào canvas đã bỏ sót lỗi này.

- 2026-12-04: Nút ở màn kết quả (`.rs-actions .cp-btn`, vd "Đấu lại") bị lem do chữ tối dính viền/đổ bóng tối của `.cp-btn` → bỏ viền/bóng cho nút trong màn kết quả (`shared/juicy.css`) và cho `.cp-btn` ở Nối Từ.

- 2026-12-04: Trang quản trị `/admin/` (src/admin/*) + `src/js/site-config.js` + `supabase/migrations/007_admin_console.sql`: thống kê truy cập (visit/play ẩn danh, tôn trọng Do Not Track), bật/tắt game, theme + họa tiết theo sự kiện theo ngày, thông báo toàn cổng. Portal đọc cấu hình, khóa game bảo trì (thẻ + chặn route #game), áp theme. Đã thử ở chế độ cục bộ (localStorage): tạo dữ liệu mẫu, tắt Caro, thêm sự kiện Halloween, lưu → Portal hiện đúng. CHƯA thử với Supabase thật (migration 007 chưa chạy trên DB thật, RLS/RPC chưa kiểm). Thuộc nhóm việc cần môi trường thật: chạy 007, cấp `app_admins`, thử đăng nhập admin. Hạn chế: mở thẳng URL game vẫn vào được dù bị tắt.

- 2026-12-04: Chặn game bị admin tắt cả khi mở thẳng URL: `games/shared/site-guard.js` (nạp trong `<head>` 7 game) tự nạp `site-config.js`, đọc cấu hình, phủ màn "Đang bảo trì" kèm ghi chú. Lỗi mạng/không cấu hình → không chặn. `SiteConfig.load({apply:false})` để game con không bị áp theme/banner sự kiện. Đã thử: Caro bị chặn đúng, Nối Từ vẫn chơi, không lộ theme vào game. Đây là chặn phía client.


> **2026-12-04 – Quên/đổi mật khẩu:** thêm `resetPassword`, `changePassword`, `takeRecovery`, `hasPasswordLogin` (api-client.js); link "Quên mật khẩu?" + hộp "Đổi/Đặt mật khẩu mới" (auth-ui.js); nút "Đổi mật khẩu" ở Hồ Sơ. Đã test giao diện + luồng mở link khôi phục (token giả) trên dev server. **Chưa test gửi email thật** — cần Redirect URLs có `https://minigamehub.tnhweb.workers.dev/**` và (khi nhiều người dùng) SMTP riêng.

> **2026-12-04 – Trang pháp lý:** thêm `src/privacy/` (Chính sách quyền riêng tư) và `src/terms/` (Điều khoản sử dụng) + `src/css/legal.css`; footer cổng trỏ tới 2 trang thật; hộp thoại thông tin cũ (còn ghi "Phase 3") đã thay bằng bản tóm tắt + link. Dùng cho màn hình đồng ý OAuth của Google. Email liên hệ: minigamehubvn@gmail.com (đổi trong 2 file nếu cần).

> **2026-12-04 – Hiệu ứng sự kiện:** thêm `src/js/event-fx.js` (canvas rơi: tuyết, cánh hoa, tim, sao, pháo giấy, emoji tùy chọn; pointer-events:none; tôn trọng `mg_fx_level` và prefers-reduced-motion; tự dừng khi tab ẩn). Sự kiện có thêm `effect`, `effectLevel` (1–3), `inGames`; admin có ô chọn + xem thử ngay. Trong game chỉ phủ hiệu ứng + viền màu sự kiện (`SiteConfig.applyGame()` gọi từ `site-guard.js`), không đổi nền riêng của từng game. Đã test cổng + game Caro trên dev server bằng cấu hình giả; chưa test với dữ liệu thật trong Supabase và trên thiết bị thật.

---

## 10. Nâng Cấp Hiện Đại (kế hoạch 2026-12-07)

> Chi tiết lý do, mục tiêu đo được và rủi ro: [KE_HOACH_NANG_CAP_WEB.md](./KE_HOACH_NANG_CAP_WEB.md). Làm theo **thứ tự đợt** ở Mục 4 của tài liệu đó; Đợt 0 là các việc đang dở (T.1, T.2, 5.1b, 4.2–4.3).
> **Mốc đo trước nâng cấp — 2026-12-07** (Lighthouse 12, mobile giả lập 4G chậm + CPU ×4; build SW `vbd5468c385`):
>
> | Chỉ số | Bản thật `minigamehub.tnhweb.workers.dev` | Bản `dist/` local (không nén) | Mục tiêu |
> |---|---|---|---|
> | Performance / A11y / Best Practices / SEO | **35** / 96 / 100 / 100 | 43 / 96 / 100 / 100 | ≥ 90 / ≥ 95 / 100 / 100 |
> | FCP · LCP | 4.0s · **5.1s** (phần tử LCP: `h2.hero-title`) | 3.4s · 4.1s | LCP ≤ 2.0s |
> | TBT · Time to Interactive | 440ms · 9.7s | 490ms · 9.3s | TBT ≤ 200ms |
> | CLS | **0.763** (0.757 do `main.portal-main` bị đẩy) | 0.782 | ≤ 0.05 |
> | Dung lượng tải trang chủ | 573KB (Three.js 175KB nén, thừa 99KB) | 1,232KB | ≤ 1.2MB tổng, JS ≤ 90KB nén |
> | Số request trang chủ | 74 (19 script, 12 CSS chặn hiển thị, 12 font, 25 ảnh emoji 3D) | — | — |
> | TTFB tài liệu gốc | 700ms–1.0s | — | ≤ 400ms |
> | Precache SW lúc cài | 335 file, ~7.4MB gốc / ~4.9MB nếu nén brotli; bộ nhớ trình duyệt sau cài **9.2MB** | — | ≤ 1.5MB |
> | JS + CSS trang chủ (brotli) | 204KB, trong đó Three.js 136KB; phần còn lại 68KB | — | — |
>
> Lỗi trợ năng còn lại: tương phản 4.44:1 (cần 4.5:1) ở chữ `#7d6faa` (`.brand-tagline`, `.card-stats .plays`). Trình duyệt máy bàn không giới hạn tốc độ: FCP/LCP 376ms, CLS 0 → CLS chỉ hiện khi tải chậm (nội dung/phông đến muộn đẩy `main`).
>
> **2026-12-07 — Sửa 3 lỗi nhanh (bản `dist/` local, cùng cách đo):** Performance 43 → **79**, A11y 96 → **100**, CLS 0.782 → **0.016**, TBT 490 → **40ms**, TTI 9.3 → **4.6s**, dung lượng trang chủ 1,232 → **557KB**. LCP vẫn ~4.2s (8 CSS chặn hiển thị, server local không nén) → để cho U.1.1/U.2.6.
> - CLS: nguyên nhân là JS vẽ nội dung sau lần hiển thị đầu (thanh danh mục rỗng 6px → 50px đẩy `main`; lưới game + thẻ thử thách đẩy tiêu đề và chân trang). Sửa: giữ chỗ `min-height` cho `.category-nav-container`, `#daily-card` có sẵn trong `index.html`, `#games-grid.is-loading` (portal.js bỏ class sau lần vẽ đầu) — `src/css/layout-3d.css`. Thử bằng cách tải script trễ ở 412×823: CLS 0.755 → 0.004.
> - Tương phản: `--text-muted` `#7D6FAA` → `#6F619E` (≥ 4.78:1 trên trắng/kem/vàng nhạt/xanh nhạt) — `src/css/theme-candy.css`.
> - Three.js (một phần K.7/U.2.3): `stage-3d.js` không tải trên màn ≤ 1024px hoặc cảm ứng, Save-Data/mạng 2G–3G, RAM ≤ 2GB; máy bàn tải sau `load` + lúc rảnh (đo: trang xong 0.16s, Three.js bắt đầu tải 1.0s, hero vẫn chạy). Vẫn nằm trong precache SW (xử lý ở U.2.1).
>
> Cách đo lại: `npm run build`, chạy `node scripts/dev.mjs --dist` (cổng 4174 có cấu hình `dist` trong `.claude/launch.json`), rồi `npx lighthouse@12 <url> --form-factor=mobile`.

### Đợt 1 — Nền móng build & chất lượng
- [ ] **U.1.1** Build bằng Vite multi-page (minify, hash tên file, module), giữ JS thuần và URL `games/<id>/`. *(L)*
- [ ] **U.1.2** `@ts-check` + JSDoc cho `src/js/` và `games/shared/`, kiểu cho thông điệp Bridge. *(M)*
- [ ] **U.1.3** ESLint + Prettier + lint-staged. *(S)*
- [ ] **U.1.4** E2E Playwright 7 game (gộp T.3) + visual regression sảnh/màn kết quả. *(L)* *(2026-12-07 (một phần): `playwright.config.mjs` + `tests/e2e/` dùng Chrome cài sẵn (`channel: chrome`), chạy trên `dist/`, chặn mọi request ra ngoài 127.0.0.1, 4 khung hình 390×844 / 800×360 / 1024×768 cảm ứng / 1366×800. Ca test: sảnh đủ 7 thẻ + danh mục + thử thách ngày, không cuộn ngang, lọc danh mục, 4 tab; mỗi game mở từ Portal phải gửi `GAME_READY` đúng `gameId`, khung game ≥ 96% màn hình khi `is-playing`, không lỗi JS (cả trong iframe), mở thẳng URL không cuộn ngang → **72/72 qua (27s)**. Đã thử cố ý ném lỗi trong iframe Caro: test bắt được. CÒN: chơi hết ván với bot → `GAME_SCORE` đúng 1 lần (T.3), visual regression.)*
- [ ] **U.1.5** CI GitHub Actions + bản xem thử Cloudflare mỗi nhánh. *(M)*
- [ ] **U.1.6** Ngân sách dung lượng (size-limit / Lighthouse budget) chặn merge. *(S)*

### Đợt 2 — Hiệu năng & PWA
- [ ] **U.2.1** SW 2 tầng: precache vỏ ≤ 1.5MB, game cache khi chơi, nút "Tải để chơi offline", toast "Có bản mới". *(M)*
- [ ] **U.2.2** Ảnh AVIF/WebP + srcset + kích thước cố định (banner ≤ 80KB). *(M)*
- [ ] **U.2.3** Bỏ Three.js khỏi đường tải chính (gộp K.7). *(M)*
- [ ] **U.2.4** Prefetch / Speculation Rules khi chạm giữ thẻ game. *(S)*
- [ ] **U.2.5** View Transitions sảnh ↔ game. *(S)*
- [ ] **U.2.6** Subset font tiếng Việt + preload WOFF2. *(S)*
- [ ] **U.2.7** Web Worker cho AI Caro và từ điển Nối Từ nén. *(M)*

### Đợt 3 — Bảo mật & toàn vẹn
- [ ] **U.3.1** CSP không `unsafe-inline` cho script (qua Report-Only trước), Trusted Types, HSTS, COOP. *(M)*
- [ ] **U.3.2** `start_game_session` + token 1 lần ghi + chấm lại nhật ký mẫu. *(L)*
- [ ] **U.3.3** Phòng online qua Supabase Realtime thay broker PeerJS công cộng; kết quả hai phía xác nhận. *(L)*
- [ ] **U.3.4** Giới hạn tần suất RPC + Turnstile khi đăng ký. *(M)*
- [ ] **U.3.5** Quét phụ thuộc + test RLS tự động. *(M)*

### Đợt 4 — Trải nghiệm
- [ ] **U.4.1** Một nguồn design token chung Portal + game (`@layer`, container queries). *(M)*
- [ ] **U.4.2** Chế độ tối & tương phản cao. *(M)*
- [ ] **U.4.3** WCAG 2.2 AA + axe-core trong E2E. *(M)*
- [ ] **U.4.4** Onboarding 30 giây + hướng dẫn chơi tương tác. *(M)*
- [ ] **U.4.5** Haptics & âm thanh có ngữ cảnh. *(S)*
- [ ] **U.4.6** Giao diện Việt/Anh. *(M)*

### Đợt 5 — Thông minh
- [ ] **U.5.1** Độ khó thích ứng theo điểm kỹ năng. *(M)*
- [ ] **U.5.2** Gợi ý game/nhiệm vụ cá nhân hóa chạy trên máy. *(M)*
- [ ] **U.5.3** Lặp lại ngắt quãng cho Tiếng Anh & Toán, màn "Ôn câu sai". *(M)*
- [ ] **U.5.4** Pipeline nội dung AI ngoại tuyến có người duyệt. *(M)*
- [ ] **U.5.5** *(Tùy chọn)* Trợ lý gợi ý qua Edge Function có hạn mức. *(L)*
- [ ] **U.5.6** Phát hiện điểm bất thường → hàng chờ duyệt ở admin. *(M)*

### Đợt 6 — Tăng trưởng & vận hành
- [ ] **U.6.1** Trang đích tĩnh từng game + JSON-LD + sitemap, URL thật thay `#hash`. *(M)*
- [ ] **U.6.2** Ảnh chia sẻ kết quả + link thách đấu có seed. *(M)*
- [ ] **U.6.3** Thông báo đẩy có đồng ý (chuỗi ngày, thử thách). *(M)*
- [ ] **U.6.4** Mùa giải tuần. *(M)*
- [ ] **U.6.5** Bạn bè & phòng riêng. *(L)*
- [ ] **U.7.1** Báo lỗi client + tab "Lỗi" ở admin *(làm cùng Đợt 1)*. *(M)*
- [ ] **U.7.2** RUM Web Vitals *(làm cùng Đợt 2)*. *(S)*
- [ ] **U.7.3** Phễu sản phẩm ẩn danh + D1/D7. *(M)*
- [ ] **U.7.4** Feature flags qua `site-config`. *(S)*
- [ ] **U.7.5** Quy trình phát hành, changelog, sao lưu Supabase. *(S)*
