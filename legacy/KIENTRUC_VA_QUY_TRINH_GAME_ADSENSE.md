# 🌟 KHUÔN MẪU & QUY TRÌNH PHÁT TRIỂN WEB GAME KIẾM TIỀN GOOGLE ADSENSE
## (Bản Thiết Kế Chuẩn Cho Toàn Bộ MiniGame Trong Workspace)

> **Mục đích tài liệu:** Đây là bộ kim chỉ nam (Master Blueprint & SOP) áp dụng cho tất cả các dự án game trong thư mục `MiniGame`. Bất kỳ khi nào bắt đầu một game mới, bạn hoặc AI trợ lý chỉ cần tuân theo quy trình chuẩn này để đảm bảo: **Game siêu nhẹ, chi phí vận hành 0đ, triển khai 1-click lên Blogger và tối ưu doanh thu Google AdSense cao nhất.**

---

## 🏛️ PHẦN 1: TRIẾT LÝ CỐT LÕI (CORE PRINCIPLES)

Mọi tựa game trong hệ thống `MiniGame` phải thỏa mãn **4 nguyên tắc vàng**:

1. **Siêu nhẹ & Tải tức thì (< 1MB - Zero Framework):**
   - Viết hoàn toàn bằng **HTML5, CSS3, JavaScript thuần (Vanilla JS)**.
   - Không dùng framework nặng nề (React, Angular, Vue hay engine nặng như Unity/Phaser 30MB) để game mở ngay lập tức trong 0.5 giây trên trình duyệt Messenger, Zalo, TikTok, Chrome điện thoại.
2. **Chi phí máy chủ = 0đ (Zero-Cost Architecture):**
   - Game ưu tiên xử lý hoàn toàn phía máy khách (Client-side).
   - Không thuê VPS hay server backend đắt đỏ.
   - Chế độ 1v1 online tận dụng **P2P (PeerJS)** hoặc **Firebase Realtime Database (Gói Free)**.
3. **Triển khai kép (Dual-Deployment Strategy):**
   - Mã nguồn luôn ở dạng cấu trúc web chuẩn (`index.html`, `css/`, `js/`) để dễ dàng test cục bộ hoặc kéo thả lên Vercel, Netlify, GitHub Pages.
   - Luôn kèm theo script **`build_blogger.py`** để tự động gộp CSS/JS vào 1 file **`blogger_template.xml`** đưa lên Blogger kiếm tiền AdSense vĩnh viễn.
4. **Vòng lặp gây nghiện (Addictive Core Loop):**
   - Thời lượng mỗi ván: **1 – 3 phút**.
   - Cảm xúc thắng/thua rõ ràng, nút **"Chơi lại ngay"** hoặc **"Xem quảng cáo để hồi sinh/nhận thưởng"** xuất hiện ngay lập tức để giữ chân người chơi lâu nhất có thể.

---

## 📐 PHẦN 2: CẤU TRÚC THƯ MỤC CHUẨN CHO MỘT GAME MỚI

Khi tạo một thư mục game mới (ví dụ `GameMoi/`), cấu trúc luôn tuân theo mẫu sau:

