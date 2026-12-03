/**
 * review.js - Ôn từ sai kiểu lặp lại ngắt quãng đơn giản (6D.6, Tiếng Anh)
 * Từ người chơi 1 trả lời sai/hết giờ (chế độ đấu Bot) được ghi nhớ; ở các vòng sau từ đó
 * được ưu tiên xuất hiện lại. Trả lời đúng 3 lần liên tiếp thì coi như đã thuộc và bỏ khỏi danh sách.
 * Lưu trong localStorage (ta_review); lỗi lưu trữ thì bỏ qua, game vẫn chạy bình thường.
 */
(function (global) {
    "use strict";
    const KEY = "ta_review";
    const NEED = 3;       // số lần đúng liên tiếp để thuộc
    const CHANCE = 0.4;   // xác suất một vòng lấy từ cần ôn (khi có)

    function load() {
        try { const v = JSON.parse(localStorage.getItem(KEY) || "null"); return v && typeof v === "object" ? v : {}; } catch (_) { return {}; }
    }
    function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (_) {} }
    const k = (theme, id) => theme + ":" + id;

    global.WordReview = {
        miss(theme, id) {
            const d = load();
            const e = d[k(theme, id)] || { ok: 0, miss: 0 };
            e.miss += 1; e.ok = 0;
            d[k(theme, id)] = e;
            save(d);
        },
        hit(theme, id) {
            const d = load();
            const e = d[k(theme, id)];
            if (!e) return false;
            e.ok += 1;
            if (e.ok >= NEED) delete d[k(theme, id)];
            save(d);
            return true;
        },
        /** Chọn một từ cần ôn trong danh sách ứng viên (hoặc null). */
        pick(theme, candidates) {
            const d = load();
            const due = candidates.filter((c) => d[k(theme, c.id)]);
            if (!due.length || Math.random() >= CHANCE) return null;
            return due[Math.floor(Math.random() * due.length)];
        },
        isDue(theme, id) { return Boolean(load()[k(theme, id)]); },
        list(theme) { const p = theme + ":"; return Object.keys(load()).filter((x) => x.indexOf(p) === 0).map((x) => x.slice(p.length)); },
        count(theme) { return this.list(theme).length; }
    };
})(window);
