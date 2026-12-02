"""
build_dict.py - Lọc Viet74K thành các shard từ điển cho game Nối Từ.

Đầu vào : data_raw/Viet74K.txt  (nguồn: Hồ Ngọc Đức, GPL - xem data_raw/LICENSE_wordlist.txt)
Đầu ra  : data/words_<chữ cái>.txt   mỗi dòng 1 từ, chia theo chữ cái đầu của tiếng đầu
          data/manifest.json         số lượng từ từng shard + phiên bản
          js/dict-fallback.js        bộ từ rút gọn nhúng sẵn (dùng khi không tải được shard) + danh sách từ khởi đầu

Chạy: python tools/build_dict.py
"""
import collections
import json
import os
import re
import sys
import unicodedata

sys.stdout.reconfigure(encoding="utf-8")

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(BASE, "data_raw", "Viet74K.txt")
OUT_DIR = os.path.join(BASE, "data")
OUT_JS = os.path.join(BASE, "js", "dict-fallback.js")

VERSION = "1.0"
MIN_SYL, MAX_SYL = 2, 4
TOP_SYLLABLES = 90  # chỉ giữ từ ghép từ các tiếng thông dụng nhất cho bộ rút gọn

VOWELS = "aàáảãạăằắẳẵặâầấẩẫậeèéẻẽẹêềếểễệiìíỉĩịoòóỏõọôồốổỗộơờớởỡợuùúủũụưừứửữựyỳýỷỹỵ"
SYLLABLE_RE = re.compile(
    r"^(ngh|ng|nh|ch|gh|gi|kh|ph|qu|th|tr|[bcdđghklmnpqrstvx])?[" + VOWELS + r"]+(ch|ng|nh|c|m|n|p|t)?$"
)
STOP_FINALS = ("c", "ch", "p", "t")

# Từ thô tục không phù hợp web game gia đình / AdSense: loại cả từ chứa tiếng này.
BLOCK_SYLLABLES = {"đụ", "địt", "lồn", "cặc", "buồi", "đéo", "đĩ", "điếm", "cứt", "đái", "dâm", "chó đẻ"}


def strip_tone(s):
    """Bỏ dấu thanh (huyền sắc hỏi ngã nặng), giữ nguyên dấu mũ/móc/trăng và chữ đ."""
    d = unicodedata.normalize("NFD", s)
    d = "".join(ch for ch in d if ch not in "\u0300\u0301\u0303\u0309\u0323")
    return unicodedata.normalize("NFC", d)


def base_letter(s):
    """Chữ cái ASCII gốc của tiếng (bỏ mọi dấu, đ -> d)."""
    d = unicodedata.normalize("NFD", s.replace("đ", "d"))
    d = "".join(ch for ch in d if unicodedata.category(ch) != "Mn")
    return d[0]


def has_tone_sac_nang(s):
    d = unicodedata.normalize("NFD", s)
    return "\u0301" in d or "\u0323" in d


def valid_syllable(syl):
    m = SYLLABLE_RE.match(syl)
    if not m:
        return False
    final = m.group(2)
    # Âm tiết kết thúc c/ch/p/t chỉ mang thanh sắc hoặc nặng.
    # (Thanh ngang không hợp lệ; tránh nhận nhầm từ mượn như "neon", "gamma".)
    if final in STOP_FINALS and not has_tone_sac_nang(syl):
        return False
    return True


