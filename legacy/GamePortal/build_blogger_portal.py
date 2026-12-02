import os
import re
import json
import base64

base_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(base_dir)

def to_b64_chunks(s, chunk_size=120):
    b64 = base64.b64encode(s.encode('utf-8')).decode('ascii')
    return [b64[i:i+chunk_size] for i in range(0, len(b64), chunk_size)]

# 1. Đọc CSS của Portal
with open(os.path.join(base_dir, "css", "style.css"), "r", encoding="utf-8") as f:
    portal_css = f.read()
# Escape & trong CSS (URL Google Fonts...) vì nằm trong b:skin không phải CDATA thực sự
portal_css = portal_css.replace("&", "&amp;")

# 2. Đọc JS của Portal
with open(os.path.join(base_dir, "js", "games-data.js"), "r", encoding="utf-8") as f:
    js_games_data = f.read()

with open(os.path.join(base_dir, "js", "portal.js"), "r", encoding="utf-8") as f:
    js_portal = f.read()

# 3. Đọc mã nguồn hoàn chỉnh của từng Game con để nhúng vào Portal (srcdoc)
# --- GAME 1: Game Ghép Thẻ ---
ghepthe_dir = os.path.join(root_dir, "GameGhepThe")
with open(os.path.join(ghepthe_dir, "css", "style.css"), "r", encoding="utf-8") as f:
    ghepthe_css = f.read()

ghepthe_js_files = ["audio.js", "themes.js", "ads.js", "share-image.js", "game.js"]
ghepthe_js = ""
for jf in ghepthe_js_files:
    jp = os.path.join(ghepthe_dir, "js", jf)
    if os.path.exists(jp):
        with open(jp, "r", encoding="utf-8") as f:
            ghepthe_js += f"\n/* {jf} */\n" + f.read()

with open(os.path.join(ghepthe_dir, "index.html"), "r", encoding="utf-8") as f:
    ghepthe_html_raw = f.read()

ghepthe_body_m = re.search(r"<body[^>]*>(.*?)</body>", ghepthe_html_raw, re.DOTALL)
ghepthe_body = ghepthe_body_m.group(1).strip() if ghepthe_body_m else ""
ghepthe_body = re.sub(r'<script\s+src=[\'"]js/.*?[\'"]\s*></script>', '', ghepthe_body).strip()
ghepthe_full_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
  <style>{ghepthe_css}</style>
</head>
<body>
{ghepthe_body}
<script>{ghepthe_js}</script>
</body>
</html>"""

# --- GAME 2: Game Học Tiếng Anh 1v1 ---
tienganh_dir = os.path.join(root_dir, "GameHocTiengAnh1v1")
with open(os.path.join(tienganh_dir, "css", "style.css"), "r", encoding="utf-8") as f:
    tienganh_css1 = f.read()
with open(os.path.join(tienganh_dir, "css", "responsive.css"), "r", encoding="utf-8") as f:
    tienganh_css2 = f.read()
tienganh_css = tienganh_css1 + "\n" + tienganh_css2

tienganh_js_files = ["vocabulary.js", "audio.js", "ai-bot.js", "ads.js", "game.js"]
tienganh_js = ""
for jf in tienganh_js_files:
    jp = os.path.join(tienganh_dir, "js", jf)
    if os.path.exists(jp):
        with open(jp, "r", encoding="utf-8") as f:
            tienganh_js += f"\n/* {jf} */\n" + f.read()

with open(os.path.join(tienganh_dir, "index.html"), "r", encoding="utf-8") as f:
    tienganh_html_raw = f.read()

tienganh_body_m = re.search(r"<body[^>]*>(.*?)</body>", tienganh_html_raw, re.DOTALL)
tienganh_body = tienganh_body_m.group(1).strip() if tienganh_body_m else ""
tienganh_body = re.sub(r'<script\s+src=[\'"]js/.*?[\'"]\s*></script>', '', tienganh_body).strip()
tienganh_full_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="crossorigin"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;800;900&family=Quicksand:wght@600;700&display=swap" rel="stylesheet"/>
  <style>{tienganh_css}</style>
</head>
<body>
{tienganh_body}
<script>{tienganh_js}</script>
</body>
</html>"""

