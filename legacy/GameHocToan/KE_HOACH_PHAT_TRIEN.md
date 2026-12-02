# 🧮 KẾ HOẠCH PHÁT TRIỂN: BÉ HỌC TOÁN VUI NHỘN (KIDS MATH ARENA)
## (Game Học Toán Song Ngữ Việt – Anh Đa Nền Tảng Cho Trẻ Em)

> **Mục tiêu:** Xây dựng web game học toán siêu nhẹ (< 1MB, HTML5/CSS3/Vanilla JS), giúp trẻ từ 4 – 12 tuổi làm quen và luyện phản xạ 4 phép tính (`+`, `-`, `×`, `÷`) theo phạm vi tùy chỉnh, hỗ trợ song ngữ **Tiếng Việt & Tiếng Anh** với giọng đọc tự nhiên, hiệu ứng sinh động và giao diện **không che khuất vùng tương tác** trên Điện thoại, Máy tính bảng và Laptop.

---

## 📁 1. Cấu Trúc Thư Mục Chuẩn (Theo Kiến Trúc MiniGameVui)

```text
GameHocToan/
├── assets/                   # Icon SVG nhân vật, huy hiệu, hình minh họa đếm số
├── css/
│   ├── style.css             # Giao diện hoạt hình tươi sáng, hiệu ứng animation, Safe Play Zone
│   └── responsive.css        # Bố cục tối ưu riêng cho Mobile, Tablet (dọc/ngang), Laptop/PC
├── js/
│   ├── i18n.js               # Từ điển song ngữ Việt - Anh (UI, lời khen, thuật ngữ toán học)
│   ├── audio.js              # Web Speech API (giọng đọc VI/EN) + Web Audio API (SFX 0 KB)
│   ├── math-engine.js        # Bộ sinh câu hỏi thông minh theo phép toán, phạm vi, chế độ chơi
│   ├── ai-bot.js             # Bot AI 3 cấp độ cho chế độ Đấu Trí 1v1
│   ├── game.js               # Vòng lặp game, combo, lưu sao/skin localStorage, hiệu ứng
│   └── ads.js                # Khung cấu hình Google AdSense chuẩn Family-Friendly (COPPA)
├── index.html                # Trang game chính + Bảng cửu chương & mẹo tính nhẩm SEO
├── build_blogger.py          # Script đóng gói CSS/JS thành blogger_template.xml
├── blogger_template.xml      # File XML triển khai Blogger
├── KE_HOACH_PHAT_TRIEN.md    # Tài liệu kế hoạch chi tiết (File này)
└── README.md                 # Hướng dẫn chạy thử và sử dụng
```

---

## 🛡️ 2. Nguyên Tắc Thiết Kế UI/UX: "Safe Play Zone" (Không Che Khuất Tương Tác)

Đây là nguyên tắc bắt buộc để trẻ nhỏ thao tác thoải mái, không bấm nhầm và không bị khuất màn hình trên mọi thiết bị:

1. **Bố Cục Phân Vùng Cứng (Zero-Overlap Grid/Flex Layout):**
   - Chia màn hình chơi thành **3 khu vực tách biệt theo chiều dọc**, tuyệt đối **không dùng nút nổi (floating button) đè lên sân chơi**:
     - **Vùng 1 – Thanh Trạng Thái Mảnh (Top Bar):** Chiều cao gọn (`48px – 56px`), chỉ hiển thị: Nút Thoát/Cài đặt (góc trái), Tiến độ câu & Số sao (giữa), Nút Chuyển ngôn ngữ nhanh `VI/EN` & Tắt/Bật âm thanh (góc phải).
     - **Vùng 2 – Khu Vực Hiển Thị Phép Tính (Question Stage):** Nằm trọn ở phần trên sân chơi, chứa thẻ phép tính lớn, hình minh họa trực quan (nếu bật) và nút **Nghe lại (🔊)** đặt cố định ngay cạnh phép tính (không đè lên số).
     - **Vùng 3 – Khu Vực Tương Tác Trả Lời (Interaction Zone):** Chiếm phần dưới sân chơi (4 thẻ đáp án lớn hoặc bàn phím số), có khoảng đệm (`padding`, `gap >= 12px`) và kích thước vùng chạm tối thiểu `56x56px` cho ngón tay trẻ em.
2. **Tối Ưu Chiều Cao Thực Tế (`100dvh` & Safe Area):**
   - Sử dụng `height: 100dvh` kết hợp `env(safe-area-inset-top/bottom)` để thanh địa chỉ trình duyệt trên iPhone/Android hoặc thanh Home không che mất hàng nút đáp án dưới cùng.
   - Tự động co giãn font chữ bằng `clamp()` để màn hình nhỏ (`320px–375px`) không bị tràn hoặc phải cuộn trang khi đang chơi.
