# Kế hoạch cải thiện 7 game nhỏ (kết quả review 2026-12-01)

> Nguồn: 7 lượt review đọc mã (mỗi game một lượt), chưa chạy thử trên thiết bị.
> Đã tự đối chiếu lại 4 phát hiện then chốt trong mã: Caro không kiểm tra nước đi từ peer, Rắn không kiểm tra `angle` từ guest, Tiếng Anh dừng timer trước khi biết đúng/sai, Toán còn banner `ads-slot-banner`. Các mục còn lại là kết luận của lượt review, cần xác minh khi sửa.
> Mức: **S** = nhỏ (≤ nửa ngày), **M** = vừa (1–3 ngày), **L** = lớn (>3 ngày).

---

## A. Vấn đề chung cho cả 7 game (làm một lần, hưởng lợi 7 game)

| # | Vấn đề | Đề xuất | Mức |
|---|---|---|---|
| A1 | **Chưa edge-to-edge thật sự**: các game vẫn còn header/SEO/footer riêng, dùng `vh` thay `dvh`, thiếu `env(safe-area-inset-*)` (Caro, Tiếng Anh, Nối Từ, Chém Trái Cây, Rắn ở tablet/ngang, Ghép Thẻ max-width 440px). | Mở rộng `shared/responsive-base.css`: khi chạy trong Portal (`window.parent !== window`) thêm class `in-portal` ẩn header/SEO/footer, `height:100dvh`, padding safe-area. Mỗi game chỉ cần bỏ phần cố định chiều cao. | M |
| A2 | **HUD nổi của Portal (góc trên-trái) che điểm/HUD của game** (Rắn, Chém Trái Cây, Ghép Thẻ…). | Biến CSS `--portal-hud-offset` đặt bởi bridge; game chừa `padding-left`. | S |
| A3 | **`durationSec` sai** vì không game nào gọi `MiniGameBridge.startRound()` khi bắt đầu ván. | Gọi `startRound()` ở hàm bắt đầu ván của từng game. | S |
| A4 | **Điểm do client tự khai, dễ farm** (bot dễ = bot khó, undo vô hạn, thắng do đối thủ rời, đấu hai tab). | Server: trần theo `mode`/độ khó, `meta.diff`; client: điểm theo độ khó, không tính điểm khi dùng undo/gợi ý, thắng do bỏ cuộc không cộng `isWin`. Tách BXH theo độ khó. | M |
| A5 | **`localStorage` không bọc try/catch** (Ghép Thẻ, Tiếng Anh `audio.js`, Toán, Caro `selectSkin`) → game trắng màn nếu bị chặn storage. | Helper `safeStorage` dùng chung trong `shared/`. | S |
| A6 | **Timer mồ côi** (`setTimeout`/`setInterval` không bị hủy khi thoát/chơi lại) ở Tiếng Anh, Toán, Caro, Ghép Thẻ. | Mỗi game lưu id timer và `clearTimeout` trong `goToMenu`/`startGame`, hoặc dùng token ván. | S |
| A7 | **Online P2P (Caro, Rắn, Nối Từ) tin tuyệt đối dữ liệu từ peer**; người thứ 3 chiếm phòng; không có timeout/heartbeat; chỉ có STUN (4G/NAT đối xứng thường không kết nối được); mã phòng 6 số dễ đoán. | Module `shared/p2p-guard.js`: kiểm tra kiểu/phạm vi/lượt, chỉ nhận 1 kết nối, hủy peer khi rời phòng, `visibilitychange` báo "đối thủ tạm vắng", thêm TURN, mã phòng dài hơn. | M |
| A8 | **Còn sót quảng cáo**: banner `ads-slot-banner` ở Toán, chữ AdSense trong chính sách Ghép Thẻ, comment AdSense. | Xóa theo quy ước "không quảng cáo". | S |
| A9 | **Khả năng tiếp cận**: `user-scalable=no`, nút icon thiếu `aria-label`, thiếu `aria-live` cho phản hồi, một số nút < 44px, không có `prefers-reduced-motion`. | Bỏ `user-scalable=no`, bổ sung aria, mở rộng `responsive-base.css`. | S |
| A10 | **Hiệu năng máy yếu**: `box-shadow`/`shadowBlur`/`backdrop-filter`, đổi `width` mỗi 100ms, vẽ lại DOM. | Dùng `transform: scaleX`, cache sprite, tự hạ chất lượng khi FPS thấp. | M |
| A11 | **Phụ thuộc ngoài**: Google Fonts (offline mất font), ảnh `blogger.googleusercontent.com` của Ghép Thẻ. | Chép font (Nunito, Baloo 2) và ảnh vào `public/`. | S |
| A12 | **Không có lý do quay lại hằng ngày**. | **Thử thách hằng ngày** + chuỗi ngày dùng chung (seed theo ngày), thưởng XP/skin qua Portal; mỗi game chỉ khai báo vài nhiệm vụ. | M |

---

## B. Từng game

