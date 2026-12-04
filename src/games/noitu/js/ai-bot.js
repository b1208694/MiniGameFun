/**
 * ai-bot.js – Bot nối từ 3 cấp độ.
 *  easy   🐌 Ốc Sên  : nghĩ lâu, hay dùng từ thông dụng, thỉnh thoảng "đơ" hết giờ.
 *  medium 🦊 Cáo Ranh: nghĩ vừa, chọn từ ngẫu nhiên nhưng không tự nhốt mình.
 *  hard   🐉 Rồng Lửa: nghĩ nhanh, chọn từ khiến đối thủ còn ÍT đường nối nhất ("khóa từ").
 */
const BotAI = {
    profiles: {
        easy:   { thinkMin: 3500, thinkMax: 8500, failRate: 0.20, label: 'Ốc Sên',   emoji: '🐌' },
        medium: { thinkMin: 2200, thinkMax: 5600, failRate: 0.06, label: 'Cáo Ranh', emoji: '🦊' },
        hard:   { thinkMin: 1200, thinkMax: 3600, failRate: 0,    label: 'Rồng Lửa', emoji: '🐉' }
    },

    /** Thời gian "suy nghĩ" của bot (ms), luôn nhỏ hơn thời gian lượt để còn kịp đáp. */
    thinkTime(diff, timeLimitSec) {
        const p = this.profiles[diff] || this.profiles.medium;
        const t = p.thinkMin + Math.random() * (p.thinkMax - p.thinkMin);
        return Math.min(t, timeLimitSec * 1000 - 1500);
    },

    /** Bot có "đơ" (cố tình để hết giờ) ở lượt này không? */
    willFreeze(diff) {
        const p = this.profiles[diff] || this.profiles.medium;
        return Math.random() < p.failRate;
    },

    /** Trả về từ bot chọn, hoặc null nếu không còn từ nào. */
    chooseWord(requiredSyl, mode, used, diff) {
        const all = Dict.continuations(requiredSyl, mode, used);
        if (!all.length) return null;
        // Luật Dễ vẫn cho nối lệch dấu, nhưng bot ưu tiên nối ĐÚNG dấu cho tự nhiên (chỉ lệch dấu khi hết đường)
        if (mode !== 'hard') {
            const exact = all.filter((w) => Dict.firstSyl(w) === requiredSyl);
            if (exact.length) {
                const w = this._choose(requiredSyl, mode, used, diff, exact);
                if (w) return w;
            }
        }
        return this._choose(requiredSyl, mode, used, diff, all);
    },

    _choose(requiredSyl, mode, used, diff, cands) {

        const degOf = (w) => {
            const next = new Set(used);
            next.add(w);
            return Dict.continuations(Dict.lastSyl(w), mode, next).length;
        };
        const sample = (arr, n) => {
            if (arr.length <= n) return arr.slice();
            const out = new Set();
            while (out.size < n) out.add(arr[Math.floor(Math.random() * arr.length)]);
            return [...out];
        };
        const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];

        if (diff === 'hard') {
            // Khóa từ: ưu tiên từ có ít đường nối nhất nhưng vẫn ≥ 1 (luật cấm bí đường)
            const scored = sample(cands, 120).map((w) => ({ w, d: degOf(w) })).filter((x) => x.d >= 1);
            if (!scored.length) return null;
            const min = Math.min(...scored.map((x) => x.d));
            return pickRandom(scored.filter((x) => x.d === min)).w;
        }

        if (diff === 'easy') {
            const popular = cands.filter((w) => Dict.isPopular(w) && w.split(' ').length === 2);
            const pool = sample(popular.length ? popular : cands, 30);
            const ok = pool.filter((w) => degOf(w) >= 3);
            if (ok.length) return pickRandom(ok);
        }

        const pool = sample(cands, 40).map((w) => ({ w, d: degOf(w) })).filter((x) => x.d >= 2);
        if (pool.length) return pickRandom(pool).w;
        const any = sample(cands, 60).find((w) => degOf(w) >= 1);
        return any || null;
    }
};
