# AGENTS.md — Hướng Dẫn Chung Cho Mọi AI Coding Agent

Tài liệu này giúp bất kỳ AI Agent nào (**Codex, Claude Code, Antigravity, Cursor, Gemini CLI...**) khi mở dự án `MiniGameFun` đều hiểu đúng kiến trúc, quy chuẩn và tiếp tục công việc liền mạch.

---

## 1. Bối Cảnh Dự Án
- **Tên dự án:** MiniGame Hub (`MiniGameFun`)
- **Nguồn gốc:** Ban đầu được xây dựng để nhúng lên Blogger (`blogger_portal_template.xml` + `dist_pages/page_*.html`).
- **Mục tiêu hiện tại:** Chuyển đổi thành nền tảng **Web Game 3D độc lập** deploy trên **Cloudflare Pages + Supabase**, tối ưu không gian chơi rộng (Edge-to-Edge) trên Điện thoại & Máy tính bảng, hỗ trợ **Đăng nhập / Đua Top / Chiến Tích**, cài đặt **PWA** và đóng gói **Android APK (Capacitor)**, tạm thời gỡ bỏ hoàn toàn AdSense để ưu tiên trải nghiệm 3D & App.
- **Kế hoạch & Checklist chính thức:** Luôn đọc file **[PLAN_3D_REDESIGN.md](./PLAN_3D_REDESIGN.md)** trước khi bắt đầu bất kỳ task nào.

---

## 2. Danh Sách 7 Tựa Game Hiện Có
1. `GameGhepThe/` — Ghép thẻ 3 tầng (Match-3)
2. `GameHocTiengAnh1v1/` — Đấu trường từ vựng tiếng Anh 1v1
3. `GameCaro/` — Cờ Caro 1v1 (Bot AI & P2P)
4. `GameHocToan/` — Bé học toán vui nhộn (Việt – Anh)
5. `GameRanSanMoi/` — Rắn săn mồi 1v1 Online
6. `GameNoiTu/` — Nối từ tiếng Việt 1v1 Online (từ điển 56k+ từ)
7. `GameChemTraiCay/` — Chém trái cây vui (Canvas 2D)

*(Thư mục cổng game gốc hiện tại: `GamePortal/`)*

---

## 3. Quy Trình Làm Việc Bắt Buộc Cho AI Agent
1. **Đọc ngữ cảnh:** Đọc `AGENTS.md` và phần Checklist tiến độ (Mục 6) trong `PLAN_3D_REDESIGN.md`.
2. **Chọn đúng việc:** Thực hiện theo thứ tự từng Phase/Task chưa hoàn thành (`- [ ]`). Không nhảy cóc sang Phase sau nếu nền tảng Phase trước chưa xong (trừ khi user yêu cầu rõ). Checklist cải thiện 7 game (Phase 6A–6G) nằm ở Mục 7 của `PLAN_3D_REDESIGN.md`, hạ tầng/kiểm thử/việc tồn đọng ở Mục 8, bảng theo dõi và thứ tự đề xuất ở Mục 9; chi tiết lý do xem `KE_HOACH_CAI_THIEN_7_GAME.md`. **6A (chống gian lận) phải xong trước khi bật Supabase thật.** Khi thêm tài nguyên bên ngoài phải cập nhật `public/ASSETS.md` (chỉ dùng giấy phép cho phép thương mại).
3. **Không làm hỏng bản gốc đột ngột:** Khi tái cấu trúc sang kiến trúc mới (`src/`, `public/`), giữ nguyên logic gameplay cốt lõi của 7 game con; chỉ nâng cấp responsive và gắn hook `MiniGameBridge`.
4. **Cập nhật tiến độ:** Ngay sau khi hoàn thành và kiểm tra một task, cập nhật dấu `- [ ]` thành `- [x]` trong `PLAN_3D_REDESIGN.md` (kèm ghi chú ngắn nếu có thay đổi quan trọng).
5. **Báo cáo trung thực:** Chỉ báo cáo đã test/build thành công những gì thực sự đã chạy kiểm tra sau lần sửa cuối cùng.

---

## 4. Nguyên Tắc Kỹ Thuật Bất Biến
1. **Giao diện 3D Hybrid (60fps):**
   - Dùng CSS 3D Tactile cho các thành phần UI chính (thẻ, nút, dock, podium, modal).
   - WebGL/Three.js chỉ dùng có chọn lọc (Hero 3D Stage, hiệu ứng ăn mừng) và **BẮT BUỘC** có cơ chế tự hạ chất lượng / fallback về CSS 3D cho máy yếu hoặc `prefers-reduced-motion: reduce`.
2. **Không Gian Chơi Edge-to-Edge (Phone & Tablet):**
   - Chế độ đang chơi (`is-playing`) phải ẩn header/nav/footer cho **cả Điện thoại và Máy tính bảng (tới `1366px` / `pointer: coarse`)**.
   - Dùng `100dvh` + `env(safe-area-inset-*)`, không dùng thanh control bar cố định chiếm chiều cao lớn; dùng **Floating Collapsible HUD**.
3. **Giao tiếp Portal ↔ Game (`MiniGameBridge`):**
   - Mọi game con giao tiếp với Portal qua `window.parent.postMessage(...)` với kiểm tra `origin` hợp lệ. Giữ tương thích ngược với `{ type: "PORTAL_BACK" }`.
4. **Bảo mật & Dữ liệu:**
   - Không bao giờ commit `service_role` key của Supabase hoặc bí mật hệ thống vào mã nguồn client. Client chỉ dùng `SUPABASE_ANON_KEY` kết hợp Row Level Security (RLS) và RPC `submit_game_score`.
   - Mọi game phải chạy được ở chế độ **Guest (Offline/LocalStorage)** trước khi người chơi đăng nhập.
5. **Không Quảng Cáo trong giai đoạn 3D & App:**
   - Không chèn banner AdSense vào layout mới; giữ cờ `APP_CONFIG.adsEnabled = false` để mở lại sau khi hoàn thiện sản phẩm.

6. **Mọi đối tượng, không nhắm riêng trẻ em:** không dùng chữ "bé", "ba mẹ", "phụ huynh" trong giao diện/nội dung; không làm chế độ phụ huynh. Gọi người chơi là "bạn".
7. **Tên người chơi:** lấy từ tài khoản (đăng ký bắt buộc tên hiển thị); khách có tên tự sinh "Khách ####" và được hỏi đặt tên. Game dùng `shared/player-name.js`, không tự hỏi tên riêng cho người chơi 1.
