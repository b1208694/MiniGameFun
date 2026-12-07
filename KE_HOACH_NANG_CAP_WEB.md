# 🚀 KẾ HOẠCH NÂNG CẤP MINIGAME HUB — HIỆN ĐẠI · CHẤT LƯỢNG · THÔNG MINH

> Lập ngày 2026-12-07 sau khi rà soát mã nguồn (`scripts/build.mjs`, `public/sw.js`, `public/_headers`, `src/index.html`, `src/js/*`, `public/assets/*`) và checklist trong [PLAN_3D_REDESIGN.md](./PLAN_3D_REDESIGN.md).
> Tài liệu này **bổ sung**, không thay thế PLAN_3D_REDESIGN.md. Checklist theo dõi tiến độ nằm ở **Mục 10** của PLAN_3D_REDESIGN.md (mã `U.*`).
> Mọi nguyên tắc bất biến trong `AGENTS.md` vẫn giữ: Guest chạy được offline, không AdSense, không `service_role` ở client, giữ logic gameplay, mọi đối tượng (không "bé").

---

## 1. Đánh giá hiện trạng (chuyên gia nhìn vào đâu)

### Điểm mạnh đã có
- Kiến trúc rõ: Portal + 7 game iframe + `MiniGameBridge` có kiểm tra origin; Guest-first; Supabase có RLS + RPC + chống gian lận cơ bản (`002_anticheat.sql`).
- PWA offline, manifest có `shortcuts`, CSP + header bảo mật, trang quản trị, thử thách hằng ngày, chiến tích bậc thang.
- Không phụ thuộc CDN (font, PeerJS, Three.js đã chép về `public/vendor`).

### Điểm nghẽn chính (đo từ mã nguồn hiện tại)
| # | Vấn đề | Bằng chứng | Ảnh hưởng |
|---|---|---|---|
| A1 | **Build chỉ copy file**, không minify, không gộp, tên file không có hash | `scripts/build.mjs` chỉ `copyFileSync` | Portal tải ~185KB JS + ~85KB CSS chưa nén qua **17 thẻ `<script>` tuần tự**; `/assets/*` phải cache 7 ngày vì không có hash → người chơi có thể thấy ảnh cũ |
| A2 | **Service Worker tải trước toàn bộ `dist/` (~8MB)** ngay lần đầu vào | `PRECACHE` = mọi file trong `dist/` | Lần đầu mở web trên 4G tốn 8MB dữ liệu chạy nền; APK nặng |
| A3 | **Ảnh chưa tối ưu** | `banner_portal.jpg` 732KB, `logo_3d.jpg` 524KB, `icons/` 668KB, `ghepthe/` 1.6MB | LCP chậm trên điện thoại |
| A4 | **Three.js 690KB cho một khối hero** | `public/vendor/three-*.min.js`, K.7 | Nặng CPU/pin máy yếu, phình precache |
| A5 | CSP còn `'unsafe-inline'`, nhiều `onclick=` inline | `public/_headers`, `src/index.html` | Lớp phòng thủ XSS yếu nhất |
| A6 | Điểm do client tự báo; online P2P dùng broker công cộng `0.peerjs.com` | K.8, `_headers` connect-src | Gian lận BXH; phòng online phụ thuộc dịch vụ miễn phí không cam kết |
| A7 | **Không có test trình duyệt tự động, không CI** | `scripts/smoke.mjs` chỉ kiểm liên kết tĩnh; không có `.github/` | Mỗi lần sửa phải test tay; dễ hỏng ngầm game khác |
| A8 | Không đo lường thực tế (lỗi JS, Web Vitals, phễu chơi) | chỉ có visit/play ẩn danh ở admin | Không biết người chơi gặp lỗi gì, bỏ ở đâu |
| A9 | SEO chỉ có 1 trang (game mở bằng `#hash`) | `portal.js` dùng `location.hash` | Google không index được từng game; chia sẻ link không có ảnh bìa riêng |
| A10 | Trợ năng mới sơ khai | `src/index.html` chỉ ~16 thuộc tính `aria-/role` | Chưa đạt WCAG 2.2 AA; bàn phím/đọc màn hình khó dùng |

