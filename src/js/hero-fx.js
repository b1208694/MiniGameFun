/**
 * hero-fx.js - hero nghieng theo con tro / con quay + parallax nhe (6F.6).
 * Chi doi bien CSS --hx/--hy (-1..1) tren .hero-showcase; CSS dung transform/translate.
 * Tat khi: prefers-reduced-motion, data-fx-level="off", dang choi (body.is-playing), nguoi dung tat bang cong tac.
 */
(function () {
    "use strict";
    var hero = document.querySelector(".hero-showcase");
    var btn = document.getElementById("btn-hero-tilt");
    if (!hero) return;

    var KEY = "mgh_hero_tilt";
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    var coarse = window.matchMedia("(pointer: coarse)").matches;
    var enabled = true, raf = 0, tx = 0, ty = 0, listening = false;

    try { var saved = localStorage.getItem(KEY); if (saved === "0") enabled = false; else if (saved === "1") enabled = true; else enabled = !coarse; } catch (e) { enabled = !coarse; }

    function blocked() {
        return reduce.matches || document.documentElement.getAttribute("data-fx-level") === "off" || document.body.classList.contains("is-playing");
    }
    function apply() {
        raf = 0;
        hero.style.setProperty("--hx", tx.toFixed(3));
        hero.style.setProperty("--hy", ty.toFixed(3));
    }
    function push(x, y) {
        if (!enabled || blocked()) return;
        tx = Math.max(-1, Math.min(1, x));
        ty = Math.max(-1, Math.min(1, y));
        if (!raf) raf = requestAnimationFrame(apply);
    }
    function reset() { tx = 0; ty = 0; if (!raf) raf = requestAnimationFrame(apply); }

    function onMove(e) {
        var r = hero.getBoundingClientRect();
        push(((e.clientX - r.left) / r.width - 0.5) * 2, ((e.clientY - r.top) / r.height - 0.5) * 2);
    }
    function onOrient(e) {
        if (e.gamma == null || e.beta == null) return;
        push(e.gamma / 30, (e.beta - 45) / 30);
    }
    function listen() {
        if (listening) return;
        listening = true;
        if (!coarse) {
            hero.addEventListener("pointermove", onMove, { passive: true });
            hero.addEventListener("pointerleave", reset, { passive: true });
        } else {
            window.addEventListener("deviceorientation", onOrient, { passive: true });
        }
    }
    function unlisten() {
        listening = false;
        hero.removeEventListener("pointermove", onMove);
        hero.removeEventListener("pointerleave", reset);
        window.removeEventListener("deviceorientation", onOrient);
        reset();
    }
    function paint() {
        if (btn) {
            btn.setAttribute("aria-pressed", enabled ? "true" : "false");
            btn.classList.toggle("is-off", !enabled);
        }
    }
    function start() {
        // iOS can yeu cau quyen con quay, chi xin khi nguoi dung bam cong tac
        if (coarse && typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") {
            DeviceOrientationEvent.requestPermission().then(function (s) {
                if (s === "granted") listen(); else { enabled = false; paint(); }
            }).catch(function () { enabled = false; paint(); });
        } else listen();
    }
    function setEnabled(v) {
        enabled = v;
        try { localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) { /* storage bi chan */ }
        paint();
        if (v) start(); else unlisten();
    }

    if (btn) btn.addEventListener("click", function () { setEnabled(!enabled); });
    paint();
    // Tren iOS chi bat khi nguoi dung chu dong bam; noi khac tu bat neu da bat
    var needsPerm = coarse && typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function";
    if (enabled && !needsPerm) listen();
    if (blocked() && btn) btn.hidden = reduce.matches;
})();
