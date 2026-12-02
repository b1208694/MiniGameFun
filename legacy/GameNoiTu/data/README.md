# Dữ liệu từ điển cho game Nối Từ Vui

Các file `words_<chữ cái>.txt`: mỗi dòng một từ tiếng Việt 2–4 tiếng, chia theo chữ cái đầu của tiếng đầu tiên.
`manifest.json` ghi phiên bản và số từ mỗi file.

## Nguồn & giấy phép
Dữ liệu được lọc từ danh sách **Viet74K** của Hồ Ngọc Đức
(<https://informatik.uni-leipzig.de/~duc/software/misc/wordlist.html>, bản sao: <https://github.com/duyet/vietnamese-wordlist>),
phát hành theo **GNU General Public License**. Xem `LICENSE`.

Đã lọc bỏ: tên riêng/viết hoa, từ chứa ký tự lạ, từ có tiếng không đúng cấu trúc âm tiết tiếng Việt,
từ thô tục, từ ngoài khoảng 2–4 tiếng. Tạo lại bằng `python tools/build_dict.py` (ở thư mục `GameNoiTu`).

## Dùng qua jsDelivr (cho Blogger)
1. Đẩy **nội dung thư mục này** lên repo GitHub công khai (các file `words_*.txt` nằm ở gốc repo).
2. Tạo tag, ví dụ `v1.0`.
3. Ghi vào `GameNoiTu/cdn_url.txt`: `https://cdn.jsdelivr.net/gh/<tài-khoản>/<repo>@v1.0/`
4. Chạy lại các script build.

Khi cập nhật từ điển: tạo tag mới (`v1.1`), đổi `cdn_url.txt`, build lại (tránh dùng nhánh `main` vì CDN có cache).
