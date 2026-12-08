/**
 * srs.js - Lặp lại ngắt quãng kiểu SM-2 (U.5.3), lưu cục bộ. Mỗi "bộ" (deck) có khóa riêng, ví dụ 'en_vocab', 'math_facts'.
 *
 *   MGSrs.fail(deck, id, payload)   -> đưa mục vào hàng ôn (trả lời sai); payload lưu để dựng lại câu hỏi
 *   MGSrs.pass(deck, id)            -> trả lời đúng một mục đang có trong hàng ôn (tăng khoảng cách)
 *   MGSrs.due(deck, max)            -> các mục đến hạn (sớm nhất trước)
 *   MGSrs.dueCount(deck)            -> số mục đến hạn
 *   MGSrs.total(deck)               -> tổng số mục đang theo dõi
 * Mục đạt khoảng cách >= 60 ngày thì được coi là đã thuộc và xóa khỏi hàng ôn.
 */
(function (global) {
    var PREFIX = 'mg_srs_v1_', DAY = 86400000, MAX_ITEMS = 300, GRADUATE_DAYS = 60;
    function now() { return Date.now(); }
    function load(deck) {
        var s = global.SafeStorage, d = s ? s.getJSON(PREFIX + deck, null) : null;
        return (d && typeof d === 'object' && !Array.isArray(d)) ? d : {};
    }
    function save(deck, d) {
        var keys = Object.keys(d);
        if (keys.length > MAX_ITEMS) { // giữ các mục đến hạn sớm nhất
            keys.sort(function (a, b) { return d[a].due - d[b].due; });
            for (var i = MAX_ITEMS; i < keys.length; i++) delete d[keys[i]];
        }
        if (global.SafeStorage) global.SafeStorage.setJSON(PREFIX + deck, d);
    }
    /** SM-2 rút gọn. q: 5 đúng, 1 sai. */
    function step(it, q) {
        if (q < 3) { it.reps = 0; it.interval = 0; it.ef = Math.max(1.3, it.ef - 0.2); it.due = now() + 10 * 60000; return; }
        it.reps += 1;
        it.interval = it.reps === 1 ? 1 : it.reps === 2 ? 3 : Math.round(it.interval * it.ef);
        it.ef = Math.max(1.3, it.ef + 0.1);
        it.due = now() + it.interval * DAY;
    }
    var MGSrs = {
        fail: function (deck, id, payload) {
            var d = load(deck), it = d[id] || { ef: 2.5, reps: 0, interval: 0, due: 0 };
            if (payload !== undefined) it.p = payload;
            step(it, 1); it.due = now(); d[id] = it; save(deck, d);
        },
        pass: function (deck, id) {
            var d = load(deck), it = d[id];
            if (!it) return;
            step(it, 5);
            if (it.interval >= GRADUATE_DAYS) delete d[id];
            save(deck, d);
        },
        due: function (deck, max) {
            var d = load(deck), t = now(), out = [];
            Object.keys(d).forEach(function (id) { if (d[id].due <= t) out.push({ id: id, payload: d[id].p, due: d[id].due }); });
            out.sort(function (a, b) { return a.due - b.due; });
            return typeof max === 'number' ? out.slice(0, max) : out;
        },
        dueCount: function (deck) { return MGSrs.due(deck).length; },
        total: function (deck) { return Object.keys(load(deck)).length; },
        has: function (deck, id) { return !!load(deck)[id]; },
        clear: function (deck) { if (global.SafeStorage) global.SafeStorage.remove(PREFIX + deck); }
    };
    global.MGSrs = MGSrs;
})(window);