---

## 2. Mục tiêu đo được (definition of "hiện đại nhất, chất lượng nhất")

| Hạng mục | Mục tiêu | Đo bằng |
|---|---|---|
| Tốc độ | LCP ≤ 2.0s (4G, Android tầm trung), INP ≤ 200ms, CLS ≤ 0.05 | Lighthouse CI + RUM Web Vitals |
| Dung lượng | JS khởi động Portal ≤ 90KB gzip; tải lần đầu ≤ 1.2MB; precache lúc cài ≤ 1.5MB | `size-limit` trong CI |
| Lighthouse | Performance ≥ 90, Accessibility ≥ 95, Best Practices 100, SEO 100 | Lighthouse CI (mobile) |
| Ổn định | 0 lỗi JS mới mỗi bản; tỉ lệ phiên lỗi < 0.5% | Báo lỗi client |
| Chất lượng | E2E xanh cho 7 game trước mỗi lần deploy | GitHub Actions |
| Bảo mật | CSP không `unsafe-inline` cho script; điểm BXH được máy chủ xác nhận | Header check + test gian lận |
| Giữ chân | Tỉ lệ quay lại ngày 1 (D1) và ngày 7 (D7) đo được và tăng dần | Bảng sự kiện ẩn danh |

---

## 3. Lộ trình (7 trụ cột, theo thứ tự ưu tiên)

> Ký hiệu công sức: S ≤ 0.5 ngày · M 1–3 ngày · L ≥ 1 tuần. Đánh số `U.x.y` để khớp checklist.

### Trụ cột 1 — Nền móng build & chất lượng (làm TRƯỚC, mọi thứ khác dựa vào đây)
- **U.1.1 Chuyển build sang Vite (multi-page)** — giữ nguyên JS thuần, không đổi framework. Vite gộp + minify + hash tên file (`app.[hash].js`), xử lý CSS, copy `public/`. Mỗi game là một entry (`src/games/*/index.html`). Thêm dần `type="module"` thay cho 17 thẻ script toàn cục. *(L)*
  - Lý do không chọn React/Vue/Svelte: 7 game là DOM/Canvas thuần đang chạy tốt; viết lại = rủi ro cao, lợi ích thấp. Vite cho 90% lợi ích hiện đại hóa với 10% rủi ro.
- **U.1.2 Kiểu dữ liệu an toàn dần dần**: `// @ts-check` + JSDoc + `tsconfig` `checkJs` cho `src/js/` và `games/shared/` trước (không cần viết lại sang `.ts`). Định nghĩa kiểu cho thông điệp `MiniGameBridge`. *(M)*
- **U.1.3 Lint & format**: ESLint (flat config) + Prettier + `lint-staged` chạy trước commit. *(S)*
- **U.1.4 E2E Playwright cho 7 game** (thực hiện T.3): mở trang không lỗi console, vào ván với bot, kết thúc ván → `GAME_SCORE` gửi đúng 1 lần; chạy ở viewport 390×844, 800×360, 1024×768. Thêm **ảnh chụp so sánh (visual regression)** cho sảnh + màn kết quả. *(L)*
- **U.1.5 CI GitHub Actions**: `check → lint → build → e2e → lighthouse-ci → size-limit`; deploy bản xem thử (preview URL) cho mỗi nhánh qua Cloudflare. *(M)*
- **U.1.6 Ngân sách dung lượng** (`size-limit`/Lighthouse budget) chặn merge nếu vượt mục tiêu Mục 2. *(S)*