```
MiniGame/
├── GameGhepThe/                # Game 1: Cừu & Cừu ghép thẻ 3 tầng
├── GameHocTiengAnh1v1/         # Game 2: Đấu trường từ vựng tiếng Anh cho bé
├── GameMoiTiepTheo/            # Game 3, 4, 5... (Tạo theo mẫu này)
│   ├── assets/                 # Icon, hình ảnh SVG/PNG minh họa
│   ├── css/
│   │   ├── style.css           # Giao diện cốt lõi (Màu sắc, hiệu ứng, nút bấm)
│   │   └── responsive.css      # Căn chỉnh hoàn hảo trên Mobile, Tablet, PC
│   ├── js/
│   │   ├── audio.js            # Âm thanh Web Audio / Web Speech (Không cần tải MP3)
│   │   ├── game.js             # Logic chính của trò chơi
│   │   ├── ai-bot.js           # Bot tự động đánh (Dành cho game 1v1)
│   │   └── ads.js              # Khung cấu hình mã quảng cáo Google AdSense
│   ├── index.html              # Trang game tĩnh chuẩn W3C + Phần nội dung chữ SEO
│   ├── build_blogger.py        # Script tự động đóng gói sang Blogger XML
│   ├── blogger_template.xml    # File XML kết quả để dán vào Blogger
│   ├── KE_HOACH_PHAT_TRIEN.md  # Kế hoạch chi tiết của riêng game đó
│   └── README.md               # Hướng dẫn mở và chơi thử game
├── KIENTRUC_VA_QUY_TRINH_GAME_ADSENSE.md # Tài liệu tổng thể này
└── README.md                   # Bảng mục lục toàn bộ kho MiniGame
```

---

## ⚙️ PHẦN 3: GIẢI PHÁP KỸ THUẬT TIẾT KIỆM CHI PHÍ TỐI ĐA

### 1. Giải pháp Âm thanh (Audio):
- **Tuyệt đối không tải hàng chục file `.mp3` nặng nề**:
  - Dùng **Web Audio API** để tổng hợp trực tiếp bằng mã lệnh các tiếng: `ting`, `click`, `boom`, `win fanfare`, `lose buzz`. Nhẹ 0 KB, không sợ lỗi tải chậm.
  - Với game phát âm/học tập: Dùng **Web Speech Synthesis API** (`speechSynthesis.speak(...)`) có sẵn trong trình duyệt để phát âm tiếng Anh/tiếng Việt bản xứ miễn phí.

### 2. Giải pháp Đồ họa (Graphics):
- Ưu tiên sử dụng **Vector SVG inline**, **CSS Drawing** hoặc **Emoji Unicode**:
  - Hình ảnh sắc nét tuyệt đối trên mọi màn hình Retina/4K.
  - Tải nhanh tức thì, không bị lỗi gãy ảnh khi mạng yếu.

### 3. Giải pháp Đối kháng 1v1 không tốn tiền Server:
1. **Chế độ Bot AI:** Luôn lập trình sẵn AI có 3 cấp độ (Dễ - Vừa - Khó) để người chơi luôn có đối thủ ngay cả lúc 3h sáng.
2. **Chế độ Split-screen:** Chia đôi màn hình trên 1 máy tính bảng/điện thoại cho 2 người chơi tại chỗ.
3. **Chế độ Online P2P:** Sử dụng thư viện **PeerJS** kết nối trực tiếp thiết bị của Người chơi A và Người chơi B (Server chỉ đóng vai trò trao đổi handshake ban đầu, không tốn băng thông truyền dữ liệu trận đấu).

---

## 💰 PHẦN 4: CHIẾN LƯỢC GOOGLE ADSENSE & DUYỆT TÀI KHOẢN 100%

### Rào cản lớn nhất: "Low Value Content"
Google AdSense duyệt web dựa trên nội dung hữu ích dạng văn bản (Text content). Nếu web chỉ có 1 khung màn hình game Canvas, Google sẽ từ chối ngay.

### 🔑 Cách vượt qua để duyệt AdSense thành công:
1. **Thiết kế giao diện 2 phần:**
   - **Nửa trên:** Màn hình chơi game (Game Arena) bắt mắt, cuốn hút.
   - **Nửa dưới:** Phần nội dung bài viết giá trị cao (Ví dụ: Hướng dẫn luật chơi, mẹo chiến thuật, bảng từ điển Flashcard, lịch sử trò chơi).
2. **Tận dụng nền tảng Blogger:**
   - Đăng thêm 5 - 10 bài viết blog hữu ích xoay quanh chủ đề của game.
   - Thêm đầy đủ 3 trang bắt buộc của Google: `Giới thiệu (About)`, `Chính sách bảo mật (Privacy Policy)`, `Liên hệ (Contact)`.
