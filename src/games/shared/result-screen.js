(function (global) {
    "use strict";

    let overlay = null;
    let cleanup = null;
    let previousFocus = null;
    let portalTimer = 0;
    const reduced = () => global.Motion && global.Motion.level() === "off";
    const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;

    function show(opts) {
        opts = opts || {};
        if (typeof opts.onReplay !== "function") throw new TypeError("ResultScreen.show requires onReplay");
        hide();
        previousFocus = document.activeElement;
        const score = number(opts.score), best = opts.best == null ? null : number(opts.best);
        const label = opts.scoreLabel || "điểm";
        overlay = document.createElement("div");
        overlay.className = "rs-overlay";
        overlay.innerHTML = '<section class="rs-dialog cp-modal-card" role="dialog" aria-modal="true" aria-labelledby="rs-title" aria-describedby="rs-score"><div class="rs-main"><p class="rs-kicker">KẾT QUẢ VÁN CHƠI</p><h2 class="rs-title" id="rs-title"></h2><div class="rs-score" id="rs-score"><strong class="rs-score-value"></strong><span class="rs-score-label"></span></div><div class="rs-stars" role="img" aria-label="Số sao"></div><p class="rs-record" aria-live="polite"></p><div class="rs-stats"></div></div><aside class="rs-extra" aria-live="polite" aria-atomic="true"><div class="rs-portal-lines"><p class="rs-xp"></p><p class="rs-level"></p><ul class="rs-achievements"></ul></div></aside><p class="sr-only rs-announce" role="status" aria-live="polite" aria-atomic="true"></p><div class="rs-actions"><button type="button" class="cp-btn rs-replay"></button><button type="button" class="cp-btn cp-btn--ghost rs-lobby">Về sảnh</button><button type="button" class="cp-btn cp-btn--yellow rs-share" hidden>Chia sẻ</button></div></section>';
        const $ = (s) => overlay.querySelector(s);
        const title = opts.title || (opts.isWin ? "Bạn đã thắng!" : "Ván chơi kết thúc");
        $(".rs-title").textContent = title;
        $(".rs-title").classList.toggle("is-loss", opts.isWin === false);
        $(".rs-score-label").textContent = label;
        $(".rs-replay").textContent = opts.replayLabel || "Chơi lại";
        $(".rs-lobby").textContent = opts.lobbyLabel || "Về sảnh";
        const scoreEl = $(".rs-score-value");
        const motion = global.Motion ? global.Motion.level() : "full";
        const animate = motion !== "off";
        if (!animate) overlay.classList.add("rs-static");
        scoreEl.textContent = score.toLocaleString(); // luôn có số cuối ngay cả khi rAF bị hoãn (tab/iframe ẩn)
        function countScore() {
            if (!animate) { scoreEl.textContent = score.toLocaleString(); return; }
            const start = performance.now(), duration = motion === "lite" ? 280 : 650;
            const frame = (now) => {
                if (!overlay || !scoreEl.isConnected) return;
                const t = Math.min(1, (now - start) / duration);
                scoreEl.textContent = Math.round(score * (1 - Math.pow(1 - t, 3))).toLocaleString();
                if (t < 1 && !reduced()) requestAnimationFrame(frame); else scoreEl.textContent = score.toLocaleString();
            };
            requestAnimationFrame(frame);
        }
        countScore();
        const stars = $(".rs-stars");
        if (opts.stars != null) {
            stars.hidden = false;
            const count = Math.max(0, Math.min(3, Math.floor(number(opts.stars))));
            stars.setAttribute("aria-label", `S\u1ED1 sao: ${count} tr\u00EAn 3`);
            for (let i = 0; i < 3; i++) {
                const star = document.createElement("span"); star.textContent = "★";
                star.className = i < count ? "is-earned" : ""; star.setAttribute("aria-hidden", "true"); stars.appendChild(star);
                if (i < count && animate) setTimeout(() => star.classList.add("is-visible"), i * (motion === "lite" ? 80 : 180));
                else if (i < count) star.classList.add("is-visible");
            }
        } else stars.hidden = true;
        const record = $(".rs-record");
        function localRecord() {
            if (best == null) { record.textContent = ""; return; }
            if (score > best) record.textContent = best > 0 ? `Kỷ lục mới! +${(score - best).toLocaleString()} so với kỷ lục cũ` : "Kỷ lục mới!";
            else if (score < best) record.textContent = `Còn ${ (best - score).toLocaleString() } điểm tới kỷ lục`;
            else record.textContent = "+0 so với kỷ lục";
            record.classList.toggle("is-new", /^Kỷ lục mới/.test(record.textContent));
        }
        localRecord();
        const stats = $(".rs-stats");
        (Array.isArray(opts.stats) ? opts.stats.slice(0, 4) : []).forEach((item) => {
            const row = document.createElement("p"); row.className = "rs-stat";
            const name = document.createElement("span"), value = document.createElement("strong");
            name.textContent = item && item.label != null ? item.label : ""; value.textContent = item && item.value != null ? item.value : "";
            row.append(name, value); stats.appendChild(row);
        });
        if (opts.onShare) $(".rs-share").hidden = false;
        const onReplay = () => { hide(); opts.onReplay(); };
        const onLobby = () => { hide(); if (opts.onLobby) opts.onLobby(); else if (global.MiniGameBridge) global.MiniGameBridge.backToPortal(); };
        $(".rs-replay").addEventListener("click", onReplay);
        $(".rs-lobby").addEventListener("click", onLobby);
        if (opts.onShare) $(".rs-share").addEventListener("click", () => opts.onShare());
        if (opts.extraAction && typeof opts.extraAction.onClick === "function") {
            const extra = document.createElement("button");
            extra.type = "button";
            extra.className = "cp-btn cp-btn--yellow rs-extra-action";
            extra.textContent = String(opts.extraAction.label || "");
            extra.addEventListener("click", () => { hide(); opts.extraAction.onClick(); });
            $(".rs-actions").appendChild(extra);
        }
        const onKey = (event) => { if (event.key === "Tab") {
            const buttons = Array.from(overlay.querySelectorAll("button:not([hidden])"));
            if (buttons.length && (event.shiftKey && document.activeElement === buttons[0] || !event.shiftKey && document.activeElement === buttons[buttons.length - 1])) { event.preventDefault(); (event.shiftKey ? buttons[buttons.length - 1] : buttons[0]).focus(); }
        }};
        document.addEventListener("keydown", onKey);
        cleanup = () => document.removeEventListener("keydown", onKey);
        document.body.appendChild(overlay);
        requestAnimationFrame(() => { if (overlay) $(".rs-replay").focus(); });
        const level = global.Motion ? global.Motion.level() : "full";
        const isRecord = best != null && score > best;
        // Announce the result once after insertion; do not announce each score count tick.
        const announce = [title, `${score.toLocaleString()} ${label}`, stars.hidden ? "" : stars.getAttribute("aria-label"), record.textContent].filter(Boolean).join(". ");
        global.setTimeout(() => { const a = overlay && overlay.querySelector(".rs-announce"); if (a) a.textContent = announce; }, 120);
        try { if (opts.customSound) { opts.customSound(isRecord); if (global.Haptics) global.Haptics[isRecord || opts.isWin ? "win" : "lose"](); } else if (global.Sfx) global.Sfx.play(isRecord ? "record" : opts.isWin ? "win" : "lose"); } catch (_) {}
        try { if (level !== "off" && (isRecord || opts.isWin) && global.FX && global.FX.preset) global.FX.preset(isRecord ? "record" : "win"); } catch (_) {}

        const applyPortalResult = (data) => {
            if (!overlay) return;
            data = data || {};
            $(".rs-portal-lines").hidden = false;
            $(".rs-extra").classList.remove("is-empty");
            const xp = $(".rs-xp"), levelEl = $(".rs-level"), achievements = $(".rs-achievements");
            xp.textContent = data.xpGained != null ? `+${number(data.xpGained)} XP` : "";
            levelEl.textContent = data.levelUp ? "Lên cấp!" : "";
            achievements.replaceChildren();
            (Array.isArray(data.newAchievements) ? data.newAchievements : []).forEach((achievement) => {
                const li = document.createElement("li"), icon = document.createElement("span"), name = document.createElement("span");
                icon.textContent = achievement.icon || "🏆"; name.textContent = achievement.name || achievement.key || "Chiến tích mới";
                li.append(icon, name); achievements.appendChild(li);
            });
            if (data.isNewBest) record.textContent = (best != null && best > 0 && score > best) ? `Kỷ lục mới! +${(score - best).toLocaleString()} so với kỷ lục cũ` : "Kỷ lục mới!";
            else if (data.bestScore != null && number(data.bestScore) > score) record.textContent = `Còn ${(number(data.bestScore) - score).toLocaleString()} điểm tới kỷ lục`;
            else if (data.bestScore != null) record.textContent = `+${Math.max(0, score - number(data.bestScore)).toLocaleString()} so với kỷ lục`;
            record.classList.toggle("is-new", /^Kỷ lục mới/.test(record.textContent));
            levelEl.classList.toggle("is-up", Boolean(data.levelUp));
            overlay.classList.add("has-portal-result");
        };
        const onPortalResult = (event) => applyPortalResult(event.detail);
        global.addEventListener("portal-score-result", onPortalResult);
        const B = global.MiniGameBridge;
        if (B && B.lastResult && B.lastResultAt && Date.now() - B.lastResultAt < 4000 && number(B.lastResult.score) === score) applyPortalResult(B.lastResult);
        const onHide = () => global.removeEventListener("portal-score-result", onPortalResult);
        portalTimer = global.setTimeout(() => {
            if (!overlay || !overlay.classList.contains("has-portal-result")) {
                $(".rs-portal-lines").hidden = true;
                $(".rs-extra").classList.add("is-empty");
            }
        }, 1500);
        const originalCleanup = cleanup;
        cleanup = () => { originalCleanup(); onHide(); global.clearTimeout(portalTimer); };
    }

    function hide() {
        if (!overlay) return;
        if (cleanup) cleanup();
        overlay.remove(); overlay = null; cleanup = null;
        if (previousFocus && previousFocus.isConnected && previousFocus.focus) previousFocus.focus();
        previousFocus = null;
    }
    global.ResultScreen = { show, hide, isOpen: () => !!overlay };
})(window);
