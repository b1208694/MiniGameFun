/**
 * meta.js - "Giữ chân" của Ghép Thẻ (6I.3): xu, trợ giúp mang theo, rương sao, bộ sưu tập thẻ.
 * CHỈ lưu trên máy (localStorage `ghepthe_meta`), không gửi lên Portal/BXH và không ảnh hưởng điểm.
 * API thuần (không đụng DOM) để dễ kiểm thử. Nạp SAU worlds.js, TRƯỚC lobby.js/game.js.
 */
(function (global) {
    'use strict';

    var KEY = 'ghepthe_meta';
    var WIN_XU = 10;        // thắng một màn
    var STAR_XU = 5;        // mỗi sao đạt được trong ván đó
    var CHEST_EVERY = 9;    // cứ 9 sao thu được mở một rương
    var CHEST_XU = 30;      // xu trong rương
    var DUP_XU = 15;        // thẻ trùng đổi thành xu
    var CARRY_COST = 20;    // xu cho mỗi lượt trợ giúp mang theo
    var MAX_CARRY = 2;      // tối đa số lượt mang vào một màn
    var XU_CAP = 99999;

    // Trợ giúp có thể mang theo (khóa trùng `powerups` trong game.js)
    var HELPERS = [
        { id: 'undo', icon: '↩️', name: 'Hoàn tác' },
        { id: 'shuffle', icon: '🔀', name: 'Xáo trộn' },
        { id: 'stash', icon: '📤', name: 'Bốc 3 thẻ' }
    ];

    // 48 thẻ sưu tập (6 thẻ mỗi khu, 8 khu, theo chủ đề của khu); `r` = độ hiếm 1 thường, 2 hiếm, 3 rất hiếm
    var CARDS = [
        { id: 'f1', world: 'food', e: '🍜', n: 'Phở bò', r: 1 }, { id: 'f2', world: 'food', e: '🥖', n: 'Bánh mì', r: 1 },
        { id: 'f3', world: 'food', e: '☕', n: 'Cà phê phin', r: 1 }, { id: 'f4', world: 'food', e: '🍲', n: 'Lẩu thái', r: 2 },
        { id: 'f5', world: 'food', e: '🥢', n: 'Đũa vàng', r: 2 }, { id: 'f6', world: 'food', e: '🏮', n: 'Đèn chợ đêm', r: 3 },
        { id: 'p1', world: 'pets', e: '🐶', n: 'Cún con', r: 1 }, { id: 'p2', world: 'pets', e: '🐱', n: 'Mèo lười', r: 1 },
        { id: 'p3', world: 'pets', e: '🐰', n: 'Thỏ trắng', r: 1 }, { id: 'p4', world: 'pets', e: '🐹', n: 'Hamster', r: 2 },
        { id: 'p5', world: 'pets', e: '🐧', n: 'Cánh cụt', r: 2 }, { id: 'p6', world: 'pets', e: '🦁', n: 'Chúa sơn lâm', r: 3 },
        { id: 'r1', world: 'fruit', e: '🍓', n: 'Dâu tây', r: 1 }, { id: 'r2', world: 'fruit', e: '🍉', n: 'Dưa hấu', r: 1 },
        { id: 'r3', world: 'fruit', e: '🍌', n: 'Chuối chín', r: 1 }, { id: 'r4', world: 'fruit', e: '🍇', n: 'Nho tím', r: 2 },
        { id: 'r5', world: 'fruit', e: '🥭', n: 'Xoài cát', r: 2 }, { id: 'r6', world: 'fruit', e: '🍍', n: 'Dứa vàng', r: 3 },
        { id: 'b1', world: 'bakery', e: '🍪', n: 'Bánh quy', r: 1 }, { id: 'b2', world: 'bakery', e: '🍩', n: 'Donut', r: 1 },
        { id: 'b3', world: 'bakery', e: '🧁', n: 'Cupcake', r: 1 }, { id: 'b4', world: 'bakery', e: '🥐', n: 'Sừng bò', r: 2 },
        { id: 'b5', world: 'bakery', e: '🎂', n: 'Bánh kem', r: 2 }, { id: 'b6', world: 'bakery', e: '🍭', n: 'Kẹo cầu vồng', r: 3 },
        // Bốn khu thêm sau (mã thẻ mới nên dữ liệu đã lưu của người chơi cũ vẫn nguyên, chỉ có thêm thẻ chưa sở hữu)
        { id: 't1', world: 'tet', e: '🧧', n: 'Bao lì xì', r: 1 }, { id: 't2', world: 'tet', e: '🌸', n: 'Hoa đào', r: 1 },
        { id: 't3', world: 'tet', e: '🎍', n: 'Cành trúc', r: 1 }, { id: 't4', world: 'tet', e: '🥮', n: 'Bánh trung thu', r: 2 },
        { id: 't5', world: 'tet', e: '🎆', n: 'Pháo hoa', r: 2 }, { id: 't6', world: 'tet', e: '🐲', n: 'Rồng vàng', r: 3 },
        { id: 'a1', world: 'sea', e: '🐚', n: 'Vỏ sò', r: 1 }, { id: 'a2', world: 'sea', e: '🦀', n: 'Cua đỏ', r: 1 },
        { id: 'a3', world: 'sea', e: '🐟', n: 'Cá bơi', r: 1 }, { id: 'a4', world: 'sea', e: '🐙', n: 'Bạch tuộc', r: 2 },
        { id: 'a5', world: 'sea', e: '🐬', n: 'Cá heo', r: 2 }, { id: 'a6', world: 'sea', e: '🐳', n: 'Cá voi xanh', r: 3 },
        { id: 'u1', world: 'space', e: '🌙', n: 'Trăng khuyết', r: 1 }, { id: 'u2', world: 'space', e: '⭐', n: 'Ngôi sao', r: 1 },
        { id: 'u3', world: 'space', e: '🌍', n: 'Trái Đất', r: 1 }, { id: 'u4', world: 'space', e: '🚀', n: 'Tên lửa', r: 2 },
        { id: 'u5', world: 'space', e: '🪐', n: 'Sao Thổ', r: 2 }, { id: 'u6', world: 'space', e: '🛸', n: 'Đĩa bay', r: 3 },
        { id: 'g1', world: 'sports', e: '⚽', n: 'Bóng đá', r: 1 }, { id: 'g2', world: 'sports', e: '🏀', n: 'Bóng rổ', r: 1 },
        { id: 'g3', world: 'sports', e: '🎾', n: 'Quần vợt', r: 1 }, { id: 'g4', world: 'sports', e: '🥊', n: 'Găng đấm', r: 2 },
        { id: 'g5', world: 'sports', e: '🏆', n: 'Cúp vàng', r: 2 }, { id: 'g6', world: 'sports', e: '🥇', n: 'Huy chương vàng', r: 3 }
    ];

    var cache = null;

    function int(v, max) {
        v = Math.floor(Number(v));
        if (!isFinite(v) || v < 0) return 0;
        return Math.min(v, max);
    }

    function load() {
        var raw = null;
        try { raw = JSON.parse(global.localStorage.getItem(KEY) || 'null'); } catch (e) {}
        var s = { xu: 0, chestsOpened: 0, cards: {} };
        if (raw && typeof raw === 'object') {
            s.xu = int(raw.xu, XU_CAP);
            s.chestsOpened = int(raw.chestsOpened, 100000);
            if (raw.cards && typeof raw.cards === 'object') {
                CARDS.forEach(function (c) {
                    var n = int(raw.cards[c.id], 999);
                    if (n > 0) s.cards[c.id] = n;
                });
            }
        }
        return s;
    }

    function state() { if (!cache) cache = load(); return cache; }
    function save() { try { global.localStorage.setItem(KEY, JSON.stringify(state())); } catch (e) {} }
    /** Đọc lại từ localStorage (dùng sau khi test ghi trực tiếp) */
    function reload() { cache = null; return state(); }

    function xu() { return state().xu; }
    function addXu(n) {
        var s = state();
        n = int(n, XU_CAP);
        s.xu = Math.min(XU_CAP, s.xu + n);
        save();
        return s.xu;
    }
    function spend(n) {
        var s = state();
        n = int(n, XU_CAP);
        if (n > s.xu) return false;
        s.xu -= n;
        save();
        return true;
    }

    /** Thắng màn: +10 xu và +5 mỗi sao. Trả về số xu vừa nhận. */
    function awardWin(stars) {
        var st = Math.max(0, Math.min(3, stars | 0));
        var gain = WIN_XU + STAR_XU * st;
        addXu(gain);
        return gain;
    }

    function ownedCount() { return Object.keys(state().cards).length; }
    function owns(id) { return (state().cards[id] | 0) > 0; }
    function copies(id) { return state().cards[id] | 0; }
    function card(id) { for (var i = 0; i < CARDS.length; i++) if (CARDS[i].id === id) return CARDS[i]; return null; }

    /** Số rương đang chờ mở = floor(tổng sao / 9) - số rương đã mở */
    function chestsDue(totalStars) {
        return Math.max(0, Math.floor(Math.max(0, totalStars | 0) / CHEST_EVERY) - state().chestsOpened);
    }
    /** Số sao còn thiếu để có rương kế tiếp */
    function starsToNextChest(totalStars) {
        var t = Math.max(0, totalStars | 0);
        return CHEST_EVERY - (t % CHEST_EVERY);
    }

    /** Chọn thẻ ngẫu nhiên có trọng số theo độ hiếm (thường nhiều hơn) */
    function pickCard(rng) {
        var w = { 1: 6, 2: 3, 3: 1 }, total = 0, i;
        for (i = 0; i < CARDS.length; i++) total += w[CARDS[i].r];
        var x = (rng ? rng() : Math.random()) * total;
        for (i = 0; i < CARDS.length; i++) {
            x -= w[CARDS[i].r];
            if (x < 0) return CARDS[i];
        }
        return CARDS[CARDS.length - 1];
    }

    /** Mở mọi rương đang chờ. Mỗi rương: +30 xu và 1 thẻ (trùng thì đổi thêm +15 xu). */
    function openChests(totalStars, rng) {
        var s = state(), out = [], due = chestsDue(totalStars);
        for (var i = 0; i < due; i++) {
            var c = pickCard(rng);
            var dup = (s.cards[c.id] | 0) > 0;
            s.cards[c.id] = Math.min(999, (s.cards[c.id] | 0) + 1);
            s.chestsOpened++;
            var gain = CHEST_XU + (dup ? DUP_XU : 0);
            s.xu = Math.min(XU_CAP, s.xu + gain);
            out.push({ card: c, dup: dup, xu: gain });
        }
        if (due) save();
        return out;
    }

    /** Lọc danh sách trợ giúp muốn mang: hợp lệ, không trùng, tối đa 2 */
    function normalizeCarry(kinds) {
        var ok = {}, out = [];
        HELPERS.forEach(function (h) { ok[h.id] = true; });
        (Array.isArray(kinds) ? kinds : []).forEach(function (k) {
            if (ok[k] && out.indexOf(k) === -1 && out.length < MAX_CARRY) out.push(k);
        });
        return out;
    }

    /** Trả xu cho trợ giúp mang theo; trả về các loại đã trả (cắt bớt nếu thiếu xu). Gọi đúng một lần khi vào màn. */
    function payCarry(kinds) {
        var list = normalizeCarry(kinds), paid = [];
        list.forEach(function (k) { if (spend(CARRY_COST)) paid.push(k); });
        return paid;
    }

    global.GTMeta = {
        WIN_XU: WIN_XU, STAR_XU: STAR_XU, CHEST_EVERY: CHEST_EVERY, CHEST_XU: CHEST_XU, DUP_XU: DUP_XU,
        CARRY_COST: CARRY_COST, MAX_CARRY: MAX_CARRY, HELPERS: HELPERS, CARDS: CARDS,
        reload: reload, xu: xu, addXu: addXu, spend: spend, awardWin: awardWin,
        ownedCount: ownedCount, owns: owns, copies: copies, card: card,
        chestsDue: chestsDue, starsToNextChest: starsToNextChest, openChests: openChests,
        normalizeCarry: normalizeCarry, payCarry: payCarry
    };
})(window);
