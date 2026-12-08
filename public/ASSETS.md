# Tài nguyên bên thứ ba (ASSETS)

Mọi tài nguyên bên ngoài trong dự án đều có giấy phép cho phép dùng thương mại. Khi thêm tài nguyên mới, ghi tại đây: nguồn, URL, giấy phép, ngày lấy, những gì đã chỉnh sửa.
Ngày lấy: 2026-12-01. Các file được tải về, kiểm tra định dạng, rồi chuyển đổi/nén; không chạy file nào từ nguồn ngoài.

| Thư mục | Nội dung | Nguồn | Giấy phép |
|---|---|---|---|
| `assets/emoji3d/` | 55 emoji 3D (WebP 128px) | [microsoft/fluentui-emoji](https://github.com/microsoft/fluentui-emoji) (thư mục `3D`) | MIT (Microsoft Corporation) - xem nguyên văn bên dưới |
| `assets/fonts/` | Baloo 2 (600/700/800), Nunito (600/700/800/900), tập latin + vietnamese, woff2 | [@fontsource/baloo-2](https://www.npmjs.com/package/@fontsource/baloo-2) và [@fontsource/nunito](https://www.npmjs.com/package/@fontsource/nunito) 5.3.0 | SIL Open Font License 1.1 |
| `assets/mascot/` | Linh vật "Kẹo" 4 tư thế (vẫy tay, cổ vũ, buồn, suy nghĩ), SVG | Tự vẽ bằng mã SVG trong dự án (script tạo ra), không dùng tài nguyên bên ngoài | Thuộc dự án (tác giả dự án toàn quyền sử dụng) |
| `assets/gameicons/` | Icon 96x96 cho 7 game (favicon động theo game, shortcuts manifest), SVG | Tự vẽ bằng mã SVG trong dự án, không dùng tài nguyên bên ngoài | Thuộc dự án (tác giả dự án toàn quyền sử dụng) |
| `assets/sfx/` | 23 hiệu ứng giao diện (MP3 mono 32kHz 48kbps) | [Calinou/kenney-interface-sounds](https://github.com/Calinou/kenney-interface-sounds) - bản đóng gói lại từ "Interface Sounds" của Kenney | CC0 1.0 (Kenney, www.kenney.nl) |
| `assets/jingles/` | 9 đoạn nhạc ngắn (MP3 mono 32kHz 56kbps) chọn từ 85 jingle | [OpenGameArt: 85 Short music jingles](https://opengameart.org/content/85-short-music-jingles) (Kenney Vleugels) | CC0 1.0 |
| `assets/ghepthe/` | 7 ảnh banner màn chơi Ghép Thẻ (level1–7.jpg) | Ảnh của chính chủ dự án, chép từ blogger.googleusercontent.com (trước đây tải trực tiếp từ Blogger) | Tài sản của dự án |
| `games/tienganh1v1/assets/voice/` | 55 file phát âm từ vựng tiếng Anh cơ bản (MP3 mono 22kHz 32kbps, tổng ~163KB) | Sinh cục bộ từ Windows Speech Synthesis (`Microsoft Zira Desktop`, en-US) và nén bằng FFmpeg | Thuộc dự án (giọng hệ thống cục bộ, không tải từ bên thứ ba) |

## Ghi chú chỉnh sửa
- Emoji: giảm kích thước còn tối đa 128px, chuyển PNG sang WebP. Bản gốc 256px.
- SFX/jingle: chuyển WAV/OGG sang MP3 mono để nhẹ và chạy trên mọi trình duyệt (Safari). Không chỉnh sửa nội dung âm thanh.
- Jingle (`win_*`, `up_*`, `lose_*`): được **phân loại tự động theo hướng cao độ** (đi lên = vui, đi xuống = buồn) rồi đặt tên, **chưa nghe thử bằng tai người**. Cần nghe lại và đổi tên nếu không hợp.
- Chưa có nhạc nền dài; xem `KE_HOACH_CAI_THIEN_7_GAME.md` mục D5.3.

## Nguyên văn giấy phép MIT của Fluent Emoji
```
MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE
```

## Lưu ý khi thêm tài nguyên mới
1. Chỉ lấy nguồn có giấy phép ghi rõ (CC0, MIT, OFL, CC-BY...). CC-BY cần ghi công trong ứng dụng; CC-BY-SA, CC-NC và "free for personal use" **không dùng**.
2. Kiểm tra trang giấy phép của TỪNG file (nhiều trang như OpenGameArt có giấy phép khác nhau theo file).
3. Cập nhật bảng trên trước khi commit.

## Ghi chú tối ưu ảnh (U.2.2)
- Ảnh tự tạo, không thêm nguồn ngoài. Đã nén lại bằng `sharp`: JPEG mozjpeg quality 80 (`public/assets/ghepthe/*.jpg`), PNG lượng tử hoá bảng màu 256 (`public/assets/icons/*.png`), giữ nguyên kích thước và tên file.
- Muốn nén lại ảnh gốc mới: dùng cùng thông số trên (không nén chồng nhiều lần vì sẽ giảm chất lượng).

## Ảnh chia sẻ từng game (U.6.1)
- `public/assets/og/<id>.png` (1200x630) tự tạo bằng `node scripts/gen-og.mjs` từ biểu tượng `gameicons/` + font Baloo 2/Nunito (OFL) có sẵn; không có nguồn ngoài.
## Ảnh trong build (U.2.2)
- `scripts/images.mjs` chạy trong `npm run build`: với mỗi `<img>` JPG/PNG trong HTML, sinh thêm bản AVIF + WebP cạnh ảnh gốc, bọc `<picture>`, thêm `width/height`, `loading="lazy"` (ảnh hero: `data-hero` hoặc `fetchpriority="high"`). Ảnh gốc giữ nguyên làm dự phòng.
- Đã xóa `assets/banner_portal.jpg` (728KB) và `assets/logo_3d.jpg` (520KB): không còn nơi nào dùng (đã grep toàn repo, chỉ còn nhắc trong tài liệu kế hoạch). Icon PWA nằm ở `assets/icons/`.
