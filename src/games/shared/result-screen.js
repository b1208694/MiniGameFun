// @ts-check
(function (global) {
    "use strict";

    let overlay = null;
    let cleanup = null;
    let previousFocus = null;
    let portalTimer = 0;
    const reduced = () => global.Motion && global.Motion.level() === "off";
    const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
    const tr = (key, vars) => global.MiniI18n.t(key, vars);
    const tv = (text) => global.MiniI18n.tv(text);   // chuỗi game truyền vào trùng từ điển Việt thì đổi theo ngôn ngữ
    const loc = () => global.MiniI18n.locale();

    /* ───── Thẻ chia sẻ kết quả (U.6.2): vẽ ảnh PNG bằng Canvas → Web Share Level 2 (kèm ảnh) → tải ảnh + chép liên kết ───── */
    const CARD_GAMES = {
        ghepthe: ["Siêu Thử Thách Ghép Thẻ", "#FF6B6B", "#FFA07A"], tienganh1v1: ["Đấu Trường Từ Vựng Tiếng Anh", "#4FACFE", "#00C2D8"],
        caro1v1: ["Cờ Caro Vui 1v1", "#FF6B6B", "#F5B700"], hoctoan: ["Toán Nhanh Trí", "#3B82F6", "#10B981"],
        ransanmoi: ["Rắn Săn Mồi 1v1", "#22C55E", "#84CC16"], noitu: ["Nối Từ Vui", "#7C3AED", "#F59E0B"], chemtraicay: ["Chém Trái Cây Vui", "#16A34A", "#F97316"]
    };
    const gameIdFromPath = () => { const m = /\/games\/([a-z0-9]+)\//.exec(global.location.pathname); return m ? m[1] : ""; };
    function siteUrl() {
        try { const c = global.parent && global.parent !== global && global.parent.APP_CONFIG; if (c && c.siteUrl) return String(c.siteUrl).replace(/\/+$/, ""); } catch (_) {}
        return /^https?:$/.test(global.location.protocol) ? global.location.origin : "";
    }
    function cardInfo(opts, score) {
        const id = opts.gameId || gameIdFromPath();
        const meta = CARD_GAMES[id] || [opts.gameName || "MiniGame Hub", "#7C5CFF", "#FF5C9D"];
        const name = opts.playerName || (global.PlayerName ? global.PlayerName.get() : tr("rs.guest"));
        const site = siteUrl();
        const seed = opts.seed != null ? opts.seed : null;
        const url = seed != null && global.Challenge && site
            ? global.Challenge.link(site, id, seed, score, name)
            : (site ? site + (id ? "/game/" + id + "/" : "/") : "");
        return { gameId: id, gameName: opts.gameName || meta[0], c1: meta[1], c2: meta[2], score, scoreLabel: tv(opts.scoreLabel) || tr("rs.points"), playerName: name, url, siteHost: site.replace(/^https?:\/\//, ""), challenge: seed != null };
    }
    function roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function fitText(ctx, text, maxW, size, weight) {
        let s = size;
        do { ctx.font = weight + " " + s + 'px "Baloo 2","Nunito",system-ui,sans-serif'; s -= 2; } while (ctx.measureText(text).width > maxW && s > 20);
    }
    /** Vẽ thẻ kết quả 1080x1080 → Promise<Blob PNG>. info: { gameName, score, scoreLabel, playerName, siteHost, c1, c2, challenge } */
    function renderCard(info) {
        const S = 1080, canvas = document.createElement("canvas");
        canvas.width = S; canvas.height = S;
        const ctx = canvas.getContext("2d");
        const g = ctx.createLinearGradient(0, 0, S, S);
        g.addColorStop(0, info.c1 || "#7C5CFF"); g.addColorStop(1, info.c2 || "#FF5C9D");
        ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
        ctx.fillStyle = "rgba(255,255,255,.12)";
        [[180, 170, 150], [930, 240, 110], [880, 900, 190], [120, 880, 90]].forEach((c) => { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill(); });
        ctx.fillStyle = "#2A1B5D"; roundRect(ctx, 90, 150, 900, 790, 56); ctx.fill();
        ctx.fillStyle = "#FFFFFF"; roundRect(ctx, 90, 136, 900, 790, 56); ctx.fill();
        ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
        ctx.fillStyle = "#7D6FAA"; ctx.font = '800 38px "Nunito",system-ui,sans-serif';
        ctx.fillText(tr("rs.kicker"), S / 2, 235);
        ctx.fillStyle = "#2A1B5D"; fitText(ctx, info.gameName, 800, 68, 800);
        ctx.fillText(info.gameName, S / 2, 335);
        ctx.fillStyle = info.c1 || "#7C5CFF"; fitText(ctx, Number(info.score).toLocaleString(loc()), 800, 230, 800);
        ctx.fillText(Number(info.score).toLocaleString(loc()), S / 2, 580);
        ctx.fillStyle = "#5A4A8C"; ctx.font = '800 54px "Nunito",system-ui,sans-serif';
        ctx.fillText(info.scoreLabel, S / 2, 655);
        ctx.fillStyle = "#2A1B5D"; fitText(ctx, info.playerName, 760, 62, 800);
        ctx.fillText(info.playerName, S / 2, 770);
        ctx.fillStyle = "#FF5C9D"; ctx.font = '800 40px "Nunito",system-ui,sans-serif';
        ctx.fillText(info.challenge ? tr("rs.card.challenge") : tr("rs.card.try"), S / 2, 850);
        ctx.fillStyle = "#FFFFFF"; fitText(ctx, info.siteHost || "MiniGame Hub", 880, 52, 800);
        ctx.fillText(info.siteHost || "MiniGame Hub", S / 2, 1010);
        return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
    }
    function download(blob, name) {
        const a = document.createElement("a"), href = URL.createObjectURL(blob);
        a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        global.setTimeout(() => URL.revokeObjectURL(href), 4000);
    }
    /** Chép chữ vào clipboard; có phương án dự phòng execCommand cho WebView/iframe chưa cấp quyền clipboard-write. */
    async function copyText(str) {
        try { if (global.navigator.clipboard) { await global.navigator.clipboard.writeText(str); return true; } } catch (_) {}
        try {
            const ta = document.createElement("textarea");
            ta.value = str; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
            document.body.appendChild(ta); ta.select(); const ok = document.execCommand("copy"); ta.remove(); return ok;
        } catch (_) { return false; }
    }
    /* ───── Bản APK (Capacitor): WebView Android không có navigator.share → dùng plugin @capacitor/share (+ filesystem để kèm ảnh) ───── */
    function capPlugins() {
        const wins = /** @type {any[]} */ ([global]);
        try { if (global.parent && global.parent !== global) wins.push(global.parent); } catch (_) {}
        for (const w of wins) {
            try {
                const C = w.Capacitor;
                if (C && typeof C.isNativePlatform === "function" && C.isNativePlatform() && C.Plugins && C.Plugins.Share) return C.Plugins;
            } catch (_) {}
        }
        return null;
    }
    function blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ""));
            r.onerror = () => reject(r.error);
            r.readAsDataURL(blob);
        });
    }
    const isCancel = (err) => /cancel/i.test(String((err && (err.message || err.errorMessage)) || err || ""));
    /** Chia sẻ qua bảng chia sẻ Android. Trả "shared" | "cancelled", hoặc null nếu không phải app / plugin lỗi (để dùng phương án web). */
    async function nativeShare(o) {
        const P = capPlugins();
        if (!P) return null;
        let files;
        if (o.blob && P.Filesystem) {
            try {
                const res = await P.Filesystem.writeFile({ path: o.fileName || "ket-qua.png", data: await blobToBase64(o.blob), directory: "CACHE" });
                if (res && res.uri) files = [res.uri];
            } catch (_) {}
        }
        const base = { title: o.title, text: o.text, url: o.url || undefined, dialogTitle: o.title };
        try { await P.Share.share(files ? Object.assign({ files }, base) : base); return "shared"; }
        catch (err) { if (isCancel(err)) return "cancelled"; }
        if (files) {
            try { await P.Share.share(base); return "shared"; }
            catch (err) { if (isCancel(err)) return "cancelled"; }
        }
        return null;
    }
    /** Trả "shared" | "saved" | "copied" | "cancelled" | "error".
     *  Thứ tự: share kèm ảnh → share chữ + link → tải ảnh + chép link.
     *  Lỗi NotAllowedError (iframe thiếu quyền web-share, hết user activation) không được nuốt im lặng. */
    async function shareCard(info) {
        let blob = null;
        try { blob = await renderCard(info); } catch (_) {}
        const text = tr("rs.share.text", { name: info.playerName, score: Number(info.score).toLocaleString(loc()), label: info.scoreLabel, game: info.gameName })
            + (info.challenge ? tr("rs.share.challenge") : tr("rs.share.try"));
        const fileName = "ket-qua-" + (info.gameId || "minigame") + ".png";
        const nav = global.navigator;
        const nat = await nativeShare({ title: info.gameName, text, url: info.url, blob, fileName });
        if (nat) return nat;
        if (nav.share) {
            try {
                const file = blob ? new File([blob], fileName, { type: "image/png" }) : null;
                if (file && nav.canShare && nav.canShare({ files: [file] })) {
                    await nav.share({ files: [file], title: info.gameName, text, url: info.url || undefined });
                    return "shared";
                }
            } catch (err) { if (err && err.name === "AbortError") return "cancelled"; }
            try {
                await nav.share({ title: info.gameName, text, url: info.url || undefined });
                return "shared";
            } catch (err) { if (err && err.name === "AbortError") return "cancelled"; }
        }
        const copied = await copyText(info.url ? text + " " + info.url : text);
        if (blob) { try { download(blob, fileName); } catch (_) {} }
        if (copied) return blob ? "saved" : "copied";
        return blob ? "saved" : "error";
    }
    const ShareCard = { info: cardInfo, render: renderCard, share: shareCard, copyText, native: nativeShare };

    function show(opts) {
        opts = opts || {};
        if (typeof opts.onReplay !== "function") throw new TypeError("ResultScreen.show requires onReplay");
        hide();
        previousFocus = document.activeElement;
        const score = number(opts.score), best = opts.best == null ? null : number(opts.best);
        const label = tv(opts.scoreLabel) || tr("rs.points");
        overlay = document.createElement("div");
        overlay.className = "rs-overlay";
        overlay.innerHTML = '<section class="rs-dialog cp-modal-card" role="dialog" aria-modal="true" aria-labelledby="rs-title" aria-describedby="rs-score"><div class="rs-main"><p class="rs-kicker" data-i18n="rs.kicker"></p><h2 class="rs-title" id="rs-title"></h2><div class="rs-score" id="rs-score"><strong class="rs-score-value"></strong><span class="rs-score-label"></span></div><div class="rs-stars" role="img"></div><p class="rs-record" aria-live="polite"></p><p class="rs-challenge" aria-live="polite"></p><div class="rs-stats"></div></div><aside class="rs-extra" aria-live="polite" aria-atomic="true"><div class="rs-portal-lines"><p class="rs-xp"></p><p class="rs-level"></p><ul class="rs-achievements"></ul></div></aside><p class="sr-only rs-announce" role="status" aria-live="polite" aria-atomic="true"></p><div class="rs-actions"><button type="button" class="cp-btn rs-replay"></button><button type="button" class="cp-btn cp-btn--ghost rs-lobby"></button><button type="button" class="cp-btn cp-btn--yellow rs-share" data-i18n="rs.share" hidden></button></div></section>';
        const $ = (s) => overlay.querySelector(s);
        $(".rs-kicker").textContent = tr("rs.kicker");
        $(".rs-share").textContent = tr("rs.share");
        $(".rs-stars").setAttribute("aria-label", tr("rs.starsLabel"));
        const title = tv(opts.title) || (opts.isWin ? tr("rs.win") : tr("rs.over"));
        $(".rs-title").textContent = title;
        $(".rs-title").classList.toggle("is-loss", opts.isWin === false);
        $(".rs-score-label").textContent = label;
        $(".rs-replay").textContent = tv(opts.replayLabel) || tr("rs.replay");
        $(".rs-lobby").textContent = tv(opts.lobbyLabel) || tr("rs.lobby");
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
            stars.setAttribute("aria-label", tr("rs.stars", { n: count }));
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
            let isNew = false;
            if (score > best) { isNew = true; record.textContent = best > 0 ? tr("rs.newBestBy", { d: (score - best).toLocaleString() }) : tr("rs.newBest"); }
            else if (score < best) record.textContent = tr("rs.toRecord", { d: (best - score).toLocaleString() });
            else record.textContent = tr("rs.vsRecord", { d: "0" });
            record.classList.toggle("is-new", isNew);
        }
        localRecord();
        const challengeLine = global.Challenge && global.Challenge.verdict ? global.Challenge.verdict(score) : "";
        $(".rs-challenge").textContent = challengeLine;
        $(".rs-challenge").hidden = !challengeLine;
        const stats = $(".rs-stats");
        (Array.isArray(opts.stats) ? opts.stats.slice(0, 4) : []).forEach((item) => {
            const row = document.createElement("p"); row.className = "rs-stat";
            const name = document.createElement("span"), value = document.createElement("strong");
            name.textContent = item && item.label != null ? item.label : ""; value.textContent = item && item.value != null ? item.value : "";
            row.append(name, value); stats.appendChild(row);
        });
        $(".rs-share").hidden = false; // luôn có: dùng onShare riêng của game nếu có, không thì thẻ chia sẻ chung
        const onReplay = () => { hide(); opts.onReplay(); };
        const onLobby = () => { hide(); if (opts.onLobby) opts.onLobby(); else if (global.MiniGameBridge) global.MiniGameBridge.backToPortal(); };
        $(".rs-replay").addEventListener("click", onReplay);
        $(".rs-lobby").addEventListener("click", onLobby);
        $(".rs-share").addEventListener("click", async (event) => {
            if (opts.onShare) { opts.onShare(); return; }
            const btn = event.currentTarget, old = btn.textContent;
            btn.disabled = true;
            const r = await shareCard(cardInfo(opts, score));
            btn.disabled = false;
            if (r === "saved") btn.textContent = tr("rs.saved");
            else if (r === "copied") btn.textContent = tr("rs.copied");
            else if (r === "error") btn.textContent = tr("rs.shareFail");
            if (r === "saved" || r === "copied" || r === "error") global.setTimeout(() => { btn.textContent = old; }, 2600);
        });
        if (opts.extraAction && typeof opts.extraAction.onClick === "function") {
            const extra = document.createElement("button");
            extra.type = "button";
            extra.className = "cp-btn cp-btn--yellow rs-extra-action";
            extra.textContent = tv(String(opts.extraAction.label || ""));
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
            levelEl.textContent = data.levelUp ? tr("rs.levelUp") : "";
            achievements.replaceChildren();
            (Array.isArray(data.newAchievements) ? data.newAchievements : []).forEach((achievement) => {
                const li = document.createElement("li"), icon = document.createElement("span"), name = document.createElement("span");
                icon.textContent = achievement.icon || "🏆"; name.textContent = achievement.name || achievement.key || tr("rs.newAchievement");
                li.append(icon, name); achievements.appendChild(li);
            });
            if (data.isNewBest) record.textContent = (best != null && best > 0 && score > best) ? tr("rs.newBestBy", { d: (score - best).toLocaleString() }) : tr("rs.newBest");
            else if (data.bestScore != null && number(data.bestScore) > score) record.textContent = tr("rs.toRecord", { d: (number(data.bestScore) - score).toLocaleString() });
            else if (data.bestScore != null) record.textContent = tr("rs.vsRecord", { d: Math.max(0, score - number(data.bestScore)).toLocaleString() });
            record.classList.toggle("is-new", Boolean(data.isNewBest));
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
    global.ShareCard = ShareCard;
    global.ResultScreen = { show, hide, isOpen: () => !!overlay };
})(window);