# --- GAME 3: Game Cờ Caro Vui 1v1 Online ---
caro_dir = os.path.join(root_dir, "GameCaro")
with open(os.path.join(caro_dir, "css", "style.css"), "r", encoding="utf-8") as f:
    caro_css1 = f.read()
with open(os.path.join(caro_dir, "css", "responsive.css"), "r", encoding="utf-8") as f:
    caro_css2 = f.read()
caro_css = caro_css1 + "\n" + caro_css2

caro_js_files = ["audio.js", "ai-bot.js", "ads.js", "game.js"]
caro_js = ""
for jf in caro_js_files:
    jp = os.path.join(caro_dir, "js", jf)
    if os.path.exists(jp):
        with open(jp, "r", encoding="utf-8") as f:
            caro_js += f"\n/* {jf} */\n" + f.read()

with open(os.path.join(caro_dir, "index.html"), "r", encoding="utf-8") as f:
    caro_html_raw = f.read()

caro_body_m = re.search(r"<body[^>]*>(.*?)</body>", caro_html_raw, re.DOTALL)
caro_body = caro_body_m.group(1).strip() if caro_body_m else ""
caro_body = re.sub(r'<script\s+src=[\'"].*?[\'"]\s*></script>', '', caro_body).strip()
caro_full_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="crossorigin"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;800;900&amp;display=swap" rel="stylesheet"/>
  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>
  <style>{caro_css}</style>
</head>
<body>
{caro_body}
<script>{caro_js}</script>
</body>
</html>"""

# --- GAME 4: Bé Học Toán Vui Nhộn (VI / EN) ---
hoctoan_dir = os.path.join(root_dir, "GameHocToan")
with open(os.path.join(hoctoan_dir, "css", "style.css"), "r", encoding="utf-8") as f:
    hoctoan_css1 = f.read()
with open(os.path.join(hoctoan_dir, "css", "responsive.css"), "r", encoding="utf-8") as f:
    hoctoan_css2 = f.read()
hoctoan_css = hoctoan_css1 + "\n" + hoctoan_css2

hoctoan_js_files = ["i18n.js", "audio.js", "math-engine.js", "ai-bot.js", "ads.js", "game.js"]
hoctoan_js = ""
for jf in hoctoan_js_files:
    jp = os.path.join(hoctoan_dir, "js", jf)
    if os.path.exists(jp):
        with open(jp, "r", encoding="utf-8") as f:
            hoctoan_js += f"\n/* {jf} */\n" + f.read()

with open(os.path.join(hoctoan_dir, "index.html"), "r", encoding="utf-8") as f:
    hoctoan_html_raw = f.read()

hoctoan_body_m = re.search(r"<body[^>]*>(.*?)</body>", hoctoan_html_raw, re.DOTALL)
hoctoan_body = hoctoan_body_m.group(1).strip() if hoctoan_body_m else ""
hoctoan_body = re.sub(r'<script\s+src=[\'"].*?[\'"]\s*></script>', '', hoctoan_body).strip()
hoctoan_full_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"/>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="crossorigin"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;family=Quicksand:wght@600;700&amp;display=swap" rel="stylesheet"/>
  <style>{hoctoan_css}</style>
</head>
  <body>
{hoctoan_body}
<script>{hoctoan_js}</script>
</body>
</html>"""

# --- GAME 5: Rắn Săn Mồi 1v1 Online ---
ran_dir = os.path.join(root_dir, "GameRanSanMoi")
with open(os.path.join(ran_dir, "css", "style.css"), "r", encoding="utf-8") as f:
    ran_css1 = f.read()
with open(os.path.join(ran_dir, "css", "responsive.css"), "r", encoding="utf-8") as f:
    ran_css2 = f.read()
ran_css = ran_css1 + "\n" + ran_css2