3. **Bố trí vị trí quảng cáo sinh lời cao và an toàn:**
   - **Anchor Banner (320x50 / 728x90):** Cố định ở chân trang, cách nút bấm game tối thiểu 40px để tránh click nhầm (Invalid clicks).
   - **Banner dọc (160x600):** Tự động hiển thị 2 bên sườn khi truy cập trên máy tính (Desktop/Laptop).
   - **Quảng cáo chuyển tiếp (Interstitial):** Xuất hiện khi kết thúc ván (sau khi có kết quả Thắng/Thua).
   - **Quảng cáo nhận thưởng (Rewarded Ads / H5 Games Ads):** Xem video để mở khóa skin đặc biệt, thêm lượt chơi hoặc hồi sinh.
4. **Game cho Trẻ em (COPPA / Family Policy):**
   - Khai báo cờ `data-ad-frequency-hint` hoặc cấu hình chế độ gia đình trong AdSense để chỉ phân phối quảng cáo an toàn, không thu thập dữ liệu nhạy cảm.

---

## 🚀 PHẦN 5: QUY TRÌNH 6 BƯỚC PHÁT TRIỂN MỘT GAME MỚI

Khi muốn làm thêm bất kỳ game nào (Cờ Caro, Cờ Tướng, Đố vui, Bắn bóng...), hãy thực hiện theo đúng 6 bước:

```
[Bước 1: Chọn ý tưởng & Lập kế hoạch]
        │
        ▼
[Bước 2: Dựng khung HTML/CSS Responsive Mobile-First]
        │
        ▼
[Bước 3: Viết logic game + Âm thanh Web Audio/Speech]
        │
        ▼
[Bước 4: Tích hợp chế độ Bot AI & 1v1 đối kháng]
        │
        ▼
[Bước 5: Thêm nội dung chữ SEO & Chèn khung Google AdSense]
        │
        ▼
[Bước 6: Chạy script `build_blogger.py` -> Đưa lên Blogger & Test]
```

---

## 🐍 PHẦN 6: KHUÔN MẪU SCRIPT ĐÓNG GÓI BLOGGER (`build_blogger.py`)

Tất cả các game đều sử dụng mẫu script Python sau để gộp mã nguồn thành Blogger Theme XML chuẩn:

```python
import os
import re

# 1. Đọc các file CSS và JS
base_dir = os.path.dirname(os.path.abspath(__file__))

with open(os.path.join(base_dir, "css", "style.css"), "r", encoding="utf-8") as f:
    css_content = f.read()

# Đọc lần lượt các file js
js_files = ["audio.js", "vocabulary.js", "ai-bot.js", "ads.js", "game.js"]
combined_js = ""
for js_name in js_files:
    js_path = os.path.join(base_dir, "js", js_name)
    if os.path.exists(js_path):
        with open(js_path, "r", encoding="utf-8") as f:
            combined_js += f"\n/* --- {js_name} --- */\n" + f.read()

# 2. Đọc HTML và bóc tách phần nội dung <body>
with open(os.path.join(base_dir, "index.html"), "r", encoding="utf-8") as f:
    html_content = f.read()

body_match = re.search(r"<body>(.*?)<script", html_content, re.DOTALL)
body_html = body_match.group(1).strip() if body_match else ""

# Xử lý các ký tự XML đặc biệt để Blogger không báo lỗi
body_html = body_html.replace("&times;", "×")
body_html = re.sub(r"&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)", "&amp;", body_html)
body_html = re.sub(r"\bdisabled\b(?!\s*=)", 'disabled="disabled"', body_html)

# 3. Tạo template XML hoàn chỉnh của Blogger
blogger_xml = f"""<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE html>
<html b:css="false" b:defaultmessages="false" b:layoutsVersion="3" b:responsive="true" b:templateVersion="1.3.0" xmlns="http://www.w3.org/1999/xhtml" xmlns:b="http://www.google.com/2005/gml/b" xmlns:data="http://www.google.com/2005/gml/data" xmlns:expr="http://www.google.com/2005/gml/expr">
<head>
  <meta charset="UTF-8"/>
  <meta content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" name="viewport"/>
  <title><data:blog.pageTitle/></title>
  <b:skin><![CDATA[
{css_content}
  ]]></b:skin>
</head>
<body>
  <b:section id="main-game" showaddelement="false">
    <b:widget id="Blog1" locked="true" title="Game Content" type="Blog" version="2">
      <b:includable id="main">
{body_html}
      </b:includable>
    </b:widget>
  </b:section>

  <script type="text/javascript">
  //<![CDATA[
{combined_js}
  //]]>
  </script>
</body>
</html>
"""

# 4. Xuất ra file blogger_template.xml
output_path = os.path.join(base_dir, "blogger_template.xml")
with open(output_path, "w", encoding="utf-8") as f:
    f.write(blogger_xml)

print(f"✅ Đã tạo thành công template Blogger tại: {output_path}")
```

