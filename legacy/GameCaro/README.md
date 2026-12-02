# 🎮 CỜ CARO VUI (GOMOKU) – TRÒ CHƠI CHO BÉ & GIA ĐÌNH

> Tựa game Cờ Caro (Gomoku 5-liên-tiếp) siêu nhẹ (< 150KB), giao diện hoạt hình tươi sáng, bắt mắt, tích hợp trí tuệ nhân tạo Bot AI 3 cấp độ, đối kháng 1v1 trên cùng thiết bị và Đấu Online thời gian thực qua mạng P2P (PeerJS) chi phí server 0đ.

---

## ✨ TÍNH NĂNG NỔI BẬT

1. **🎨 Giao diện Sinh Động & Dễ Thương:**
   - Thiết kế chuẩn Mobile-first, các khối bo tròn, màu sắc kẹo ngọt, icon emoji vui nhộn thu hút trẻ em.
   - Bàn cờ 15×15 vân gỗ cao cấp với hiệu ứng đường 5 quân chiến thắng phát sáng vàng rực rỡ và pháo hoa giấy Confetti chào mừng.
2. **🤖 Bot AI 3 Cấp Độ Đỉnh Cao:**
   - 🐌 **Ốc Sên (Dễ):** Dành cho bé mới tập chơi, đánh thư thả và thi thoảng sơ hở để bé giành chiến thắng tạo sự tự tin.
   - 🦊 **Cáo Ranh (Vừa):** Đánh bài bản, biết chặn thế 3 và 4 liên tiếp, thích hợp chơi giải trí thường ngày.
   - 🐉 **Rồng Lửa (Khó - Kiện Tướng):** Thuật toán Minimax Lookahead kết hợp quét đòn tấn công kép (3-3, 4-3, 4-4) và trọng số trung tâm, cực kỳ hiểm hóc.
3. **👫 2 Bạn Cùng Chơi Trên 1 Máy (Local 1v1):**
   - Chuyền tay nhau chơi trên cùng màn hình điện thoại hoặc máy tính bảng (iPad).
4. **🌐 Đấu Online 1v1 Thời Gian Thực (P2P PeerJS):**
   - Kết nối trực tiếp giữa 2 thiết bị người chơi thông qua WebRTC DataChannel (chi phí máy chủ = **0đ**).
   - Tạo mã phòng 6 số hoặc sao chép link chia sẻ qua Zalo/Facebook để thi đấu từ xa với độ trễ < 50ms.
5. **🎨 Bộ Sưu Tập Skin Quân Cờ Đa Dạng:**
   - ❌ ⭕ Cổ Điển
   - ❤️ ⭐ Kẹo Ngọt
   - 🐱 🐶 Thú Cưng (Xem video mở khóa)
   - 🔴 🔵 Ngọc Bi (Xem video mở khóa)
6. **🔊 Âm Thanh Web Audio API Độc Quyền:**
   - 100% bằng code tổng hợp tần số âm thanh, **0 KB file MP3**, tiếng gõ gỗ giòn tan kết hợp pop bong bóng vui tai.
7. **💰 Tối Ưu Hóa Kiếm Tiền Google AdSense:**
   - Có sẵn khung vị trí quảng cáo Banner đáy trang, trong bài viết và Interstitial/Rewarded.
   - Phần nội dung chữ SEO phía dưới bàn cờ chi tiết (Luật chơi, Mẹo chiến thuật, Lịch sử Gomoku) giúp tài khoản AdSense duyệt nhanh chóng.

---

## 📁 CẤU TRÚC THƯ MỤC

```
GameCaro/
├── css/
│   ├── style.css            # Giao diện cốt lõi (Màu sắc, hiệu ứng nảy, bàn cờ, pháo hoa)
│   └── responsive.css       # Căn chỉnh hoàn hảo trên Mobile, Tablet, Desktop
├── js/
│   ├── audio.js             # Âm thanh Web Audio API (0 file MP3)
│   ├── ai-bot.js            # Trí tuệ Bot AI 3 cấp độ (Heuristic Pattern & Minimax)
│   ├── ads.js               # Quản lý quảng cáo AdSense & Rewarded mở khóa skin
│   └── game.js              # Vòng lặp ván đấu, bàn cờ 15x15, P2P Online PeerJS
├── index.html               # Trang web chuẩn W3C + Nội dung chữ SEO AdSense
├── build_blogger.py         # Script Python tự động đóng gói 1-click sang Blogger XML
├── blogger_template.xml     # Template hoàn chỉnh sẵn sàng nạp lên Blogger
├── KE_HOACH_PHAT_TRIEN.md   # Kế hoạch & Kiến trúc ban đầu
├── SESSION_CONTEXT.md       # Tài liệu phiên làm việc chi tiết
└── README.md                # Tài liệu hướng dẫn này
```

---

## 🚀 HƯỚNG DẪN CHẠY VÀ TRIỂN KHAI

### 1. Chạy thử nghiệm trên máy cục bộ (Local):
- Mở thư mục dự án và khởi động web server:
  ```bash
  python -m http.server 8080 --directory "d:\TuanNH\MyApp\MiniGameVui"
  ```
- Mở trình duyệt và truy cập: `http://localhost:8080/GameCaro/index.html`

### 2. Triển khai lên Google Blogger (Kiếm tiền AdSense vĩnh viễn):
1. Chạy script đóng gói:
   ```bash
   python build_blogger.py
   ```
2. Mở file `blogger_template.xml`, sao chép toàn bộ nội dung (`Ctrl + A` -> `Ctrl + C`).
3. Đăng nhập trang quản trị Blogger (`https://www.blogger.com`).
4. Vào mục **Chủ đề (Theme)** -> Bấm vào mũi tên cạnh nút Tùy chỉnh -> Chọn **Chỉnh sửa HTML (Edit HTML)**.
5. Dán đè toàn bộ mã nguồn XML vào và bấm **Lưu (Save)**.
6. Trang game Caro đã sẵn sàng hoạt động với tên miền miễn phí của Blogspot hoặc tên miền riêng của bạn!
