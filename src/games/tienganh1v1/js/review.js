/**
 * review.js - Ôn từ sai bằng lặp lại ngắt quãng SM-2 (U.5.3, nâng cấp từ 6D.6). Giữ nguyên API WordReview.
 * Từ người chơi 1 trả lời sai/hết giờ được đưa vào hàng ôn (shared/srs.js, bộ 'en_vocab'); từ ĐẾN HẠN được trộn
 * vào các vòng sau (xác suất CHANCE mỗi vòng) và là nội dung của màn "Ôn câu sai". Trả lời đúng thì khoảng cách
 * ôn tăng dần (1 → 3 → ... ngày); sai lại thì quay về đến hạn ngay. Lỗi lưu trữ thì bỏ qua, game vẫn chạy.
 */
(function (global) {
    "use strict";
    const DECK = "en_vocab";
    const OLD_KEY = "ta_review";   // dữ liệu bản cũ → nhập một lần vào SRS (đến hạn ngay)
    const CHANCE = 0.4;            // xác suất một vòng lấy từ cần ôn (khi có)
    const k = (theme, id) => theme + ":" + id;

    function migrate() {
        try {
            const raw = localStorage.getItem(OLD_KEY);
            if (!raw || !global.MGSrs) return;
            const d = JSON.parse(raw);
            if (d && typeof d === "object") Object.keys(d).forEach((key) => { if (!global.MGSrs.has(DECK, key)) global.MGSrs.fail(DECK, key); });
            localStorage.removeItem(OLD_KEY);
        } catch (_) {}
    }
    migrate();

    const dueIds = (theme) => {
        if (!global.MGSrs) return [];
        const p = theme + ":";
        return global.MGSrs.due(DECK).map((x) => x.id).filter((x) => x.indexOf(p) === 0).map((x) => x.slice(p.length));
    };

    global.WordReview = {
        miss(theme, id) { if (global.MGSrs) global.MGSrs.fail(DECK, k(theme, id)); },
        hit(theme, id) {
            if (!global.MGSrs || !global.MGSrs.has(DECK, k(theme, id))) return false;
            global.MGSrs.pass(DECK, k(theme, id));
            return true;
        },
        /** Chọn một từ ĐẾN HẠN trong danh sách ứng viên (hoặc null). */
        pick(theme, candidates) {
            const due = new Set(dueIds(theme));
            const pool = candidates.filter((c) => due.has(String(c.id)));
            if (!pool.length || Math.random() >= CHANCE) return null;
            return pool[Math.floor(Math.random() * pool.length)];
        },
        isDue(theme, id) { return dueIds(theme).indexOf(String(id)) >= 0; },
        /** Danh sách id từ đến hạn của chủ đề. */
        list(theme) { return dueIds(theme); },
        /** Số từ đến hạn của chủ đề. */
        count(theme) { return dueIds(theme).length; },
        /** Tổng số từ đang theo dõi (mọi chủ đề). */
        total() { return global.MGSrs ? global.MGSrs.total(DECK) : 0; }
    };
})(window);
