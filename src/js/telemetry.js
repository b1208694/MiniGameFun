// @ts-check
/**
 * telemetry.js - Báo lỗi JS (U.7.1) + Web Vitals thực tế (U.7.2), ẩn danh.
 *  - Ghi qua RPC report_error / report_vitals (supabase/migrations/009_client_telemetry.sql).
 *  - Không gửi khi: chưa cấu hình Supabase, bật Do Not Track, đang chạy localhost/127.0.0.1.
 *  - Lỗi trong game con đến qua MiniGameBridge (GAME_ERROR) → bridge-host.js gọi Telemetry.reportError.
 *  - Mã khách dùng chung khóa mg_visitor_id với site-config.js (thống kê truy cập).
 * Nạp sớm (ngay sau config.js) để bắt được lỗi của các script sau.
 */
(function (global) {
    const MAX_ERRORS_PER_PAGE = 10;
    const sent = new Set();
    let errorCount = 0;

    function cfg() { return (global.APP_CONFIG && global.APP_CONFIG.supabase) || {}; }
    function enabled() {
        const c = cfg();
        if (!c.url || !c.anonKey) return false;
        if (global.navigator && global.navigator.doNotTrack === "1") return false;
        const h = global.location.hostname;
        let local = false;
        try { local = global.localStorage.getItem("mg_telemetry_local") === "1"; } catch (_) {} // bật khi test E2E
        if ((h === "localhost" || h === "127.0.0.1" || h === "[::1]") && !local) return false;
        return true;
    }

    function visitorId() {
        let id = "";
        try { id = global.localStorage.getItem("mg_visitor_id") || ""; } catch (_) {}
        if (!/^[a-z0-9]{8,64}$/.test(id)) {
            const bytes = global.crypto && global.crypto.getRandomValues ? Array.from(global.crypto.getRandomValues(new Uint8Array(12))) : [Date.now() % 255];
            id = ("v" + bytes.map((b) => b.toString(36).padStart(2, "0")).join("")).replace(/[^a-z0-9]/g, "").slice(0, 32);
            try { global.localStorage.setItem("mg_visitor_id", id); } catch (_) {}
        }
        return id;
    }

    function device() {
        const coarse = global.matchMedia && global.matchMedia("(pointer: coarse)").matches;
        const w = Math.min(global.screen ? global.screen.width : global.innerWidth, global.innerWidth || 9999);
        if (coarse && w < 768) return "mobile";
        if (coarse) return "tablet";
        return "desktop";
    }

    function pageId() {
        const m = (global.location.pathname || "").match(/\/games\/([a-z0-9_]+)\//);
        return m ? "games/" + m[1] : "portal";
    }

    function rpc(name, body) {
        const c = cfg();
        try {
            return fetch(c.url.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
                method: "POST",
                keepalive: true,
                headers: { apikey: c.anonKey, Authorization: "Bearer " + c.anonKey, "Content-Type": "application/json" },
                body: JSON.stringify(body)
            }).catch(() => {});
        } catch (_) { return null; }
    }

    // Bỏ origin và ?query khỏi đường dẫn file để gộp lỗi theo file
    function cleanSource(src) {
        if (!src) return "";
        try {
            const u = new URL(src, global.location.href);
            if (u.origin !== global.location.origin) return u.hostname;
            return u.pathname.replace(/^\//, "");
        } catch (_) { return String(src).slice(0, 200); }
    }

    /** info: { message, source?, line?, page? } */
    function reportError(info) {
        if (!info || !enabled() || errorCount >= MAX_ERRORS_PER_PAGE) return;
        const message = String(info.message || "").replace(/\s+/g, " ").trim().slice(0, 300);
        // "Script error." = lỗi script khác origin, không có thông tin; ResizeObserver: cảnh báo vô hại của trình duyệt
        if (!message || message === "Script error." || /ResizeObserver loop/i.test(message)) return;
        const source = cleanSource(info.source);
        const line = Number(info.line) || 0;
        const page = /^[a-z0-9_/.-]{1,64}$/.test(info.page || "") ? info.page : pageId();
        const key = page + "|" + message + "|" + source + "|" + line;
        if (sent.has(key)) return;
        sent.add(key);
        errorCount++;
        rpc("report_error", {
            p_page: page, p_message: message, p_source: source, p_line: line,
            p_device: device(), p_version: String((global.APP_CONFIG && global.APP_CONFIG.version) || "").slice(0, 16), p_visitor: visitorId()
        });
    }

    global.addEventListener("error", (e) => {
        if (!(e instanceof ErrorEvent)) return; // lỗi tải ảnh/script (không phải lỗi JS)
        reportError({ message: e.message || (e.error && e.error.message), source: e.filename, line: e.lineno });
    });
    global.addEventListener("unhandledrejection", (e) => {
        const r = e.reason;
        const msg = r && r.message ? r.message : String(r);
        // Lỗi mạng khi mất kết nối không phải lỗi code
        if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return;
        reportError({ message: "Promise: " + msg, source: r && r.stack ? (String(r.stack).match(/https?:\/\/[^\s)]+/) || [""])[0].replace(/:\d+:\d+$/, "") : "" });
    });

    /* ───────────── Web Vitals ───────────── */
    const vitals = { lcp: null, inp: null, cls: 0, fcp: null, ttfb: null };
    function observe(type, cb, opts) {
        try {
            const po = new PerformanceObserver((list) => list.getEntries().forEach(cb));
            po.observe(Object.assign({ type, buffered: true }, opts || {}));
        } catch (_) {}
    }
    // LCP: phần tử lớn nhất trước lần tương tác đầu
    let interacted = false;
    observe("largest-contentful-paint", (e) => { if (!interacted) vitals.lcp = e.startTime; });
    ["pointerdown", "keydown"].forEach((t) => global.addEventListener(t, () => { interacted = true; }, { once: true, capture: true }));
    // CLS: cửa sổ phiên lớn nhất (khoảng cách < 1s, dài ≤ 5s)
    let win = 0, winStart = 0, winLast = 0;
    observe("layout-shift", (e) => {
        if (e.hadRecentInput) return;
        if (win && e.startTime - winLast < 1000 && e.startTime - winStart < 5000) { win += e.value; } else { win = e.value; winStart = e.startTime; }
        winLast = e.startTime;
        if (win > vitals.cls) vitals.cls = win;
    });
    // INP (xấp xỉ): độ trễ tương tác lớn nhất — đủ chính xác khi số tương tác ít như ở sảnh game
    observe("event", (e) => { if (e.interactionId && (vitals.inp === null || e.duration > vitals.inp)) vitals.inp = e.duration; }, { durationThreshold: 40 });
    observe("paint", (e) => { if (e.name === "first-contentful-paint") vitals.fcp = e.startTime; });
    try {
        const nav = /** @type {PerformanceNavigationTiming} */ (performance.getEntriesByType("navigation")[0]);
        if (nav) vitals.ttfb = nav.responseStart;
    } catch (_) {}

    let vitalsSent = false;
    function sendVitals() {
        if (vitalsSent || !enabled() || vitals.lcp === null) return;
        vitalsSent = true;
        const r = (v, d) => (v === null ? null : Number(v.toFixed(d)));
        rpc("report_vitals", {
            p_page: pageId(), p_device: device(),
            p_lcp: r(vitals.lcp, 0), p_inp: r(vitals.inp, 0), p_cls: r(vitals.cls, 4), p_fcp: r(vitals.fcp, 0), p_ttfb: r(vitals.ttfb, 0),
            p_visitor: visitorId()
        });
    }
    global.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") sendVitals(); });
    global.addEventListener("pagehide", sendVitals);

    global.Telemetry = { reportError, vitals: () => Object.assign({}, vitals), enabled };
})(window);
