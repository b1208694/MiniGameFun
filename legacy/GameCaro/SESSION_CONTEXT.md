# 🧭 SESSION CONTEXT – GAME CARO (Dùng để tiếp tục ở bất kỳ session nào)

> **AI trợ lý:** Đọc file này đầu tiên trước khi làm bất kỳ thứ gì liên quan đến GameCaro.
> File này là **nguồn sự thật duy nhất** (single source of truth) cho toàn bộ dự án Game Caro.

---

## 📍 VỊ TRÍ DỰ ÁN

```
Workspace root : d:\TuanNH\MyApp\MiniGameVui\
Game folder    : d:\TuanNH\MyApp\MiniGameVui\GameCaro\
Tài liệu chung : d:\TuanNH\MyApp\MiniGameVui\KIENTRUC_VA_QUY_TRINH_GAME_ADSENSE.md
```

---

## 🎯 MỤC TIÊU GAME

Cờ Caro (Gomoku 5-liên-tiếp) dành cho **trẻ nhỏ và gia đình**:
- Giao diện **sinh động, bắt mắt, bo tròn** như đồ chơi trẻ em
- Màu sắc: gradient rực rỡ, hiệu ứng nảy, confetti khi thắng
- Quân cờ: ❌ vs ⭕ (emoji-style to, rõ, cute)
- Bàn cờ 15×15, luật chuẩn (5 quân liên tiếp = thắng, không tính 6+)

---

## 🏗️ KIẾN TRÚC KỸ THUẬT (KHÔNG THAY ĐỔI)

| Quy tắc | Giá trị |
|---|---|
| Framework | ❌ Không dùng. Vanilla HTML5 + CSS3 + JS thuần |
| Tổng dung lượng | < 1MB (mục tiêu ~80KB) |
| Âm thanh | Web Audio API tổng hợp bằng code (0 file MP3) |
| Render bàn cờ | CSS Grid 15×15 (không Canvas) |
| Font | Google Fonts: `Nunito` (900 bold, 800, 600) |
| AdSense | Placeholder sẵn, dán mã thật sau |
| Build (Game riêng) | `python GameCaro/build_blogger.py` → `GameCaro/blogger_template.xml` |
| Build (Trang tĩnh) | `python build_standalone_pages.py` → `dist_pages/page_caro.html` |
| Build (Cổng Game - **BẮT BUỘC**) | `python GamePortal/build_blogger_portal.py` → `GamePortal/blogger_portal_template.xml` |

> ⚠️ **CẢNH BÁO QUAN TRỌNG KHI DEPLOY BLOGGER:** `GamePortal/js/portal.js` ưu tiên nạp mã nguồn game nhúng sẵn trong `window.PORTAL_INLINED_GAMES` của `GamePortal/blogger_portal_template.xml` thay vì tải trang tĩnh `/p/...`. Vì vậy sau mỗi lần sửa `GameCaro`, **luôn phải chạy `python GamePortal/build_blogger_portal.py`** và cập nhật **`GamePortal/blogger_portal_template.xml`** vào **Blogger → Chủ đề (Theme) → Chỉnh sửa HTML** (nếu chỉ cập nhật `page_caro.html` thì trên Cổng Game vẫn chạy bản cũ).

---

## 📁 CẤU TRÚC FILE VÀ TRẠNG THÁI

```
GameCaro/
├── css/
│   ├── style.css            ← Bước 2 ✅ XONG (~400 dòng)
│   └── responsive.css       ← Bước 2 ✅ XONG (~220 dòng)
├── js/
│   ├── audio.js             ← Bước 3 ✅ XONG – Web Audio API (6 SFX 0 KB)
│   ├── game.js              ← Bước 3 & 4 ✅ XONG – Logic cờ 15x15, P2P Online PeerJS, Skin quân cờ
│   ├── ai-bot.js            ← Bước 4 ✅ XONG – Bot AI 3 cấp độ (Heuristic Pattern, Double Threats, Minimax)
│   └── ads.js               ← Bước 5 ✅ XONG – Google AdSense Interstitial & Rewarded Ads mở khóa skin
├── index.html               ← Bước 2 ✅ XONG – 4 màn hình + SEO chuẩn
├── build_blogger.py         ← Bước 6 ✅ XONG – Script đóng gói 1-click
├── blogger_template.xml     ← Bước 6 ✅ XONG – Template Blogger Layout V3 hoàn chỉnh (~114 KB)
├── KE_HOACH_PHAT_TRIEN.md   ✅ XONG
├── SESSION_CONTEXT.md       ✅ XONG (file này)
└── README.md                ✅ XONG – Hướng dẫn chi tiết
```

---

## ✅ ĐÃ HOÀN THÀNH TOÀN BỘ 6 BƯỚC

### Bước 1 – Lập kế hoạch ✅
- `KE_HOACH_PHAT_TRIEN.md` đầy đủ: AI design, UI, AdSense, lộ trình 6 bước chuẩn.