---

## ⚠️ LƯU Ý BẮT BUỘC KHI CẬP NHẬT GAME LÊN BLOGGER PORTAL

> **AI trợ lý & Dev cần đặc biệt chú ý:** Khi sửa hoặc thêm bất kỳ game con nào (`GameCaro`, `GameGhepThe`, `GameHocTiengAnh1v1`, `GameHocToan`...), **KHÔNG ĐƯỢC QUÊN** cập nhật phần giới thiệu chi tiết và build lại `GamePortal`!

1. **Cập nhật Giới thiệu chi tiết trên Cổng Game (Bắt buộc khi thêm game mới):**
   - Mỗi khi làm thêm game mới, phải bổ sung phần **giới thiệu chi tiết** (tên game, mô tả lối chơi, lợi ích/tính năng nổi bật) vào mục bài viết SEO (`.seo-portal-section`) trong `GamePortal/index.html` (và khai báo vào `GamePortal/js/games-data.js`, `GamePortal/build_blogger_portal.py`, `build_standalone_pages.py`) để đảm bảo nội dung văn bản trang chủ luôn đầy đủ, chuẩn SEO và duyệt Google AdSense.
2. **Cơ chế nạp game của Cổng Game (`GamePortal/js/portal.js`):**
   - `portal.js` kiểm tra `window.PORTAL_INLINED_GAMES[game.id]` trước. Khi có dữ liệu inlined (nhúng Base64 sẵn trong `GamePortal/blogger_portal_template.xml`), Cổng Game sẽ **nạp trực tiếp qua `iframe.srcdoc`** chứ **không** tải từ trang tĩnh `/p/...`.
   - Do đó, nếu chỉ chạy `build_blogger.py` hoặc `build_standalone_pages.py` và cập nhật trang tĩnh `/p/...`, **người chơi trên Cổng Game vẫn chạy bản code cũ**.
3. **Quy trình build đầy đủ sau khi sửa code game con:**
   - Bước 1: Build game con (nếu dùng riêng): `python <GameFolder>/build_blogger.py`
   - Bước 2: Build trang tĩnh (nếu dùng trang `/p/`): `python build_standalone_pages.py` → xuất ra `dist_pages/page_*.html`
   - Bước 3 **(Bắt buộc cho Cổng Game)**: `python GamePortal/build_blogger_portal.py` → xuất ra `GamePortal/blogger_portal_template.xml`
4. **File cần dán lên Blogger khi chạy qua Cổng Game:**
   - Vào **Blogger → Chủ đề (Theme) → Chỉnh sửa HTML** và dán file **`GamePortal/blogger_portal_template.xml`**.

---

*Tài liệu này được lưu vĩnh viễn tại thư mục gốc `MiniGame`. Mọi game tiếp theo chỉ cần bám sát kiến trúc này để phát triển nhanh chóng và đồng bộ!*
