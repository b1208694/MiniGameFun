# 🎮 KẾ HOẠCH PHÁT TRIỂN: CỜ CARO ONLINE 1v1
## (Gomoku – Nối 5 Thắng Offline / Online P2P)

> **Mục tiêu:** Xây dựng web game Caro (Gomoku) nhẹ dưới 1MB, hỗ trợ chơi với Bot AI 3 cấp độ, chơi 2 người cùng máy, và đấu Online P2P miễn phí; tích hợp sẵn Google AdSense để kiếm tiền trên Blogger.

---

## 📁 1. Cấu trúc thư mục dự án

```
GameCaro/
├── css/
│   ├── style.css            # Giao diện bàn cờ, quân cờ X/O, hiệu ứng thắng/thua
│   └── responsive.css       # Căn chỉnh mobile-first (màn nhỏ 320px → Desktop 1920px)
├── js/
│   ├── audio.js             # Âm thanh Web Audio API (đặt quân, thắng, thua, hòa)
│   ├── game.js              # Logic cờ Caro: bàn 15×15, kiểm tra thắng, undo, reset
│   ├── ai-bot.js            # AI Bot 3 cấp độ (Minimax + Heuristic)
│   └── ads.js               # Khung quảng cáo Google AdSense
├── index.html               # Trang game chính + Nội dung hướng dẫn luật chơi SEO
├── build_blogger.py         # Script đóng gói → blogger_template.xml
├── blogger_template.xml     # File XML dán vào Blogger (auto-generated)
├── KE_HOACH_PHAT_TRIEN.md   # Tài liệu kế hoạch (file này)
└── README.md                # Hướng dẫn chạy thử cục bộ
```

---

## 🎯 2. Ý tưởng cốt lõi & Cơ chế chơi (Core Gameplay)

```
[Màn hình chủ]
     │
     ▼
[Chọn chế độ chơi] ──► 🤖 Chơi với Bot AI  /  👥 2 người 1 máy  /  🌐 Online 1v1
     │
     ▼
[Chọn cấp độ Bot / Tạo phòng / Nhập mã phòng]
     │
     ▼
[Bàn cờ 15×15 hiển thị] ──► Người chơi 1 đánh X (đen), Người chơi 2 / Bot đánh O (trắng)
     │
     ▼
[Mỗi lượt đặt quân] ──► Hiệu ứng âm thanh "click" + highlight ô vừa đánh
     │
     ▼
[Kiểm tra 5 quân liên tiếp] ──► Hàng ngang / dọc / chéo
     │                              Hiển thị đường thắng sáng lên + animation
     ▼
[Kết thúc ván] ──► Bảng điểm + Pháo hoa 🎉 + Quảng cáo AdSense Interstitial
     │
     ▼
[Chơi lại ngay / Xem quảng cáo nhận da quân cờ đặc biệt]
```

### 3 Chế độ chơi:

1. **🤖 Chơi với Bot AI (Solo Mode):**
   - Lý tưởng để luyện kỹ năng một mình.
   - Bot có 3 cấp độ trí tuệ:
     - 🐌 *Ốc Sên (Dễ):* Đánh ngẫu nhiên + chặn thắng hiển nhiên. Tỉ lệ thắng người mới bắt đầu ≈ 70%.
     - 🦊 *Cáo Tinh Ranh (Vừa):* Heuristic scoring: ưu tiên tấn công 3-4 quân thẳng hàng, chặn đối thủ nối 4. Thách thức người chơi phổ thông.
     - 🐉 *Rồng Vô Địch (Khó):* Minimax + Alpha-Beta Pruning (depth 4-5). Tìm nước đi tối ưu, gần như bất bại với người mới.

2. **📱 Chơi 2 người cùng máy (Local 1v1):**
   - Chuyền tay nhau bấm trên 1 màn hình (phù hợp điện thoại & tablet).
   - Mỗi lượt hiển thị "Lượt của ⬛ Bạn / ⬜ Bạn" rõ ràng.
   - Nút **Hoàn tác (Undo)** cho phép rút lại 1 nước (cả 2 đồng ý).