### 1. Ghép Thẻ (`ghepthe`)
**Lỗi nên sửa trước**
- Điểm gửi Portal cố định `level*100` (thua `(level-1)*100`), bỏ qua `this.score` → bảng xếp hạng phẳng. *(chính tôi đã viết; cần sửa)*
- `?level=N` nhảy thẳng tới màn 7 → nhận chiến tích `sheep_clear` và điểm 700 (cả link chia sẻ cũng gắn `level`).
- Undo trừ lượt trước khi kiểm tra khả thi; thua sau hồi sinh gửi điểm lần hai.
- Chạm liên tiếp bị nuốt (khóa `isAnimating` 150–370ms).
- Bàn không bảo đảm giải được; đo kích thước bàn chỉ một lần (xoay màn hình bị lệch).
- Chữ cứng "Màn 2", `ads.js:78`; confetti màn 7 chạy hai vòng; `sheep_wins` gần như luôn 0.

**Ý tưởng**
1. [S] Gửi `this.score` + bonus thời gian còn lại + power-up chưa dùng; lưu kỷ lục cá nhân.
2. [S] Lưu màn đã mở khóa, nút "Tiếp tục màn X".
3. [M] Chấm 1–3 sao; chiến tích mới (qua màn 7, không dùng power-up, combo ×5).
4. [M] **Màn hằng ngày** cùng seed cho mọi người + BXH ngày.
5. [M] Sinh bàn ngược từ trạng thái rỗng để chắc chắn giải được.
6. [L] Chế độ vô tận; 60 chủ đề trong `themes.js` mở khóa bằng XP Portal.

### 2. Đấu Trường Từ Vựng Tiếng Anh (`tienganh1v1`)
**Lỗi nên sửa trước**
- `handleChoice` dừng timer và hủy bot **trước khi** biết đúng/sai → chọn sai thì timer đóng băng, bấm sai rồi đúng vẫn nhận bonus tối đa → điểm lệch.
- `nextRound` không hủy khi thoát về menu (có thể gọi `finishGame` và gửi điểm từ menu).
- `audio.js` không bọc `localStorage`.
- Màn "Từ điển nhí" (flashcard) luôn hiển thị dưới mọi màn.
- Chữ từ tiếng Anh in sẵn trên màn chơi → bé không cần nghe, mất giá trị luyện nghe.
- Emoji trùng/sai nghĩa: sausage/hot dog, dress/skirt, jacket/coat, tractor/bulldozer, eraser 🧼, sharpener 📐, desk 🗄️… và **stomach 🤰 không phù hợp trẻ em**.

**Ý tưởng**
1. [S] Sửa timer/bot; ẩn chữ theo cấp độ (Dễ hiện chữ, Vừa chỉ hình, Khó chỉ nghe); nút "Nghe lại" miễn phí.
2. [S] Chuẩn hóa từ vựng: sửa emoji, thêm `level 1–3`.
3. [M] **Ôn tập lặp lại ngắt quãng** (Leitner): ưu tiên từ sai/lâu chưa gặp, nút "Ôn từ sai".
4. [M] Chế độ mới: nghe–gõ/xếp chữ cái, nghe–chọn nghĩa Việt; dùng `p1Streak` đã tính nhưng chưa dùng.
5. [M] **Chế độ phụ huynh** (khóa bằng phép tính): chọn chủ đề/độ khó, xem từ hay sai, tắt chữ gợi ý.
6. [M] Banner cảnh báo khi máy thiếu giọng tiếng Anh; nút thử giọng.
7. [L] Thu sẵn giọng đọc cho ~50 từ cơ bản làm dự phòng; BXH theo chủ đề.

### 3. Cờ Caro (`caro1v1`)
**Lỗi nên sửa trước (ưu tiên cao)**
- Nước đi từ peer **không kiểm tra** (kiểu, phạm vi, ô trống, lượt, `player` tin theo peer) → có thể tự đặt 5 quân và báo thắng 100 điểm.
- Người thứ 3 vào phòng giữa ván ghi đè kết nối và reset ván; nước đi từ peer vẫn đặt lên bàn khi đã đổi sang đấu bot.
- `rematch` chỉ reset bàn, bên nhận kẹt ở màn kết thúc; "Ván mới" reset ván của đối thủ không cần đồng ý.
- Bấm "Ván mới" lúc bot đang nghĩ → bot đánh hai nước liền.
- **Luật mâu thuẫn**: code coi 6+ quân là thắng, trang hướng dẫn ghi "6 quân không tính".
- Điểm không phân biệt cấp độ, undo vô hạn, thua vẫn 10 điểm → farm được.
- Ô cờ ~17–22px quá nhỏ để chạm; không có timer lượt; "Minimax" thực chất chỉ 1 lớp (`slice(0,6)` theo thứ tự quét), bỏ sót thế cách quãng.