ran_js_files = ["audio.js", "ads.js", "renderer.js", "ai-bot.js", "network.js", "game.js"]
ran_js = ""
for jf in ran_js_files:
    jp = os.path.join(ran_dir, "js", jf)
    if os.path.exists(jp):
        with open(jp, "r", encoding="utf-8") as f:
            ran_js += f"\n/* {jf} */\n" + f.read()

with open(os.path.join(ran_dir, "index.html"), "r", encoding="utf-8") as f:
    ran_html_raw = f.read()

ran_body_m = re.search(r"<body[^>]*>(.*?)</body>", ran_html_raw, re.DOTALL)
ran_body = ran_body_m.group(1).strip() if ran_body_m else ""
ran_body = re.sub(r'<script\s+src=[\'"].*?[\'"]\s*></script>', '', ran_body).strip()
ran_full_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="crossorigin"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;display=swap" rel="stylesheet"/>
  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>
  <style>{ran_css}</style>
</head>
<body>
{ran_body}
<script>{ran_js}</script>
</body>
</html>"""

# --- GAME 6: Nối Từ Vui ---
noitu_dir = os.path.join(root_dir, "GameNoiTu")
noitu_css = ""
for cf in ["style.css", "responsive.css"]:
    with open(os.path.join(noitu_dir, "css", cf), "r", encoding="utf-8") as f:
        noitu_css += f.read() + "\n"

noitu_js_files = ["config.js", "dict-fallback.js", "dictionary.js", "audio.js", "ads.js", "ai-bot.js", "network.js", "game.js"]
noitu_js = ""
for jf in noitu_js_files:
    with open(os.path.join(noitu_dir, "js", jf), "r", encoding="utf-8") as f:
        noitu_js += f"\n/* {jf} */\n" + f.read()

# Từ điển đầy đủ nạp qua CDN (xem GameNoiTu/build_blogger.py). Không có cdn_url.txt → chỉ dùng bộ rút gọn.
noitu_cdn_file = os.path.join(noitu_dir, "cdn_url.txt")
if os.path.exists(noitu_cdn_file):
    with open(noitu_cdn_file, "r", encoding="utf-8") as f:
        noitu_cdn = f.read().strip()
    if noitu_cdn:
        if not noitu_cdn.endswith("/"):
            noitu_cdn += "/"
        noitu_js = noitu_js.replace("DICT_BASE_URLS: [", "DICT_BASE_URLS: [\n        '" + noitu_cdn + "',", 1)
else:
    print("⚠️ Nối Từ: chưa có GameNoiTu/cdn_url.txt → trong Cổng Game chỉ dùng từ điển rút gọn.")

with open(os.path.join(noitu_dir, "index.html"), "r", encoding="utf-8") as f:
    noitu_html_raw = f.read()

noitu_body_m = re.search(r"<body[^>]*>(.*?)</body>", noitu_html_raw, re.DOTALL)
noitu_body = noitu_body_m.group(1).strip() if noitu_body_m else ""
noitu_body = re.sub(r'<script\s+src=[\'"].*?[\'"]\s*></script>', '', noitu_body).strip()
noitu_full_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="crossorigin"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;display=swap" rel="stylesheet"/>
  <script src="https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js"></script>
  <style>{noitu_css}</style>
</head>
<body>
{noitu_body}
<script>{noitu_js}</script>
</body>
</html>"""

# --- GAME 7: Chém Trái Cây Vui ---
fruit_dir = os.path.join(root_dir, "GameChemTraiCay")
fruit_css = ""
for cf in ["style.css", "responsive.css"]:
    with open(os.path.join(fruit_dir, "css", cf), "r", encoding="utf-8") as f:
        fruit_css += f.read() + "\n"

fruit_js = ""
for jf in ["audio.js", "ads.js", "game.js"]:
    with open(os.path.join(fruit_dir, "js", jf), "r", encoding="utf-8") as f:
        fruit_js += f"\n/* {jf} */\n" + f.read()

with open(os.path.join(fruit_dir, "index.html"), "r", encoding="utf-8") as f:
    fruit_html_raw = f.read()

