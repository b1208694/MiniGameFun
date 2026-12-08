// @ts-check
/**
 * bridge-host.js - Phía Portal của MiniGameBridge
 *  Game -> Portal: GAME_READY, GAME_START (phễu U.7.3), GAME_ROUND_START, GAME_SCORE, GAME_ACHIEVEMENT, GAME_ERROR, GAME_ONLINE_RESULT (PORTAL_BACK vẫn do portal.js xử lý)
 *  Portal -> Game: PORTAL_USER_CONTEXT, PORTAL_SESSION
 *  U.3.2: người chơi đã đăng nhập → mỗi ván xin máy chủ một phiên chơi (token + seed) khi game sẵn sàng / bắt đầu ván,
 *  token đi kèm điểm khi ghi. Khách không gọi mạng (chơi offline hoàn toàn).
 * Chỉ nhận tin từ đúng iframe đang chạy, cùng origin, và gameId phải khớp game đang mở.
 */
(function (global) {
    const ALLOWED = new Set(["GAME_READY", "GAME_START", "GAME_ROUND_START", "GAME_SCORE", "GAME_ACHIEVEMENT", "GAME_ERROR", "GAME_ONLINE_RESULT"]);
    const SESSION_REUSE_MS = 5000;   // xin phiên trong vòng 5 giây trước đó thì dùng lại, không xin thêm
    const SESSION_WAIT_MS = 1500;    // khi ghi điểm, chờ phiên đang xin tối đa chừng này

    class BridgeHost {
        constructor(getIframe, getActiveGame) {
            this.getIframe = getIframe;
            this.getActiveGame = getActiveGame;
            this.session = null; // { gameId, requestedAt, promise, data: {token, seed} | null }
            global.addEventListener("message", (e) => this.onMessage(e));
            global.addEventListener("sfx-change", () => this.sendContext());
            global.addEventListener("motion-level-change", /** @param {CustomEvent} e */ (e) => this.sendFxLevel(e.detail && e.detail.level));
            global.addEventListener("resize", () => this.sendContext());
            global.addEventListener("orientationchange", () => this.sendContext());
            if (global.MiniGameAPI) {
                global.MiniGameAPI.onChange((evt, data) => {
                    if (evt === "profile" || evt === "auth") this.sendContext();
                });
            }
            // HUD nổi trượt/thu gọn bằng transition: đo lại (có debounce) khi nó đổi xong để hudOffset luôn đúng
            const hud = document.getElementById("player-hud");
            if (hud) {
                let timer = 0;
                const remeasure = () => { global.clearTimeout(timer); timer = global.setTimeout(() => this.sendContext(), 180); };
                hud.addEventListener("transitionend", remeasure);
                new global.MutationObserver(remeasure).observe(hud, { attributes: true, attributeFilter: ["class"] });
                if (global.ResizeObserver) new global.ResizeObserver(remeasure).observe(hud);
            }
        }

        sendContext() {
            const frame = this.getIframe();
            const api = global.MiniGameAPI;
            if (!frame || !frame.contentWindow || !api) return;
            const p = api.getProfile();
            // Chỉ đo khi HUD nổi đã ở trạng thái thu gọn (lúc mở rộng nút nằm xa hơn, đo sẽ sai); chưa đo được thì dùng giá trị gần nhất/mặc định 84px
            const hud = document.getElementById("player-hud");
            const hudToggle = document.getElementById("btn-hud-toggle");
            if (hud && hudToggle && hud.classList.contains("is-collapsed") && document.body.classList.contains("is-playing")) {
                const rect = hudToggle.getBoundingClientRect();
                if (rect.width > 0) this.lastHudOffset = Math.min(120, Math.max(56, Math.ceil(rect.right + 8)));
            }
            const hudOffset = this.lastHudOffset || 84;
            const msg = {
                type: "PORTAL_USER_CONTEXT",
                payload: {
                    uid: (api.getUser() && api.getUser().id) || null,
                    displayName: p.displayName,
                    avatarId: p.avatar,
                    isGuest: Boolean(p.isGuest),
                    level: Math.max(1, Math.floor(Number(p.level) || 1)),
                    xp: Math.max(0, Math.floor(Number(p.xp) || 0)),
                    soundEnabled: global.Sfx ? global.Sfx.isEnabled() : true,
                    theme: "dark",
                    fxLevel: global.Motion ? global.Motion.level() : "full",
                    hudOffset
                }
            };
            try { frame.contentWindow.postMessage(msg, global.location.origin); } catch (_) {}
        }

        /** Xin phiên chơi mới cho game đang mở (chỉ khi đã đăng nhập). force=false: dùng lại phiên vừa xin. */
        newSession(game, force) {
            const api = global.MiniGameAPI;
            if (!game || !api || typeof api.startGameSession !== "function" || !api.isSignedIn()) { this.session = null; return; }
            const cur = this.session;
            if (!force && cur && cur.gameId === game.id && Date.now() - cur.requestedAt < SESSION_REUSE_MS) return;
            const s = { gameId: game.id, requestedAt: Date.now(), data: null };
            s.promise = api.startGameSession(game.id).then((d) => {
                s.data = d || null;
                if (d && this.session === s) this.sendSession(d);
                return s.data;
            }, () => null);
            this.session = s;
        }

        /** Lấy (và tiêu) phiên của game này để gửi kèm điểm. Không có / chưa kịp xin → null (server tự quyết). */
        async takeSession(gameId) {
            const s = this.session;
            this.session = null;
            if (!s || s.gameId !== gameId) return null;
            if (s.data) return s.data;
            return Promise.race([s.promise, new Promise((r) => global.setTimeout(() => r(null), SESSION_WAIT_MS))]);
        }

        sendSession(d) {
            const frame = this.getIframe();
            if (!frame || !frame.contentWindow) return;
            try { frame.contentWindow.postMessage({ type: "PORTAL_SESSION", payload: { seed: d.seed } }, global.location.origin); } catch (_) {}
        }

        sendFxLevel(level) {
            if (!["full", "lite", "off"].includes(level)) return;
            const frame = this.getIframe();
            if (!frame || !frame.contentWindow) return;
            try { frame.contentWindow.postMessage({ type: "PORTAL_FX_LEVEL", payload: { level } }, global.location.origin); } catch (_) {}
        }

        async onMessage(e) {
            const frame = this.getIframe();
            if (!frame || e.source !== frame.contentWindow) return;
            if (e.origin !== global.location.origin) return;
            const data = e.data;
            if (!data || typeof data !== "object" || !ALLOWED.has(data.type)) return;

            const game = this.getActiveGame();
            const payload = data.payload && typeof data.payload === "object" ? data.payload : {};
            if (!game || payload.gameId !== game.id) return;

            const api = global.MiniGameAPI;
            if (data.type === "GAME_READY") {
                this.sendContext();
                global.setTimeout(() => this.sendContext(), 600); // đo lại khi HUD đã ổn định
                this.newSession(game, false);
                return;
            }
            if (data.type === "GAME_ROUND_START") {
                this.newSession(game, false);
                return;
            }
            if (data.type === "GAME_ERROR") {
                if (global.Telemetry) {
                    global.Telemetry.reportError({ page: "games/" + game.id, message: payload.message, source: payload.source, line: payload.line });
                }
                return;
            }
            if (data.type === "GAME_START") {
                if (global.Funnel) global.Funnel.roundStart(game.id);
                return;
            }
            if (data.type === "GAME_SCORE" && global.Funnel) global.Funnel.track("round_end", game.id);
            if (!api) return;

            if (data.type === "GAME_SCORE") {
                const before = api.getProfile();
                const sess = await this.takeSession(game.id);
                // Token chỉ do Portal gắn (game không tự đặt được); log chỉ gửi khi có phiên
                const submission = { ...payload, sessionToken: sess ? sess.token : undefined, log: sess && Array.isArray(payload.log) ? payload.log : undefined };
                const r = await api.submitScore(submission);
                { const g = this.getActiveGame(); if (g && g.id === game.id) this.newSession(game, true); } // chuẩn bị sẵn phiên cho ván kế tiếp
                if (r) {
                    this.announceScore(game, r);
                    const achievements = (r.unlocked || []).map((key) => {
                        const a = (api.ACHIEVEMENTS || []).find((item) => item.id === key);
                        return a ? { key, name: a.title, icon: a.icon } : null;
                    }).filter(Boolean);
                    const after = api.getProfile();
                    const result = {
                        gameId: game.id, score: Number(payload.score) || 0, isWin: Boolean(payload.isWin),
                        xpGained: Number(r.xpGained) || 0, bestScore: Number(r.bestScore) || 0,
                        isNewBest: Boolean(r.newBest), levelUp: Number(after.level || 1) > Number(before.level || 1),
                        newAchievements: achievements, source: api.isSignedIn() && !r.error ? "server" : "local"
                    };
                    const currentFrame = this.getIframe();
                    if (currentFrame && currentFrame.contentWindow === e.source) {
                        try { currentFrame.contentWindow.postMessage({ type: "GAME_SCORE_RESULT", payload: result }, global.location.origin); } catch (_) {}
                    }
                }
            } else if (data.type === "GAME_ACHIEVEMENT") {
                await api.reportAchievement(String(payload.achievementKey || ""), payload.value);
            } else if (data.type === "GAME_ONLINE_RESULT") {
                // U.3.3: chỉ tài khoản đăng nhập; server chỉ ghi trận khi hai phía báo cùng tóm tắt (migration 014)
                if (!api.isSignedIn() || typeof api.rpcSigned !== "function") return;
                const hex64 = /^[0-9a-f]{64}$/;
                if (!hex64.test(String(payload.matchId)) || !hex64.test(String(payload.hash))) return;
                try {
                    await api.rpcSigned("report_online_match", {
                        p_match_id: payload.matchId, p_game_id: game.id, p_role: payload.role === "host" ? "host" : "guest",
                        p_summary: String(payload.summary || "").slice(0, 300), p_hash: payload.hash
                    });
                } catch (_) {}
            }
        }

        announceScore(game, r) {
            const T = global.Toast3D;
            if (!T) return;
            if (r.newBest && r.bestScore > 0) {
                T.show({ icon: "🏆", kind: "gold", title: global.MiniI18n.t("toast.newRecord"), text: `${typeof global.portalGameText === "function" ? global.portalGameText(game).title : game.title}: ${global.MiniI18n.t("card.points", { n: r.bestScore })}` });
                if (global.Sfx) { global.Sfx.play("record"); global.Sfx.vibrate([40, 30, 40]); }
                if (global.FX) global.FX.preset("record", global.innerWidth - 60, 70);
            } else if (r.xpGained > 0) {
                T.show({ icon: "⭐", title: `+${r.xpGained} XP`, text: typeof global.portalGameText === "function" ? global.portalGameText(game).title : game.title, duration: 2400 });
                if (global.Sfx) global.Sfx.play("coin");
            }
            if (r.error && !/rate_limited/.test(r.error)) {
                T.show({ icon: "⚠️", kind: "warn", title: global.MiniI18n.t("toast.saveFail"), text: global.MiniI18n.t("toast.saveFailText") });
            }
        }
    }

    global.BridgeHost = BridgeHost;
})(window);