**Ý tưởng**
1. [S] Kiểm tra nước đi/lượt/kết nối + điểm theo cấp độ (20/50/100), undo mất điểm.
2. [S] Thống nhất luật (Freestyle / đúng 5 / chặn 2 đầu) và sửa chữ hướng dẫn.
3. [M] Chạm 2 lần (xem trước → xác nhận) + zoom/pan cho điện thoại.
4. [M] Xếp hạng **Elo** online (cần xác nhận kết quả từ hai phía).
5. [M] Replay từ `moveHistory`; gợi ý nước đi có giới hạn; chiến tích "thắng Rồng Lửa không undo".
6. [L] AI alpha-beta thật chạy trong Web Worker, nhận diện thế cách quãng; cho chọn đi trước/sau.

### 4. Bé Học Toán (`hoctoan`)
**Lỗi nên sửa trước**
- Timer của bot/split không lưu id → thoát ra menu rồi `nextQuestion`/`finishGame` vẫn nổ, gửi điểm ma.
- `localStorage` không bọc try/catch (ví sao, avatar, tên).
- Bàn phím không gõ được số âm khi tắt "Trừ không ra số âm"; so sánh chuỗi nên "07" bị tính sai.
- Chế độ chọn đáp án: sai rồi bấm lại vẫn tính `correctCount` → luôn 10/10; điểm gửi Portal không theo độ khó; chiến tích `math_genius` (30 liên tiếp) chỉ đạt được ở speed mode.
- Engine: `min` bị bỏ qua với nhân/chia; `chk-exact-div` vô tác dụng; câu sai ghi trùng.

**Ý tưởng**
1. [S] Sửa bộ lỗi trên; điểm theo độ khó, chỉ tính câu đúng lần đầu.
2. [S] Gỡ banner quảng cáo, thêm `aria`, nút ≥44px.
3. [M] **Lộ trình theo lớp 1–5** (cộng trừ ≤10 → ≤100 → bảng cửu chương → chia → hỗn hợp), mở khóa bằng sao.
4. [M] Ôn câu sai: làm lại đúng các câu sai kèm giải thích bước, hình minh họa.
5. [M] Chế độ **Bảng cửu chương** từng bảng, có chứng nhận; toán đố song ngữ.
6. [L] Báo cáo cho phụ huynh (đúng/sai theo phép toán, thời gian trả lời), xuất PDF.

### 5. Rắn Săn Mồi (`ransanmoi`)
**Lỗi nên sửa trước (ưu tiên cao)**
- **Khai thác điểm ở Đua Điểm**: rắn chết rơi kẹo trị giá hơn điểm bị trừ → tự đâm tường rồi ăn lại thì điểm tăng gấp đôi mỗi vòng.
- Guest gửi `angle = Infinity/NaN` làm host treo hoặc bất tử (đã xác minh trong mã).
- Đối thủ rời hoặc tab host bị ẩn → bên còn lại "thắng" và gửi `isWin` → farm XP; kênh PeerJS `reliable:false` làm mất `match_start`/`game_over`.
- Guest không ẩn modal kết quả khi đấu lại; lý do kết thúc viết theo góc nhìn host.
- Điều khiển cảm ứng chỉ có joystick cố định 116px; canvas không dùng devicePixelRatio; `endMatch` có thể gọi hai lần trong cùng frame.
- Bot Hard dao động ở bán kính tránh 225px; Sinh Tồn không có giới hạn thời gian.

**Ý tưởng**
1. [S] Sửa kẹo rơi, validate dữ liệu peer, thêm `startRound`, `visibilitychange`.
2. [S] Joystick nổi nửa trái + nút tăng tốc nửa phải; HUD tránh nút Portal; edge-to-edge tablet.
3. [M] **Bão thu hẹp bản đồ** (sudden-death) cho Sinh Tồn.
4. [M] Power-up (nam châm, khiên, ×2 điểm); skin mở bằng XP/chiến tích.
5. [M] Thử thách hằng ngày: "ăn 100 kẹo", "hạ bot Khó", "sống 90 giây".
6. [L] Sinh tồn 3–6 người (host-authoritative), bản đồ có chướng ngại; dự đoán phía client.

### 6. Nối Từ Vui (`noitu`)
**Lỗi nên sửa trước**
- Online: nước đi của peer không kiểm tra từ điển/âm tiết đầu/độ dài → gian lận BXH, phá UI.
- Host bị kéo vào ván khi đang ở menu/chơi bot (`hello` không kiểm tra màn hình); `disconnect()` không `peer.destroy()`.
- Đối thủ có thể treo ván bằng cách không gửi `timeout`.
- Điểm tính cả từ của bot/đối thủ; BXH lẫn easy với hard; gõ không dấu chọn biến thể tùy ý.
- `100vh` thay `dvh` và không xử lý bàn phím ảo; class `in-game` không có CSS.
- Nạp 22 shard từ điển có thể chặn luồng chính 50–100ms/lần; lỗi một shard thì dùng fallback âm thầm.
- Từ điển còn nhiều từ cổ/Hán–Việt gây tranh cãi (nguồn Viet74K, giấy phép GPL, đã kèm LICENSE).