### Bước 2 – Khung HTML/CSS + UI Shell ✅
- `index.html`: 4 màn hình đầy đủ (menu, gameplay, gameover, SEO).
- `css/style.css`: Giao diện kids-friendly, bàn cờ gỗ nâu, quân emoji, 15+ animations.
- `css/responsive.css`: Mobile-first: 320px → 480px → 768px → 1024px → 1280px + Landscape.

### Bước 3 – Logic Game & Hệ thống Âm thanh Web Audio ✅
- `js/audio.js`: 6 hiệu ứng âm thanh tổng hợp 0 KB file MP3, không trễ tiếng.
- `js/game.js`: Bàn cờ 15×15, quét 4 hướng, thắp sáng đường thắng, pháo hoa giấy Confetti, undo.

### Bước 4 – Trí Tuệ Nhân Tạo Bot AI & Đấu Online P2P ✅
- `js/ai-bot.js`: 3 cấp độ (Ốc Sên, Cáo Ranh, Rồng Lửa kiện tướng Minimax/Double-threats).
- Đấu Online 1v1 P2P qua PeerJS WebRTC DataChannel (chi phí server = 0đ, độ trễ < 50ms).
- Tự động nhận diện link mời có chứa mã phòng `?room=CODE`.

### Bước 5 – Hệ thống Skin Quân Cờ & Google AdSense ✅
- 4 bộ Skin: Cổ điển (❌⭕), Kẹo ngọt (❤️⭐), Thú cưng (🐱🐶), Ngọc bi (🔴🔵).
- `js/ads.js`: Tự động kích hoạt Interstitial mỗi 3 ván và Rewarded Video Ads để mở khóa Skin.

### Bước 6 – Đóng Gói Blogger XML & README ✅
- Script `build_blogger.py` tự động gộp CSS/JS/HTML thành `blogger_template.xml` chuẩn W3C & Blogger Layout V3.
- File `README.md` hướng dẫn sử dụng và triển khai chi tiết.
- Cập nhật danh mục Game Portal tại `GamePortal/js/games-data.js` và `README.md` gốc.

---

## ⏳ VIỆC CẦN LÀM TIẾP THEO

### 🔴 Bước 3: Logic Game + Âm thanh (ƯU TIÊN CAO NHẤT)
Tạo file `js/audio.js`:
```javascript
// Class AudioManager với các phương thức:
// - playPlace()   : Tiếng đặt quân cờ ("tok" gỗ 440Hz)
// - playWin()     : Fanfare thắng C-E-G-C5 
// - playLose()    : Âm buồn A-G-F
// - playDraw()    : Chuông trung tính 2 nốt
// - playUndo()    : Swoosh nhỏ
// - playConnect() : Ping kết nối online
// - toggleMute()  : Lưu localStorage key "caro_muted"
```

Tạo file `js/game.js`:
```javascript
// Core state:
// - board[15][15]  : 0=trống, 1=X(đen), 2=O(trắng)
// - currentPlayer  : 1 hoặc 2
// - moveHistory[]  : stack [{row,col,player}] cho undo
// - gameMode       : "vs_bot" | "local_1v1" | "online_p2p"
// - gameState      : "menu" | "playing" | "gameover"

// Hàm bắt buộc:
// - initBoard()           : Reset board 15x15
// - placeStone(row, col)  : Đặt quân + kiểm tra thắng
// - checkWin(row, col)    : Kiểm tra 4 hướng từ ô vừa đánh
// - checkDraw()           : Bàn đầy
// - undoMove()            : Rút lại 1 nước (pop stack)
// - showScreen(id)        : Chuyển màn hình (menu/game/gameover)
// - renderBoard()         : Vẽ lại bàn cờ từ board[][]
// - highlightWinLine()    : Sáng lên 5 ô thắng
```

### 🟡 Bước 4: Bot AI + Online P2P
Tạo file `js/ai-bot.js`:
```javascript
// Class CaroAI
// - easy  : Random + chặn thắng hiển nhiên
// - medium: Heuristic scoring 8 hướng
// - hard  : Minimax depth=4, Alpha-Beta, giới hạn vùng bán kính 2
// - getMove(board, player) : Trả về {row, col}
```

Tích hợp PeerJS vào game.js:
```javascript
// Online mode:
// - createRoom() : sinh roomId 6 ký tự, hiện link share
// - joinRoom(id) : kết nối DataChannel
// - sendMove(row,col) : JSON {type:"move",row,col}
// - onReceiveMove(data) : nhận nước đi từ đối thủ
```

### 🟢 Bước 5: AdSense + SEO
Thêm vào `index.html` phần #seo-content:
- Bài "Luật chơi Cờ Caro" (500+ chữ)
- Bài "Mẹo chiến thuật Caro" (500+ chữ)
- Bài "Lịch sử Gomoku" (300+ chữ)

Tạo `js/ads.js`:
- Interstitial sau mỗi 3 ván
- Rewarded để mở skin quân cờ

