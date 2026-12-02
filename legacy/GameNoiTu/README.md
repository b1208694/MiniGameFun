# 🔗 Nối Từ Vui – Game nối từ tiếng Việt

Nối **tiếng cuối** của từ trước thành **tiếng đầu** của từ sau (học sinh → sinh nhật → nhật ký…).
3 mạng ❤️, mỗi lượt 20 giây (rút dần xuống 8 giây). Hết giờ mất 1 mạng, hết mạng là thua.

## Tính năng
- 3 chế độ: **Đấu Bot** (Ốc Sên / Cáo Ranh / Rồng Lửa biết "khóa từ"), **2 người 1 máy**, **Online P2P (PeerJS)**.
- 2 luật nối: bỏ qua dấu thanh (dễ) hoặc khớp cả dấu thanh (khó).
- Gõ không dấu vẫn nhận ("hoc sinh" → "học sinh"); chỉ gõ 1 tiếng thì tự ghép sau tiếng cần nối.
- Cấm từ khiến đối thủ hết đường nối; gợi ý 💡 (2 lượt/ván, −5 điểm).
- Từ điển 56.723 từ (lọc từ Viet74K), nạp theo 22 shard; không tải được thì dùng bộ rút gọn 3.063 từ nhúng sẵn.

## Cấu trúc
```
GameNoiTu/
├── index.html, css/, js/        # Game (JS thuần, không framework)
│   ├── config.js                # Cấu hình, danh sách nguồn từ điển (DICT_BASE_URLS)
│   ├── dictionary.js            # Nạp từ điển, luật nối, nhận dạng chữ gõ
│   ├── ai-bot.js / network.js / game.js / audio.js / ads.js
│   └── dict-fallback.js         # (tự sinh) bộ từ rút gọn + từ khởi đầu
├── data/                        # (tự sinh) 22 shard từ điển + manifest + LICENSE (GPL)
├── data_raw/Viet74K.txt         # Nguồn thô (GPL, Hồ Ngọc Đức)
├── tools/build_dict.py          # Lọc nguồn thô → data/ + js/dict-fallback.js
├── tools/test_logic.js          # Kiểm thử luật nối + bot:  node tools/test_logic.js
└── build_blogger.py             # Đóng gói blogger_template.xml
```

## Chạy thử cục bộ
Game nạp từ điển bằng `fetch`, nên cần máy chủ tĩnh (mở trực tiếp file `index.html` sẽ dùng bộ rút gọn):
```
python -m http.server 8000
```
rồi mở http://localhost:8000/GameNoiTu/

## Đưa lên Blogger
1. Đẩy nội dung `data/` lên repo GitHub công khai, tạo tag (xem `data/README.md`), ghi link vào `cdn_url.txt`.
2. `python GameNoiTu/build_blogger.py` (chạy riêng) hoặc, cho Cổng Game:
   `python build_standalone_pages.py` rồi `python GamePortal/build_blogger_portal.py`.
3. Dán `blogger_portal_template.xml` vào Blogger → Chủ đề → Chỉnh sửa HTML.

## Giấy phép dữ liệu
Từ điển lọc từ Viet74K (GNU GPL). Hãy tự cân nhắc ảnh hưởng của GPL trước khi phát hành công khai.