**Ý tưởng**
1. [S] Xác thực nước đi online bằng `Dict.resolve`, chống treo ván, sửa `100dvh` + bàn phím ảo.
2. [S] Gửi số từ của riêng người chơi + `meta:{diff, rule}`; chiến tích bậc thang 10/25/50.
3. [M] **Chế độ đua chuỗi solo 60 giây**, BXH theo số từ.
4. [M] Giải nghĩa ngắn sau lượt; chủ đề từ (động vật, trường học…).
5. [M] Gắn tần suất cho từ điển: bot Dễ chỉ dùng từ phổ biến, bot Khó dùng từ hiếm.
6. [L] BXH theo độ khó; chia sẻ ảnh chuỗi từ.

### 7. Chém Trái Cây (`chemtraicay`)
**Lỗi nên sửa trước**
- Chiều cao theo `62vh/64vh/72vh`, chưa edge-to-edge; HUD bị Portal che.
- Chỉ một `pointerDown/lastPt` → đa chạm bị lẫn (ngón thứ hai tạo vệt chém ma, nhả một ngón tắt cả hai). Cần Map theo `pointerId`.
- Mất mạng oan: quả sinh ra lệch ngoài biên vẫn bị tính là miss.
- Combo đang chạy lúc kết thúc không được tính vào `maxCombo`/điểm; xoay màn hình giữa ván làm quỹ đạo sai.
- Kỷ lục lưu chung mọi độ khó (Dễ lấy kỷ lục) và `submitScore.mode` không gồm độ khó.
- Chỉ pause khi `visibilitychange`, thiếu `pagehide`/khi iframe bị ẩn; `shadowBlur` mỗi đoạn vệt chém và gradient mỗi frame gây nặng máy yếu.

**Ý tưởng**
1. [S] Map theo `pointerId`, flush combo khi kết thúc, kỷ lục và điểm theo `mode+độ khó`.
2. [S] **Rung** (`navigator.vibrate` / Capacitor Haptics) khi chém bom, combo, hết mạng.
3. [M] Power-up: quả băng (chậm 3s), quả lửa (×2), mạng thưởng mỗi 50 điểm.
4. [M] Chế độ Zen (không bom, 90s); thử thách hằng ngày; nhiều ngưỡng `fruit_combo` (5/8/12).
5. [M] Skin lưỡi kiếm/vệt chém mở bằng XP.
6. [L] Boss quả khổng lồ; độ khó tăng theo thời gian (bom, wave, trọng lực); cache sprite và tự hạ chất lượng khi FPS < 45.

---

## C. Thứ tự đề xuất

1. **Đợt 1 – Chặn gian lận và lỗi nặng (trước khi bật Supabase thật)**: A4, A7, A5, A6, A3 + các lỗi "ưu tiên cao" của Caro, Rắn, Nối Từ, Tiếng Anh, Toán, Chém Trái Cây.
2. **Đợt 2 – Trải nghiệm mobile**: A1, A2, A9, A8, A11 + joystick Rắn, chạm 2 lần Caro, đa chạm Chém Trái Cây.
3. **Đợt 3 – Giữ chân người chơi**: A12 (thử thách hằng ngày), chiến tích bậc thang, kỷ lục cá nhân, Elo Caro, lộ trình lớp học (Toán), ôn từ (Tiếng Anh).
4. **Đợt 4 – Chiều sâu từng game**: power-up, chế độ mới, skin mở bằng XP, AI mạnh hơn, sinh tồn nhiều người.

Đợt 1 nên làm trước đợt 3, vì mọi phần thưởng và bảng xếp hạng đều vô nghĩa nếu điểm còn farm được.

Giao diện, âm thanh và hiệu ứng (mục D, E) có thứ tự riêng ở D6 và E7; nên làm sau Đợt 1 và xen với Đợt 2 vì dùng chung khung màn và theme.

## D. Ý tưởng giao diện, bố cục, hình ảnh, icon và âm thanh

> Hiện trạng đã kiểm tra: **toàn bộ icon là emoji** (hiển thị khác nhau giữa Android, iOS, Windows); **không có file âm thanh nào** — cả 7 game tự tổng hợp bằng Web Audio (`audio.js`, 1–7 giọng `createOscillator` mỗi game), riêng Toán và Tiếng Anh dùng thêm giọng đọc Web Speech; chỉ Ghép Thẻ có 3 file ảnh, các game còn lại không có file ảnh hay SVG riêng; mỗi game một bộ màu, font, kiểu nút khác nhau và **không khớp** giao diện Candy Pop mới của Portal.
> Quan sát trên màn 390px: Ghép Thẻ có bàn nhỏ ở giữa, nhiều khoảng trống, không có tên game, các chip đầu trang rất nhỏ; Caro và Rắn có màn menu là một trang dài phải cuộn, kéo theo cả khối bài SEO ngay dưới nút chơi, nền pastel nhạt, chữ phụ rất mờ. Nhãn "Quảng cáo tài trợ" còn sót ở Caro đã được gỡ trong lượt này.