### Trụ cột 2 — Hiệu năng & PWA thế hệ mới
- **U.2.1 Service Worker 2 tầng**: chỉ precache *vỏ Portal + shared* (≤ 1.5MB); game được cache **khi chơi lần đầu**; thêm nút **"Tải để chơi offline"** từng game (hiện dung lượng, ví dụ Nối Từ ~1.1MB). Nhận diện bản mới → toast "Có bản mới — Cập nhật" thay vì `skipWaiting` ngầm (tránh đổi code giữa ván). *(M)*
- **U.2.2 Tối ưu ảnh tự động trong build**: xuất AVIF + WebP + `srcset` nhiều kích thước, `width/height` cố định chống CLS, `loading="lazy"`/`fetchpriority="high"` cho ảnh hero. Mục tiêu banner ≤ 80KB. *(M)*
- **U.2.3 Bỏ Three.js khỏi đường tải chính (K.7)**: hero làm bằng CSS 3D + SVG + linh vật "Kẹo"; nếu giữ hiệu ứng WebGL thì `import()` động chỉ khi máy mạnh, đang rảnh (`requestIdleCallback`) và không `prefers-reduced-motion`. *(M)*
- **U.2.4 Mở game tức thì**: Speculation Rules / `<link rel="prefetch">` cho game khi rê chuột/chạm giữ thẻ; giữ sẵn iframe ẩn cho game hay chơi nhất. *(S)*
- **U.2.5 View Transitions API** cho chuyển sảnh ↔ game, đổi tab (có fallback, tôn trọng reduced-motion). *(S)*
- **U.2.6 Font**: subset tiếng Việt, `font-display: swap`, preload 1 font chính dạng WOFF2. *(S)*
- **U.2.7 Game nặng tính toán chạy Web Worker**: AI Caro alpha-beta (6G.3), tra từ điển Nối Từ (nạp từ điển dạng nhị phân/trie nén thay JSON lớn). *(M)*

### Trụ cột 3 — Bảo mật & toàn vẹn dữ liệu
- **U.3.1 CSP nghiêm ngặt**: chuyển mọi `onclick=`/`<script>` inline ra file → bỏ `'unsafe-inline'` cho `script-src`; bật `require-trusted-types-for 'script'` sau khi dọn `innerHTML`. Thêm `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`. *(M)*
- **U.3.2 Phiên chơi do máy chủ cấp (server-authoritative nhẹ)**: RPC `start_game_session(game, mode)` trả token + seed; `submit_game_score` chỉ nhận khi token hợp lệ, thời lượng hợp lý so với điểm, 1 token = 1 lần ghi. Với game có seed (Ghép Thẻ, Toán, Chém Trái Cây) gửi kèm **nhật ký thao tác rút gọn** để Edge Function chấm lại mẫu ngẫu nhiên. *(L)*
- **U.3.3 Online đáng tin cậy**: thay broker PeerJS công cộng bằng **Supabase Realtime (Broadcast + Presence)** cho phòng chờ/tín hiệu; kết quả trận online được cả hai phía ký xác nhận → mở đường cho Elo (6D.5, K.8). *(L)*
- **U.3.4 Giới hạn tần suất & chống spam** ở RPC (theo user/IP), Captcha vô hình (Cloudflare Turnstile) cho đăng ký email. *(M)*
- **U.3.5 Quét phụ thuộc** (Dependabot/`npm audit` trong CI) và kiểm tra RLS tự động bằng test SQL (pgTAP hoặc script) cho từng bảng. *(M)*

### Trụ cột 4 — Trải nghiệm người dùng & thiết kế
- **U.4.1 Design system thống nhất**: gom `tokens-3d.css` + `theme-candy.css` + `juicy.css` (Portal) và `games/shared/juicy.css` về **một nguồn token** (CSS custom properties, `@layer`, container queries); tài liệu hóa trong `design/`. *(M)*
- **U.4.2 Chế độ tối & tương phản cao** theo `prefers-color-scheme`/`prefers-contrast`, có nút chuyển. *(M)*
- **U.4.3 Trợ năng WCAG 2.2 AA**: điều hướng bàn phím đủ sảnh + menu game, `focus-visible`, nhãn ARIA cho nút biểu tượng, vùng `aria-live` cho điểm/kết quả, tương phản ≥ 4.5:1, tùy chọn cỡ chữ; kiểm bằng axe-core trong Playwright. *(M)*
- **U.4.4 Onboarding 30 giây**: lần đầu vào gợi ý 1 game theo thiết bị (cảm ứng → Chém Trái Cây/Rắn; bàn phím → Nối Từ), hướng dẫn chơi tương tác ngắn trong từng game thay vì đoạn chữ. *(M)*
- **U.4.5 Haptics & âm thanh có ngữ cảnh**: `navigator.vibrate`/Capacitor Haptics cho đúng/sai/thắng, tự giảm nhạc khi có giọng đọc (6E.6). *(S)*
- **U.4.6 Đa ngôn ngữ Việt/Anh** cho giao diện Portal + vỏ game (từ điển chuỗi JSON, không dịch nội dung học). *(M)*

