import unicodedata, re, collections, sys
sys.stdout.reconfigure(encoding='utf-8')
raw = open('data_raw/Viet74K.txt', encoding='utf-8').read().splitlines()
def strip_tone(s):
    s = unicodedata.normalize('NFD', s)
    out = []
    for ch in s:
        if ch in '̣̀́̃̉': continue  # huyền sắc ngã hỏi nặng
        out.append(ch)
    return unicodedata.normalize('NFC', ''.join(out)).replace('đ','đ')
ok = re.compile(r"^[a-zàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ ]+$")
words = set()
for l in raw:
    w = unicodedata.normalize('NFC', l.strip())
    if not w or w != w.lower() or not ok.match(w): continue
    words.add(w)
cnt = collections.Counter(len(w.split()) for w in words)
print('lower valid', len(words), dict(sorted(cnt.items())))
w2 = [w for w in words if len(w.split())==2]
first = collections.Counter(strip_tone(w.split()[0]) for w in w2)
last = collections.Counter(strip_tone(w.split()[1]) for w in w2)
ends = set(last)
dead = [e for e in ends if e not in first]
print('2-tiếng', len(w2), 'tiếng cuối khác nhau', len(ends), 'ngõ cụt', len(dead))
tot_dead_words = sum(1 for w in w2 if strip_tone(w.split()[1]) not in first)
print('từ kết thúc ngõ cụt', tot_dead_words, f'{tot_dead_words/len(w2):.1%}')
# nối chính xác dấu
first_x = collections.Counter(w.split()[0] for w in w2)
dead_x = sum(1 for w in w2 if w.split()[1] not in first_x)
print('ngõ cụt khi khớp dấu', dead_x, f'{dead_x/len(w2):.1%}')
print('ví dụ ngõ cụt', dead[:25])
deg = collections.Counter(first)
print('top đầu', first.most_common(10))
print(len(set(w for w in words if len(w.split())==1)), 'từ đơn')