### D1. Thống nhất phong cách (làm trước, ảnh hưởng cả 7 game)
| # | Ý tưởng | Mức |
|---|---|---|
| D1.1 | **Bộ token dùng chung** `shared/game-theme.css`: bảng màu, viền mực 3px, bóng cứng, bo góc, font Baloo 2 + Nunito, nút `btn-candy` (chính, phụ, nguy hiểm), thẻ, chip, modal. Mỗi game giữ **một màu nhấn riêng** (Ghép Thẻ cam, Tiếng Anh xanh trời, Caro hồng, Toán tím, Rắn xanh lá, Nối Từ vàng, Chém Trái Cây đỏ) để có cá tính nhưng cùng một "họ". | M |
| D1.2 | **Khung màn hình chuẩn** cho mọi game: *Menu → Chơi → Kết quả*. Menu vừa một màn hình, không cuộn; bài SEO và luật chơi chuyển vào nút "❓ Cách chơi" mở modal. | M |
| D1.3 | **Màn kết quả chung**: sao 1–3, điểm, kỷ lục ("+120 so với kỷ lục"), XP nhận được và chiến tích mới mở, nút **Chơi lại / Về sảnh / Chia sẻ** ở cùng vị trí ở cả 7 game. Dữ liệu lấy từ phản hồi `submitScore` của Portal. | M |
| D1.4 | **Tương phản và chế độ sáng/tối**: nâng tương phản chữ phụ (nay xám mờ trên nền pastel), theo `prefers-color-scheme` và cài đặt của Portal; thêm tùy chọn **chế độ dễ nhìn** (chữ lớn hơn) cho trẻ nhỏ. | S |
| D1.5 | **Responsive theo thiết bị**: điện thoại dọc (1 cột), điện thoại ngang (HUD hai bên, bàn ở giữa), tablet (bàn lớn + bảng thông tin bên cạnh). Dùng container query thay media query theo chiều rộng cửa sổ. | M |

### D2. Bố cục từng game
- **Ghép Thẻ:** phóng bàn chơi chiếm khoảng 70% chiều cao; thêm tên màn và thanh tiến độ "đã ghép x/y thẻ" ở đầu; gom 4 chip nhỏ thành menu "⚙️"; khay 7 ô và 3 power-up cố định ở đáy, chừa safe-area.
- **Tiếng Anh 1v1:** thẻ hình lớn, nút loa to ở giữa; bố cục ngang cho "2 người cùng màn" (mỗi người một nửa, xoay đối diện đầy đủ kể cả chữ hướng dẫn).
- **Caro:** bàn cờ lấy theo `min(vw, vh)`, quân cờ lớn và dấu chấm "nước vừa đi"; thanh trạng thái "Lượt của ai" nổi phía trên; chế độ chạm 2 lần với vòng sáng xem trước.
- **Toán:** bàn phím số lớn ở dưới (giống máy tính bỏ túi), phép tính ở giữa với font to; hình minh họa (nhóm táo, que tính) cạnh phép tính cho lớp nhỏ.
- **Rắn:** HUD ở giữa-trên (tránh nút Portal), minimap góc dưới, joystick nổi nửa trái và nút tăng tốc nửa phải; viền bản đồ phát sáng khi sắp thu hẹp (nếu thêm bão).
- **Nối Từ:** khi bàn phím ảo mở, thu gọn danh sách chuỗi còn 2–3 từ gần nhất, ô nhập dính trên bàn phím; thanh thời gian đổi xanh, vàng, đỏ và rung nhẹ 5 giây cuối.
- **Chém Trái Cây:** canvas 100dvh, điểm và mạng ở hai góc (chừa chỗ HUD Portal), thanh combo chạy ngang đáy; menu chọn chế độ bằng thẻ lớn thay vì danh sách.

### D3. Hình ảnh, minh họa, hoạt ảnh
| # | Ý tưởng | Mức |
|---|---|---|
| D3.1 | **Bộ nhân vật/linh vật chung** (4–5 nhân vật hoạt hình dễ thương) xuất hiện ở menu, màn kết quả, trạng thái trống, đóng vai bot (thay emoji 🤖). Vẽ bằng SVG để nhẹ và nét khi phóng to. | L |
| D3.2 | **Ảnh bìa mỗi game** cho thẻ trên Portal (nay chỉ là emoji lớn trên nền màu): một minh họa sticker ~800×450 WebP dưới 60KB, cùng phong cách; dùng luôn làm `og:image` khi chia sẻ (thay ảnh Blogger). | M |
| D3.3 | **Thay emoji bằng bộ SVG/sprite thống nhất** cho phần giao diện chính (nút, power-up, chiến tích). Giữ emoji cho nội dung học (từ vựng) nhưng **kiểm duyệt lại** các emoji sai/trùng nghĩa. Nếu dùng bộ icon có sẵn, kiểm tra giấy phép trước. | L |
| D3.4 | **Hiệu ứng "juice"**: thẻ nảy khi ghép, quân cờ rơi kèm vòng sóng, kẹo bay vào bụng rắn, trái cây tóe nước; confetti chỉ dùng khi có thành tích thật; tất cả tôn trọng `prefers-reduced-motion` và công tắc hiệu ứng của Portal. | M |
| D3.5 | **Màn tải đẹp**: linh vật cùng thanh tiến độ thật (Nối Từ nạp 22 file từ điển nên ghi "đang nạp từ điển 8/22"). | S |
| D3.6 | **Ảnh bìa động nhẹ** khi rê chuột hoặc chạm (video/Lottie ≤ 100KB), chỉ nạp khi thẻ vào khung nhìn. | M |
| D3.7 | **Tối ưu ảnh**: WebP/AVIF, `srcset`, SVG inline cho icon nhỏ, `loading="lazy"` cho ảnh ngoài khung nhìn; đưa vào danh sách precache của Service Worker. | S |

