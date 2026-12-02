"""
build_blogger.py - Đóng gói game Nối Từ Vui thành 1 file Blogger Theme XML.

Lưu ý quan trọng về từ điển:
  Từ điển đầy đủ (thư mục data/) KHÔNG nhúng vào template. Game nạp qua CDN (jsDelivr) khi chơi.
  Tạo file  GameNoiTu/cdn_url.txt  chứa đường dẫn gốc đến thư mục data, ví dụ:
      https://cdn.jsdelivr.net/gh/TAI-KHOAN/noitu-data@v1.0/
  Script sẽ tự chèn link đó vào cấu hình. Không có file này, game trên Blogger chỉ dùng
  bộ từ rút gọn nhúng sẵn (js/dict-fallback.js).
"""
import os
import re
import sys

sys.stdout.reconfigure(encoding="utf-8")  # tránh lỗi in emoji trên console Windows

base_dir = os.path.dirname(os.path.abspath(__file__))

# 1. CSS
combined_css = ""
for css_name in ["style.css", "responsive.css"]:
    css_path = os.path.join(base_dir, "css", css_name)
    if os.path.exists(css_path):
        with open(css_path, "r", encoding="utf-8") as f:
            combined_css += f"\n/* --- {css_name} --- */\n" + f.read()
# b:skin không phải CDATA thật sự → escape &
combined_css = combined_css.replace("&", "&amp;")

# 2. JS theo thứ tự chuẩn
js_files = ["config.js", "dict-fallback.js", "dictionary.js", "audio.js", "ads.js", "ai-bot.js", "network.js", "game.js"]
combined_js = ""
for js_name in js_files:
    js_path = os.path.join(base_dir, "js", js_name)
    with open(js_path, "r", encoding="utf-8") as f:
        combined_js += f"\n/* --- {js_name} --- */\n" + f.read()

# 2b. Chèn CDN từ điển nếu có
cdn_path = os.path.join(base_dir, "cdn_url.txt")
if os.path.exists(cdn_path):
    with open(cdn_path, "r", encoding="utf-8") as f:
        cdn_url = f.read().strip()
    if cdn_url:
        if not cdn_url.endswith("/"):
            cdn_url += "/"
        combined_js = combined_js.replace("DICT_BASE_URLS: [", f"DICT_BASE_URLS: [\n        '{cdn_url}',", 1)
        print(f"🌐 Từ điển nạp qua CDN: {cdn_url}")
else:
    print("⚠️ Chưa có cdn_url.txt → bản Blogger chỉ dùng từ điển rút gọn nhúng sẵn.")

combined_js = combined_js.replace("]]>", "]\\]>")

# 3. HTML body
with open(os.path.join(base_dir, "index.html"), "r", encoding="utf-8") as f:
    html = f.read()

body_match = re.search(r"<body[^>]*>(.*?)</body>", html, re.DOTALL)
if not body_match:
    raise Exception("Không tìm thấy nội dung body trong index.html")
body_content = body_match.group(1)
body_content = re.sub(r'<script\s+src=[\'"].*?[\'"]\s*></script>', "", body_content).strip()

# Chuẩn hóa XML cho Blogger
body_content = body_content.replace("&times;", "×")
body_content = re.sub(r"&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)", "&amp;", body_content)
body_content = re.sub(r"\bdisabled\b(?!\s*=)", 'disabled="disabled"', body_content)
body_content = re.sub(r"<(input|img|br|hr)([^>]*?)(?<!/)>", r"<\1\2 />", body_content)

# 4. Template XML
blogger_template = f"""<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE html>
<html b:css="false" b:defaultmessages="false" b:layoutsVersion="3" b:responsive="true" b:templateVersion="1.3.0" expr:dir="data:blog.languageDirection" xmlns="http://www.w3.org/1999/xhtml" xmlns:b="http://www.google.com/2005/gml/b" xmlns:data="http://www.google.com/2005/gml/data" xmlns:expr="http://www.google.com/2005/gml/expr">
<head>
  <meta charset="UTF-8"/>
  <meta content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" name="viewport"/>
  <meta name="google-adsense-account" content="ca-pub-7959926217130088"/>
  <script async="async" crossorigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7959926217130088"></script>
  <title><data:blog.pageTitle/></title>
  <b:include data="blog" name="all-head-content"/>
  <link href="https://fonts.googleapis.com" rel="preconnect"/>
  <link crossorigin="crossorigin" href="https://fonts.gstatic.com" rel="preconnect"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;display=swap" rel="stylesheet"/>

  <!-- Thư viện PeerJS cho chế độ Đấu Online P2P -->
  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>

  <b:skin><![CDATA[
{combined_css}
  ]]></b:skin>
</head>
<body>
  <b:section id="main-game" showaddelement="false">
    <b:widget id="Blog1" locked="true" title="Game Content" type="Blog" version="2">
      <b:includable id="main">
{body_content}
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

output_path = os.path.join(base_dir, "blogger_template.xml")
with open(output_path, "w", encoding="utf-8") as f:
    f.write(blogger_template)

print(f"✅ Đã tạo template Blogger: {output_path} ({os.path.getsize(output_path) / 1024:.0f} KB)")