3. **🌐 Đấu Online 1v1 (P2P – Zero Server Cost):**
   - Dùng **PeerJS (WebRTC)** để kết nối trực tiếp 2 thiết bị.
   - **Tạo phòng:** Sinh mã phòng 6 ký tự ngẫu nhiên → chia sẻ link qua Zalo/Facebook.
   - **Vào phòng:** Nhập mã phòng → kết nối ngay.
   - Độ trễ truyền nước đi < 100ms trên cùng mạng WiFi.
   - Nếu kết nối mất: hiển thị thông báo + tùy chọn tiếp tục với Bot AI.

---

## 🧠 3. Thiết kế AI Bot (ai-bot.js)

### Cấp độ Dễ – `easy` (🐌 Ốc Sên):
```
Mỗi lượt:
1. Kiểm tra có nước thắng ngay không → đánh nếu có (tránh thua hiển nhiên)
2. Nếu không → chọn ô NGẪU NHIÊN trên các ô trống
```

### Cấp độ Vừa – `medium` (🦊 Cáo Tinh Ranh):
```
Heuristic Scoring mỗi ô trống:
+ score += 10000  nếu tạo thành 5 liên tiếp (thắng ngay)
+ score += 5000   nếu chặn đối thủ nối 5 (phòng thủ)
+ score += 1000   nếu tạo 4 liên tiếp 2 đầu hở (tấn công cực mạnh)
+ score += 500    nếu chặn đối thủ có 4 liên tiếp
+ score += 100    nếu tạo 3 liên tiếp 2 đầu hở
+ score += 50     nếu chặn đối thủ có 3 liên tiếp
+ score += 10     bonus vị trí trung tâm bàn cờ
→ Chọn ô có score cao nhất (có nhiễu ngẫu nhiên nhỏ 10% để không đoán được)
```

### Cấp độ Khó – `hard` (🐉 Rồng Vô Địch):
```
Minimax với Alpha-Beta Pruning:
- Độ sâu tìm kiếm: depth = 4 (có thể điều chỉnh theo thời gian thực)
- Chỉ xét các ô trong vùng bán kính 2 ô quanh các quân đã đánh
  (giảm không gian tìm kiếm từ 225 → ~20-40 ô)
- Hàm đánh giá (evaluation): dùng scoring table tương tự Medium
- Thời gian tính toán mỗi nước: < 500ms (không làm đơ trình duyệt)
```

---

## 🎨 4. Thiết kế Giao diện (UI/UX)

### Bàn cờ:
- **Kích thước:** 15×15 ô. Mỗi ô tự co giãn theo màn hình (CSS Grid).
- **Màu sắc chủ đạo:** Nền bàn cờ màu gỗ ấm (`#D4A262`), lưới kẻ nâu đậm.
- **Quân cờ:**
  - Mặc định: X đen, O trắng (viền xám)
  - Skin mở khóa (xem quảng cáo rewarded): 🔴/🔵, ⭐/🌙, 🐉/🦊
- **Highlight thắng:** Đường 5 quân thắng sáng vàng + animation nhấp nháy.
- **Điểm đánh cuối cùng:** Viền màu cam phát sáng để dễ theo dõi.

### Responsive:
| Màn hình | Bố cục |
|---|---|
| Mobile (< 480px) | Bàn cờ chiếm 100% width, nút điều khiển phía dưới dạng thanh ngang |
| Tablet (480–1024px) | Bàn cờ 85% width, sidebar thông tin bên phải |
| Desktop (> 1024px) | Bàn cờ cố định 600px, 2 cột sidebar: thông tin trận đấu + quảng cáo dọc |

---

## 🔊 5. Âm thanh Web Audio API (audio.js)

| Sự kiện | Âm thanh (tổng hợp bằng code, 0 KB) |
|---|---|
| Đặt quân (mỗi lượt) | Tiếng "click" gõ nhẹ, tần số 440Hz, duration 80ms |
| Thắng ván | Fanfare 3 nốt tăng dần: Do-Mi-Sol (523→659→784 Hz) |
| Thua ván | Âm giảm dần buồn: La-Sol-Fa (440→392→349 Hz) |
| Hòa | Tiếng chuông trung tính 2 nốt |
| Undo nước đi | Tiếng "swoosh" nhỏ |
| Kết nối Online thành công | Tiếng "ping" vui |

---

## 💰 6. Chiến lược Google AdSense

### Vị trí quảng cáo:
1. **Anchor Banner (cố định đáy trang):**
   - Mobile: `320×50` hoặc responsive.
   - Cách khu vực bàn cờ tối thiểu **50px** (tránh click nhầm).

