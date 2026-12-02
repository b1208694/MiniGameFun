# 🐍 KẾ HOẠCH PHÁT TRIỂN: RẮN SĂN MỒI 1v1 ONLINE
## (Sweet Snake Arena – Đấu Trường 2 Người Chơi & Bot AI)

> **Mục tiêu:** Xây dựng web game Rắn Săn Mồi phong cách dễ thương (tương tự Slither.io / Sweet Crossing) nhưng tối ưu cho **đấu trường 1v1 (tối đa 2 người/phòng)**: có thể **tạo phòng mời bạn qua link/mã phòng (PeerJS P2P)** hoặc **chơi với Bot AI 3 cấp độ**. Đảm bảo siêu nhẹ (< 1MB), không tốn chi phí server, chạy mượt 60fps trên cả Mobile & PC, sẵn sàng tích hợp vào `GamePortal` và Blogger AdSense.

---

## 📁 1. Cấu trúc thư mục dự án (`GameRanSanMoi/`)

Tuân thủ đúng khuôn mẫu chuẩn của hệ thống `MiniGameVui`:

```text
GameRanSanMoi/
├── css/
│   ├── style.css              # Giao diện menu chọn chế độ, phòng chờ, HUD, nút điều khiển
│   └── responsive.css         # Tối ưu Mobile-first (dọc/ngang) & Desktop
├── js/
│   ├── audio.js               # Âm thanh Web Audio API (ăn mồi, boost, va chạm, thắng/thua)
│   ├── renderer.js            # Vẽ Canvas 2D: nền cỏ caro, rắn/sâu cute, mồi kẹo/bánh, minimap, hạt
│   ├── ai-bot.js              # Bot AI 3 cấp độ (Dễ / Vừa / Khó)
│   ├── network.js             # Kết nối P2P PeerJS (Tạo phòng, vào phòng, đồng bộ Host-Authoritative)
│   ├── game.js                # Game loop, vật lý di chuyển 360°, va chạm, joystick, state máy
│   └── ads.js                 # Khung quảng cáo Google AdSense
├── index.html                 # Khung game Canvas + Phần bài viết hướng dẫn & mẹo chơi SEO
├── build_blogger.py           # Script đóng gói → blogger_template.xml
├── blogger_template.xml       # File XML dán vào Blogger (auto-generated)
├── KE_HOACH_PHAT_TRIEN.md     # Tài liệu kế hoạch từng bước (file này)
└── README.md                  # Hướng dẫn mở & test cục bộ
```

---

## 🎯 2. Luật chơi & Cơ chế cốt lõi (1v1 Arena)

- **Bản đồ đấu trường:** Hình tròn hoặc hình vuông bo góc (kích thước khoảng `2400 × 2400 px`), nền cỏ xanh ô vuông caro, có đường viền cảnh báo đỏ ở biên.
- **Số lượng người chơi:** Đúng **2 rắn/phòng** (Bạn vs Bạn bè hoặc Bạn vs Bot AI).
- **Di chuyển & Tăng tốc:**
  - Di chuyển tự do **360°** mượt mà.
  - Giữ nút **Tăng tốc (⚡ Boost)** để lướt nhanh (tiêu hao dần chiều dài/điểm và rớt lại các hạt năng lượng nhỏ phía sau nếu đủ dài).
- **Thức ăn (Mồi):**
  - Mồi thường (kẹo, bánh, trái cây vẽ Vector/Emoji): `+1` đến `+5` điểm.
  - Mồi đặc biệt / Mồi rơi ra khi rắn chết: `+10` điểm, phát sáng nhẹ.
- **Điều kiện thắng / thua (1v1):**
  - Đầu rắn A chạm vào **thân rắn B** hoặc **tường biên** → Rắn A thua ngay, Rắn B thắng (hoặc đếm ngược **2 phút**: nếu hết giờ chưa ai chết thì ai nhiều điểm/dài hơn thắng; có thể cấu hình chọn chế độ *Sinh tử 1 mạng* hoặc *Tính điểm 2 phút*).
  - Nếu 2 đầu rắn đụng trực diện nhau → xét độ dài/tốc độ hoặc xử hòa.

---

## 🪜 3. LỘ TRÌNH CHIA NHỎ TỪNG BƯỚC (Làm từ từ, xong bước nào test bước đó)

