/**
 * dictionary.js – Từ điển tiếng Việt & luật nối từ.
 *
 * Quy ước:
 *  - "Tiếng" = âm thiết (một chữ cách nhau bởi dấu cách). Một từ gồm 2–4 tiếng.
 *  - Nối từ: tiếng CUỐI của từ trước = tiếng ĐẦU của từ sau.
 *      mode 'easy' : bỏ qua dấu thanh (sắc/huyền/hỏi/ngã/nặng), vẫn phân biệt â/ă/ê/ô/ơ/ư/đ.
 *      mode 'hard' : khớp chính xác cả dấu thanh.
 *  - Mọi chuỗi đều được chuẩn hóa NFC (tránh lỗi "ắ" mã hóa 2 kiểu Unicode).
 *
 * Sau khi Dict.ready === true mọi hàm tra cứu đều chạy đồng bộ.
 */
const Dict = {
    LETTERS: 'abcdeghiklmnopqrstuvxy'.split(''),
    ready: false,
    usingFallback: false,
    failedLetters: [],

    set: new Set(),          // toàn bộ từ hợp lệ
    exact: new Map(),        // tiếng đầu (nguyên dấu)  -> [từ]
    loose: new Map(),        // tiếng đầu (bỏ dấu thanh) -> [từ]
    keyMap: new Map(),       // từ bỏ hết dấu -> [từ có dấu]
    _popular: null,
    level: 'full',           // 'full' = toàn bộ từ điển | 'common' = chỉ từ thông dụng

    // ───────── Chuẩn hóa chuỗi ─────────
    norm(s) {
        return String(s || '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
    },
    stripTone(s) {
        return s.normalize('NFD').replace(/[̣̀́̃̉]/g, '').normalize('NFC');
    },
    stripAll(s) {
        return s.replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '');
    },
    baseLetter(syl) {
        return this.stripAll(syl).charAt(0);
    },
    syllables(w) { return w.split(' '); },
    firstSyl(w) { return w.split(' ')[0]; },
    lastSyl(w) { const p = w.split(' '); return p[p.length - 1]; },

    matches(prevLast, nextFirst, mode) {
        return mode === 'hard'
            ? prevLast === nextFirst
            : this.stripTone(prevLast) === this.stripTone(nextFirst);
    },

    // ───────── Nạp dữ liệu ─────────
    _addWords(list, pre) {
        for (let i = 0; i < list.length; i++) {
            const w = list[i];
            if (!w || this.set.has(w)) continue;
            this.set.add(w);
            const first = this.firstSyl(w);
            const tone = pre ? pre.tones[i] : this.stripTone(first);
            if (!this.exact.has(first)) this.exact.set(first, []);
            this.exact.get(first).push(w);
            if (!this.loose.has(tone)) this.loose.set(tone, []);
            this.loose.get(tone).push(w);
            const key = pre ? pre.keys[i] : this.stripAll(w);
            if (!this.keyMap.has(key)) this.keyMap.set(key, []);
            this.keyMap.get(key).push(w);
        }
    },

    /** Phân tích một shard trong Web Worker; trả null nếu không dùng được Worker (khi đó xử lý ngay trên luồng chính). */
    _parseInWorker(text) {
        if (this._workerBroken || typeof Worker === 'undefined') return Promise.resolve(null);
        try {
            if (!this._worker) {
                this._worker = new Worker('js/dict-worker.js');
                this._wpending = new Map();
                this._wid = 0;
                this._worker.onmessage = (e) => {
                    const r = this._wpending.get(e.data.id);
                    if (r) { this._wpending.delete(e.data.id); r(e.data); }
                };
                this._worker.onerror = () => {
                    this._workerBroken = true;
                    this._wpending.forEach((r) => r(null));
                    this._wpending.clear();
                    try { this._worker.terminate(); } catch (e) {}
                    this._worker = null;
                };
            }
            const id = ++this._wid;
            return new Promise((resolve) => {
                this._wpending.set(id, resolve);
                try { this._worker.postMessage({ id, text }); } catch (e) { this._wpending.delete(id); resolve(null); }
            });
        } catch (e) { this._workerBroken = true; return Promise.resolve(null); }
    },

    async _fetchText(url) {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), NOITU_CONFIG.FETCH_TIMEOUT_MS) : null;
        try {
            const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
            if (!res.ok) throw new Error('HTTP ' + res.status);
            return await res.text();
        } finally {
            if (timer) clearTimeout(timer);
        }
    },

    /**
     * Nạp các shard CHƯA nạp được (gọi lại để "Thử lại"). onProgress(đã_xong, tổng).
     * Trả về true khi đủ mọi shard; nếu thiếu thì failedLetters liệt kê chữ lỗi
     * và KHÔNG tự dùng từ điển rút gọn (gọi applyFallback() khi người chơi đồng ý).
     */
    async loadAll(onProgress) {
        if (!this.loaded) this.loaded = new Set();
        const total = this.LETTERS.length;
        let done = this.loaded.size;
        const todo = this.LETTERS.filter((l) => !this.loaded.has(l));
        this.failedLetters = [];
        const bases = NOITU_CONFIG.DICT_BASE_URLS.slice();
        const okCount = bases.map(() => 0);
        const failCount = bases.map(() => 0);

        const loadLetter = async (letter) => {
            for (let i = 0; i < bases.length; i++) {
                // Nguồn đã lỗi nhiều lần mà chưa từng thành công → bỏ qua, đỡ chờ timeout
                if (failCount[i] >= 3 && okCount[i] === 0) continue;
                try {
                    const text = await this._fetchText(`${bases[i]}words_${letter}.txt`);
                    // Ưu tiên Web Worker (không chặn giao diện); lỗi Worker → xử lý trên luồng chính như cũ
                    const w = await this._parseInWorker(text);
                    if (w && w.list) { okCount[i]++; return { list: w.list, pre: { tones: w.tones, keys: w.keys } }; }
                    if (w && w.bad) throw new Error('bad shard');
                    const lines = text.normalize('NFC').split('\n').map((s) => s.trim()).filter(Boolean);
                    // Chống "soft 404" (máy chủ trả trang HTML với mã 200): chỉ nhận dòng toàn chữ cái & dấu cách
                    const list = lines.filter((s) => /^[\p{L} ]+$/u.test(s));
                    if (list.length < 5 || list.length < lines.length * 0.95) throw new Error('bad shard');
                    okCount[i]++;
                    return { list };
                } catch (e) {
                    failCount[i]++;
                }
            }
            return null;
        };

        await Promise.all(todo.map(async (letter) => {
            const res = await loadLetter(letter);
            if (res) {
                this._addWords(res.list, res.pre);
                this.loaded.add(letter);
            } else {
                this.failedLetters.push(letter);
            }
            done++;
            if (onProgress) onProgress(done, total);
        }));

        this.usingFallback = false;
        this.ready = this.failedLetters.length === 0 && this.set.size > 0;
        return this.ready;
    },

    /** Người chơi đồng ý dùng bản rút gọn cho các chữ nạp lỗi. Trả về true nếu dùng được. */
    applyFallback() {
        if (typeof DICT_FALLBACK_WORDS === 'undefined') return false;
        for (const letter of this.failedLetters) {
            this._addWords(DICT_FALLBACK_WORDS.filter((w) => this.baseLetter(w) === letter));
        }
        this.usingFallback = this.failedLetters.length > 0;
        this.ready = this.set.size > 0;
        return this.ready;
    },

    // ───────── Tra cứu ─────────
    isPopular(word) {
        if (!this._popular) this._popular = new Set(typeof DICT_FALLBACK_WORDS !== 'undefined' ? DICT_FALLBACK_WORDS : []);
        return this._popular.has(word);
    },

    /** Các từ chưa dùng có thể nối sau tiếng `syl`. */
    continuations(syl, mode, used) {
        const list = mode === 'hard'
            ? this.exact.get(syl)
            : this.loose.get(this.stripTone(syl));
        if (!list) return [];
        const common = this.level === 'common';
        if (!used && !common) return list;
        return list.filter((w) => (!used || !used.has(w)) && (!common || this.isPopular(w)));
    },

    /**
     * Kiểm tra chữ người chơi gõ.
     * Trả về { ok:true, word } hoặc { ok:false, reason, word? }
     *   reason: empty | short | long | notfound | nochain | used | deadend
     * Chấp nhận gõ không dấu ("hoc sinh" → "học sinh").
     * Nếu chỉ gõ 1 tiếng thì tự ghép sau tiếng cần nối.
     */
    resolve(raw, requiredSyl, mode, used) {
        const text = this.norm(raw);
        if (!text) return { ok: false, reason: 'empty' };

        if (text.length > 24) return { ok: false, reason: 'long' };

        const attempt = (t) => {
            const syls = t.split(' ');
            if (syls.length < 2) return { ok: false, reason: 'short' };
            if (syls.length > 4) return { ok: false, reason: 'long' };
            const cands = this.keyMap.get(this.stripAll(t)) || [];
            if (!cands.length) return { ok: false, reason: 'notfound', word: t };
            // Chế độ Khó: nếu người chơi đã gõ dấu thanh ở tiếng đầu thì phải ĐÚNG dấu của tiếng cần nối
            // (chỉ gõ không dấu mới được tự điền) → không lách được bằng dấu sai.
            if (mode === 'hard' && syls[0] !== requiredSyl && this.stripTone(syls[0]) !== syls[0]) {
                return { ok: false, reason: 'nochain', word: cands[0] };
            }
            const chain = cands.filter((c) => this.matches(requiredSyl, this.firstSyl(c), mode));
            if (!chain.length) return { ok: false, reason: 'nochain', word: cands[0] };
            const fresh = chain.filter((c) => !used.has(c));
            if (!fresh.length) return { ok: false, reason: 'used', word: chain[0] };
            if (this.level === 'common' && !fresh.some((c) => this.isPopular(c))) return { ok: false, reason: 'rare', word: fresh[0] };
            if (this.level === 'common') { fresh.splice(0, fresh.length, ...fresh.filter((c) => this.isPopular(c))); }
            // Gõ đúng dấu thì giữ nguyên; gõ không dấu → ưu tiên biến thể KHÔNG làm đối thủ bí đường
            if (fresh.includes(t)) return { ok: true, word: t };
            const safe = fresh.filter((c) => !this.isDeadEnd(c, mode, used));
            return { ok: true, word: (safe.length ? safe : fresh)[0], guessed: true };
        };

        if (!text.includes(' ')) return attempt(requiredSyl + ' ' + text);

        const r = attempt(text);
        if (r.ok) return r;
        if (r.reason === 'notfound' || r.reason === 'nochain') {
            const alt = attempt(requiredSyl + ' ' + text);
            if (alt.ok) return alt;
        }
        return r;
    },

    /** Từ có làm đối thủ "bí đường" (không còn từ nối) không? */
    isDeadEnd(word, mode, used) {
        const next = new Set(used);
        next.add(word);
        return this.continuations(this.lastSyl(word), mode, next).length === 0;
    },

    /** Chọn từ khởi đầu ngẫu nhiên, đảm bảo còn nhiều đường nối. rng() trong [0,1) (mặc định Math.random). */
    pickStart(mode, used, rng = Math.random) {
        const pool = typeof DICT_START_WORDS !== 'undefined' ? DICT_START_WORDS : [];
        for (let i = 0; i < 60; i++) {
            const w = pool[Math.floor(rng() * pool.length)];
            if (!w || used.has(w)) continue;
            if (this.continuations(this.lastSyl(w), mode, used).length >= 8) return w;
        }
        return pool[Math.floor(rng() * pool.length)] || 'ăn uống';
    },

    /** Gợi ý che bớt: "học s…" */
    hintMask(word) {
        const s = word.split(' ');
        return s.map((x, i) => (i === 0 ? x : x.charAt(0) + '…')).join(' ');
    }
};