2. **Banner dọc 2 bên (Desktop only):**
   - `160×600` hoặc `300×600` tự động ẩn trên mobile.
   - Xuất hiện khi viewport width > 1024px.

3. **Quảng cáo Interstitial (giữa các ván):**
   - Hiện sau khi kết thúc ván, trước khi hiện bảng điểm (tần suất: mỗi 3 ván/lần).

4. **Rewarded Ad (phần thưởng):**
   - **"Xem video để mở khóa skin quân cờ đặc biệt"** (🔴🔵, ⭐🌙).
   - **"Xem video để Undo nước đi đã lỡ"** (thêm 1 lần undo).

### Nội dung chữ SEO (bên dưới game):
```
📋 Phần 1: "Luật chơi Cờ Caro" – giải thích 5 quân liên tiếp thắng, luật cấm.
📋 Phần 2: "Mẹo chiến thuật Caro cơ bản" – 5 thế cờ kinh điển cho người mới.
📋 Phần 3: "Lịch sử trò chơi Gomoku" – nguồn gốc, các biến thể (Renju, Pente...).
```
→ Giúp bài viết dài, nhiều giá trị → AdSense duyệt dễ dàng.

---

## ⚙️ 7. Giải pháp Kỹ thuật

| Thành phần | Giải pháp | Lý do |
|---|---|---|
| **Frontend** | HTML5, CSS3, Vanilla JS | Tải < 0.5 giây, không cần build tool |
| **Bàn cờ render** | CSS Grid 15×15 | Linh hoạt responsive, không dùng Canvas |
| **Logic thắng** | Kiểm tra 4 hướng từ ô vừa đánh | O(1) thực tế, không duyệt toàn bàn |
| **AI khó** | Minimax + Alpha-Beta, giới hạn vùng 2 ô | Đủ mạnh, không đơ máy điện thoại |
| **Online P2P** | PeerJS (WebRTC DataChannel) | Server 0đ, độ trễ thấp |
| **Âm thanh** | Web Audio API (tổng hợp code) | 0 KB file MP3 |
| **Đồ họa quân cờ** | CSS + Unicode/SVG inline | Sắc nét Retina, 0 ảnh tải |

---

## 🚀 8. Lộ trình triển khai (6 bước theo chuẩn dự án)

### ✅ Bước 1: Chọn ý tưởng & Lập kế hoạch
- [x] Viết `KE_HOACH_PHAT_TRIEN.md` (file này).
- [x] Xác định cấu trúc thư mục và công nghệ sử dụng.

### ⏳ Bước 2: Dựng khung HTML/CSS Responsive Mobile-First
- [ ] Tạo `index.html`:
  - Header: logo + tiêu đề "Cờ Caro Online".
  - Khu vực bàn cờ 15×15 (`#game-board`).
  - Thanh điều khiển: nút chọn chế độ, cấp độ, Undo, New Game.
  - Màn hình kết thúc ván (overlay): bảng điểm + nút chơi lại.
  - Phần nội dung SEO bên dưới (luật chơi, mẹo, lịch sử).
  - Khung AdSense placeholder.
- [ ] Tạo `css/style.css`:
  - Bàn cờ: CSS Grid, màu gỗ, lưới kẻ, quân cờ X/O animation.
  - Hiệu ứng highlight đường thắng.
  - Màn hình loading/kết nối online.
- [ ] Tạo `css/responsive.css`: breakpoint 480px, 768px, 1024px.

### ⏳ Bước 3: Viết logic game + Âm thanh Web Audio
- [ ] Tạo `js/game.js`:
  - Khởi tạo bàn cờ 15×15 (mảng 2D).
  - Hàm đặt quân + kiểm tra hợp lệ.
  - Hàm kiểm tra thắng (4 hướng từ ô vừa đánh).
  - Hàm kiểm tra hòa (bàn cờ đầy).
  - Hàm Undo nước đi (stack lịch sử).
  - Vòng lặp lượt chơi (Player vs AI / Player vs Player).
  - Xử lý màn hình kết thúc + điểm số.
- [ ] Tạo `js/audio.js`:
  - `AudioEngine` class với các hàm: `playClick()`, `playWin()`, `playLose()`, `playDraw()`, `playUndo()`.
  - Tất cả dùng `AudioContext` + `OscillatorNode`, 0 KB file MP3.
  - Nút mute âm thanh (lưu trạng thái vào `localStorage`).