def main():
    raw = open(RAW, encoding="utf-8").read().splitlines()
    words = set()
    dropped = collections.Counter()
    for line in raw:
        w = unicodedata.normalize("NFC", line.strip())
        if not w:
            continue
        if w != w.lower():
            dropped["viết hoa/tên riêng"] += 1
            continue
        if any(ch in w for ch in "-.,0123456789()'\"/"):
            dropped["ký tự lạ"] += 1
            continue
        syls = w.split()
        if not (MIN_SYL <= len(syls) <= MAX_SYL):
            dropped["số tiếng"] += 1
            continue
        if not all(valid_syllable(s) for s in syls):
            dropped["tiếng không hợp lệ"] += 1
            continue
        if any(s in BLOCK_SYLLABLES for s in syls) or w in BLOCK_SYLLABLES:
            dropped["thô tục"] += 1
            continue
        words.add(w)

    words = sorted(words)
    print(f"Giữ lại {len(words)} từ. Loại bỏ: {dict(dropped)}")

    # --- Chia shard theo chữ cái gốc của tiếng đầu
    shards = collections.defaultdict(list)
    for w in words:
        shards[base_letter(w.split()[0])].append(w)

    os.makedirs(OUT_DIR, exist_ok=True)
    for f in os.listdir(OUT_DIR):
        if f.startswith("words_") and f.endswith(".txt"):
            os.remove(os.path.join(OUT_DIR, f))
    manifest = {"version": VERSION, "total": len(words), "shards": {}}
    for letter, lst in sorted(shards.items()):
        path = os.path.join(OUT_DIR, f"words_{letter}.txt")
        with open(path, "w", encoding="utf-8", newline="\n") as fh:
            fh.write("\n".join(lst))
        manifest["shards"][letter] = len(lst)
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)
    total_bytes = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR) if f.endswith(".txt"))
    print(f"Shard: {len(shards)} file, tổng {total_bytes/1024:.0f} KB")

    # --- Thống kê ngõ cụt (nối bỏ dấu thanh)
    w2 = [w for w in words if len(w.split()) == 2]
    out_deg = collections.Counter(strip_tone(w.split()[0]) for w in words)
    dead = [w for w in words if out_deg.get(strip_tone(w.split()[-1]), 0) == 0]
    print(f"Từ 2 tiếng: {len(w2)}; từ kết thúc ngõ cụt: {len(dead)} ({len(dead)/len(words):.1%})")

    # --- Bộ từ rút gọn nhúng sẵn: từ 2 tiếng với 2 tiếng đều phổ biến
    syl_freq = collections.Counter()
    for w in words:
        for s in w.split():
            syl_freq[strip_tone(s)] += 1
    top = {s for s, _ in syl_freq.most_common(TOP_SYLLABLES)}
    cand = [w for w in w2 if all(strip_tone(s) in top for s in w.split())]
    # Cắt tỉa ngõ cụt cho đến khi mọi từ đều còn ít nhất 3 từ nối tiếp
    changed = True
    while changed:
        changed = False
        deg = collections.Counter(strip_tone(w.split()[0]) for w in cand)
        keep = [w for w in cand if deg.get(strip_tone(w.split()[1]), 0) >= 3]
        if len(keep) != len(cand):
            cand, changed = keep, True
    # Từ khởi đầu: đuôi nối được nhiều từ nhất, ưu tiên từ dễ đoán
    start = [w for w in cand if out_deg.get(strip_tone(w.split()[1]), 0) >= 25]
    print(f"Từ rút gọn nhúng sẵn: {len(cand)}; từ khởi đầu: {len(start)}")

    js = (
        "/* Tự sinh bởi tools/build_dict.py - đừng sửa tay.\n"
        " * Từ điển rút gọn dùng khi chưa tải được shard đầy đủ.\n"
        " * Nguồn dữ liệu: Viet74K (Hồ Ngọc Đức), giấy phép GNU GPL. */\n"
        "const DICT_FALLBACK_WORDS = " + json.dumps("\n".join(cand), ensure_ascii=False) + ".split('\\n');\n"
        "const DICT_START_WORDS = " + json.dumps(start, ensure_ascii=False) + ";\n"
        "const DICT_VERSION = " + json.dumps(VERSION) + ";\n"
    )
    with open(OUT_JS, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(js)
    print(f"dict-fallback.js: {os.path.getsize(OUT_JS)/1024:.0f} KB")
    print("Ví dụ từ khởi đầu:", start[:15])


if __name__ == "__main__":
    main()