### D4. Icon và nhận diện
- **Icon ứng dụng** (PWA/APK) hiện lấy từ `logo_3d.jpg`: nên có thêm bản nền trong suốt dạng *adaptive icon* (lớp trước + lớp nền) cho Android, bản đơn sắc cho Android 13 "themed icon", và ảnh splash.
- **Icon từng game** (SVG 96×96) dùng trong thẻ, HUD nổi, chiến tích, tab trình duyệt thay cho emoji đơn lẻ; thêm `shortcuts` trong `manifest.webmanifest` để nhấn giữ icon app mở thẳng một game.
- **Huy hiệu chiến tích** vẽ riêng 3 bậc (đồng, bạc, vàng) cho từng chiến tích, thay cho emoji trong ô vuông.
- **Favicon động theo game** khi đang chơi (đổi `<link rel="icon">`, đã có sẵn việc đổi tiêu đề).
- **Avatar người chơi**: 8 emoji hiện tại thay bằng bộ avatar nhân vật mở khóa bằng XP, có khung theo cấp độ.

### D5. Âm thanh và phản hồi xúc giác
Hiện mỗi game có bộ tổng hợp riêng, không đồng bộ âm lượng hay trạng thái tắt tiếng với Portal, một số game không nhớ trạng thái tắt tiếng, và chưa có nhạc nền.

| # | Ý tưởng | Mức |
|---|---|---|
| D5.1 | **Module âm thanh dùng chung** `shared/sfx.js`: một `AudioContext` duy nhất, bus âm lượng, bộ giọng chuẩn (click, đúng, sai, combo, thắng, thua, cảnh báo, mở khóa chiến tích). Game chỉ gọi tên sự kiện; bật/tắt và âm lượng lưu một chỗ và **đồng bộ với Portal** qua `PORTAL_USER_CONTEXT.soundEnabled`. | M |
| D5.2 | **Cài đặt âm thanh trong Hồ sơ Portal**: nhạc nền, hiệu ứng, giọng đọc tách riêng; nhớ lựa chọn; tự tắt khi tab ẩn hoặc iframe không hiển thị. | S |
| D5.3 | **Nhạc nền vòng lặp ngắn** (30–60 giây, ≤ 150KB OGG/AAC mỗi bài), mỗi game một giai điệu cùng phong cách; tăng nhịp khi sắp hết giờ; tự giảm nhỏ khi phát giọng đọc. | M |
| D5.4 | **Cùng một âm giai** cho mọi hiệu ứng để nghe hài hòa; combo tăng cao độ theo từng nấc (Chém Trái Cây, Ghép Thẻ). | S |
| D5.5 | **Giọng đọc**: Tiếng Anh và Toán dùng Web Speech nên khác nhau theo máy, có máy không có giọng. Thu sẵn giọng người cho ~50 từ cơ bản và các câu cổ vũ chính (nén nhỏ) làm dự phòng, và để chạy offline trên APK. | L |
| D5.6 | **Tiếp cận**: mọi cảnh báo quan trọng có cả hình và âm (không chỉ màu), dùng `aria-live`; có chế độ "chỉ rung, không tiếng". | S |
| D5.7 | **Rung (haptics)**: `navigator.vibrate` trên web, Capacitor Haptics trên APK; rung nhẹ cho chạm, vừa cho ghép/ăn mồi, mạnh cho thua/bom; có công tắc. | S |
| D5.8 | **Âm thanh không gian** cho Rắn và Chém Trái Cây: pan trái/phải theo vị trí sự kiện, giới hạn số âm chồng nhau để tránh vỡ tiếng. | M |

### D6. Thứ tự đề xuất cho phần giao diện và âm thanh
1. **D1.1, D1.2, D5.1** (token chung, khung màn chuẩn, module âm thanh chung): nền tảng để các phần sau đồng bộ.
2. **D1.3** (màn kết quả chung) và D2 (bố cục từng game), làm cùng đợt edge-to-edge ở mục C.
3. **D3.2 và D4** (ảnh bìa, icon ứng dụng, huy hiệu) trước khi đóng gói APK hoặc đưa lên cửa hàng.
4. **D5.3, D5.5, D3.1** (nhạc nền, giọng thu sẵn, bộ linh vật) nặng về nội dung: nên giao cho người thiết kế/thu âm hoặc dùng tài nguyên có giấy phép rõ ràng, không lấy nhạc/ảnh không rõ nguồn.

