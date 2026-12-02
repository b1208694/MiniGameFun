import os
import re

base_dir = os.path.dirname(os.path.abspath(__file__))

# 1. Đọc toàn bộ CSS
css_files = ["style.css", "responsive.css"]
combined_css = ""
for css_name in css_files:
    css_path = os.path.join(base_dir, "css", css_name)
    if os.path.exists(css_path):
        with open(css_path, "r", encoding="utf-8") as f:
            combined_css += f"\n/* --- {css_name} --- */\n" + f.read()

# 2. Đọc toàn bộ JS theo thứ tự chuẩn
js_files = ["audio.js", "ads.js", "renderer.js", "ai-bot.js", "network.js", "game.js"]
combined_js = ""
for js_name in js_files:
    js_path = os.path.join(base_dir, "js", js_name)
    if os.path.exists(js_path):
        with open(js_path, "r", encoding="utf-8") as f:
            combined_js += f"\n/* --- {js_name} --- */\n" + f.read()

# 3. Đọc index.html và bóc tách body
with open(os.path.join(base_dir, "index.html"), "r", encoding="utf-8") as f:
    html = f.read()

body_match = re.search(r"<body>(.*?)<!-- Scripts", html, re.DOTALL)
if not body_match:
    body_match = re.search(r"<body>(.*?)<script", html, re.DOTALL)

if body_match:
    body_content = body_match.group(1).strip()
else:
    raise Exception("Không tìm thấy nội dung body trong index.html")

# Chuẩn hóa XML cho Blogger
body_content = body_content.replace("&times;", "×")
body_content = re.sub(r"&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)", "&amp;", body_content)
body_content = re.sub(r"\bdisabled\b(?!\s*=)", 'disabled="disabled"', body_content)
body_content = re.sub(r'<(input|img|br|hr)([^>]*?)(?<!/)>', r'<\1\2 />', body_content)

combined_js = combined_js.replace("]]>", "]\\]>")

# 4. Tạo file template Blogger XML
blogger_template = f"""<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE html>
<html b:css="false" b:defaultmessages="false" b:layoutsVersion="3" b:responsive="true" b:templateVersion="1.3.0" expr:dir="data:blog.languageDirection" xmlns="http://www.w3.org/1999/xhtml" xmlns:b="http://www.google.com/2005/gml/b" xmlns:data="http://www.google.com/2005/gml/data" xmlns:expr="http://www.google.com/2005/gml/expr">
<head>
  <meta charset="UTF-8"/>
  <meta content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" name="viewport"/>
  <meta name="google-adsense-account" content="ca-pub-7959926217130088"/>
  <title><data:blog.pageTitle/></title>
  <b:include data="blog" name="all-head-content"/>
  <script async="async" crossorigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7959926217130088"></script>
  <link href="https://fonts.googleapis.com" rel="preconnect"/>
  <link crossorigin="crossorigin" href="https://fonts.gstatic.com" rel="preconnect"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;display=swap" rel="stylesheet"/>

  <!-- Thư viện PeerJS cho chế độ Đấu Online 1v1 P2P -->
  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>

  <b:skin><![CDATA[
{combined_css}
  ]]></b:skin>
</head>
<body>
  <b:section id="main-game" showaddelement="false">
    <b:widget id="Blog1" locked="true" title="Game Rắn Săn Mồi 1v1" type="Blog" version="2">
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

print(f"🎉 Đã đóng gói thành công Template Blogger tại:\n{output_path}")
