// @ts-check
/**
 * site-config.js - Cấu hình dùng chung do admin quản lý + thống kê truy cập.
 *  - Bật/tắt từng game, theme/background theo sự kiện (có ngày bắt đầu/kết thúc), thông báo toàn site.
 *  - Khi đã cấu hình Supabase (APP_CONFIG.supabase): đọc bảng app_config (ai cũng đọc được), ghi qua RLS chỉ admin;
 *    ghi lượt truy cập bằng RPC track_event, đọc số liệu bằng RPC admin_stats (xem supabase/migrations/007_admin_console.sql).
 *  - Chưa cấu hình Supabase: chạy "chế độ cục bộ" bằng localStorage của trình duyệt (để thử trang /admin).
 * Chỉ dùng ANON KEY + token đăng nhập của người dùng; không có khóa bí mật nào ở client.
 */
(function (global) {
    "use strict";

    var LS_LOCAL_CFG = "mg_site_config_local";
    var LS_CACHE_CFG = "mg_site_config_cache";
    var LS_LOCAL_STATS = "mg_site_stats_local";
    var LS_VISITOR = "mg_visitor_id";
    var LS_SESSION = "mg_sb_session";

    var DEFAULT = { v: 1, games: {}, events: [], announcement: { enabled: false, text: "", kind: "info" }, flags: {} };
    var cfg = clone(DEFAULT);
    var listeners = [];

    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function readJSON(key, fb) {
        try { var v = JSON.parse(global.localStorage.getItem(key) || "null"); return v == null ? fb : v; } catch (_) { return fb; }
    }
    function writeJSON(key, v) { try { global.localStorage.setItem(key, JSON.stringify(v)); } catch (_) {} }
    function sbCfg() { return (global.APP_CONFIG && global.APP_CONFIG.supabase) || {}; }
    function remote() { var c = sbCfg(); return Boolean(c.url && c.anonKey); }
    function session() { return readJSON(LS_SESSION, null); }
    function todayStr(d) {
        d = d || new Date();
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function escapeHtml(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }
    var COLOR_RE = /^#[0-9a-fA-F]{6}$/;
    function color(v, fb) { return COLOR_RE.test(String(v || "")) ? v : fb; }

    /* Chuẩn hóa cấu hình (an toàn với dữ liệu lạ/thiếu) */
    function normalize(raw) {
        var out = clone(DEFAULT);
        if (!raw || typeof raw !== "object") return out;
        if (raw.games && typeof raw.games === "object") {
            Object.keys(raw.games).slice(0, 50).forEach(function (id) {
                if (!/^[a-z0-9_]{1,32}$/.test(id)) return;
                var g = raw.games[id] || {};
                out.games[id] = { enabled: g.enabled !== false, note: String(g.note || "").slice(0, 120) };
            });
        }
        if (Array.isArray(raw.events)) {
            out.events = raw.events.slice(0, 30).map(function (e, i) {
                e = e || {};
                return {
                    id: String(e.id || ("ev" + i)).slice(0, 40),
                    name: String(e.name || "Sự kiện").slice(0, 60),
                    enabled: e.enabled !== false,
                    start: /^\d{4}-\d{2}-\d{2}$/.test(e.start || "") ? e.start : "",
                    end: /^\d{4}-\d{2}-\d{2}$/.test(e.end || "") ? e.end : "",
                    emoji: String(e.emoji || "").slice(0, 8),
                    banner: String(e.banner || "").slice(0, 140),
                    bgTop: color(e.bgTop, ""), bgMid: color(e.bgMid, ""), bgBot: color(e.bgBot, ""),
                    accent: color(e.accent, "#FF5C9D"),
                    pattern: e.pattern !== false,
                    effect: ["none", "snow", "emoji", "petals", "hearts", "confetti", "stars"].indexOf(e.effect) >= 0 ? e.effect : "none",
                    effectLevel: Math.max(1, Math.min(3, Math.round(Number(e.effectLevel) || 2))),
                    inGames: e.inGames !== false
                };
            });
        }
        // Feature flags (U.7.4): { tên: { on, pct } } — tên a-z0-9_, pct 0..100
        if (raw.flags && typeof raw.flags === "object") {
            Object.keys(raw.flags).slice(0, 50).forEach(function (name) {
                if (!/^[a-z][a-z0-9_]{0,39}$/.test(name)) return;
                var f = raw.flags[name] || {};
                var pct = Number(f.pct);
                out.flags[name] = { on: f.on === true, pct: isFinite(pct) ? Math.max(0, Math.min(100, Math.round(pct))) : 100 };
            });
        }
        var a = raw.announcement || {};
        out.announcement = {
            enabled: a.enabled === true,
            text: String(a.text || "").slice(0, 200),
            kind: ["info", "warn"].indexOf(a.kind) >= 0 ? a.kind : "info"
        };
        return out;
    }

    function syncFlags() { if (global.MiniFlags) { try { global.MiniFlags.save(cfg.flags || {}); } catch (_) {} } }
    /** @param {boolean} [keepFlags] true: giữ cờ đã lưu (không có cấu hình thật từ máy chủ/bộ nhớ đệm) */
    function emit(keepFlags) { if (!keepFlags) syncFlags(); listeners.forEach(function (fn) { try { fn(cfg); } catch (_) {} }); }

    /* ───────────── Supabase (fetch thuần) ───────────── */
    function sbFetch(path, opts) {
        opts = opts || {};
        var c = sbCfg();
        var s = session();
        var headers = { apikey: c.anonKey, "Content-Type": "application/json" };
        headers.Authorization = "Bearer " + ((opts.auth !== false && s && s.access_token) || c.anonKey);
        if (opts.headers) Object.keys(opts.headers).forEach(function (k) { headers[k] = opts.headers[k]; });
        return fetch(c.url.replace(/\/$/, "") + path, {
            method: opts.method || "GET", headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined
        }).then(function (res) {
            return res.text().then(function (t) {
                var data = null;
                try { data = t ? JSON.parse(t) : null; } catch (_) {}
                if (!res.ok) {
                    /** @type {Error & {status?: number}} */ var err = new Error((data && (data.message || data.error_description)) || ("HTTP " + res.status));
                    err.status = res.status;
                    throw err;
                }
                return data;
            });
        });
    }

    /* ───────────── Tải / lưu cấu hình ───────────── */
    function load(opts) {
        var apply = !(opts && opts.apply === false);   // game con chỉ cần đọc cấu hình, không áp theme/banner
        if (remote()) {
            return sbFetch("/rest/v1/app_config?key=eq.site&select=value", { auth: false }).then(function (rows) {
                var raw = rows && rows[0] ? rows[0].value : null;
                cfg = normalize(raw);
                writeJSON(LS_CACHE_CFG, cfg);
                if (apply) applyAll();
                emit();
                return cfg;
            }).catch(function () {
                var cached = readJSON(LS_CACHE_CFG, null);
                cfg = normalize(cached);
                if (apply) applyAll();
                // Mất mạng, chưa có bản đệm: giữ cờ tính năng đã lưu lần trước thay vì ghi đè bằng mặc định
                emit(!cached);
                return cfg;
            });
        }
        cfg = normalize(readJSON(LS_LOCAL_CFG, null));
        if (apply) applyAll();
        emit();
        return Promise.resolve(cfg);
    }

    function save(next) {
        var clean = normalize(next);
        if (remote()) {
            return sbFetch("/rest/v1/app_config?on_conflict=key", {
                method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
                body: { key: "site", value: clean }
            }).then(function () { cfg = clean; writeJSON(LS_CACHE_CFG, cfg); applyAll(); emit(); return cfg; });
        }
        writeJSON(LS_LOCAL_CFG, clean);
        cfg = clean; applyAll(); emit();
        return Promise.resolve(cfg);
    }

    /* ───────────── Truy vấn cấu hình ───────────── */
    function isGameEnabled(id) {
        var g = cfg.games[id];
        return !g || g.enabled !== false;
    }
    function gameNote(id) { var g = cfg.games[id]; return (g && g.note) || ""; }

    function activeEvent(now) {
        var t = todayStr(now);
        for (var i = 0; i < cfg.events.length; i++) {
            var e = cfg.events[i];
            if (!e.enabled) continue;
            if (e.start && t < e.start) continue;
            if (e.end && t > e.end) continue;
            return e;
        }
        return null;
    }

    /* ───────────── Áp theme sự kiện + thông báo ───────────── */
    var VARS = ["--bg-space-top", "--bg-space-mid", "--bg-space-bot", "--event-accent"];
    function patternUrl(emoji) {
        var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><text x='14' y='46' font-size='30'>" + emoji +
            "</text><text x='70' y='100' font-size='26'>" + emoji + "</text></svg>";
        return "url(\"data:image/svg+xml;utf8," + encodeURIComponent(svg) + "\")";
    }
    function applyAll() {
        if (!global.document || !document.documentElement) return;
        var root = document.documentElement;
        var ev = activeEvent();
        VARS.forEach(function (v) { root.style.removeProperty(v); });
        root.removeAttribute("data-event");
        var decor = document.getElementById("event-decor");
        if (decor) decor.remove();

        if (ev) {
            root.setAttribute("data-event", ev.id);
            if (ev.bgTop) root.style.setProperty("--bg-space-top", ev.bgTop);
            if (ev.bgMid) root.style.setProperty("--bg-space-mid", ev.bgMid);
            if (ev.bgBot) root.style.setProperty("--bg-space-bot", ev.bgBot);
            root.style.setProperty("--event-accent", ev.accent);
            if (ev.pattern && ev.emoji && document.body) {
                decor = document.createElement("div");
                decor.id = "event-decor";
                decor.setAttribute("aria-hidden", "true");
                decor.style.cssText = "position:fixed;inset:0;z-index:0;pointer-events:none;opacity:.16;background-image:" + patternUrl(ev.emoji) + ";background-size:120px 120px;";
                document.body.insertBefore(decor, document.body.firstChild);
            }
        }
        if (global.EventFX) global.EventFX.apply(ev);
        renderNotices(ev);
    }

    /* Trong game: chỉ phủ hiệu ứng rơi + viền màu sự kiện (không đụng nền riêng của từng game). */
    function applyGame() {
        if (!global.document) return;
        var old = document.getElementById("event-tint");
        if (old) old.remove();
        var ev = activeEvent();
        if (!ev || ev.inGames === false) { if (global.EventFX) global.EventFX.stop(); return; }
        function go() {
            if (ev.accent && document.body) {
                var t = document.createElement("div");
                t.id = "event-tint";
                t.setAttribute("aria-hidden", "true");
                t.style.cssText = "position:fixed;inset:0;z-index:25;pointer-events:none;box-shadow:inset 0 0 70px 6px " + ev.accent + "55;";
                document.body.appendChild(t);
            }
            if (global.EventFX) global.EventFX.apply(ev);
        }
        if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
    }

    function renderNotices(ev) {
        if (!document.body) return;
        var host = document.getElementById("site-notices");
        var parts = [];
        if (ev && (ev.banner || ev.name)) {
            parts.push("<div class='site-notice site-notice--event' style='background:" + ev.accent + "'>" +
                (ev.emoji ? "<span class='sn-emoji'>" + escapeHtml(ev.emoji) + "</span>" : "") +
                "<strong>" + escapeHtml(ev.name) + "</strong>" +
                (ev.banner ? "<span>" + escapeHtml(ev.banner) + "</span>" : "") + "</div>");
        }
        var a = cfg.announcement;
        if (a && a.enabled && a.text) {
            parts.push("<div class='site-notice site-notice--" + a.kind + "'>📢 <span>" + escapeHtml(a.text) + "</span></div>");
        }
        if (!parts.length) { if (host) host.remove(); return; }
        if (!host) {
            host = document.createElement("div");
            host.id = "site-notices";
            host.setAttribute("role", "status");
            var main = document.querySelector("main");
            if (main && main.parentNode) main.parentNode.insertBefore(host, main); else document.body.insertBefore(host, document.body.firstChild);
        }
        host.innerHTML = parts.join("");
    }

    /* ───────────── Ghi lượt truy cập ───────────── */
    function visitorId() {
        var id = "";
        try { id = global.localStorage.getItem(LS_VISITOR) || ""; } catch (_) {}
        if (!/^[a-z0-9]{8,64}$/.test(id)) {
            var rnd = global.crypto && global.crypto.getRandomValues ? Array.from(global.crypto.getRandomValues(new Uint8Array(12))).map(function (b) { return b.toString(36).padStart(2, "0"); }).join("") : String(Math.random()).slice(2) + String(Date.now());
            id = ("v" + rnd).replace(/[^a-z0-9]/g, "").slice(0, 32);
            try { global.localStorage.setItem(LS_VISITOR, id); } catch (_) {}
        }
        return id;
    }

    function localStats() { return readJSON(LS_LOCAL_STATS, { days: {}, all: [] }); }
    function track(kind, gameId) {
        if (kind !== "visit" && kind !== "play") return;
        if (global.navigator && global.navigator.doNotTrack === "1") return;   // tôn trọng Do Not Track
        var vid = visitorId();
        if (kind === "visit") {   // mỗi người 1 lần/ngày/trình duyệt
            var key = "mg_visit_sent";
            try { if (global.localStorage.getItem(key) === todayStr()) return; global.localStorage.setItem(key, todayStr()); } catch (_) {}
        }
        if (remote()) {
            sbFetch("/rest/v1/rpc/track_event", { method: "POST", body: { p_kind: kind, p_game: gameId || null, p_visitor: vid } }).catch(function () {});
            return;
        }
        var st = localStats();
        var day = todayStr();
        var d = st.days[day] || (st.days[day] = { visits: 0, visitors: [], plays: {} });
        if (d.visitors.indexOf(vid) < 0) d.visitors.push(vid);
        if (st.all.indexOf(vid) < 0) st.all.push(vid);
        if (kind === "visit") d.visits++;
        else if (gameId) d.plays[gameId] = (d.plays[gameId] || 0) + 1;
        Object.keys(st.days).sort().slice(0, -120).forEach(function (k) { delete st.days[k]; });
        writeJSON(LS_LOCAL_STATS, st);
    }

    /* ───────────── Thống kê cho admin ───────────── */
    /** Lỗi JS + Web Vitals (supabase/migrations/009_client_telemetry.sql). Không có Supabase → null. */
    function telemetry(days) {
        days = Math.max(1, Math.min(Number(days) || 7, 90));
        if (!remote()) return Promise.resolve(null);
        return sbFetch("/rest/v1/rpc/admin_telemetry", { method: "POST", body: { p_days: days } });
    }
    /** Phễu sản phẩm + retention (migration 013). Không có Supabase → null. */
    function funnel(days) {
        days = Math.max(1, Math.min(Number(days) || 14, 90));
        if (!remote()) return Promise.resolve(null);
        return sbFetch("/rest/v1/rpc/admin_funnel", { method: "POST", body: { p_days: days } });
    }
    function stats(days) {
        days = Math.max(1, Math.min(Number(days) || 14, 120));
        if (remote()) return sbFetch("/rest/v1/rpc/admin_stats", { method: "POST", body: { p_days: days } });
        var st = localStats();
        var daily = [], games = {}, now = new Date();
        for (var i = days - 1; i >= 0; i--) {
            var dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            var key = todayStr(dt);
            var d = st.days[key] || { visits: 0, visitors: [], plays: {} };
            var plays = 0;
            Object.keys(d.plays).forEach(function (g) { plays += d.plays[g]; games[g] = (games[g] || 0) + d.plays[g]; });
            daily.push({ day: key, visits: d.visits, visitors: d.visitors.length, plays: plays });
        }
        var today = st.days[todayStr()] || { visits: 0, visitors: [], plays: {} };
        var playsToday = 0, playsTotal = 0;
        Object.keys(today.plays).forEach(function (g) { playsToday += today.plays[g]; });
        Object.keys(st.days).forEach(function (k) { Object.keys(st.days[k].plays).forEach(function (g) { playsTotal += st.days[k].plays[g]; }); });
        return Promise.resolve({
            daily: daily,
            games: Object.keys(games).map(function (g) { return { game_id: g, plays: games[g] }; }).sort(function (a, b) { return b.plays - a.plays; }),
            totals: { visitors_total: st.all.length, visitors_today: today.visitors.length, plays_today: playsToday, plays_total: playsTotal }
        });
    }

    /* ───────────── Quyền admin ───────────── */
    function checkAdmin() {
        if (!remote()) return Promise.resolve({ ok: true, local: true });
        var s = session();
        if (!s || !s.access_token) return Promise.resolve({ ok: false, reason: "login" });
        return sbFetch("/rest/v1/rpc/is_admin", { method: "POST", body: {} }).then(function (r) {
            return r === true ? { ok: true, local: false } : { ok: false, reason: "forbidden" };
        }).catch(function (e) { return { ok: false, reason: e && e.status === 401 ? "login" : "error" }; });
    }

    global.SiteConfig = {
        DEFAULT: DEFAULT,
        isRemote: remote,
        load: load, save: save, get: function () { return clone(cfg); },
        isGameEnabled: isGameEnabled, gameNote: gameNote, activeEvent: activeEvent, applyGame: applyGame,
        track: track, stats: stats, telemetry: telemetry, funnel: funnel, checkAdmin: checkAdmin, normalize: normalize,
        /** Gọi RPC bất kỳ bằng phiên hiện tại (trang admin: duyệt điểm U.5.6, mùa giải U.6.4). Không có Supabase → null. */
        rpc: function (name, body) {
            if (!remote()) return Promise.resolve(null);
            return sbFetch("/rest/v1/rpc/" + name, { method: "POST", body: body || {} });
        },
        onChange: function (fn) { listeners.push(fn); },
        todayStr: todayStr, escapeHtml: escapeHtml
    };
})(window);
