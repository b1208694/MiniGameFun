/**
 * suggest.js - Gợi ý cá nhân hóa ngay trên máy (U.5.2). KHÔNG gửi gì lên máy chủ.
 * Nguồn: lịch sử cục bộ mg_play_log (số ván, lần chơi cuối, điểm ván gần nhất mỗi game; module này tự ghi khi có điểm),
 * điểm cao nhất (MiniGameAPI.getBestScore) và chuỗi ngày (DailyChallenge). Hiện tối đa 2 chip ở sảnh:
 *  1. Kỷ lục trong tầm tay: "Còn 120 điểm nữa là phá kỷ lục Rắn!"
 *  2. Chuỗi ngày sắp đứt
 *  3. Game lâu chưa chơi
 */
(function (global) {
    "use strict";
    var KEY = "mg_play_log";
    var STALE_DAYS = 3;
    var NAMES = { ghepthe: 1, tienganh1v1: 1, caro1v1: 1, hoctoan: 1, ransanmoi: 1, noitu: 1, chemtraicay: 1 };   // chỉ dùng làm danh sách id; tên hiển thị: khóa "suggest.game.<id>"
    function tr(key, vars) { return global.MiniI18n.t(key, vars); }
    function gname(id) { return tr("suggest.game." + id); }
    var DAY = 86400000;

    function readLog() { try { var v = JSON.parse(global.localStorage.getItem(KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch (_) { return {}; } }
    function writeLog(l) { try { global.localStorage.setItem(KEY, JSON.stringify(l)); } catch (_) {} }

    function record(gameId, score, now) {
        if (!NAMES[gameId]) return;
        var log = readLog();
        var e = log[gameId] || { n: 0, last: 0, lastScore: 0 };
        e.n += 1; e.last = now || Date.now(); e.lastScore = Math.max(0, Math.round(Number(score) || 0));
        log[gameId] = e;
        writeLog(log);
    }

    function bestOf(id) { try { return global.MiniGameAPI ? Number(global.MiniGameAPI.getBestScore(id)) || 0 : 0; } catch (_) { return 0; } }

    /** Thuần: trả về danh sách gợi ý [{kind, gameId, text}] đã xếp ưu tiên, tối đa `max`. */
    function compute(input, max) {
        var now = input.now || Date.now();
        var log = input.log || {}, best = input.best || {}, daily = input.daily || null;
        var out = [];
        Object.keys(NAMES).forEach(function (id) {
            var e = log[id], b = Number(best[id]) || 0;
            if (!e || !b || e.lastScore >= b) return;
            var gap = b - e.lastScore;
            if (e.lastScore >= b * 0.6) out.push({ kind: "record", gameId: id, gap: gap, text: tr("suggest.record", { gap: gap, game: gname(id) }) });
        });
        out.sort(function (a, b) { return a.gap - b.gap; });
        out = out.slice(0, 1);
        if (daily && daily.streak >= 1 && !daily.done) {
            out.push({ kind: "streak", gameId: "", text: tr("suggest.streak", { n: daily.streak }) });
        }
        var stale = Object.keys(log).filter(function (id) { return NAMES[id] && log[id].n > 0 && now - log[id].last >= STALE_DAYS * DAY; })
            .sort(function (a, b) { return log[a].last - log[b].last; });
        if (stale.length) {
            var days = Math.floor((now - log[stale[0]].last) / DAY);
            out.push({ kind: "stale", gameId: stale[0], text: tr("suggest.stale", { days: days, game: gname(stale[0]) }) });
        }
        return out.slice(0, max || 2);
    }

    function snapshot() {
        var best = {};
        Object.keys(NAMES).forEach(function (id) { best[id] = bestOf(id); });
        var daily = null;
        try { if (global.DailyChallenge) daily = global.DailyChallenge._load(); } catch (_) {}
        return { log: readLog(), best: best, daily: daily, now: Date.now() };
    }

    function render() {
        var lobby = document.getElementById("screen-lobby");
        if (!lobby) return;
        var box = document.getElementById("suggest-chips");
        var items = compute(snapshot(), 2);
        if (!items.length) { if (box) box.remove(); return; }
        if (!box) {
            box = document.createElement("div");
            box.id = "suggest-chips";
            box.className = "suggest-chips";
            box.setAttribute("aria-label", tr("suggest.aria"));
            var anchor = document.getElementById("daily-card") || lobby.querySelector(".section-header");
            lobby.insertBefore(box, anchor || null);
        }
        box.replaceChildren();
        items.forEach(function (it) {
            var b = document.createElement("button");
            b.type = "button"; b.className = "suggest-chip"; b.dataset.kind = it.kind;
            b.textContent = (it.kind === "record" ? "🏆 " : it.kind === "streak" ? "🔥 " : "🎮 ") + it.text;
            b.addEventListener("click", function () {
                if (it.kind === "streak") { var d = document.getElementById("daily-card"); if (d) d.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
                var g = (typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES : []).filter(function (x) { return x.id === it.gameId; })[0];
                if (g && global.portalApp) global.portalApp.launchGame(g);
            });
            box.appendChild(b);
        });
    }

    function init() {
        render();
        var api = global.MiniGameAPI;
        if (api && api.onChange) api.onChange(function (evt, data) {
            if (evt === "score" && data) { record(data.gameId, data.score); render(); }
        });
    }

    global.Suggest = { compute: compute, record: record, render: render, relocalize: render, _key: KEY };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(window);