### 🟢 Giai đoạn 1: Dựng khung dự án & Giao diện cơ bản
- [x] **Bước 1.1 – Khởi tạo thư mục & `index.html`**: Tạo khung HTML5 chuẩn gồm màn hình sảnh (Lobby), màn hình Canvas toàn vùng chơi, màn hình kết thúc (Victory/Defeat) và phần nội dung SEO bên dưới theo mẫu `GameCaro`.
- [x] **Bước 1.2 – CSS & Responsive (`style.css`, `responsive.css`)**: Thiết kế UI sáng, tươi vui (màu xanh cỏ, nút bấm bo tròn), hỗ trợ tốt cả màn hình điện thoại (dọc/ngang) và PC.
- [x] **Bước 1.3 – Âm thanh (`audio.js`)**: Tạo các âm thanh tổng hợp bằng Web Audio API (`eat`, `boost`, `crash`, `win`, `lose`, `click`) với nút bật/tắt tiếng.

> **Tiêu chí xong Giai đoạn 1:** Mở `index.html` trên trình duyệt thấy giao diện Lobby đẹp, chuyển qua lại giữa Lobby ↔ Màn hình chơi ↔ Kết quả mượt mà, bấm nút có tiếng.

---

### 🟡 Giai đoạn 2: Lõi Gameplay & Đồ họa Canvas (Chơi thử 1 mình)
- [x] **Bước 2.1 – Nền cỏ & Camera (`renderer.js`)**: Vẽ bản đồ `2400 × 2400` với nền cỏ caro 2 tông xanh, viền biên đấu trường, và camera bám mượt theo đầu rắn của người chơi.
- [x] **Bước 2.2 – Chuyển động rắn 360° (`game.js`)**:
  - Xử lý góc quay mượt (có tốc độ xoay tối đa để rắn uốn lượn tự nhiên thay vì bẻ góc 180° tức thì).
  - Thuật toán kéo các đốt thân (segment following) giữ khoảng cách đều nhau, hỗ trợ tăng tốc (Boost) và rớt mồi khi boost.
  - Vẽ đầu rắn cute (mắt hướng theo góc chạy, biểu cảm khi boost) + thân rắn nối đốt/icon kẹo bánh.
- [x] **Bước 2.3 – Thức ăn & Va chạm cơ bản**:
  - Sinh ngẫu nhiên ~120–150 viên mồi trên bản đồ, tự động bổ sung khi bị ăn.
  - Phát hiện ăn mồi (hiệu ứng `+ điểm` bay lên), phát hiện đụng tường biên.
- [x] **Bước 2.4 – Điều khiển Mobile & PC**:
  - **Mobile:** Virtual Joystick ảo góc dưới trái + nút ⚡ Tăng tốc góc dưới phải (hỗ trợ multi-touch cùng lúc).
  - **PC:** Chuột điều hướng (hoặc phím WASD / Mũi tên) + `Space` / Chuột trái để tăng tốc.
- [x] **Bước 2.5 – HUD & Minimap**: Bảng điểm 2 người góc trên trái + Minimap góc trên phải hiển thị vị trí 2 rắn.

> **Tiêu chí xong Giai đoạn 2:** Người chơi điều khiển được rắn chạy mượt 60fps trên cả PC và điện thoại, ăn kẹo dài ra, tăng tốc được, đụng biên là thua.

---

### 🟠 Giai đoạn 3: Chế độ chơi với Bot AI (`ai-bot.js`)
- [x] **Bước 3.1 – Khung Bot AI & Va chạm giữa 2 rắn**:
  - Thêm rắn thứ 2 (Bot) vào đấu trường.
  - Hoàn thiện logic va chạm: đầu rắn này chạm thân rắn kia → rắn chạm bị hạ, hóa thành chuỗi mồi lớn.
- [x] **Bước 3.2 – Trí tuệ Bot 3 cấp độ**:
  - 🐌 **Dễ:** Tìm mồi gần nhất, né biên cơ bản, ít dùng boost.
  - 🦊 **Vừa:** Ưu tiên cụm mồi lớn, biết né đầu & thân rắn người chơi trong bán kính an toàn.
  - 🐉 **Khó:** Biết bật boost để cắt đầu chặn đường người chơi khi ở gần, phản xạ né nhanh.
