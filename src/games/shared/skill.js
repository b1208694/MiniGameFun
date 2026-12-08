/**
 * skill.js - Độ khó thích ứng (U.5.1). Điểm kỹ năng kiểu Elo cho từng game/chế độ, lưu cục bộ (localStorage).
 * KHÔNG đồng bộ tài khoản (ngoài phạm vi, chỉ trên máy này).
 *
 *   MGSkill.rating(key)                  -> số Elo hiện tại (mặc định 1000)
 *   MGSkill.pickLevel(key, levels)       -> chọn mức bot/độ khó tương ứng; levels là mảng tăng dần độ khó
 *   MGSkill.record(key, levelIdx, levels, score) -> cập nhật sau ván; score 1 thắng / 0.5 hòa / 0 thua
 *   MGSkill.winRate(key)                 -> tỉ lệ thắng ~20 ván gần nhất
 *
 * Mỗi mức khó có "điểm Elo" cố định (levelRating). Chọn mức sao cho xác suất thắng kỳ vọng ~60%:
 * mức có Elo ≈ rating - 70 (Elo kỳ vọng 0.6 ứng với chênh ~ +70 điểm). Người mới chơi bắt đầu ở mức dễ-vừa.
 */
(function (global) {
    var BASE = 1000, K_NEW = 40, K_OLD = 24, SPACING = 200, TARGET_OFFSET = 70;
    var PREFIX = 'mg_skill_v1_';

    function store() { return global.SafeStorage || null; }
    function load(key) {
        var s = store();
        var d = s ? s.getJSON(PREFIX + key, null) : null;
        if (!d || typeof d.r !== 'number' || !isFinite(d.r)) d = { r: BASE, n: 0, h: [] };
        if (!Array.isArray(d.h)) d.h = [];
        return d;
    }
    function save(key, d) { var s = store(); if (s) s.setJSON(PREFIX + key, d); }

    /** Elo của mức thứ i trong levels (đều nhau, mức giữa ≈ BASE). */
    function levelRating(i, levels) { return BASE + (i - (levels.length - 1) / 2) * SPACING; }
    function expected(r, opp) { return 1 / (1 + Math.pow(10, (opp - r) / 400)); }

    var MGSkill = {
        rating: function (key) { return load(key).r; },
        games: function (key) { return load(key).n; },
        winRate: function (key) {
            var h = load(key).h;
            if (!h.length) return null;
            var sum = 0; for (var i = 0; i < h.length; i++) sum += h[i];
            return sum / h.length;
        },
        /** Trả về chỉ số mức trong levels (0 = dễ nhất). */
        pickLevel: function (key, levels) {
            var d = load(key), target = d.r - TARGET_OFFSET, best = 0, bd = Infinity;
            for (var i = 0; i < levels.length; i++) {
                var dist = Math.abs(levelRating(i, levels) - target);
                if (dist < bd) { bd = dist; best = i; }
            }
            return best;
        },
        record: function (key, levelIdx, levels, score) {
            var d = load(key);
            var opp = levelRating(levelIdx, levels);
            var k = d.n < 10 ? K_NEW : K_OLD;
            d.r = Math.max(400, Math.min(2200, d.r + k * (score - expected(d.r, opp))));
            d.n += 1;
            d.h.push(score);
            if (d.h.length > 20) d.h.shift();
            save(key, d);
            return d.r;
        },
        reset: function (key) { var s = store(); if (s) s.remove(PREFIX + key); },
        _levelRating: levelRating, _expected: expected
    };
    global.MGSkill = MGSkill;
})(window);