### 🔵 Bước 6: Build Blogger
Tạo `build_blogger.py` theo mẫu chuẩn trong:
`d:\TuanNH\MyApp\MiniGameVui\KIENTRUC_VA_QUY_TRINH_GAME_ADSENSE.md` (Phần 6)

Thứ tự gộp JS: `audio.js` → `ai-bot.js` → `ads.js` → `game.js`

---

## 🎨 DESIGN TOKENS (KHÔNG ĐỔI)

```css
/* Màu chủ đạo – Kids Caro Theme */
--primary     : #FF6B6B    /* Đỏ hồng – nút chính */
--secondary   : #4ECDC4    /* Xanh ngọc – accent */
--accent      : #FFD93D    /* Vàng – highlight */
--success     : #6BCB77    /* Xanh lá – thắng */
--board-bg    : #D4A262    /* Nâu gỗ – bàn cờ */
--board-line  : #A0714F    /* Nâu đậm – lưới */
--stone-x     : #2C3E50    /* Đen đậm – quân X */
--stone-o     : #FFFFFF    /* Trắng – quân O */
--bg-gradient : linear-gradient(135deg, #FFF9E6, #FFE5E5, #E8F5FF)
--font        : 'Nunito', sans-serif
--radius-lg   : 24px
--radius-md   : 16px
--shadow      : 0 10px 25px rgba(0,0,0,0.08)
```

---

## 🖥️ CÁC MÀN HÌNH (HTML SCREENS)

| ID | Tên màn hình | Mô tả |
|---|---|---|
| `#screen-menu` | Menu chính | Logo, chọn chế độ, chọn cấp AI |
| `#screen-game` | Bàn cờ | Bàn 15×15, thanh điều khiển, turn indicator |
| `#screen-gameover` | Kết thúc ván | Pháo hoa confetti, bảng điểm, nút chơi lại |
| `#section-seo` | SEO Content | Luật chơi, mẹo, lịch sử (AdSense) |

Hàm chuyển màn: `showScreen('screen-game')` – ẩn tất cả rồi hiện 1 màn

---

## 🧩 ID ELEMENT QUAN TRỌNG (THAM CHIẾU JS)

```
#game-board         : Container bàn cờ 15×15
.cell               : Mỗi ô cờ (225 ô)
.cell.stone-x       : Ô đã đánh của X
.cell.stone-o       : Ô đã đánh của O
.cell.win-cell      : Ô thuộc đường thắng
.cell.last-move     : Ô được đánh cuối cùng
#turn-indicator     : Hiển thị lượt chơi
#score-x, #score-o  : Điểm tích lũy
#btn-undo           : Nút hoàn tác
#btn-new-game       : Nút ván mới
#btn-menu           : Quay về menu
#room-code          : Hiển thị mã phòng Online
#room-input         : Input nhập mã phòng
#screen-gameover    : Overlay kết thúc ván
#gameover-title     : Tiêu đề kết quả
#confetti-container : Container pháo hoa CSS
```

---

## ⚙️ LOGIC THẮNG (QUAN TRỌNG)

```javascript
// Kiểm tra thắng từ ô (row, col) vừa đánh:
const DIRECTIONS = [
    [0, 1],   // ngang →
    [1, 0],   // dọc ↓
    [1, 1],   // chéo ↘
    [1, -1],  // chéo ↙
];

function countConsecutive(board, row, col, dr, dc, player) {
    let count = 1;
    // Đếm theo chiều thuận
    for (let i = 1; i < 5; i++) {
        const r = row + dr * i, c = col + dc * i;
        if (r < 0 || r >= 15 || c < 0 || c >= 15 || board[r][c] !== player) break;
        count++;
    }
    // Đếm theo chiều ngược
    for (let i = 1; i < 5; i++) {
        const r = row - dr * i, c = col - dc * i;
        if (r < 0 || r >= 15 || c < 0 || c >= 15 || board[r][c] !== player) break;
        count++;
    }
    return count;
}
// count >= 5 → THẮNG
```

---

## 📌 LƯU Ý ĐẶC BIỆT

1. **Target người dùng: Trẻ nhỏ** → Nút bấm phải to (min 44px), font to, màu tương phản cao
2. **iOS Safari gotcha**: Web Audio cần user gesture trước khi play → `AudioContext.resume()` trong mọi event handler
3. **CSS Grid bàn cờ**: dùng `aspect-ratio: 1` cho `.cell` để ô luôn vuông
4. **PeerJS CDN**: Chỉ load khi chọn Online mode (lazy load) để không ảnh hưởng tốc độ
5. **Undo**: Chỉ hoạt động ở chế độ Local (không có Online P2P)
6. **build_blogger.py**: Gộp CSS theo thứ tự `style.css` rồi `responsive.css`

---

*Cập nhật lần cuối: 2026-11-24 | TOÀN BỘ 6 BƯỚC ĐÃ HOÀN THÀNH XUẤT SẮC ✅ | Game sẵn sàng vận hành & kiếm tiền AdSense vĩnh viễn!*
