/**
 * onboarding.js - Chào mừng 30 giây (U.4.4): lần đầu vào, gợi ý 1 game theo thiết bị.
 *  - Cảm ứng → Chém Trái Cây (thêm lựa chọn Rắn Săn Mồi); bàn phím/chuột → Nối Từ.
 *  - Chỉ hiện một lần (localStorage mg_onboarded), bỏ qua được. Không hiện khi vào thẳng link game,
 *    đã có lịch sử chơi, hoặc đã đánh dấu mg_onboarded (E2E fixture đặt sẵn khóa này).
 *  - Đợi các hộp thoại khác (ví dụ đặt tên người chơi) đóng xong mới hiện.
 */
(function (global) {
    "use strict";
    var KEY = "mg_onboarded";

    function touchDevice() { return Boolean(global.matchMedia && global.matchMedia("(pointer: coarse)").matches); }
    function pick() {
        return touchDevice()
            ? { main: "chemtraicay", alt: "ransanmoi", why: "Chạm và vuốt là chơi được ngay, một ván chỉ khoảng 1 phút." }
            : { main: "noitu", alt: "", why: "Chỉ cần bàn phím: gõ từ nối tiếp, ván nhanh gọn." };
    }
    function game(id) { return (typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES : []).filter(function (g) { return g.id === id; })[0]; }
    function seen() { try { return Boolean(global.localStorage.getItem(KEY)); } catch (_) { return true; } }
    function mark() { try { global.localStorage.setItem(KEY, "1"); } catch (_) {} }
    function played() { try { return Object.keys(JSON.parse(global.localStorage.getItem("mg_play_log") || "{}")).length > 0; } catch (_) { return false; } }
    function otherModalOpen() { return Boolean(document.querySelector(".portal-modal-backdrop:not(.hidden):not(#welcome-modal)")); }

    function show() {
        var p = pick(), g = game(p.main);
        if (!g || document.getElementById("welcome-modal")) return;
        mark();   // hiện một lần: đã thấy là đủ, dù người chơi bỏ qua
        var prev = document.activeElement;
        var root = document.createElement("div");
        root.id = "welcome-modal"; root.className = "portal-modal-backdrop welcome-backdrop";
        root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-labelledby", "welcome-title");
        var card = document.createElement("div"); card.className = "portal-modal-card welcome-card";
        var h = document.createElement("h2"); h.id = "welcome-title"; h.textContent = "Chào mừng bạn đến MiniGame Hub!";
        var sub = document.createElement("p"); sub.className = "welcome-sub";
        sub.textContent = "Chưa biết chơi gì? Thử ngay " + g.title + ". " + p.why;
        var icon = document.createElement("div"); icon.className = "welcome-icon"; icon.setAttribute("aria-hidden", "true"); icon.textContent = g.icon;
        var actions = document.createElement("div"); actions.className = "welcome-actions";

        function close(launchId) {
            root.remove();
            if (prev && prev.focus && !launchId) { try { prev.focus(); } catch (_) {} }
            var target = launchId && game(launchId);
            if (target && global.portalApp) global.portalApp.launchGame(target);
        }
        function btn(label, cls, fn) { var b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = label; b.addEventListener("click", fn); actions.appendChild(b); return b; }
        var first = btn("▶ Chơi ngay", "btn-3d welcome-play", function () { close(p.main); });
        var alt = p.alt && game(p.alt);
        if (alt) btn("Thử " + alt.icon + " Rắn Săn Mồi", "btn-3d-ghost welcome-alt", function () { close(p.alt); });
        btn("Để sau", "btn-3d-ghost welcome-skip", function () { close(); });

        card.append(icon, h, sub, actions);
        root.appendChild(card);
        root.addEventListener("click", function (e) { if (e.target === root) close(); });
        root.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
        document.body.appendChild(root);
        first.focus();
    }

    function init() {
        if (seen() || played()) return;
        if (global.location.hash && global.location.hash.length > 1) return;   // vào thẳng một game
        var tries = 0;
        (function wait() {
            if (seen()) return;
            if (document.body.classList.contains("is-playing")) return;
            if (otherModalOpen()) { if (tries++ < 15) global.setTimeout(wait, 1000); return; }
            show();
        })();
    }

    global.Onboarding = { show: show, _pick: pick };
    function start() { global.setTimeout(init, 1200); }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})(window);
