// @ts-check
/**
 * site-guard.js - Chặn game khi admin đã tắt (kể cả mở thẳng link games/<tên>/index.html).
 * Tự nạp js/config.js + js/site-config.js của Portal, đọc cấu hình rồi phủ màn "Đang bảo trì".
 * Lỗi mạng/không có cấu hình => cho chơi bình thường (không chặn nhầm).
 */
(function () {
    "use strict";
    var m = location.pathname.match(/\/games\/([a-z0-9_]+)\//);
    if (!m) return;
    var gameId = m[1];
    var base = location.pathname.replace(/\/games\/.*$/, "/") + "js/";

    function loadScript(src) {
        return new Promise(function (resolve) {
            var s = document.createElement("script");
            s.src = src; s.onload = resolve; s.onerror = resolve;
            document.head.appendChild(s);
        });
    }

    function i18n(key) { return window.MiniI18n ? window.MiniI18n.t(key) : key; }
    function block(note) {
        if (document.getElementById("site-guard")) return;
        try { document.querySelectorAll("audio,video").forEach(function (a) { /** @type {HTMLMediaElement} */ (a).pause(); }); } catch (_) {}
        var home = base.replace(/js\/$/, "index.html");
        var d = document.createElement("div");
        d.id = "site-guard";
        d.setAttribute("role", "alertdialog");
        d.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;padding:24px;background:#FFF4DC;color:#2A1B5D;font-family:Nunito,system-ui,sans-serif;text-align:center;";
        var box = document.createElement("div");
        box.style.cssText = "max-width:420px;background:#fff;border:4px solid #2A1B5D;border-radius:24px;box-shadow:0 8px 0 #2A1B5D;padding:28px 22px;";
        var ico = document.createElement("div"); ico.style.fontSize = "3rem"; ico.textContent = "🛠️";
        var h = document.createElement("h2"); h.style.margin = "8px 0"; h.textContent = i18n("guard.title");
        var p = document.createElement("p"); p.style.cssText = "margin:0 0 16px;font-weight:700;"; p.textContent = note || i18n("guard.text");
        var a = document.createElement("a"); a.href = home; a.textContent = i18n("guard.home");
        a.style.cssText = "display:inline-block;padding:10px 20px;background:#FFC93C;color:#2A1B5D;font-weight:800;border:3px solid #2A1B5D;border-radius:999px;box-shadow:0 3px 0 #2A1B5D;text-decoration:none;";
        box.appendChild(ico); box.appendChild(h); box.appendChild(p); box.appendChild(a);
        d.appendChild(box);
        (document.body || document.documentElement).appendChild(d);
    }

    function run() {
        var chain = window.APP_CONFIG ? Promise.resolve() : loadScript(base + "config.js");
        chain.then(function () { return window.EventFX ? null : loadScript(base + "event-fx.js"); })
            .then(function () { return window.SiteConfig ? null : loadScript(base + "site-config.js"); })
            .then(function () {
                if (!window.SiteConfig) return;
                return window.SiteConfig.load({ apply: false }).then(function () {
                    try { window.SiteConfig.applyGame(); } catch (_) {}
                    if (!window.SiteConfig.isGameEnabled(gameId)) {
                        if (document.body) block(window.SiteConfig.gameNote(gameId));
                        else document.addEventListener("DOMContentLoaded", function () { block(window.SiteConfig.gameNote(gameId)); });
                    }
                });
            }).catch(function () {});
    }
    run();
})();
