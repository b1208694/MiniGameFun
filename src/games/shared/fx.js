// @ts-check
/**
 * fx.js - Hiệu ứng hạt dùng chung (confetti, tia sáng, sao, chữ bay). Mã tự viết, không thư viện.
 *  - MỘT canvas phủ toàn màn hình (pointer-events: none), tạo lười, vòng rAF chỉ chạy khi còn hạt.
 *  - Bể hạt có giới hạn theo thiết bị; tự giảm số hạt khi khung hình chậm (FPS thấp), tự khôi phục.
 *  - Tôn trọng prefers-reduced-motion và công tắc "Hiệu ứng" (localStorage mg_fx_3d = "off"): khi tắt chỉ giữ phản hồi nhẹ.
 * API: FX.confetti(opts), FX.burst(x, y, opts), FX.stars(x, y), FX.sparkle(x, y), FX.floatText(text, x, y, opts),
 *      FX.preset(name, x, y)  // 'win' | 'record' | 'unlock' | 'coin' | 'hit'
 *      FX.shake(el), FX.pop(el), FX.level()  // 'full' | 'lite' | 'off'
 * Tọa độ x, y theo pixel của viewport (clientX/clientY); bỏ trống = giữa màn hình.
 */
(function (global) {
    "use strict";

    const COLORS = ["#FF5C9D", "#FFC93C", "#34C3FF", "#2FE0A0", "#7C5CFF", "#FF8A3D"];
    const parts = [];
    let canvas = null, c2d = null, raf = 0, last = 0;
    let dpr = 1, W = 0, H = 0;
    let capScale = 1;            // tự giảm khi FPS thấp
    let slowFrames = 0, fastFrames = 0;

    function level() {
        return global.Motion ? global.Motion.level() : "full";
    }

    function maxParticles() {
        const base = level() === "full" ? 220 : 70;
        return Math.max(20, Math.floor(base * capScale));
    }

    function ensureCanvas() {
        if (canvas) return true;
        try {
            canvas = document.createElement("canvas");
            canvas.setAttribute("aria-hidden", "true");
            canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;";
            document.body.appendChild(canvas);
            c2d = canvas.getContext("2d");
            resize();
            global.addEventListener("resize", resize);
            return !!c2d;
        } catch (_) { canvas = null; return false; }
    }

    function resize() {
        if (!canvas) return;
        dpr = Math.min(global.devicePixelRatio || 1, 2);
        W = global.innerWidth; H = global.innerHeight;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function rand(a, b) { return a + Math.random() * (b - a); }
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    function add(p) {
        if (parts.length >= maxParticles()) parts.shift();
        parts.push(p);
        if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); }
    }

    function tick(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        // Tự điều chỉnh chất lượng theo FPS
        if (dt > 0.034) { slowFrames++; fastFrames = 0; } else { fastFrames++; slowFrames = Math.max(0, slowFrames - 1); }
        if (slowFrames > 8 && capScale > 0.3) { capScale = Math.max(0.3, capScale - 0.2); slowFrames = 0; }
        if (fastFrames > 180 && capScale < 1) { capScale = Math.min(1, capScale + 0.1); fastFrames = 0; }

        c2d.clearRect(0, 0, W, H);
        for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.life -= dt;
            if (p.life <= 0 || p.y > H + 60) { parts.splice(i, 1); continue; }
            p.vy += p.g * dt;
            p.vx *= p.drag; p.vy *= p.drag;
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.rot += p.vr * dt;
            const a = Math.min(1, p.life / p.fade);
            c2d.save();
            c2d.globalAlpha = a;
            c2d.translate(p.x, p.y);
            c2d.rotate(p.rot);
            if (p.kind === "text") {
                c2d.font = p.font; c2d.textAlign = "center"; c2d.textBaseline = "middle";
                if (p.stroke) { c2d.lineWidth = 5; c2d.strokeStyle = p.stroke; c2d.lineJoin = "round"; c2d.strokeText(p.text, 0, 0); }
                c2d.fillStyle = p.color; c2d.fillText(p.text, 0, 0);
            } else if (p.kind === "star") {
                c2d.fillStyle = p.color; c2d.beginPath();
                for (let k = 0; k < 10; k++) {
                    const r = k % 2 ? p.size * 0.45 : p.size, ang = (Math.PI / 5) * k - Math.PI / 2;
                    c2d.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
                }
                c2d.closePath(); c2d.fill();
            } else if (p.kind === "circle") {
                c2d.fillStyle = p.color; c2d.beginPath(); c2d.arc(0, 0, p.size * 0.5, 0, Math.PI * 2); c2d.fill();
            } else { // giấy
                c2d.fillStyle = p.color;
                c2d.scale(1, Math.cos(p.flip += dt * p.flipSpeed));
                c2d.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
            }
            c2d.restore();
        }
        if (parts.length && !document.hidden) raf = requestAnimationFrame(tick);
        else { raf = 0; c2d.clearRect(0, 0, W, H); }
    }

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; }
        else if (parts.length && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    });
    global.addEventListener("motion-level-change", /** @param {CustomEvent} e */ (e) => {
        if (e.detail && e.detail.level === "off") {
            parts.length = 0;
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
            if (c2d) c2d.clearRect(0, 0, W, H);
        }
    });

    function origin(x, y) {
        return { x: x == null ? global.innerWidth / 2 : x, y: y == null ? global.innerHeight * 0.4 : y };
    }

    /** Pháo giấy bắn lên rồi rơi xuống. */
    function confetti(o) {
        o = o || {};
        if (level() !== "full" || !ensureCanvas()) return;
        const { x, y } = origin(o.x, o.y);
        const n = Math.floor((o.count || 70) * (level() === "full" ? 1 : 0.33));
        const colors = o.colors || COLORS;
        for (let i = 0; i < n; i++) {
            const ang = rand(-Math.PI * 0.95, -Math.PI * 0.05), sp = rand(260, 620) * (o.power || 1);
            add({ kind: "paper", x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: 900, drag: 0.992,
                  rot: rand(0, 6.28), vr: rand(-8, 8), flip: rand(0, 6), flipSpeed: rand(6, 14),
                  size: rand(7, 13), color: pick(colors), life: rand(1.6, 2.6), fade: 0.5 });
        }
    }

    /** Nổ tròn: hạt tỏa đều (mặc định hình tròn nhỏ). */
    function burst(x, y, o) {
        o = o || {};
        if (level() === "off" || !ensureCanvas()) return;
        const p0 = origin(x, y);
        const n = Math.floor((o.count || 24) * (level() === "full" ? 1 : 0.33));
        const colors = o.colors || COLORS;
        for (let i = 0; i < n; i++) {
            const ang = rand(0, Math.PI * 2), sp = rand(80, 360) * (o.power || 1);
            add({ kind: o.kind || "circle", x: p0.x, y: p0.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: o.gravity == null ? 500 : o.gravity,
                  drag: 0.96, rot: rand(0, 6.28), vr: rand(-4, 4), size: rand(o.min || 5, o.max || 11),
                  color: pick(colors), life: rand(0.5, 1.0), fade: 0.35 });
        }
    }

    function stars(x, y) { burst(x, y, { kind: "star", count: 14, colors: ["#FFC93C", "#FFE27A", "#FFFFFF"], min: 8, max: 15, gravity: 260, power: 1.1 }); }
    function sparkle(x, y) { burst(x, y, { kind: "star", count: 8, colors: ["#FFFFFF", "#FFE27A", "#9AE6FF"], min: 5, max: 10, gravity: 40, power: 0.5 }); }

    /** Chữ/emoji bay lên rồi mờ dần (điểm, "+10 XP", "COMBO x3"). */
    function floatText(text, x, y, o) {
        o = o || {};
        if (level() === "off" || !ensureCanvas()) {
            return;
        }
        const p0 = origin(x, y);
        add({ kind: "text", text: String(text), x: p0.x, y: p0.y, vx: rand(-20, 20), vy: -(o.rise || 110), g: 0, drag: 0.985,
              rot: 0, vr: 0, font: "800 " + (o.size || 26) + "px 'Baloo 2','Nunito',system-ui,sans-serif",
              color: o.color || "#FFC93C", stroke: o.stroke || "#2A1B5D", life: o.life || 1.0, fade: 0.4 });
    }

    function preset(name, x, y) {
        const p = origin(x, y);
        switch (name) {
            case "win": confetti({ x: p.x, y: p.y, count: 90 }); stars(p.x, p.y); break;
            case "record": confetti({ x: p.x, y: p.y, count: 110, power: 1.15 }); stars(p.x, p.y); floatText(global.MiniI18n ? global.MiniI18n.t("fx.record") : "KỶ LỤC!", p.x, p.y - 30, { size: 34 }); break;
            case "unlock": stars(p.x, p.y); sparkle(p.x, p.y); break;
            case "coin": burst(p.x, p.y, { count: 10, colors: ["#FFC93C", "#FFE27A"], gravity: 700, power: 0.8 }); break;
            case "hit": burst(p.x, p.y, { count: 14, power: 1.0 }); break;
            default: break;
        }
    }

    /** Rung lắc một phần tử DOM (sai, bom...). Dùng Web Animations API, bỏ qua khi giảm chuyển động. */
    function shake(el, power) {
        if (!el || level() !== "full" || !el.animate) return;
        const d = 8 * (power || 1);
        el.animate([{ transform: "translateX(0)" }, { transform: "translateX(" + -d + "px)" }, { transform: "translateX(" + d + "px)" },
            { transform: "translateX(" + -d / 2 + "px)" }, { transform: "translateX(0)" }], { duration: 320, easing: "ease-out" });
    }

    /** Nảy nhẹ một phần tử DOM (nhận thưởng, đúng đáp án). */
    function pop(el) {
        if (!el || level() === "off" || !el.animate) return;
        el.animate([{ transform: "scale(1)" }, { transform: "scale(1.18)" }, { transform: "scale(1)" }],
            { duration: 280, easing: "cubic-bezier(0.34,1.56,0.64,1)" });
    }

    global.FX = { confetti, burst, stars, sparkle, floatText, preset, shake, pop, level };
})(window);
