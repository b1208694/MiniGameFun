# 🎮 KẾ HOẠCH PHÁT TRIỂN: ENGLISH KIDS DUEL 1v1
## (Đấu Trường Nghe Nhìn Tiếng Anh Cho Bé)

> **Mục tiêu:** Xây dựng web game giáo dục bổ ích, giúp trẻ em từ 3 - 10 tuổi học từ vựng tiếng Anh qua âm thanh giọng đọc chuẩn bản xứ và hình ảnh minh họa sinh động; hỗ trợ thi đấu 1v1 vui nhộn và sẵn sàng tích hợp Google AdSense chuẩn chính sách bảo vệ gia đình & trẻ em (Family-friendly).

---

## 📁 1. Cấu trúc thư mục dự án
```
GameHocTiengAnh1v1/
├── assets/                  # Icon, hình ảnh minh họa (SVG / PNG), âm thanh SFX
├── css/
│   ├── style.css            # Giao diện chính hoạt hình rực rỡ, bo tròn, vui tươi
│   └── responsive.css       # Tối ưu cho Mobile, Tablet (iPad), Desktop
├── js/
│   ├── audio.js             # Bộ phát âm Web Speech API (en-US) & Web Audio SFX
│   ├── vocabulary.js        # Dữ liệu từ vựng theo chủ đề (hình ảnh, phát âm, nghĩa)
│   ├── ai-bot.js            # AI đóng vai người chơi (3 cấp độ: Rùa, Mèo, Thỏ)
│   ├── game.js              # Vòng lặp game, tính điểm, bắt cặp, màn kết thúc
│   └── ads.js               # Quản lý quảng cáo Google AdSense & H5 Game Ads
├── index.html               # Trang game chính + Flashcard từ vựng chuẩn SEO AdSense
├── KE_HOACH_PHAT_TRIEN.md   # Tài liệu kế hoạch & lộ trình (File này)
└── README.md                # Hướng dẫn mở và chạy game
```

---

## 🎯 2. Ý tưởng cốt lõi & Cơ chế chơi (Core Gameplay)

```
[Bắt đầu ván] 
     │
     ▼
[Phát âm thanh từ vựng] ──► Giọng đọc bản xứ (Web Speech API) + Nút loa hình thú nghe lại
     │
     ▼
[Hiện 4 - 6 thẻ hình ảnh] ──► Đồ họa minh họa hoạt hình sắc nét, màu sắc tươi sáng
     │
     ▼
[Thi đấu chạm nhanh] ─────► Ai nghe và chạm đúng hình nhanh hơn sẽ ghi điểm (+100 điểm)
     │
     ▼
[Tổng kết sau 8-10 từ] ───► Trao Cúp Vàng 🏆, Sao Thưởng ⭐, Pháo hoa & Quảng cáo AdSense
```

### 3 Chế độ chơi:
1. **🤖 Chế độ Luyện tập (Chơi với Bạn Gấu AI):**
   - Dành cho bé tự chơi một mình.
   - AI có 3 cấp độ phản xạ:
     - 🐢 *Rùa Chậm Rãi (Dễ):* AI phản ứng sau 3 - 4 giây, xác suất chọn sai 30%.
     - 🐱 *Mèo Vui Vẻ (Vừa):* AI phản ứng sau 2 - 2.5 giây, xác suất chọn sai 15%.
     - 🐰 *Thỏ Nhanh Nhẹn (Khó):* AI phản ứng sau 1.2 - 1.5 giây, chọn chuẩn xác 95%.
2. **📱 Chế độ Đấu 2 người trên 1 máy (Split-screen 1v1):**
   - Màn hình chia đôi 2 nửa đối diện nhau, cực kỳ thích hợp khi đặt iPad hoặc điện thoại trên bàn.
   - Ba/Mẹ có thể thi đấu cùng bé hoặc 2 bé thi nhau chạm vào phần màn hình của mình.
3. **🌐 Chế độ Đấu Online 1v1 (Realtime):**
   - **Tạo phòng riêng:** Tạo mã phòng / link chia sẻ qua Zalo/Facebook để thi đấu từ xa.
   - **Tìm trận ngẫu nhiên:** Hệ thống tự động ghép cặp. Nếu quá 8 giây chưa có đối thủ, tự động kết nối với Bot AI đóng vai người chơi.

---

## 📚 3. Kho Từ Vựng & Chủ Đề (Categories)