- [x] **Bước 3.3 – Chọn Skin nhân vật**: Cho phép người chơi chọn 3–4 skin đầu/thân rắn dễ thương (Cá voi xanh, Sâu kẹo ngọt, Gấu trúc, Rồng lửa) lưu vào `localStorage`.

> **Tiêu chí xong Giai đoạn 3:** Chơi được hoàn chỉnh chế độ **Đấu với Bot AI** 3 cấp độ từ đầu đến khi thắng/thua và chơi lại ngay.

---

### 🔵 Giai đoạn 4: Chế độ Online 1v1 – Tạo Room mời bạn (`network.js`)
- [x] **Bước 4.1 – Tích hợp PeerJS (Tạo phòng & Vào phòng)**:
  - Tái sử dụng luồng tạo mã phòng 6 số & link mời `?game=ransanmoi&room=XXXXXX` từ `GameCaro`.
  - Hỗ trợ copy link mời gửi qua Zalo/Messenger; người nhận mở link tự động vào thẳng phòng chờ.
  - Ràng buộc cứng **tối đa 2 người/phòng** (người thứ 3 vào sẽ báo "Phòng đã đầy").
- [x] **Bước 4.2 – Đồng bộ thời gian thực (Host-Authoritative)**:
  - **Host (Người tạo phòng):** Chạy vòng lặp vật lý/va chạm/sinh mồi chuẩn (~25 tick/s) và gửi gói snapshot nhẹ (`vị trí 2 đầu rắn, góc, độ dài, danh sách mồi thay đổi, điểm`) sang Guest.
  - **Guest (Người vào phòng):** Chỉ gửi input (`angle`, `boosting`) lên Host và dùng **nội suy (interpolation)** để render mượt 60fps trên màn hình Guest.
- [x] **Bước 4.3 – Xử lý ổn định mạng**:
  - Đếm ngược `3 - 2 - 1 - Bắt đầu!` đồng bộ trước khi vào trận.
  - Hiển thị Ping (ms) và xử lý khi 1 bên mất kết nối (thông báo + nút Đấu lại / Về sảnh).

> **Tiêu chí xong Giai đoạn 4:** Mở 2 tab hoặc 2 thiết bị khác nhau, tạo phòng, gửi link cho máy kia vào chơi 1v1 mượt mà, không lệch vị trí.

---

### 🟣 Giai đoạn 5: Hoàn thiện SEO, AdSense & Tích hợp lên Cổng Game
- [x] **Bước 5.1 – Nội dung SEO & Quảng cáo (`ads.js`)**: Viết phần hướng dẫn luật chơi, mẹo cắt đầu rắn, bảng phím tắt bên dưới màn hình game; gắn khung `ads.js` đúng chuẩn an toàn AdSense.
- [x] **Bước 5.2 – Đóng gói Blogger (`build_blogger.py`)**: Tạo script build `GameRanSanMoi/blogger_template.xml`.
- [x] **Bước 5.3 – Đăng ký vào `GamePortal`**:
  - Thêm mục game mới vào `GamePortal/js/games-data.js` (id/hash: `ransanmoi`).
  - Chạy `python GamePortal/build_blogger_portal.py` và `python build_standalone_pages.py` để cập nhật toàn bộ cổng game.
- [x] **Bước 5.4 – Kiểm thử tổng thể**: Test trên `GamePortal/index.html` (PC + Mobile), kiểm tra deeplink `?game=ransanmoi&room=...` hoạt động chính xác qua Portal.

---

## 📌 4. Lưu ý kỹ thuật quan trọng khi bắt tay vào code
1. **Không gửi toàn bộ mảng đốt thân qua PeerJS mỗi frame:** Chỉ cần gửi vị trí đầu rắn, góc, tốc độ và chiều dài (hoặc nén tọa độ thành số nguyên), phía Guest tự suy ra chuỗi đốt thân để tiết kiệm băng thông và giảm lag.
2. **Hỗ trợ cả Portal lẫn Standalone:** Khi tạo link mời bạn bè, giữ nguyên logic kiểm tra `window.parent.location` giống `GameCaro` để link mời hoạt động đúng cả khi chạy độc lập lẫn khi nhúng trong `GamePortal`.
3. **Làm từng giai đoạn:** Hoàn thành và test kỹ từng giai đoạn (1 → 2 → 3 → 4 → 5) trước khi chuyển sang bước tiếp theo.
