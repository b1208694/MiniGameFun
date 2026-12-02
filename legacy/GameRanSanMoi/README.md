# 🐍 Rắn Săn Mồi 1v1 Online (Sweet Snake Arena)

Web game Rắn Săn Mồi đồ họa dễ thương dành cho **2 người chơi / phòng** (Tạo Room mời bạn qua PeerJS P2P hoặc đấu với Bot AI 3 cấp độ).

## 🎮 Cách chơi thử cục bộ
1. Mở trực tiếp file `index.html` trên trình duyệt (Chrome, Edge, Safari) hoặc thông qua `GamePortal/index.html`.
2. **Đấu với Bot AI:** Chọn cấp độ (Ốc Sên / Cáo Ranh / Rồng Lửa), chọn luật (Sinh Tử hoặc Đua Điểm 2 Phút) và bấm **Bắt Đầu Chơi Ngay!**.
3. **Đấu Online 1v1:** Mở 2 tab trình duyệt, chọn **Tạo Room Mời Bạn**, lấy mã phòng 6 số (hoặc link mời `?room=XXXXXX`) để tab thứ 2 tham gia.

## 🚀 Đóng gói lên Blogger
- Đóng gói game độc lập: `python GameRanSanMoi/build_blogger.py` → tạo `blogger_template.xml`.
- Đóng gói vào Cổng Game Tổng Hợp: `python GamePortal/build_blogger_portal.py` và `python build_standalone_pages.py`.
