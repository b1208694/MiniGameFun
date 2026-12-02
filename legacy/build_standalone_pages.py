"""
build_standalone_pages.py
Script tự động đóng gói từng game thành 1 file HTML duy nhất sẵn sàng để:
1. Dán trực tiếp vào "Trang tĩnh (Pages)" hoặc "Bài viết (Posts)" trên Blogger.
2. Hoặc upload lên GitHub Pages / Vercel / Cloudflare Pages.
"""

import os
import re

root_dir = os.path.dirname(os.path.abspath(__file__))
dist_dir = os.path.join(root_dir, "dist_pages")
os.makedirs(dist_dir, exist_ok=True)

def build_game_page(game_folder, output_filename, title):
    game_path = os.path.join(root_dir, game_folder)
    if not os.path.exists(game_path):
        print(f"⚠️ Bỏ qua {game_folder}: Không tìm thấy thư mục.")
        return

    # 1. Đọc CSS
    css_content = ""
    css_dir = os.path.join(game_path, "css")
    if os.path.exists(css_dir):
        for f in sorted(os.listdir(css_dir)):
            if f.endswith(".css"):
                with open(os.path.join(css_dir, f), "r", encoding="utf-8") as file:
                    css_content += f"\n/* --- {f} --- */\n" + file.read()

    # 2. Đọc JS
    js_content = ""
    js_dir = os.path.join(game_path, "js")
    if os.path.exists(js_dir):
        # Đảm bảo thứ tự nạp nếu có
        js_files = os.listdir(js_dir)
        priority_order = ["i18n.js", "config.js", "dict-fallback.js", "dictionary.js", "audio.js", "themes.js", "vocabulary.js", "math-engine.js", "renderer.js", "ai-bot.js", "network.js", "ads.js", "share-image.js", "game.js"]
        ordered_js = [f for f in priority_order if f in js_files] + [f for f in js_files if f not in priority_order and f.endswith(".js")]
        
        for f in ordered_js:
            with open(os.path.join(js_dir, f), "r", encoding="utf-8") as file:
                js_content += f"\n/* --- {f} --- */\n" + file.read()

    # 3. Đọc HTML
    index_file = os.path.join(game_path, "index.html")
    if not os.path.exists(index_file):
        print(f"⚠️ Không tìm thấy index.html trong {game_folder}")
        return

    with open(index_file, "r", encoding="utf-8") as file:
        raw_html = file.read()

    body_m = re.search(r"<body[^>]*>(.*?)</body>", raw_html, re.DOTALL)
    body_content = body_m.group(1).strip() if body_m else ""
    body_content = re.sub(r'<script\s+src=[\'"]js/.*?[\'"]\s*></script>', '', body_content).strip()

    # Game có từ điển ngoài (Nối Từ): chèn link CDN từ cdn_url.txt nếu có
    cdn_file = os.path.join(game_path, "cdn_url.txt")
    if os.path.exists(cdn_file):
        with open(cdn_file, "r", encoding="utf-8") as file:
            cdn_url = file.read().strip()
        if cdn_url:
            if not cdn_url.endswith("/"):
                cdn_url += "/"
            js_content = js_content.replace("DICT_BASE_URLS: [", "DICT_BASE_URLS: [\n        '" + cdn_url + "',", 1)

    has_peerjs = "peerjs" in raw_html
    peerjs_tag = '\n  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>' if has_peerjs else ''

    # Bọc CSS và JS vào file HTML hoàn chỉnh độc lập
    standalone_html = f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <meta name="google-adsense-account" content="ca-pub-7959926217130088" />
  <script async="async" crossorigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7959926217130088"></script>
  <title>{title}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="crossorigin" />
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;800;900&family=Quicksand:wght@600;700&display=swap" rel="stylesheet" />{peerjs_tag}
  <style>
/* CSS Reset & Game Style */
html, body {{
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
}}
{css_content}
  </style>
</head>
<body>
{body_content}

  <script type="text/javascript">
{js_content}
  </script>
</body>
</html>
"""

    out_path = os.path.join(dist_dir, output_filename)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(standalone_html)

    size_kb = os.path.getsize(out_path) / 1024
    print(f"✅ Đã tạo trang: dist_pages/{output_filename} ({size_kb:.1f} KB)")

if __name__ == "__main__":
    print("🚀 Bắt đầu đóng gói các trang game tĩnh cho Blogger Pages...")
    build_game_page("GameGhepThe", "page_ghepthe.html", "Siêu Ghép Thẻ 3 Tầng - Cừu & Cừu")
    build_game_page("GameHocTiengAnh1v1", "page_tienganh1v1.html", "Đấu Trường Từ Vựng Tiếng Anh 1v1 Cho Bé")
    build_game_page("GameCaro", "page_caro.html", "Cờ Caro Vui 1v1 Online - Gomoku Cho Bé & Gia Đình")
    build_game_page("GameHocToan", "page_hoctoan.html", "Bé Học Toán Vui Nhộn - Kids Math Arena (VI / EN)")
    build_game_page("GameRanSanMoi", "page_ransanmoi.html", "Rắn Săn Mồi 1v1 Online - Sweet Snake Arena")
    build_game_page("GameNoiTu", "page_noitu.html", "Nối Từ Vui - Game Nối Từ Tiếng Việt Online Miễn Phí")
    build_game_page("GameChemTraiCay", "page_chemtraicay.html", "Chém Trái Cây Vui - Game Vuốt Chém Hoa Quả Online Miễn Phí")
    print("\n🎉 Hoàn thành! Mở thư mục 'dist_pages/' để lấy mã nguồn dán vào Trang tĩnh Blogger.")
