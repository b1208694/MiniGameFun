
(function (global) {
    "use strict";

    var KEY = "mg_haptic_on";
    var PATTERNS = {
        tap: 10,
        correct: 18,
        wrong: [45, 35, 45],
        win: [30, 40, 30, 40, 70],
        lose: [90, 50, 140]
    };
    var lastAt = 0;

    function enabled() { try { return global.localStorage.getItem(KEY) !== "0"; } catch (_) { return true; } }
    function reducedMotion() {
        if (global.Motion && typeof global.Motion.level === "function") return global.Motion.level() !== "full";
        return !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }
    function plugin() { return global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.Haptics; }

    
    function vibrate(pattern) {
        try {
            if (!enabled() || reducedMotion()) return false;
            var p = pattern == null ? PATTERNS.tap : pattern;
            var cap = plugin();
            if (cap) {
                var total = Array.isArray(p) ? p.reduce(function (a, b) { return a + b; }, 0) : p;
                if (cap.vibrate) cap.vibrate({ duration: Math.min(total, 400) });
                else if (cap.impact) cap.impact({ style: total > 40 ? "HEAVY" : "LIGHT" });
                return true;
            }
            if (global.navigator && global.navigator.vibrate) return global.navigator.vibrate(p);
        } catch (_) {  }
        return false;
    }

    
    function semantic(kind, capType, capImpact) {
        try {
            if (!enabled() || reducedMotion()) return false;
            var now = Date.now();
            if (now - lastAt < 60) return false; // Prevent repeated pulses in quick succession.
            lastAt = now;
            var cap = plugin();
            if (cap && cap.notification && capType) { cap.notification({ type: capType }); return true; }
            if (cap && cap.impact && capImpact) { cap.impact({ style: capImpact }); return true; }
        } catch (_) {  }
        return vibrate(PATTERNS[kind]);
    }

    var api = {
        vibrate: vibrate,
        tap: function () { return semantic("tap", null, "LIGHT"); },
        correct: function () { return semantic("correct", "SUCCESS", "LIGHT"); },
        wrong: function () { return semantic("wrong", "ERROR", "MEDIUM"); },
        win: function () { return semantic("win", "SUCCESS", "HEAVY"); },
        lose: function () { return semantic("lose", "ERROR", "HEAVY"); },
        isEnabled: enabled,
        
        forSound: function (name) {
            switch (name) {
                case "success": return api.correct();
                case "error": return api.wrong();
                case "win":
                case "record": return api.win();
                case "lose": return api.lose();
                default: return false;
            }
        }
    };
    global.Haptics = api;
})(window);