### ⏳ Bước 4: Tích hợp Bot AI & chế độ Online P2P
- [ ] Tạo `js/ai-bot.js`:
  - `CaroAI` class với 3 cấp độ: `easy`, `medium`, `hard`.
  - Cấp `easy`: random + chặn thắng hiển nhiên.
  - Cấp `medium`: heuristic scoring 8 hướng.
  - Cấp `hard`: Minimax + Alpha-Beta Pruning (depth 4), giới hạn vùng bán kính 2 ô.
  - Chạy AI trên `setTimeout` để không block UI thread.
- [ ] Tích hợp chế độ Online P2P vào `js/game.js`:
  - Import PeerJS từ CDN (gzip ~30KB, chấp nhận được).
  - Tạo phòng: sinh `roomId` 6 ký tự, hiển thị link chia sẻ.
  - Vào phòng: nhập `roomId`, kết nối DataChannel.
  - Đồng bộ nước đi JSON: `{ type: "move", row: r, col: c }`.
  - Xử lý mất kết nối: thông báo + fallback Bot AI.

### ⏳ Bước 5: Thêm nội dung SEO & Khung Google AdSense
- [ ] Tạo `js/ads.js`: quản lý timing + logic hiện quảng cáo Interstitial và Rewarded.
- [ ] Thêm vào `index.html`:
  - 3 phần nội dung chữ SEO (luật, mẹo, lịch sử) dài ≥ 500 chữ mỗi phần.
  - Thẻ `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js">`.
  - Placeholder `<ins class="adsbygoogle">` cho banner đáy và dọc.
- [ ] Tối ưu meta SEO: `<title>`, `<meta description>`, `<meta og:image>`.

### ⏳ Bước 6: Build Blogger & Triển khai
- [ ] Tạo `build_blogger.py` (theo khuôn mẫu chuẩn trong `KIENTRUC_VA_QUY_TRINH_GAME_ADSENSE.md`):
  - Đọc `css/style.css` + `css/responsive.css`.
  - Gộp theo thứ tự: `audio.js` → `ai-bot.js` → `ads.js` → `game.js`.
  - Bóc tách `<body>` từ `index.html`, xử lý ký tự XML đặc biệt.
  - Xuất `blogger_template.xml`.
- [ ] Chạy `python build_blogger.py` → kiểm tra `blogger_template.xml`.
- [ ] Đăng lên Blogger → dán XML template → Publish → Test trên di động.
- [ ] Tạo `README.md` hướng dẫn chạy local và deploy.

---

## 📊 9. Ước tính kích thước & Hiệu năng

| Thành phần | Dung lượng (ước tính) |
|---|---|
| `index.html` | ~15 KB |
| `css/style.css` | ~8 KB |
| `css/responsive.css` | ~3 KB |
| `js/game.js` | ~12 KB |
| `js/ai-bot.js` | ~10 KB |
| `js/audio.js` | ~4 KB |
| `js/ads.js` | ~2 KB |
| PeerJS (CDN, gzip) | ~30 KB (chỉ load khi chọn Online mode) |
| **Tổng (offline mode)** | **~54 KB** ✅ (< 1MB) |
| **Tổng (online mode)** | **~84 KB** ✅ (< 1MB) |

Tốc độ tải mục tiêu: **< 1 giây** trên 4G.

---

## 🏆 10. Tiêu chí "Hoàn thành" (Definition of Done)

- [ ] Chơi với Bot AI 3 cấp độ hoạt động ổn định.
- [ ] 2 người chơi cùng máy luân phiên không lỗi.
- [ ] Tạo phòng + vào phòng Online P2P hoạt động trên 2 thiết bị thực tế.
- [ ] Âm thanh phát đúng theo từng sự kiện (không lỗi trên iOS Safari).
- [ ] Hiển thị đẹp trên: iPhone SE (375px), iPad (768px), Laptop (1366px).
- [ ] File `blogger_template.xml` dán vào Blogger không báo lỗi XML.
- [ ] Nội dung SEO đủ dài, không vi phạm chính sách AdSense.
- [ ] Đã test trên Chrome Android & iOS Safari thực tế.

---

*Kế hoạch này tuân thủ 100% quy trình chuẩn trong `KIENTRUC_VA_QUY_TRINH_GAME_ADSENSE.md`. Bắt đầu triển khai từ Bước 2!*