3. **Cách Ly Quảng Cáo & Nút Phụ:**
   - Banner quảng cáo (nếu có) chỉ đặt bên dưới hoàn toàn khung Game Arena hoặc ở màn hình kết thúc ván, cách nút tương tác gần nhất tối thiểu `40px`.
   - Không hiển thị popup/tooltip che ngang màn hình trong lúc đồng hồ đang chạy.

---

## 📱 3. Thiết Kế Responsive Theo 3 Nhóm Thiết Bị

| Thiết bị | Bố cục hiển thị | Cách tương tác tối ưu |
| :--- | :--- | :--- |
| **Điện thoại (Mobile)** | Dọc 1 cột: Top Bar → Khung phép tính → Lưới 2×2 đáp án lớn (hoặc bàn phím số gọn) | Thao tác 1 tay hoặc 2 ngón cái ở nửa dưới màn hình; không cần cuộn trang |
| **Máy tính bảng (Tablet)** | Cân đối rộng rãi; hỗ trợ **chia đôi màn hình (Split-Screen 1v1)** đối diện nhau khi đặt máy trên bàn | Hai người chạm 2 đầu màn hình cùng lúc mà không vướng nút chức năng của nhau |
| **Laptop / Desktop** | Khung game căn giữa (`max-width: 960px`), hiển thị thêm nhân vật cổ vũ 2 bên & thanh tiến độ | Hỗ trợ click chuột + **phím tắt bàn phím** (`1-4`, `0-9`, `Enter`, `Backspace`, `Space` để nghe lại) |

---

## 🌐 4. Hệ Thống Song Ngữ Việt – Anh & Âm Thanh Sinh Động

### A. Chuyển Đổi Ngôn Ngữ Học Tập (`VI 🇻🇳` ↔ `EN 🇬🇧`)
- Trẻ hoặc phụ huynh có thể chọn ngôn ngữ ngay ở màn hình chính hoặc đổi nhanh trên Top Bar.
- Chuyển đổi toàn bộ:
  1. **Giao diện & Hướng dẫn:** Ví dụ *"Chọn phép tính"* ↔ *"Choose Operations"*.
  2. **Đọc phép tính tự nhiên theo ngôn ngữ đã chọn:**
     - **Tiếng Việt (`vi-VN`):** `"5 cộng 3 bằng mấy?"` → Đáp án đúng đọc: *"Chính xác! Năm cộng ba bằng tám!"*
     - **Tiếng Anh (`en-US`):** `"What is 5 plus 3?"` → Đáp án đúng đọc: *"Awesome! Five plus three equals eight!"*
  3. **Bảng thuật ngữ toán học chuẩn:**
     - `+`: *cộng* / *plus*
     - `-`: *trừ* / *minus*
     - `×`: *nhân* / *times*
     - `÷`: *chia* / *divided by*
     - `<`, `>`, `=`: *bé hơn, lớn hơn, bằng* / *less than, greater than, equals*

### B. Âm Thanh Kép (0 KB MP3)
- **Web Speech Synthesis API (`audio.js`):**
  - Tự động chọn giọng đọc `vi-VN` hoặc `en-US` phù hợp nhất có sẵn trên thiết bị.
  - Có tùy chọn **tốc độ đọc** (*Chậm* cho bé 4–6 tuổi / *Bình thường*) và nút **Nghe lại** ngay cạnh câu hỏi.
- **Web Audio API (SFX tổng hợp):**
  - Âm thanh *pop* khi bấm nút, *ting* lấp lánh khi đúng, *boing* nhẹ nhàng khích lệ khi sai (không gây giật mình), *fanfare* chiến thắng cuối màn.

---

## 🧮 5. Bộ Sinh Phép Toán & Thiết Lập Phạm Vi (`math-engine.js`)

Màn hình thiết lập trực quan (có thể bật **"Khóa phụ huynh"** bằng một phép tính nhỏ nếu muốn):

1. **Chọn phép toán (chọn 1 hoặc kết hợp nhiều phép cùng lúc):**
   - `[ + ]` Cộng | `[ - ]` Trừ | `[ × ]` Nhân | `[ ÷ ]` Chia
2. **Chọn phạm vi số (Preset nhanh + Tự nhập Min–Max):**
   - **Preset nhanh:** `0 – 10` (Mầm non) | `0 – 20` (Lớp 1) | `0 – 100` (Lớp 2) | `0 – 1000` (Lớp 3+).
   - **Tùy chỉnh tự do:** Nhập `Số nhỏ nhất` – `Số lớn nhất` bất kỳ.
   - **Chọn theo Bảng cửu chương (khi chọn `×` hoặc `÷`):** Tick chọn ôn riêng bảng `2, 3, 4... 9`.
3. **Ràng buộc thông minh cho trẻ em:**
   - **Phép trừ không ra số âm:** Luôn đảm bảo `A ≥ B` (mặc định bật).
   - **Phép chia hết 100%:** Sinh thương `Q` và số chia `B` trước rồi tính `A = B × Q` để không bao giờ ra số thập phân lẻ.
   - **Chống trùng câu hỏi liên tiếp** và **sinh đáp án nhiễu thông minh** (gần với đáp án đúng ±1, ±2, ±10 để trẻ phải tính thật chứ không đoán mò).

