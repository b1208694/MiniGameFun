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

    const fmt = (bytes) => (bytes >= 1048576 ? (bytes / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(bytes / 1024)) + " KB");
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
                    if (global.confirm("Xóa bản offline của game này để giải phóng " + fmt(cur.bytes) + "?")) post({ type: "UNCACHE_GAME", id: gameId });
                    return;
                }
                if (!navigator.onLine) { toast({ icon: "📶", title: "Đang mất mạng", text: "Kết nối mạng để tải game về máy." }); return; }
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
            btn.setAttribute("aria-label", pct + "% — đang tải game để chơi offline");
        } else if (info.cached) {
            btn.textContent = "✅ Offline";
            btn.setAttribute("aria-label", "Offline — đã tải, chơi được khi mất mạng. Bấm để xóa bản offline");
            btn.title = "Đã có trên máy (" + fmt(info.bytes) + ") — bấm để xóa";
        } else {
            btn.textContent = "⬇️ Offline · " + fmt(info.bytes);
            btn.setAttribute("aria-label", "Offline · " + fmt(info.bytes) + " — tải game về máy để chơi khi mất mạng");
            btn.title = "Tải về để chơi offline";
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
        bar.innerHTML = '<span>✨ Đã có bản mới</span>';
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-3d";
        btn.textContent = "Cập nhật";
        btn.addEventListener("click", () => {
            btn.disabled = true;
            if (reg.waiting) reg.waiting.postMessage({ type: "SKIP_WAITING" });
        });
        const later = document.createElement("button");
        later.type = "button";
        later.className = "sw-update-later";
        later.setAttribute("aria-label", "Để sau");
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
                        ? { icon: "✅", kind: "gold", title: "Đã tải xong", text: "Game này chơi được cả khi mất mạng." }
                        : { icon: "⚠️", title: "Tải chưa xong", text: "Mạng chập chờn — bấm tải lại nhé." });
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

    global.OfflineUI = { decorate, refresh: () => post({ type: "GAME_STATUS" }) };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(window);