## E. Ý tưởng hiệu ứng và chuyển động

> Hiện trạng đã kiểm tra: mỗi game có 2–11 `@keyframes` riêng (Caro 11, Ghép Thẻ 10, Tiếng Anh 7, Nối Từ 6, Toán 5, Chém Trái Cây 3, Rắn 2); Portal có 5. **Không game nào hỗ trợ `prefers-reduced-motion`** (chỉ Portal có), confetti được viết lại riêng ở 4 game (Caro, Ghép Thẻ, Toán, Tiếng Anh), chuyển màn trong game chủ yếu là hiện/ẩn tức thời, không có `will-change` hay View Transitions. Các game vẽ canvas (Rắn, Chém Trái Cây) dùng `requestAnimationFrame` riêng, chưa có tự hạ chất lượng.

### E1. Nguyên tắc chuyển động chung
| # | Ý tưởng | Mức |
|---|---|---|
| E1.1 | **Bộ token chuyển động** trong `shared/game-theme.css`: thời lượng (nhanh 120ms, vừa 220ms, chậm 400ms) và đường cong dùng chung (nảy nhẹ cho phần thưởng, ease-out cho xuất hiện, ease-in cho biến mất). Mọi game dùng biến thay vì số riêng, nhờ đó 7 game "cùng nhịp". | S |
| E1.2 | **Một công tắc hiệu ứng duy nhất**: đọc `prefers-reduced-motion` và công tắc "Hiệu ứng 3D" của Portal (nay chỉ điều khiển hero), truyền xuống game qua `PORTAL_USER_CONTEXT`. Ba mức: **Đầy đủ / Gọn / Tắt**. Mức Gọn giữ phản hồi cần thiết (đổi màu, rung) và bỏ hạt, rung màn hình, hoạt ảnh lặp. | M |
| E1.3 | **Ngân sách hiệu năng**: chỉ animate `transform` và `opacity`; không animate `width`, `box-shadow`, `filter` trên nhiều phần tử (nay thanh thời gian đổi `width` mỗi 100ms, đã nêu ở mục A10); `will-change` chỉ cho phần tử đang chuyển động; `contain: layout paint` cho thẻ trong lưới. | S |
| E1.4 | **Tự hạ chất lượng theo FPS**: đo trung bình 60 khung hình, dưới 45fps thì giảm số hạt, tắt bóng mờ, bỏ vệt mờ; tự phục hồi khi ổn định. Dùng chung cho Rắn, Chém Trái Cây, confetti. | M |
| E1.5 | **Tạm dừng khi không nhìn thấy**: dừng animation CSS (`animation-play-state`) và vòng canvas khi tab ẩn hoặc iframe bị che; tiết kiệm pin trên điện thoại. | S |

### E2. Chuyển màn và điều hướng (Portal)
- **View Transitions API** cho các chuyển: Sảnh → Chơi game (thẻ game "phóng to" thành khung chơi), Chơi → Về sảnh, đổi tab dock. Có fallback là mờ dần nếu trình duyệt chưa hỗ trợ.
- **Thẻ game vào khung nhìn lần lượt** (stagger 40–60ms), nảy nhẹ; khi lọc theo thể loại thì thẻ xếp lại mượt (FLIP) thay vì nhảy.
- **Dock dưới và tab chính**: chỉ báo "viên thuốc" trượt giữa các tab, icon nảy khi chọn; badge đỏ xung nhẹ khi có chiến tích mới.
- **HUD nổi khi chơi**: thu gọn thành nút tròn bằng chuyển động co dãn thay vì ẩn tức thời; tự mờ dần khi không chạm và hiện lại bằng một lần chạm.
- **Màn tải iframe**: logo/linh vật nhún nhảy cùng thanh tiến độ, mờ dần khi game sẵn sàng (nay chỉ là spinner).
- **Cuộn**: `scroll-snap` cho dải thể loại, hiệu ứng "kéo giãn" nhẹ ở đầu/cuối danh sách (tùy chọn).

