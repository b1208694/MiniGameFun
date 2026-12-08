// @ts-check
/**
 * offline-ui.js - Giao diện PWA offline (U.2.1)
 *  - Đăng ký Service Worker.
 *  - Nút "Tải offline" trên từng thẻ game (lưu đủ bộ file của game để chơi khi mất mạng).
 *  - Dải "Có bản mới — Cập nhật" khi SW mới đang chờ (không tự đổi code giữa ván).
 * Bản dev (sw.js VERSION = "dev") không cache: nút offline tự ẩn.
 */
(function (global) {
    const sw = navigator.serviceWorker;
    const state = { ready: false, games: {}, busy: {} };
    let reloading = false;

    const tr = (key, vars) => global.MiniI18n.t(key, vars);
    const fmt = (bytes) => (bytes >= 1048576 ? (bytes / 1048576).toFixed(1).replace(".", global.MiniI18n.lang() === "en" ? "." : ",") + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB");
    const toast = (opts) => { if (global.Toast3D) global.Toast3D.show(opts); };

    function post(msg) {
        if (sw && sw.controller) sw.controller.postMessage(msg);
    }

    /** Gắn/cập nhật nút offline vào một thẻ game. Gọi từ portal.js mỗi lần vẽ thẻ. */
    function decorate(card, gameId) {
        const info = state.games[gameId];
        let btn = card.querySelector(".btn-offline");
        if (!state.ready || !info) { if (btn) btn.remove(); return; }
        if (!btn) {
            btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn-offline";
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                const cur = state.games[gameId];
                if (!cur || state.busy[gameId] !== undefined) return;
                if (cur.cached) {
                    if (global.confirm(tr("offline.confirmRemove", { size: fmt(cur.bytes) }))) post({ type: "UNCACHE_GAME", id: gameId });
                    return;
                }
                if (!navigator.onLine) { toast({ icon: "📶", title: tr("offline.lostTitle"), text: tr("offline.lostText") }); return; }
                state.busy[gameId] = 0;
                refreshCards();
                post({ type: "CACHE_GAME", id: gameId });
            });
            const stats = card.querySelector(".card-stats") || card.querySelector(".card-content");
            if (stats) stats.appendChild(btn);
        }
        const pct = state.busy[gameId];
        btn.classList.toggle("is-cached", Boolean(info.cached));
        btn.classList.toggle("is-busy", pct !== undefined);
        if (pct !== undefined) {
            btn.textContent = "⏳ " + pct + "%";
            btn.setAttribute("aria-label", tr("offline.busyAria", { pct }));
        } else if (info.cached) {
            btn.textContent = tr("offline.cached");
            btn.setAttribute("aria-label", tr("offline.cachedAria"));
            btn.title = tr("offline.cachedTitle", { size: fmt(info.bytes) });
        } else {
            btn.textContent = tr("offline.get", { size: fmt(info.bytes) });
            btn.setAttribute("aria-label", tr("offline.getAria", { size: fmt(info.bytes) }));
            btn.title = tr("offline.getTitle");
        }
    }

    function refreshCards() {
        document.querySelectorAll(".game-portal-card[data-game-id]").forEach((c) => decorate(c, /** @type {HTMLElement} */ (c).dataset.gameId));
    }

    function showUpdateBar(reg) {
        if (document.getElementById("sw-update-bar")) return;
        const bar = document.createElement("div");
        bar.id = "sw-update-bar";
        bar.className = "sw-update-bar";
        bar.setAttribute("role", "status");
        bar.innerHTML = '<span data-i18n="update.msg"></span>';
        bar.querySelector("span").textContent = tr("update.msg");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-3d";
        btn.textContent = tr("update.btn");
        btn.setAttribute("data-i18n", "update.btn");
        btn.addEventListener("click", () => {
            btn.disabled = true;
            if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
        });
        const later = document.createElement("button");
        later.type = "button";
        later.className = "sw-update-later";
        later.setAttribute("aria-label", tr("update.later"));
        later.setAttribute("data-i18n-attr", "aria-label:update.later");
        later.textContent = "✕";
        later.addEventListener("click", () => bar.remove());
        bar.append(btn, later);
        document.body.appendChild(bar);
    }

    function watchForUpdate(reg) {
        const check = () => {
            // Chỉ báo khi đã có bản đang chạy (không phải lần cài đầu) và đang ở sảnh
            if (reg.waiting && sw.controller && !document.body.classList.contains("is-playing")) showUpdateBar(reg);
        };
        check();
        reg.addEventListener("updatefound", () => {
            const nw = reg.installing;
            if (nw) nw.addEventListener("statechange", () => { if (nw.state === "installed") check(); });
        });
        // Đang chơi thì đợi về sảnh mới báo
        new MutationObserver(check).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    }

    function init() {
        if (!sw || !global.location.protocol.startsWith("http")) return;
        // App Android (Capacitor) đã đóng gói sẵn mọi file và cập nhật qua bản APK mới: không cần SW, nút offline hay dải "Có bản mới"
        if (global.APP_CONFIG && global.APP_CONFIG.isNativeApp && global.APP_CONFIG.isNativeApp()) return;
        sw.addEventListener("message", (e) => {
            const d = e.data || {};
            if (d.type === "GAME_STATUS") {
                state.ready = d.version !== "dev";
                state.games = d.games || {};
                refreshCards();
            } else if (d.type === "CACHE_PROGRESS") {
                state.busy[d.id] = Math.floor((d.done / Math.max(d.total, 1)) * 100);
                refreshCards();
            } else if (d.type === "CACHE_DONE") {
                const wasBusy = state.busy[d.id] !== undefined;
                delete state.busy[d.id];
                if (state.games[d.id]) state.games[d.id].cached = d.ok;
                refreshCards();
                if (wasBusy) {
                    toast(d.ok
                        ? { icon: "✅", kind: "gold", title: tr("offline.doneTitle"), text: tr("offline.doneText") }
                        : { icon: "⚠️", title: tr("offline.failTitle"), text: tr("offline.failText") });
                }
            }
        });
        sw.addEventListener("controllerchange", () => {
            if (reloading) return;
            // Lần cài đầu cũng đổi controller: chỉ nạp lại khi người chơi đã bấm "Cập nhật"
            if (document.getElementById("sw-update-bar")) { reloading = true; global.location.reload(); return; }
            post({ type: "GAME_STATUS" });
        });
        sw.register("./sw.js").then((reg) => {
            watchForUpdate(reg);
            sw.ready.then(() => post({ type: "GAME_STATUS" }));
        }).catch(() => {});
    }

    global.OfflineUI = { decorate, relocalize: refreshCards, refresh: () => post({ type: "GAME_STATUS" }) };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(window);