---

## 🎮 6. Các Chế Độ Chơi & Hiệu Ứng Sinh Động

### A. Chế Độ Chơi (Phù Hợp Nhiều Độ Tuổi)
1. **Luyện Tập Thư Giãn (Zen Mode):** Không đếm ngược thời gian, bé suy nghĩ thoải mái.
2. **Thử Thách Tốc Độ (Speed Mode):** Trả lời càng nhiều càng tốt trong 60 giây hoặc hoàn thành 10 câu nhanh nhất.
3. **Đấu Trí 1v1:**
   - **Đấu với Bot AI (`ai-bot.js`):** 3 cấp độ (🐢 Thỏ Con, 🦊 Cáo Nhanh Nhẹn, 🦁 Sư Tử Thông Thái).
   - **2 Người Trên 1 Máy (Split-Screen):** Chia đôi màn hình, cực vui trên iPad/Tablet.
4. **Dạng Bài Mở Rộng (Tùy chọn thêm):**
   - **Đếm Hình Trực Quan (4–6 tuổi):** Hiện icon hoa quả/động vật (`🍎🍎🍎 + 🍎🍎`) kèm phép tính.
   - **Điền Số Còn Thiếu:** `4 + [ ? ] = 9`.
   - **So Sánh (`<`, `>`, `=`):** `3 + 4 [ ? ] 8`.

### B. Hiệu Ứng Sinh Động & Phần Thưởng
- **Phản hồi khi trả lời đúng:** Thẻ đáp án nảy lên, mưa sao / pháo hoa nhẹ (Canvas/CSS), thanh **Combo 🔥** tăng lên khi đúng liên tiếp 3, 5, 10 câu.
- **Phản hồi khi trả lời sai:** Thẻ rung nhẹ, hiện gợi ý trực quan (ví dụ dãy chấm tròn/trái cây để bé đếm lại) và cho chọn lại hoặc chuyển câu nhẹ nhàng.
- **Tích Sao Đổi Nhân Vật (`localStorage`):** Bé dùng số sao kiếm được để mở khóa Avatar thú cưng (Khủng long, Phi hành gia, Mèo máy, Kỳ lân...) mà không cần tài khoản hay server.
- **Ôn Tập Thông Minh:** Lưu các phép tính bé hay sai để tăng nhẹ tần suất xuất hiện lại giúp bé nhớ lâu hơn.

---

## 💰 7. Nội Dung SEO & Chiến Lược Google AdSense (Family-Friendly)

- **Nửa trên trang (`index.html`):** Khung Game Arena sạch sẽ, tách biệt nút chức năng và quảng cáo.
- **Nửa dưới trang (Phần SEO giá trị cao):**
  - **Bảng Cửu Chương & Bảng Cộng Trừ Tương Tác Song Ngữ:** Nhấn vào từng phép tính trong bảng, máy sẽ đọc to bằng Tiếng Việt hoặc Tiếng Anh theo ngôn ngữ đang chọn.
  - **Mẹo Tính Nhẩm Nhanh Cho Bé** & hướng dẫn phụ huynh đồng hành cùng con.
- **Tuân thủ COPPA / Chính sách trẻ em:** Banner đặt cách vùng chơi tối thiểu `40px`, quảng cáo chuyển tiếp chỉ hiện ở màn hình tổng kết sau khi kết thúc ván.

---

## 🚀 8. Lộ Trình Triển Khai

- [ ] **Giai đoạn 1 – Nền tảng UI & Safe Play Zone:**
  - Dựng `index.html`, `css/style.css`, `css/responsive.css` đảm bảo không che khuất nút tương tác trên Mobile, Tablet, Laptop.
  - Xây dựng bộ từ điển song ngữ `js/i18n.js` (VI / EN).
- [ ] **Giai đoạn 2 – Âm thanh & Bộ sinh toán học:**
  - Viết `js/audio.js` (Web Speech `vi-VN`/`en-US` + Web Audio SFX).
  - Viết `js/math-engine.js` hỗ trợ `+ - × ÷`, phạm vi tùy chỉnh, không âm, chia hết, đếm hình, điền số thiếu, so sánh.
- [ ] **Giai đoạn 3 – Gameplay, Hiệu ứng & Đấu 1v1:**
  - Hoàn thiện `js/game.js` (vòng lặp game, combo, pháo hoa, tích sao mở khóa nhân vật, bàn phím số & phím tắt).
  - Viết `js/ai-bot.js` và chế độ Split-Screen 2 người chơi.
- [ ] **Giai đoạn 4 – SEO, AdSense & Tích hợp Portal:**
  - Thêm bảng cửu chương tương tác song ngữ vào chân trang `index.html` và cấu hình `js/ads.js`.
  - Tạo `build_blogger.py`, cập nhật `GamePortal/js/games-data.js` và chạy script build toàn hệ thống.
