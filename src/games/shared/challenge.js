/**
 * challenge.js - Thách đấu cùng một ván bằng hạt giống (U.6.2).
 * Link thách đấu: /?seed=<số>&challenge=<điểm>&by=<tên>#<gameId>  (Portal chuyển 3 tham số này vào iframe game).
 * Game gọi Challenge.round(salt) khi bắt đầu ván:
 *   - có ?seed → dùng đúng hạt giống đó (cùng seed = cùng thứ tự vật phẩm/câu hỏi);
 *   - không có → hạt giống ngẫu nhiên mới (chơi bình thường, phân phối không đổi), vẫn trả về seed
 *     để màn kết quả tạo được link "chơi đúng ván này".
 * Thứ tự sinh theo thời gian/ngẫu nhiên khác (hiệu ứng, âm thanh) KHÔNG đi qua bộ sinh này.
 */
(function (global) {
    "use strict";

    function hash32(str) {
        var h = 2166136261;
        for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
        return h >>> 0;
    }
    function mulberry32(seed) {
        var s = seed >>> 0;
        return function () {
            s = (s + 0x6D2B79F5) >>> 0;
            var t = s;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function randomSeed() {
        try {
            var a = new Uint32Array(1);
            global.crypto.getRandomValues(a);
            return a[0] % 1000000000;
        } catch (_) { return Math.floor(Math.random() * 1e9); }
    }

    var params = new URLSearchParams(global.location.search);
    var rawSeed = (params.get("seed") || "").replace(/[^0-9A-Za-z_-]/g, "").slice(0, 20);
    var target = Number(params.get("challenge"));
    var by = (params.get("by") || "").replace(/[\u0000-\u001f<>]/g, "").slice(0, 14);
    var active = rawSeed !== "";
    var hasTarget = active && Number.isFinite(target) && target > 0;
    var seedNum = active ? (/^\d{1,9}$/.test(rawSeed) ? Number(rawSeed) : hash32(rawSeed) % 1000000000) : 0;

    var Challenge = {
        active: active,
        seed: seedNum,
        target: hasTarget ? Math.floor(target) : null,
        by: by,
        mulberry32: mulberry32,
        hash32: hash32,
        /** Bắt đầu một ván: { seed, rng } — rng(salt?) trả bộ sinh [0,1) riêng cho từng "luồng" (vd. "spawn", "q"). */
        round: function () {
            var seed = active ? seedNum : randomSeed();
            return {
                seed: seed,
                rng: function (salt) { return mulberry32(hash32(seed + ":" + (salt || ""))); }
            };
        },
        /** Chữ cho màn kết quả: "Vượt 120 điểm của An" / kết quả so với mốc. */
        verdict: function (score) {
            if (!hasTarget) return "";
            var who = by || global.MiniI18n.t("challenge.friend");
            if (score > target) return global.MiniI18n.t("challenge.beat", { n: target.toLocaleString(), who: who });
            if (score === target) return global.MiniI18n.t("challenge.tie", { n: target.toLocaleString(), who: who });
            return global.MiniI18n.t("challenge.left", { n: (target - score).toLocaleString(), who: who });
        },
        /** Đường dẫn Portal mở đúng ván: /?seed=..&challenge=..&by=..#gameId */
        link: function (siteUrl, gameId, seed, score, name) {
            var q = "seed=" + encodeURIComponent(seed);
            if (score > 0) q += "&challenge=" + Math.floor(score);
            if (name) q += "&by=" + encodeURIComponent(String(name).slice(0, 14));
            return String(siteUrl || "").replace(/\/+$/, "") + "/?" + q + "#" + gameId;
        },
        /** Dải thông báo đầu ván: "Thử thách: vượt X điểm của Y". */
        showBanner: function () {
            if (!hasTarget || !global.document || !global.document.body || global.document.getElementById("challenge-banner")) return;
            var el = global.document.createElement("div");
            el.id = "challenge-banner";
            el.setAttribute("role", "status");
            el.textContent = global.MiniI18n.t("challenge.banner", { n: target.toLocaleString(), who: by || global.MiniI18n.t("challenge.friend") });
            el.style.cssText = "position:fixed;z-index:2147481000;left:50%;top:calc(8px + env(safe-area-inset-top,0px));transform:translateX(-50%);max-width:92vw;padding:6px 16px;border:3px solid #2A1B5D;border-radius:999px;background:#FFC93C;color:#2A1B5D;font:800 14px/1.3 system-ui,sans-serif;box-shadow:0 3px 0 #2A1B5D;pointer-events:none;text-align:center";
            global.document.body.appendChild(el);
            global.setTimeout(function () { el.remove(); }, 6000);
        }
    };
    global.Challenge = Challenge;
})(window);