fruit_body_m = re.search(r"<body[^>]*>(.*?)</body>", fruit_html_raw, re.DOTALL)
fruit_body = fruit_body_m.group(1).strip() if fruit_body_m else ""
fruit_body = re.sub(r'<script\s+src=[\'"].*?[\'"]\s*></script>', '', fruit_body).strip()
fruit_full_html = f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="crossorigin"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;display=swap" rel="stylesheet"/>
  <style>{fruit_css}</style>
</head>
<body>
{fruit_body}
<script>{fruit_js}</script>
</body>
</html>"""

# Đóng gói mã nguồn từng game con dạng Base64 chia nhỏ từng dòng (120 ký tự)
# Giúp loại bỏ hoàn toàn nguy cơ bị ngắt dòng, lỗi cú pháp chuỗi JSON hoặc xung đột ký tự đặc biệt XML của Blogger
ghepthe_chunks = json.dumps(to_b64_chunks(ghepthe_full_html), indent=2)
tienganh_chunks = json.dumps(to_b64_chunks(tienganh_full_html), indent=2)
caro_chunks = json.dumps(to_b64_chunks(caro_full_html), indent=2)
hoctoan_chunks = json.dumps(to_b64_chunks(hoctoan_full_html), indent=2)
ran_chunks = json.dumps(to_b64_chunks(ran_full_html), indent=2)
# BẮT BUỘC True: template Blogger áp cho MỌI đường dẫn (kể cả /p/...), nên mở game bằng iframe.src
# tới trang riêng sẽ khiến Cổng tự lồng chính nó vô hạn. Game phải được nhúng sẵn (srcdoc).
INLINE_NOITU = True
noitu_chunks = json.dumps(to_b64_chunks(noitu_full_html), indent=2) if INLINE_NOITU else "[]"
fruit_chunks = json.dumps(to_b64_chunks(fruit_full_html), indent=2)

inlined_js_block = f"""
function _decodeGame(chunks) {{
    const b64 = chunks.join("");
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
}}

const _INLINED_GAMES_B64 = {{
    "ghepthe": {ghepthe_chunks},
    "tienganh1v1": {tienganh_chunks},
    "caro1v1": {caro_chunks},
    "hoctoan": {hoctoan_chunks},
    "ransanmoi": {ran_chunks},
    "noitu": {noitu_chunks},
    "chemtraicay": {fruit_chunks}
}};

window.PORTAL_INLINED_GAMES = {{
    get ghepthe() {{
        if (!this._ghepthe) this._ghepthe = _decodeGame(_INLINED_GAMES_B64.ghepthe);
        return this._ghepthe;
    }},
    get tienganh1v1() {{
        if (!this._tienganh1v1) this._tienganh1v1 = _decodeGame(_INLINED_GAMES_B64.tienganh1v1);
        return this._tienganh1v1;
    }},
    get caro1v1() {{
        if (!this._caro1v1) this._caro1v1 = _decodeGame(_INLINED_GAMES_B64.caro1v1);
        return this._caro1v1;
    }},
    get hoctoan() {{
        if (!this._hoctoan) this._hoctoan = _decodeGame(_INLINED_GAMES_B64.hoctoan);
        return this._hoctoan;
    }},
    get ransanmoi() {{
        if (!this._ransanmoi) this._ransanmoi = _decodeGame(_INLINED_GAMES_B64.ransanmoi);
        return this._ransanmoi;
    }},
    get noitu() {{
        if (!this._noitu) this._noitu = _decodeGame(_INLINED_GAMES_B64.noitu);
        return this._noitu;
    }},
    get chemtraicay() {{
        if (!this._chemtraicay) this._chemtraicay = _decodeGame(_INLINED_GAMES_B64.chemtraicay);
        return this._chemtraicay;
    }}
}};
"""

# 4. Đọc index.html của Portal và bóc tách toàn bộ nội dung trong body
with open(os.path.join(base_dir, "index.html"), "r", encoding="utf-8") as f:
    portal_html = f.read()

body_match = re.search(r"<body[^>]*>(.*?)</body>", portal_html, re.DOTALL)
if body_match:
    portal_body = body_match.group(1).strip()
    # Loại bỏ các thẻ script nạp js ngoài ở cuối body vì đã inlined vào combined_portal_js
    portal_body = re.sub(r'<script\s+src=[\'"]js/.*?[\'"]\s*></script>', '', portal_body).strip()
else:
    raise Exception("Không tìm thấy body trong GamePortal/index.html")

# Chuẩn hóa XML cho Blogger
portal_body = portal_body.replace("&times;", "×")
portal_body = portal_body.replace("&copy;", "©")
portal_body = re.sub(r"&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)", "&amp;", portal_body)
portal_body = re.sub(r"\bdisabled\b(?!\s*=)", 'disabled="disabled"', portal_body)
portal_body = re.sub(r'<(input|img|br|hr)([^>]*?)(?<!/)>', r'<\1\2 />', portal_body)

combined_portal_js = f"""
{inlined_js_block}

