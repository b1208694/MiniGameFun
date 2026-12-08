// @ts-check
/**
 * mini-game-bridge.js - Cầu nối chuẩn hóa Game Con <-> Portal qua postMessage.
 * Game -> Portal: GAME_READY, GAME_START (mỗi ván, phễu U.7.3), GAME_ROUND_START (xin phiên chơi, U.3.2), GAME_SCORE, GAME_ACHIEVEMENT, GAME_ERROR (lỗi JS, U.7.1), GAME_ONLINE_RESULT (U.3.3), PORTAL_BACK (tương thích ngược)
 * Portal -> Game: PORTAL_USER_CONTEXT  (đọc qua MiniGameBridge.userContext / sự kiện "portal-user-context")
 *                 PORTAL_SESSION { seed } (U.3.2, chỉ khi đã đăng nhập: MiniGameBridge.session / sự kiện "portal-session")
 * Chạy độc lập (không trong iframe) thì mọi lệnh gửi là no-op, game vẫn chơi bình thường (Guest).
 */
(function (global) {
    const origin = (global.location.origin && global.location.origin !== "null") ? global.location.origin : "*";
    const VERSION = "1.0.0";
    const PORTAL_MESSAGES = new Set(["PORTAL_USER_CONTEXT", "PORTAL_FX_LEVEL", "GAME_SCORE_RESULT", "PORTAL_SESSION"]);

    // gameId lấy từ đường dẫn /games/<gameId>/...
    const m = (global.location.pathname || "").match(/\/games\/([^/]+)\//);
    const GAME_ID = m ? m[1] : "";

    let roundStart = Date.now();
    let roundOpen = false;   // true từ lúc báo GAME_START đến khi nộp điểm

    function markStart() {
        if (roundOpen) return;
        roundOpen = true;
        postToPortal("GAME_START", { gameId: GAME_ID });
    }

    /**
     * @param {import("../../../types/bridge").GameToPortalMessage["type"]} type
     * @param {Record<string, unknown>} [payload]
     */
    function postToPortal(type, payload) {
        if (!global.parent || global.parent === global) return;
        try {
            global.parent.postMessage({ type, payload: payload || {} }, origin);
        } catch (_) {}
    }

    /** @type {import("../../../types/bridge").MiniGameBridgeApi} */
    const Bridge = {
        gameId: GAME_ID,
        userContext: null,
        lastResult: null,
        /** U.3.2: phiên chơi máy chủ cấp cho ván hiện tại ({ seed }), null khi chơi Khách/offline. */
        session: null,

        /** Gọi khi bắt đầu một ván để tính thời lượng chính xác (tùy chọn). Portal xin phiên chơi mới (nếu đã đăng nhập). */
        startRound() {
            roundStart = Date.now();
            markStart();
            postToPortal("GAME_ROUND_START", { gameId: GAME_ID });
        },

        notifyReady(gameId, version) {
            postToPortal("GAME_READY", { gameId: gameId || GAME_ID, version: version || VERSION });
        },

        /** data: { score, isWin, mode, durationSec?, meta?, log? } — gameId tự điền.
         *  log (tùy chọn, game có seed): mảng thao tác rút gọn để máy chủ chấm lại (U.3.2), tối đa 2000 phần tử. */
        submitScore(data) {
            const d = data || {};
            const durationSec = d.durationSec != null ? d.durationSec : Math.round((Date.now() - roundStart) / 1000);
            const payload = {
                gameId: d.gameId || GAME_ID,
                mode: d.mode || "default",
                score: Number(d.score) || 0,
                isWin: Boolean(d.isWin),
                durationSec,
                meta: d.meta || {}
            };
            if (Array.isArray(d.log) && d.log.length) payload.log = d.log.slice(0, 2000);
            postToPortal("GAME_SCORE", payload);
            Bridge.session = null;
            roundStart = Date.now();
            roundOpen = false;
        },

        /** data: { achievementKey, value } */
        unlockAchievement(data) {
            /** @type {{gameId?: string, achievementKey?: string, value?: number}} */
            const d = data || {};
            postToPortal("GAME_ACHIEVEMENT", {
                gameId: d.gameId || GAME_ID,
                achievementKey: d.achievementKey,
                value: Number(d.value) || 0
            });
        },

        /** U.3.3: tóm tắt kết quả trận online đã băm (do MiniNet.reportResult tạo). Portal gửi RPC report_online_match khi đã đăng nhập. */
        /** @param {{ gameId?: string, matchId: string, role: string, summary: string, hash: string }} r */
        reportOnlineResult(r) {
            const d = r || /** @type {any} */ ({});
            postToPortal("GAME_ONLINE_RESULT", {
                gameId: d.gameId || GAME_ID,
                matchId: String(d.matchId || "").slice(0, 64),
                role: d.role === "host" ? "host" : "guest",
                summary: String(d.summary || "").slice(0, 300),
                hash: String(d.hash || "").slice(0, 64)
            });
        },

        backToPortal() { postToPortal("PORTAL_BACK", {}); }
    };

    global.addEventListener("message", (e) => {
        if (e.source !== global.parent || (origin !== "*" && e.origin !== origin)) return;
        const d = e.data;
        if (!d || !PORTAL_MESSAGES.has(d.type)) return;
        if (d && d.type === "PORTAL_USER_CONTEXT" && d.payload) {
            Bridge.userContext = d.payload;
            if (global.Motion && ["full", "lite", "off"].includes(d.payload.fxLevel)) global.Motion.set(d.payload.fxLevel);
            if (Number.isFinite(Number(d.payload.hudOffset))) document.documentElement.style.setProperty("--portal-hud-offset", Math.max(0, Number(d.payload.hudOffset)) + "px");
            try { global.dispatchEvent(new CustomEvent("portal-user-context", { detail: d.payload })); } catch (_) {}
        } else if (d && d.type === "PORTAL_FX_LEVEL" && d.payload) {
            if (global.Motion && ["full", "lite", "off"].includes(d.payload.level)) global.Motion.set(d.payload.level);
            try { global.dispatchEvent(new CustomEvent("portal-fx-level", { detail: d.payload })); } catch (_) {}
        } else if (d && d.type === "PORTAL_SESSION" && d.payload) {
            const seed = Number(d.payload.seed);
            Bridge.session = Number.isFinite(seed) ? { seed } : null;
            try { global.dispatchEvent(new CustomEvent("portal-session", { detail: Bridge.session })); } catch (_) {}
        } else if (d && d.type === "GAME_SCORE_RESULT" && d.payload) {
            Bridge.lastResult = d.payload; Bridge.lastResultAt = Date.now();
            try { global.dispatchEvent(new CustomEvent("portal-score-result", { detail: d.payload })); } catch (_) {}
        }
    });

    function syncFrameVisibility() {
        try {
            const frame = global.frameElement;
            const visible = !document.hidden && (!frame || (frame.getClientRects().length > 0 && getComputedStyle(frame).display !== "none" && frame.getBoundingClientRect().width > 0 && frame.getBoundingClientRect().height > 0));
            document.documentElement.classList.toggle("is-hidden", !visible);
        } catch (_) {}
    }
    global.addEventListener("resize", syncFrameVisibility);
    document.addEventListener("visibilitychange", syncFrameVisibility);
    try { if (global.parent !== global && global.parent.document) new MutationObserver(syncFrameVisibility).observe(global.parent.document.documentElement, { attributes: true, childList: true, subtree: true }); } catch (_) {}

    // Lỗi JS trong game → Portal ghi ẩn danh (js/telemetry.js). Tối đa 10 lỗi khác nhau mỗi lần mở game.
    const errSeen = new Set();
    function forwardError(message, source, line) {
        const msg = String(message || "").slice(0, 300);
        const key = msg + "|" + source + "|" + line;
        if (!msg || errSeen.size >= 10 || errSeen.has(key)) return;
        errSeen.add(key);
        postToPortal("GAME_ERROR", { gameId: GAME_ID, message: msg, source: String(source || "").slice(0, 300), line: Number(line) || 0 });
    }
    global.addEventListener("error", (e) => {
        if (e instanceof ErrorEvent) forwardError(e.message || (e.error && e.error.message), e.filename, e.lineno);
    });
    global.addEventListener("unhandledrejection", (e) => {
        const r = e.reason;
        const msg = r && r.message ? r.message : String(r);
        if (!/Failed to fetch|NetworkError|Load failed/i.test(msg)) forwardError("Promise: " + msg, "", 0);
    });

    // Game nào không gọi startRound(): coi lần chạm/bấm phím đầu tiên của ván là lúc bắt đầu.
    ["pointerdown", "keydown"].forEach((t) => global.addEventListener(t, markStart, { capture: true, passive: true }));

    global.MiniGameBridge = Bridge;

    // Báo Portal biết game đã sẵn sàng (Portal sẽ gửi lại thông tin người chơi)
    function ready() { if (GAME_ID) Bridge.notifyReady(GAME_ID, VERSION); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
    else ready();
})(window);
