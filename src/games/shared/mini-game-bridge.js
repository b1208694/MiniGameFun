/**
 * mini-game-bridge.js - Cầu nối chuẩn hóa Game Con <-> Portal qua postMessage.
 * Game -> Portal: GAME_READY, GAME_SCORE, GAME_ACHIEVEMENT, PORTAL_BACK (tương thích ngược)
 * Portal -> Game: PORTAL_USER_CONTEXT  (đọc qua MiniGameBridge.userContext / sự kiện "portal-user-context")
 * Chạy độc lập (không trong iframe) thì mọi lệnh gửi là no-op, game vẫn chơi bình thường (Guest).
 */
(function (global) {
    const origin = (global.location.origin && global.location.origin !== "null") ? global.location.origin : "*";
    const VERSION = "1.0.0";

    // gameId lấy từ đường dẫn /games/<gameId>/...
    const m = (global.location.pathname || "").match(/\/games\/([^/]+)\//);
    const GAME_ID = m ? m[1] : "";

    let roundStart = Date.now();

    function postToPortal(type, payload) {
        if (!global.parent || global.parent === global) return;
        try {
            global.parent.postMessage({ type, payload: payload || {} }, origin);
        } catch (_) {}
    }

    const Bridge = {
        gameId: GAME_ID,
        userContext: null,

        /** Gọi khi bắt đầu một ván để tính thời lượng chính xác (tùy chọn). */
        startRound() { roundStart = Date.now(); },

        notifyReady(gameId, version) {
            postToPortal("GAME_READY", { gameId: gameId || GAME_ID, version: version || VERSION });
        },

        /** data: { score, isWin, mode, durationSec?, meta? } — gameId tự điền. */
        submitScore(data) {
            const d = data || {};
            const durationSec = d.durationSec != null ? d.durationSec : Math.round((Date.now() - roundStart) / 1000);
            postToPortal("GAME_SCORE", {
                gameId: d.gameId || GAME_ID,
                mode: d.mode || "default",
                score: Number(d.score) || 0,
                isWin: Boolean(d.isWin),
                durationSec,
                meta: d.meta || {}
            });
            roundStart = Date.now();
        },

        /** data: { achievementKey, value } */
        unlockAchievement(data) {
            const d = data || {};
            postToPortal("GAME_ACHIEVEMENT", {
                gameId: d.gameId || GAME_ID,
                achievementKey: d.achievementKey,
                value: Number(d.value) || 0
            });
        },

        backToPortal() { postToPortal("PORTAL_BACK", {}); }
    };

    global.addEventListener("message", (e) => {
        if (e.source !== global.parent || (origin !== "*" && e.origin !== origin)) return;
        const d = e.data;
        if (d && d.type === "PORTAL_USER_CONTEXT" && d.payload) {
            Bridge.userContext = d.payload;
            try { global.dispatchEvent(new CustomEvent("portal-user-context", { detail: d.payload })); } catch (_) {}
        }
    });

    global.MiniGameBridge = Bridge;

    // Báo Portal biết game đã sẵn sàng (Portal sẽ gửi lại thông tin người chơi)
    function ready() { if (GAME_ID) Bridge.notifyReady(GAME_ID, VERSION); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready);
    else ready();
})(window);