{js_games_data}

{js_portal}
"""
# Đảm bảo không có chuỗi ]]> nào làm đóng sớm khối CDATA của Blogger
combined_portal_js = combined_portal_js.replace("]]>", "]\\]>")

# Cấu hình ảnh bìa chính thức của MiniGame Hub và 7 banner theo từng màn khi chia sẻ lên Facebook, Zalo
DEFAULT_BANNER = "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgxFRrV9eq5dO3JxNZ0iYLeJICjCFoaMyDAF3Br3xExZRAYb0Y5s0anUimqpMuse-RuRPkWJR2D6ylKEVXgSw2KcYPIUNGxytCvU_DmqITyTg-YgdVtcaKB_CXjhY0U4VTqhAf8m48E-BYTzGQoPHtteFqdHg-m_7YgojVUUa6rJUCXkRe26pDQSjhkdR4/s1376/banner_facebook.jpg"

BANNER_URLS = {
    1: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiozPin2-gT6qttrUY4xcq_9Qr92M08CvJ3gbkqvI7d0UUwAV3zMiFHThwGgA-bpLYE6MwCcgVIMPbjGnUfnwoFKq3EBBwD7RpsQLanlThy3D4VD9vu2IYl4dVBxt9wwzmZvzAzrOyFlfpj8MsPDH2QkwKp7UYl7Qe-dNyKYB9vhn34gO16P3L8ENFJRhI/s1376/level1.jpg",
    2: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiGaOmtgNLadhmi9k9jakuxVN5LjSrAjrPUgdnMNyqQAzbOFgmpJgu-kpLoq9blZZ3uJG30Dq_bWzcQgFYexCvg5708NozdjSxjLVpukWGiZnp3Rcm49e9Dj9muhIc7zcbA8XBWF8Q0Bhv12Z79FS4K1Hb4mFsrYJsyEC_gmJ4-oA8CVRViSPEqBA-FSjk/s1376/level2.jpg",
    3: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhmj04s0p5EgkVIJhMLNIsSOoW8Ruk4nWSQQo4GltscTpVU_fE2HoLWBlQynEYaQP1KCHCpRZIJiOtR8dNbkRPCP-JBorO4Rjn1j8GFsS6qaQ_PpzsUmly_rfX_-LiKLoec8wrXe2xGkEDUzWTnFAyktyQaOS6J4HWqKi_uRQk4evqSkOYASaRk8QbHv8Y/s1376/level3.jpg",
    4: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjSh43hu3qgXgAjJkO_FVuowP9_p5QBVAx2BHjUSYXCpZgriMxDY2ua48dYWq4CdJHiK43hojlg26eXjMUlFWlB6dpTLYZjlBZ4B94WrzVch0d-H3xBwu82UvIJA-1euitFj7RAwTVddgjYCCn-FcDbidhIXMYDiZ1DwutHubhniZ6tRh49gKZ7CC4X6Pc/s1376/level4.jpg",
    5: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEibfwuZltplkrDR1HRDrnp1DUk2FuCh_Woaq8WdA-bqMpXkgrLGcWFaxdv1Au9oz1Bw2walAXQEwJUjno_KeaUd1t28oA02Tb7FKE9RMYgthdZKP05gEpTxMo6kUnRw_tvF13LQOuygN1LltRxLiqTsKceQKXiZDd6R9nfK64WjnAwc9a2c_LkC-i8XJYw/s1376/level5.jpg",
    6: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhcm8v5PmB7SzWGlMcJ6z-Y538SE3nd9RajiLoPurw70tI-fBYVSiJ47eFLBuWVYUYyNGwXyJ8CE2yWSFwH2jkufCjx1eUyn5q_B9tb_VUbq8vCQTSNG5Yj-Gx4q0VBvXPVc96gpqD6HQPKsdKTyWNRi94f-EvFV1CVMrHaLmimIOgGJQ1UsJQUwJxH13s/s1376/level6.jpg",
    7: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhrGfPEGMnETTyZhchaoBOsXs5rnGsSBHvXQkIqI-0tTy0u3spTR7OuSfr2cZI6Vut0PWmYMVtIOaZGac9qgBHC5_MMXaCgyOWP9WJmQbpOsdwvI_CIXneOq5wGQltaf1JkM3XXgjtcnWnpKNZYRZSlqL6lKj7qhGnRLdtXhfc0FDNhoPte1q4v1Jr-2T0/s1200/level7.jpg",
}

# Đọc Favicon Base64 (PNG 64x64 và SVG Vector)
favicon_png_b64 = ""
favicon_b64_path = os.path.join(base_dir, "assets", "favicon_b64.txt")
if os.path.exists(favicon_b64_path):
    with open(favicon_b64_path, "r", encoding="utf-8") as f:
        favicon_png_b64 = f.read().strip()

favicon_svg_b64 = ""
svg_path = os.path.join(base_dir, "assets", "logo.svg")
if os.path.exists(svg_path):
    with open(svg_path, "rb") as f:
        favicon_svg_b64 = base64.b64encode(f.read()).decode("ascii")

# 5. Xuất Blogger Template XML
blogger_portal_xml = f"""<?xml version="1.0" encoding="UTF-8" ?>
<!DOCTYPE html>
<html b:css="false" b:defaultmessages="false" b:layoutsVersion="3" b:responsive="true" b:templateVersion="1.3.0" expr:dir="data:blog.languageDirection" xmlns="http://www.w3.org/1999/xhtml" xmlns:b="http://www.google.com/2005/gml/b" xmlns:data="http://www.google.com/2005/gml/data" xmlns:expr="http://www.google.com/2005/gml/expr">
<head>
  <meta charset="UTF-8"/>
  <meta content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" name="viewport"/>
  <meta name="google-adsense-account" content="ca-pub-7959926217130088"/>
  <meta name="theme-color" content="#4F46E5"/>
  <meta name="mobile-web-app-capable" content="yes"/>
  <meta name="apple-mobile-web-app-capable" content="yes"/>
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"/>
  <meta name="apple-mobile-web-app-title" content="MiniGame Hub"/>
  <link rel="manifest" href='data:application/manifest+json,{{"name":"MiniGame Hub","short_name":"MiniGame Hub","display":"standalone","theme_color":"#4F46E5","background_color":"#F8FAFC"}}'/>
  <title><data:blog.pageTitle/></title>
  <b:include data="blog" name="all-head-content"/>
  <script async="async" crossorigin="anonymous" src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7959926217130088"></script>

  <!-- Biểu tượng Tab Trình Duyệt (Favicon & Touch Icon độc quyền MiniGame Hub) -->
  <link rel="icon" type="image/png" href="data:image/png;base64,{favicon_png_b64}"/>
  <link rel="shortcut icon" href="data:image/png;base64,{favicon_png_b64}"/>
  <link rel="apple-touch-icon" href="data:image/png;base64,{favicon_png_b64}"/>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,{favicon_svg_b64}"/>

  <!-- OpenGraph Meta Tags: Động theo từng cấp độ Màn 1 -> Màn 7 khi chia sẻ lên Facebook, Zalo -->
  <meta property="og:type" content="website"/>
  <meta property="og:site_name" content="MiniGame Hub"/>
  <b:if cond='data:view.url contains "man-1" or data:view.url contains "level=1"'>
    <meta property="og:title" content="Siêu Ghép Thẻ 🌱 Màn 1: Tập Sự - Dễ thế này bạn có qua được không?"/>
    <meta property="og:description" content="Tôi vừa hoàn thành Màn 1 cực mượt! Thách bạn vào đọ điểm xem ai nhanh hơn nhé! 🎮"/>
    <meta property="og:image" content="{BANNER_URLS[1]}"/>
  <b:elseif cond='data:view.url contains "man-2" or data:view.url contains "level=2"'/>
    <meta property="og:title" content="Siêu Ghép Thẻ 🌿 Màn 2: Học Việc - Căng não hơn rồi đấy!"/>
    <meta property="og:description" content="Đã vượt Màn 2! Bắt đầu khó nhằn hơn nhiều. Bạn có dám thử sức không? 🎮"/>
    <meta property="og:image" content="{BANNER_URLS[2]}"/>
  <b:elseif cond='data:view.url contains "man-3" or data:view.url contains "level=3"'/>
    <meta property="og:title" content="Siêu Ghép Thẻ ⭐ Màn 3: Có Kinh Nghiệm - Top 50% người chơi!"/>
    <meta property="og:description" content="Màn 3 3 tầng thẻ hiểm hóc mà tôi vẫn vượt qua! Bạn có theo kịp tôi không? ⭐"/>
    <meta property="og:image" content="{BANNER_URLS[3]}"/>
  <b:elseif cond='data:view.url contains "man-4" or data:view.url contains "level=4"'/>
    <meta property="og:title" content="Siêu Ghép Thẻ 🌟 Màn 4: Thách Thức - 80% người chơi BỎ CUỘC!"/>
    <meta property="og:description" content="Chỉ 20% người vượt qua Màn 4! Bạn có đủ trình độ để giải bàn cờ hiểm này không? 🎮"/>
    <meta property="og:image" content="{BANNER_URLS[4]}"/>
  <b:elseif cond='data:view.url contains "man-5" or data:view.url contains "level=5"'/>
    <meta property="og:title" content="Siêu Ghép Thẻ 💎 Màn 5: Chuyên Gia - TOP 10% Cao Thủ!"/>
    <meta property="og:description" content="Đẳng cấp hiếm có! Tôi đã vào TOP 10% cao thủ Siêu Ghép Thẻ! Bạn có làm được không? 💎"/>
    <meta property="og:image" content="{BANNER_URLS[5]}"/>
  <b:elseif cond='data:view.url contains "man-6" or data:view.url contains "level=6"'/>
    <meta property="og:title" content="Siêu Ghép Thẻ 🔥 Màn 6: Siêu Cấp - ĐỊA NGỤC CHỈ 5% QUA ĐƯỢC!"/>
    <meta property="og:description" content="Màn chơi cực kỳ hiểm hóc! Chỉ 5% người gan dạ vượt qua. Vào giải cứu bàn này giùm tôi! 🔥"/>
    <meta property="og:image" content="{BANNER_URLS[6]}"/>
  <b:elseif cond='data:view.url contains "man-7" or data:view.url contains "level=7"'/>
    <meta property="og:title" content="Siêu Ghép Thẻ 👑 Màn 7: HUYỀN THOẠI - 0.1% KHÔNG THỂ CHINH PHỤC!"/>
    <meta property="og:description" content="🏆 TÔI ĐÃ PHÁ ĐẢO MÀN 7 HUYỀN THOẠI! Tỉ lệ thắng chỉ 0.1%. Bạn có tin không??? 👑"/>
    <meta property="og:image" content="{BANNER_URLS[7]}"/>
  <b:elseif cond='data:view.url contains "tienganh" or data:view.url contains "tienganh1v1"'/>
    <meta property="og:title" content="Đấu Trường Từ Vựng Tiếng Anh 1v1 - MiniGame Hub"/>
    <meta property="og:description" content="Vừa chơi vừa học từ vựng tiếng Anh với phát âm bản xứ sinh động! Thách đấu 1v1 ngay! 🎈"/>
    <meta property="og:image" content="{DEFAULT_BANNER}"/>
  <b:elseif cond='data:view.url contains "caro" or data:view.url contains "caro1v1"'/>
    <meta property="og:title" content="Cờ Caro Vui 1v1 Online - MiniGame Hub"/>
    <meta property="og:description" content="Thách đấu Cờ Caro 5-liên-tiếp cùng bạn bè và Bot AI thông minh! Chơi ngay miễn phí! ❌⭕"/>
    <meta property="og:image" content="{DEFAULT_BANNER}"/>
  <b:elseif cond='data:view.url contains "noi-tu" or data:view.url contains "noitu"'/>
    <meta property="og:title" content="Nối Từ Vui - Game Nối Từ Tiếng Việt Online - MiniGame Hub"/>
    <meta property="og:description" content="Nối tiếng cuối thành tiếng đầu, giữ 3 mạng đến cùng! Đấu Bot AI hoặc thách đấu bạn bè qua link! 🔗📝"/>
    <meta property="og:image" content="{DEFAULT_BANNER}"/>
  <b:elseif cond='data:view.url contains "chem-trai-cay" or data:view.url contains "chemtraicay"'/>
    <meta property="og:title" content="Chém Trái Cây Vui - Game Vuốt Chém Hoa Quả Online - MiniGame Hub"/>
    <meta property="og:description" content="Vuốt để chém trái cây, né bom, ăn combo liên hoàn! Chơi ngay trên điện thoại và máy tính! 🍉🗡️"/>
    <meta property="og:image" content="{DEFAULT_BANNER}"/>
  <b:elseif cond='data:view.url contains "ran" or data:view.url contains "ransanmoi"'/>
    <meta property="og:title" content="Rắn Săn Mồi 1v1 Online - MiniGame Hub"/>
    <meta property="og:description" content="Đấu trường Rắn Săn Mồi 2 người chơi! Tạo phòng mời bạn qua link hoặc đấu Bot AI 3 cấp độ! 🐍🍬"/>
    <meta property="og:image" content="{DEFAULT_BANNER}"/>
  <b:else/>
    <meta property="og:title" content="MiniGame Hub - Cổng Game Trực Tuyến Đa Năng"/>
    <meta property="og:description" content="Cổng trò chơi trực tuyến miễn phí: Ghép thẻ giải đố 7 cấp độ, Đấu trường tiếng Anh 1v1... Chơi ngay không cần cài đặt! 🎮"/>
    <meta property="og:image" content="{DEFAULT_BANNER}"/>
  </b:if>
  <meta property="og:image:width" content="1200"/>
  <meta property="og:image:height" content="630"/>
  <meta name="twitter:card" content="summary_large_image"/>

  <link href="https://fonts.googleapis.com" rel="preconnect"/>
  <link crossorigin="crossorigin" href="https://fonts.gstatic.com" rel="preconnect"/>
  <link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;family=Quicksand:wght@600;700&amp;display=swap" rel="stylesheet"/>

  <b:skin><![CDATA[
{portal_css}
  ]]></b:skin>
</head>
<body>
  <b:section id="main-portal" showaddelement="false"/>
{portal_body}

  <script type="text/javascript">
  //<![CDATA[
{combined_portal_js}
  //]]>
  </script>
</body>
</html>
"""

output_path = os.path.join(base_dir, "blogger_portal_template.xml")
with open(output_path, "w", encoding="utf-8") as f:
    f.write(blogger_portal_xml)

print(f"🎉 ĐÃ ĐÓNG GÓI THÀNH CÔNG CỔNG GAME TỔNG HỢP BLOGGER TẠI:\n{output_path}")
