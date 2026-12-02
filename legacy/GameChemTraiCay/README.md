# 🍉 Chém Trái Cây Vui – Game vuốt chém hoa quả

Vuốt ngón tay (hoặc kéo chuột) qua trái cây để chém, né bom 💣, ăn combo.

## Tính năng
- 2 chế độ: **Cổ Điển** (3 mạng, rơi mất quả hoặc chém bom là mất mạng) và **Đua 60 Giây** (chém bom bị trừ 10 điểm).
- 3 độ khó (Dễ / Vừa / Khó): thay đổi tốc độ, số quả mỗi đợt và tỉ lệ bom; độ khó tăng dần theo thời gian chơi.
- Combo: chém ≥ 3 quả trong một nhát được thưởng điểm; quả có vầng sáng vàng ✨ được 5 điểm.
- Quả bị chém tách đôi, nước ép bắn tung tóe, vệt chém phát sáng; âm thanh tổng hợp bằng Web Audio (không dùng file MP3).
- Lưu tên người chơi và kỷ lục từng chế độ trong `localStorage`. Tự tạm dừng khi chuyển tab; phím `Esc`/`P` để tạm dừng.

## Cấu trúc
```
GameChemTraiCay/
├── index.html, css/, js/     # Game (JS thuần, không framework, không phụ thuộc bên ngoài)
│   ├── game.js               # Vòng lặp, sinh quả, va chạm vệt chém, điểm/combo, giao diện
│   ├── audio.js / ads.js
└── build_blogger.py          # Đóng gói blogger_template.xml
```

## Chạy thử cục bộ
Mở trực tiếp `index.html`, hoặc `python -m http.server 8000` rồi vào http://localhost:8000/GameChemTraiCay/

## Đưa lên Blogger / Cổng Game
- Riêng game: `python GameChemTraiCay/build_blogger.py` → dán `blogger_template.xml`.
- Cổng Game: `python build_standalone_pages.py` rồi `python GamePortal/build_blogger_portal.py`.
