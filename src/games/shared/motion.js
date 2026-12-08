// @ts-check
/* Shared motion preference for Portal and games. */
(function (global) {
    "use strict";
    const KEY = "mg_fx_level";
    const valid = (level) => level === "full" || level === "lite" || level === "off";
    let chosen = false;
    function read(key) { try { return global.localStorage.getItem(key); } catch (_) { return null; } }
    function initial() {
        const saved = read(KEY);
        if (valid(saved)) { chosen = true; return saved; }
        if (read("mg_fx_3d") === "off") { chosen = true; return "off"; }
        try { if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) return "off"; } catch (_) {}
        return "full";
    }
    let current = initial();
    function apply(level, persist) {
        if (!valid(level)) return current;
        current = level;
        if (persist) {
            chosen = true;
            try { global.localStorage.setItem(KEY, level); } catch (_) {}
        }
        if (global.document && document.documentElement) document.documentElement.setAttribute("data-fx-level", current);
        try { global.dispatchEvent(new CustomEvent("motion-level-change", { detail: { level: current } })); } catch (_) {}
        return current;
    }
    const Motion = { level: () => current, set: (level) => apply(level, true), hasUserChoice: () => chosen };
    global.Motion = Motion;
    apply(current, false);
    try {
        const media = global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)");
        if (media) media.addEventListener("change", (e) => { if (!chosen) apply(e.matches ? "off" : "full", false); });
    } catch (_) {}
    document.addEventListener("visibilitychange", () => {
        if (global.document) document.documentElement.classList.toggle("is-hidden", document.hidden);
    });
})(window);
