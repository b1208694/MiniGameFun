/**
 * event-fx.js - Hiệu ứng rơi theo sự kiện (tuyết, tim, cánh hoa, pháo giấy, sao, emoji tùy chọn).
 * Một canvas phủ toàn màn hình, pointer-events:none (không cản chạm/bấm), tự dừng khi tab ẩn.
 * Tôn trọng cài đặt "Hiệu ứng" của người chơi (mg_fx_level: full/lite/off) và prefers-reduced-motion.
 * Dùng chung cho Portal, các game (qua site-guard.js) và trang admin (xem thử).
 */
(function (global) {
    "use strict";

    var KINDS = ["none", "snow", "emoji", "petals", "hearts", "confetti", "stars"];
    var canvas = null, ctx = null, raf = 0, parts = [], cur = null;
    var W = 0, H = 0, dpr = 1, last = 0, sprite = null, running = false;

    function fxLevel() {
        if (global.EventFXForce) return "full";   // trang admin: luôn xem thử được hiệu ứng
        try {
            var v = global.localStorage.getItem("mg_fx_level");
            if (v === "full" || v === "lite" || v === "off") return v;
            if (global.localStorage.getItem("mg_fx_3d") === "off") return "off";
        } catch (_) {}
        try { if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) return "off"; } catch (_) {}
        return "full";
    }

    function glyphFor(kind, emoji) {
        if (kind === "hearts") return "💖";
        if (kind === "petals") return "🌸";
        if (kind === "stars") return "✨";
        if (kind === "emoji") return emoji || "🎉";
        return "";
    }

    function makeSprite(glyph) {
        if (!glyph) return null;
        var c = document.createElement("canvas");
        c.width = c.height = 64;
        var g = c.getContext("2d");
        g.font = "48px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
        g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(glyph, 32, 36);
        return c;
    }

    function targetCount() {
        var lv = Math.max(1, Math.min(3, Number(cur && cur.effectLevel) || 2));
        var n = Math.min(90, Math.max(22, W / 16)) * [0.55, 1, 1.7][lv - 1];
        if (cur && cur.effect !== "snow" && cur.effect !== "confetti") n *= 0.5;   // emoji to hơn nên thưa hơn, đỡ che game
        if (fxLevel() === "lite") n *= 0.5;
        return Math.round(n);
    }

    function spawn(initial) {
        var kind = cur.effect;
        var big = kind === "snow" ? 2 + Math.random() * 3.5 : 8 + Math.random() * 9;
        var p = {
            x: Math.random() * W,
            y: initial ? Math.random() * H : -20 - Math.random() * 40,
            r: big,
            vy: (kind === "confetti" ? 55 : 28) + Math.random() * 55 + (kind === "snow" ? big * 6 : 0),
            sway: 10 + Math.random() * 28,
            ph: Math.random() * Math.PI * 2,
            sp: 0.6 + Math.random() * 1.2,
            rot: Math.random() * 6.28,
            vr: (Math.random() - 0.5) * (kind === "confetti" ? 6 : 1.6),
            a: 0.55 + Math.random() * 0.4,
            col: ["#FF5C9D", "#FFC93C", "#34C3FF", "#2FE0A0", "#A78BFA"][Math.floor(Math.random() * 5)]
        };
        return p;
    }

    function resize() {
        if (!canvas) return;
        dpr = Math.min(global.devicePixelRatio || 1, 1.5);
        W = global.innerWidth; H = global.innerHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        canvas.style.width = W + "px"; canvas.style.height = H + "px";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        fit(true);
    }

    function fit(initial) {
        var n = targetCount();
        while (parts.length < n) parts.push(spawn(initial));
        if (parts.length > n) parts.length = n;
    }

    function draw(p) {
        var kind = cur.effect;
        ctx.globalAlpha = p.a;
        if (kind === "snow") {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, 6.2832);
            ctx.fillStyle = "#FFFFFF";
            ctx.fill();
            ctx.lineWidth = 1;
            ctx.strokeStyle = "rgba(120,170,225,.75)";   // viền xanh nhạt để thấy được trên nền sáng
            ctx.stroke();
        } else if (kind === "confetti") {
            ctx.save();
            ctx.translate(p.x, p.y); ctx.rotate(p.rot);
            ctx.fillStyle = p.col;
            ctx.fillRect(-p.r * 0.3, -p.r * 0.5, p.r * 0.6, p.r);
            ctx.restore();
        } else if (sprite) {
            ctx.save();
            ctx.translate(p.x, p.y); ctx.rotate(p.rot * 0.35);
            ctx.drawImage(sprite, -p.r, -p.r, p.r * 2, p.r * 2);
            ctx.restore();
        }
    }

    function frame(t) {
        raf = 0;
        if (!running || !cur) return;
        var dt = Math.min(0.05, (t - last) / 1000 || 0.016);
        last = t;
        ctx.clearRect(0, 0, W, H);
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            p.y += p.vy * dt;
            p.ph += p.sp * dt;
            p.x += Math.sin(p.ph) * p.sway * dt;
            p.rot += p.vr * dt;
            if (p.y > H + 30 || p.x < -40 || p.x > W + 40) parts[i] = spawn(false);
            draw(parts[i]);
        }
        ctx.globalAlpha = 1;
        raf = global.requestAnimationFrame(frame);
    }

    function stop() {
        running = false;
        if (raf) { global.cancelAnimationFrame(raf); raf = 0; }
        if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
        canvas = ctx = null; parts = []; cur = null; sprite = null;
    }

    /** Bật hiệu ứng theo sự kiện ev ({effect, emoji, effectLevel}); effect "none"/thiếu => tắt. */
    function apply(ev) {
        if (!global.document || !document.body) { document.addEventListener("DOMContentLoaded", function () { apply(ev); }); return; }
        stop();
        pendingRestore = null;
        if (!ev || KINDS.indexOf(ev.effect) <= 0) return;
        if (fxLevel() === "off") { pendingRestore = ev; return; }   // bật lại khi người chơi đổi mức hiệu ứng
        cur = { effect: ev.effect, emoji: ev.emoji, effectLevel: ev.effectLevel };
        sprite = makeSprite(glyphFor(cur.effect, cur.emoji));
        canvas = document.createElement("canvas");
        canvas.id = "event-fx";
        canvas.setAttribute("aria-hidden", "true");
        canvas.style.cssText = "position:fixed;left:0;top:0;width:100%;height:100%;z-index:30;pointer-events:none;";
        document.body.appendChild(canvas);
        ctx = canvas.getContext("2d");
        resize();
        running = !document.hidden;
        last = global.performance.now();
        if (running) raf = global.requestAnimationFrame(frame);
    }

    global.addEventListener("resize", function () { if (canvas) resize(); });
    document.addEventListener("visibilitychange", function () {
        if (!cur) return;
        if (document.hidden) { running = false; if (raf) { global.cancelAnimationFrame(raf); raf = 0; } }
        else if (!running) { running = true; last = global.performance.now(); raf = global.requestAnimationFrame(frame); }
    });
    // Người chơi đổi mức hiệu ứng (kể cả ở cổng khi game đang mở trong iframe) -> áp lại ngay
    function refit() {
        if (!cur) return;
        var keep = cur;
        if (fxLevel() === "off") { stop(); pendingRestore = keep; return; }
        fit(false);
    }
    var pendingRestore = null;
    function onLevelChange() {
        if (!cur && pendingRestore && fxLevel() !== "off") { var e = pendingRestore; pendingRestore = null; apply(e); return; }
        refit();
    }
    global.addEventListener("motion-level-change", onLevelChange);
    global.addEventListener("storage", function (e) { if (e.key === "mg_fx_level") onLevelChange(); });

    global.EventFX = { apply: apply, stop: stop, KINDS: KINDS };
})(window);