### Trụ cột 5 — Thông minh (cá nhân hóa, thích ứng, AI có kiểm soát)
- **U.5.1 Độ khó thích ứng (Dynamic Difficulty)**: mỗi game lưu điểm kỹ năng (Elo/Glicko đơn giản) cho người chơi ở LocalStorage + đồng bộ tài khoản; bot Caro/Nối Từ/Tiếng Anh/Toán tự chọn mức để tỉ lệ thắng ~55–65%. *(M)*
- **U.5.2 Gợi ý game & nhiệm vụ cá nhân hóa (chạy trên máy, không gửi dữ liệu)**: luật đơn giản dựa lịch sử — game lâu chưa chơi, chuỗi sắp đứt, kỷ lục sắp phá được ("Còn 120 điểm nữa là phá kỷ lục Rắn!"). *(M)*
- **U.5.3 Học thông minh cho game giáo dục**: lặp lại ngắt quãng (spaced repetition, kiểu SM-2) cho từ vựng Tiếng Anh và phép toán hay sai; màn "Ôn lại câu sai". *(M)*
- **U.5.4 Nội dung sinh bằng AI có duyệt người**: pipeline ngoại tuyến (script, không chạy ở client) dùng mô hình Claude để đề xuất câu đố/toán đố song ngữ/giải nghĩa Nối Từ → xuất file nháp → **người duyệt** → mới đưa vào game. Không gọi AI trực tiếp từ trình duyệt (chi phí, an toàn nội dung). *(M)*
- **U.5.5 (Tùy chọn) Trợ lý gợi ý trong game** qua Supabase Edge Function có hạn mức/ngày, chỉ cho người đã đăng nhập, lọc nội dung đầu vào/ra. Chỉ làm sau khi U.3.4 xong. *(L)*
- **U.5.6 Chống gian lận thông minh**: phát hiện điểm bất thường theo thống kê (z-score theo game/chế độ) → tự đánh dấu chờ duyệt ở trang admin thay vì chặn cứng. *(M)*

### Trụ cột 6 — Tăng trưởng: SEO, chia sẻ, giữ chân
- **U.6.1 Trang đích riêng từng game** `/games/<id>/` (HTML tĩnh dựng sẵn khi build): tiêu đề, mô tả, cách chơi, ảnh bìa (6E.1), JSON-LD `VideoGame`, `og:image` riêng; `sitemap.xml`, `robots.txt`, canonical. Portal dùng đường dẫn thật thay `#hash` (giữ tương thích `#hash` cũ bằng chuyển hướng). *(M)*
- **U.6.2 Thẻ chia sẻ kết quả**: vẽ ảnh kết quả bằng Canvas → Web Share API (Level 2, chia sẻ ảnh) + link thách đấu có **seed** ("Thử vượt 2.340 điểm của mình ở cùng màn này"). *(M)*
- **U.6.3 Thông báo đẩy có đồng ý (Web Push / Capacitor Push)**: chỉ nhắc chuỗi ngày sắp đứt và thử thách mới; tối đa 1 lần/ngày, bật/tắt trong Hồ Sơ. *(M)*
- **U.6.4 Mùa giải tuần & giải đấu nhỏ**: BXH theo tuần có reset, phần thưởng huy hiệu mùa; dùng dữ liệu đã xác nhận ở U.3.2. *(M)*
- **U.6.5 Bạn bè & phòng riêng**: mã bạn bè, so kỷ lục, mời vào phòng online bằng link. *(L)*

