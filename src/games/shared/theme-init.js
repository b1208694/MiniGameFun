
(function (global) {
    "use strict";
    var KEY_THEME = "mg_theme", KEY_FONT = "mg_font_scale";
    var root = document.documentElement;
    var mq = global.matchMedia ? global.matchMedia("(prefers-color-scheme: dark)") : null;

    function read(k) { try { return global.localStorage.getItem(k); } catch (_) { return null; } }
    function write(k, v) { try { global.localStorage.setItem(k, v); } catch (_) {} }
    function pref() { var t = read(KEY_THEME); return t === "light" || t === "dark" ? t : "auto"; }
    function scale() { var f = read(KEY_FONT); return f === "115" || f === "130" ? Number(f) : 100; }

    function apply() {
        var p = pref();
        var dark = p === "dark" || (p === "auto" && !!mq && mq.matches);
        root.setAttribute("data-theme", dark ? "dark" : "light");
        root.setAttribute("data-theme-pref", p);
        var s = scale();
        if (s === 100) root.removeAttribute("data-font-scale"); else root.setAttribute("data-font-scale", String(s));        var darkCss = document.querySelectorAll("link[data-dark-css]");
        for (var i = 0; i < darkCss.length; i++) /** @type {HTMLLinkElement} */ (darkCss[i]).media = dark ? "all" : "not all";
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute("content", dark ? "#151030" : "#FFF4DC");
        try { global.dispatchEvent(new CustomEvent("mg-theme-change", { detail: { preference: p, theme: dark ? "dark" : "light" } })); } catch (_) {}
    }

    apply();
    if (mq) { if (mq.addEventListener) mq.addEventListener("change", apply); else if (mq.addListener) mq.addListener(apply); }    global.addEventListener("storage", function (e) { if (!e.key || e.key === KEY_THEME || e.key === KEY_FONT) apply(); });    document.addEventListener("DOMContentLoaded", apply);

    global.MGTheme = {
        get: pref,
        set: function (v) { write(KEY_THEME, v === "light" || v === "dark" ? v : "auto"); apply(); },
        getFontScale: scale,
        setFontScale: function (n) { write(KEY_FONT, String(n === 115 || n === 130 ? n : 100)); apply(); }
    };
})(window);