Mỗi chủ đề gồm 10 – 16 từ vựng gần gũi với trẻ nhỏ (Tổng cộng hơn 90 từ):
- 🦁 **Thế giới Động vật (Animals):** Dog, Cat, Lion, Elephant, Monkey, Duck, Bird, Fish, Tiger, Rabbit, Cow, Bear, Panda, Frog, Pig, Dolphin...
- 🍎 **Trái cây & Đồ ăn (Food & Fruits):** Apple, Banana, Orange, Strawberry, Watermelon, Pizza, Cake, Milk, Ice cream, Donut, Burger, Cookie, Cheese...
- 🔢 **Số đếm (Numbers):** One (1), Two (2), Three (3), Four (4), Five (5), Six (6), Seven (7), Eight (8), Nine (9), Ten (10), Eleven (11), Twelve (12)...
- 🌍 **Lá cờ Quốc gia (World Flags):** Vietnam (Việt Nam), United States (Mỹ), United Kingdom (Anh), Japan (Nhật Bản), South Korea (Hàn Quốc), France (Pháp), Germany (Đức), Canada, Australia (Úc), Brazil, Italy (Ý), Spain (Tây Ban Nha), Singapore, Thailand (Thái Lan)...
- 🚗 **Phương tiện giao thông (Vehicles):** Car, Bus, Airplane, Train, Bicycle, Boat, Helicopter, Rocket, Truck, Fire truck, Motorcycle, Ambulance...
- 🎨 **Màu sắc & Hình khối (Colors & Shapes):** Red, Blue, Yellow, Green, Pink, Purple, Orange, Star, Heart, Circle, Square, Diamond...
- 🎒 **Đồ dùng học tập (School & Toys):** Pen, Book, Ruler, Backpack, Ball, Doll, Robot, Teddy bear, Guitar, Scissors, Clock, Balloon...

---

## 🔊 4. Giải pháp Kỹ thuật & Công nghệ

| Thành phần | Giải pháp kỹ thuật | Ưu điểm |
| :--- | :--- | :--- |
| **Giao diện (Frontend)** | HTML5, CSS3, JavaScript thuần (Vanilla JS) | Tốc độ tải trang < 1 giây, nhẹ tuyệt đối, không cần cài thư viện cồng kềnh |
| **Âm thanh giọng đọc** | **Web Speech Synthesis API** (`en-US`) | Miễn phí 100%, giọng đọc người thật chuẩn bản xứ, không tốn băng thông tải file MP3 |
| **Hiệu ứng âm thanh (SFX)** | **Web Audio API** | Tổng hợp âm thanh ting ting, tiếng còi, vỗ tay mượt mà, không bị trễ tiếng trên điện thoại |
| **Hình ảnh minh họa** | Vector SVG & Flat Illustration chất lượng cao | Sắc nét trên mọi màn hình di động/máy tính bảng Retina, dung lượng cực nhẹ |
| **Chơi Online 1v1** | PeerJS (WebRTC P2P) hoặc Firebase Realtime | Kết nối trực tiếp giữa 2 máy chơi, chi phí server = 0đ |

---

## 💰 5. Chiến lược Google AdSense & Tuân thủ Chính sách Trẻ em

Google AdSense có quy tắc nghiêm ngặt với nội dung gia đình & trẻ em (COPPA / Family Policy):
1. **Tránh Click nhầm:**
   - Banner cố định (`320x50` trên Mobile, `728x90` trên Desktop) nằm ở chân trang, cách xa khu vực thẻ bấm tối thiểu 40px.
2. **Thời điểm hiện quảng cáo:**
   - Chỉ xuất hiện ở màn hình **Kết thúc ván** (sau khi hiển thị bảng điểm và Cúp Vàng).
   - Nút nhận thưởng (Rewarded Ad): Xem để mở khóa chủ đề Khủng long, Vũ trụ.
3. **Nội dung chữ SEO bên dưới bàn cờ:**
   - Hiển thị bảng "Từ điển nhí Flashcard": Hình ảnh + Phiên âm + Nghĩa tiếng Việt.
   - Giúp trang web giàu giá trị thông tin, giúp tài khoản Google AdSense được phê duyệt ngay từ lần nộp đầu tiên.

---

## 🚀 6. Lộ trình triển khai cụ thể

- [ ] **Giai đoạn 1: Dựng khung giao diện & Bộ phát âm thanh chuẩn**
  - Tạo cấu trúc trang `index.html`, style hoạt hình với font chữ bo tròn dễ thương.
  - Tích hợp `audio.js` dùng Web Speech API phát âm chuẩn từ vựng.
  - Tích hợp bộ dữ liệu từ vựng `vocabulary.js` (kèm icon/SVG minh họa).
- [ ] **Giai đoạn 2: Lập trình Logic Game & Chơi với Bạn Gấu AI**
  - Hiển thị ngẫu nhiên 4 hoặc 6 thẻ hình.
  - Xử lý tương tác chạm, so sánh đáp án, tính điểm và thời gian phản xạ.
  - Lập trình AI `ai-bot.js` (Rùa, Mèo, Thỏ).
- [ ] **Giai đoạn 3: Chế độ 1v1 trên cùng màn hình (Split-screen) & Online**
  - Màn hình chia đôi cho 2 người cùng bấm trên máy tính bảng/điện thoại.
  - Tạo phòng chơi online qua mạng P2P / Realtime.
- [ ] **Giai đoạn 4: Tích hợp Google AdSense & Bảng Flashcard SEO**
  - Thêm thẻ quảng cáo mẫu và file `ads.js`.
  - Thiết kế bảng Flashcard học từ vựng cho phụ huynh và bé ở chân trang.
