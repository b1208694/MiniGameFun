// @ts-check
/**
 * player-name.js - Ten nguoi choi dung chung cho game.
 * Nguon ten (theo thu tu): ten tai khoan/khach do Portal gui (MiniGameBridge.userContext.displayName)
 *   -> ho so khach luu trong localStorage ("mg_guest_profile", cung origin voi Portal)
 *   -> ten tu dong "Khach ####" (duoc luu lai de lan sau van giu).
 * Trong Portal o nguoi choi 1 bi khoa (readonly) vi ten lay tu tai khoan; mo game doc lap thi van sua duoc.
 */
(function (global) {
    "use strict";
    var KEY = "mg_guest_profile";
    var INPUT_IDS = ["input-name", "input-name1", "input-name-room"];

    function readProfile() {
        try { return JSON.parse(global.localStorage.getItem(KEY) || "{}") || {}; } catch (_) { return {}; }
    }
    function writeProfile(p) { try { global.localStorage.setItem(KEY, JSON.stringify(p)); } catch (_) {} }
    function autoName() { return "Kh\u00e1ch " + (1000 + Math.floor(Math.random() * 9000)); }

    function inPortal() {
        try { return global.parent && global.parent !== global; } catch (_) { return false; }
    }

    function get() {
        var ctx = global.MiniGameBridge && global.MiniGameBridge.userContext;
        if (ctx && ctx.displayName) return String(ctx.displayName).slice(0, 14);
        var p = readProfile();
        if (!p.displayName || p.displayName === "Ng\u01b0\u1eddi Ch\u01a1i Kh\u00e1ch") {
            p.displayName = autoName();
            writeProfile(p);
        }
        return String(p.displayName).slice(0, 14);
    }

    function fromAccount() {
        var ctx = global.MiniGameBridge && global.MiniGameBridge.userContext;
        return Boolean(ctx && ctx.displayName);
    }

    function apply() {
        var name = get();
        var locked = inPortal() && fromAccount();
        INPUT_IDS.forEach(function (id) {
            var el = /** @type {HTMLInputElement} */ (document.getElementById(id));
            if (!el) return;
            {
                el.value = name;
                try { el.dispatchEvent(new Event("input", { bubbles: true })); } catch (_) {}
            }
            if (locked) {
                el.readOnly = true;
                el.title = "T\u00ean l\u1ea5y t\u1eeb t\u00e0i kho\u1ea3n \u2014 \u0111\u1ed5i \u1edf tab H\u1ed3 s\u01a1 tr\u00ean Portal";
                el.classList.add("is-account-name");
            }
        });
    }

    global.PlayerName = { get: get, apply: apply };
    global.addEventListener("load", function () { setTimeout(apply, 0); });
    global.addEventListener("portal-user-context", apply);
})(window);