### Trụ cột 7 — Vận hành & đo lường
- **U.7.1 Báo lỗi client**: bắt `error`/`unhandledrejection` ở Portal và 7 game (qua Bridge) → gửi mẫu ẩn danh vào bảng Supabase (hoặc Sentry gói miễn phí), có source map riêng tư. Trang admin thêm tab "Lỗi". *(M)*
- **U.7.2 RUM Web Vitals** (thư viện `web-vitals` ~2KB) → bảng tổng hợp p75 LCP/INP/CLS theo thiết bị. *(S)*
- **U.7.3 Phễu sản phẩm ẩn danh**: mở sảnh → chọn game → bắt đầu ván → hoàn thành → chơi lại; D1/D7 retention; tôn trọng Do Not Track như hiện tại, ghi rõ trong Chính sách quyền riêng tư. *(M)*
- **U.7.4 Feature flags qua `site-config`**: bật dần tính năng mới cho % người chơi, tắt nhanh khi lỗi (mở rộng trang admin sẵn có). *(S)*
- **U.7.5 Quy trình phát hành**: changelog tự động, tag phiên bản, bản xem thử → production; sao lưu Supabase định kỳ. *(S)*

---

## 4. Thứ tự đề xuất (kết hợp với việc đang dở trong PLAN_3D_REDESIGN.md)

| Đợt | Nội dung | Vì sao trước |
|---|---|---|
| **Đợt 0 — Chốt phát hành** | Việc đang dở: T.2, T.1, 5.1b, 4.2–4.3 | Đã gần xong; có bản chạy thật để đo trước/sau |
| **Đợt 1 — Nền móng** | U.1.1, U.1.3, U.1.4, U.1.5, U.7.1 | Có CI + test + báo lỗi thì mọi thay đổi sau an toàn |
| **Đợt 2 — Nhanh & nhẹ** | U.2.1, U.2.2, U.2.3, U.2.6, U.1.6, U.7.2 | Lợi ích thấy ngay trên điện thoại; giảm mạnh dung lượng APK |
| **Đợt 3 — An toàn** | U.3.1, U.3.2, U.3.4, U.5.6 | Bắt buộc trước khi quảng bá BXH công khai |
| **Đợt 4 — Trải nghiệm** | U.4.1, U.4.3, U.4.4, U.2.5, U.2.4, U.4.2 | Nâng chất lượng cảm nhận |
| **Đợt 5 — Thông minh & giữ chân** | U.5.1, U.5.2, U.5.3, U.6.2, U.6.4, 6D.* | Khi nền đã vững mới đầu tư tính năng |
| **Đợt 6 — Tăng trưởng** | U.6.1, U.6.3, U.3.3, U.6.5, U.5.4, U.4.6 | Mở rộng người chơi |
| **Tùy chọn** | U.5.5, U.1.2 mở rộng toàn bộ game | Khi có nguồn lực |

**Quy tắc đo trước/sau:** trước Đợt 2 chạy Lighthouse mobile + ghi dung lượng tải lần đầu và precache vào Mục 10 của PLAN_3D_REDESIGN.md làm mốc; mỗi đợt ghi lại số mới.

---

## 5. Rủi ro & cách giảm

| Rủi ro | Cách giảm |
|---|---|
| Chuyển Vite làm hỏng đường dẫn tương đối trong game/iframe | Làm trên nhánh riêng; E2E (U.1.4) phải xanh trên bản cũ trước, rồi mới đổi build; giữ cấu trúc URL `games/<id>/` |
| SW mới làm người chơi kẹt bản cũ | Giữ quy tắc `no-cache` cho `sw.js`; có nút "Cập nhật"; kịch bản test nâng cấp từ bản cũ → mới |
| Bỏ `unsafe-inline` làm vỡ game | Bật CSP ở chế độ `Content-Security-Policy-Report-Only` 1–2 tuần, gom báo cáo rồi mới bật thật |
| Supabase Realtime thay PeerJS khác hành vi | Chạy song song sau feature flag (U.7.4), so sánh tỉ lệ kết nối thành công |
| Tính năng AI phát sinh chi phí/nội dung xấu | AI chỉ chạy ngoại tuyến có người duyệt (U.5.4); trợ lý trong game có hạn mức + lọc (U.5.5, tùy chọn) |