### E3. Hiệu ứng "juice" trong game
| Game | Ý tưởng | Mức |
|---|---|---|
| Ghép Thẻ | Thẻ **bay vào khay** theo đường cong; 3 thẻ ghép thì **nổ hạt cùng màu thẻ** và khay trượt dồn lại; thẻ bị đè rung nhẹ khi bấm; đồng hồ đổi sắc và đập nhịp 10 giây cuối; combo hiện chữ nảy kích thước tăng theo nấc. | M |
| Tiếng Anh | Thẻ đúng phóng to và sáng viền, thẻ sai rung ngang; nhân vật bot phản ứng (vui/buồn); chữ điểm bay lên và gộp vào thanh điểm; thanh thời gian co lại mượt bằng `scaleX`. | S |
| Caro | Quân cờ **rơi xuống kèm vòng sóng**; năm quân thắng **sáng lần lượt** rồi nối bằng tia sáng; nước vừa đi có chấm nhấp nháy; hiệu ứng "gần thắng" (3–4 quân liền) làm viền ô phát sáng nhẹ. | S |
| Toán | Đáp án đúng "bật" lên và ngôi sao bay vào ví sao; sai thì ô lắc nhẹ và hiện lại gợi ý; chuỗi đúng liên tiếp làm ngọn lửa combo lớn dần; phép tính trượt vào/ra giữa các câu. | S |
| Rắn | **Vệt sáng theo thân rắn**, kẹo bay hút về miệng, thân phồng lên khi ăn; boost kéo vệt gió và rung màn hình rất nhẹ; chết thì thân vỡ thành kẹo tỏa ra; viền bản đồ nhấp nháy khi đến gần; hiệu ứng "hồi sinh" nhấp nháy bất tử. | M |
| Nối Từ | Mỗi tiếng của từ mới **hiện lần lượt** (gõ chữ), tiếng cuối nối sang từ kế tiếp bằng đường nối sáng; chuỗi dài làm thanh chuỗi lấp lánh; hết giờ thì rung và đỏ dần; từ sai lắc ô nhập. | S |
| Chém Trái Cây | Vệt chém đổi màu theo combo, nửa trái cây **tách và xoay** văng ra, nước ép bắn; bom nổ có làn sóng và rung màn hình; **làm chậm khoảnh khắc** (hit-stop 60–80ms) khi chém quả vàng hoặc combo lớn; số điểm bật lên tại chỗ chém. | M |

### E4. Hiệu ứng thành tích và phần thưởng (dùng chung)
- **Thư viện confetti/hạt dùng chung** `shared/fx.js` (canvas, tái sử dụng bể hạt, giới hạn số hạt theo thiết bị) thay 4 bản confetti riêng; có sẵn các preset: *pháo hoa giấy, tia sáng, sao rơi, kẹo bắn*.
- **Màn kết quả**: ngôi sao nảy lần lượt (1–3 sao), điểm đếm tăng dần, thanh XP đầy và **lên cấp** có hiệu ứng bùng sáng; kỷ lục mới có dải ruy băng "Kỷ lục!".
- **Mở khóa chiến tích**: toast hiện hiện nay chỉ trượt vào; nâng cấp thành huy hiệu **xoay 3D lật mặt**, tỏa sáng, kèm âm thanh và rung (đi cùng mục âm thanh D5).
- **Thử thách hằng ngày**: vòng tiến độ tròn quanh icon, hoàn thành thì vòng đóng lại kèm tia sáng; chuỗi ngày có ngọn lửa lớn dần.
- **Trang Đua Top**: bục podium **mọc lên lần lượt** 3 → 2 → 1, người chơi hiện tại được viền sáng; khi thứ hạng tăng thì chỉ báo "▲ +2" nhảy lên.

### E5. Hero 3D và nền Portal
- Khối 3D ở banner **nghiêng theo con trỏ/con quay** (`deviceorientation`, xin quyền trên iOS), cam kết có công tắc tắt.
- Nền chấm bi và các mảng màu của giao diện Candy Pop trôi chậm (parallax rất nhẹ theo cuộn); tạm dừng khi đang chơi.
- Thẻ game: ảnh bìa phản ứng khi rê (nghiêng nhẹ, ánh sáng quét ngang); trên cảm ứng thì dùng nhún khi nhấn thay vì nghiêng.
- Sự kiện theo mùa (Tết, Trung thu, Giáng sinh): hạt nền và khung viền đổi theo ngày, bật/tắt từ cấu hình, không cần cập nhật mã game.

### E6. Tiếp cận và an toàn
- Không dùng nhấp nháy quá 3 lần/giây hoặc vùng sáng lớn (rủi ro động kinh quang nhạy); hiệu ứng rung màn hình có giới hạn biên độ và có thể tắt.
- Mọi hiệu ứng truyền tải thông tin (đúng/sai, cảnh báo) phải có thêm dấu hiệu không dựa vào chuyển động (biểu tượng, chữ, âm thanh).
- Kiểm tra trên máy yếu (điện thoại Android tầm thấp) và đo bằng bộ đo hiệu năng của trình duyệt trước khi chốt mỗi hiệu ứng nặng.

### E7. Thứ tự đề xuất cho phần hiệu ứng
1. **E1.1, E1.2, E1.3, E1.5** (token, công tắc hiệu ứng, ngân sách, tạm dừng khi ẩn): nền tảng và gần như không rủi ro.
2. **E4 + `shared/fx.js`** (một thư viện hạt/confetti chung, màn kết quả có hiệu ứng): thấy ngay giá trị ở cả 7 game.
3. **E3 theo từng game**, bắt đầu từ những game dễ nhất (Caro, Tiếng Anh, Toán, Nối Từ), sau đó Ghép Thẻ, Rắn, Chém Trái Cây.
4. **E2 (View Transitions, stagger) và E5** làm sau cùng vì phụ thuộc theme chung và khung màn chuẩn ở mục D.
