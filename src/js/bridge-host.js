/**
 * bridge-host.js - Phía Portal của MiniGameBridge
 *  Game -> Portal: GAME_READY, GAME_SCORE, GAME_ACHIEVEMENT (PORTAL_BACK vẫn do portal.js xử lý)
 *  Portal -> Game: PORTAL_USER_CONTEXT
 * Chỉ nhận tin từ đúng iframe đang chạy, cùng origin, và gameId phải khớp game đang mở.
 */
(function (global) {
    const ALLOWED = new Set(["GAME_READY", "GAME_SCORE", "GAME_ACHIEVEMENT"]);

    class BridgeHost {
        constructor(getIframe, getActiveGame) {
            this.getIframe = getIframe;
            this.getActiveGame = getActiveGame;
            global.addEventListener("message", (e) => this.onMessage(e));
            global.addEventListener("sfx-change", () => this.sendContext());
            global.addEventListener("motion-level-change", (e) => this.sendFxLevel(e.detail && e.detail.level));
            global.addEventListener("resize", () => this.sendContext());
            global.addEventListener("orientationchange", () => this.sendContext());
            if (global.MiniGameAPI) {
                global.MiniGameAPI.onChange((evt, data) => {
                    if (evt === "profile" || evt === "auth") this.sendContext();
                });
            }
        }

        sendContext() {
            const frame = this.getIframe();
            const api = global.MiniGameAPI;
            if (!frame || !frame.contentWindow || !api) return;
            const p = api.getProfile();
            const hud = document.getElementById("player-hud");
            let hudOffset = 56;
            if (hud) { const rect = hud.getBoundingClientRect(); hudOffset = Math.min(120, Math.max(56, Math.ceil(Math.max(0, rect.right) + 8))); }
            const msg = {
                type: "PORTAL_USER_CONTEXT",
                payload: {
                    uid: (api.getUser() && api.getUser().id) || null,
                    displayName: p.displayName,
                    avatarId: p.avatar,
                    isGuest: Boolean(p.isGuest),
                    soundEnabled: global.Sfx ? global.Sfx.isEnabled() : true,
                    theme: "dark",
                    fxLevel: global.Motion ? global.Motion.level() : "full",
                    hudOffset
                }
            };
            try { frame.contentWindow.postMessage(msg, global.location.origin); } catch (_) {}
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
                return;
            }
            if (!api) return;

            if (data.type === "GAME_SCORE") {
                const before = api.getProfile();
                const r = await api.submitScore(payload);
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
            }
        }

        announceScore(game, r) {
            const T = global.Toast3D;
            if (!T) return;
            if (r.newBest && r.bestScore > 0) {
                T.show({ icon: "🏆", kind: "gold", title: "Kỷ lục mới!", text: `${game.title}: ${r.bestScore} điểm` });
                if (global.Sfx) { global.Sfx.play("record"); global.Sfx.vibrate([40, 30, 40]); }
                if (global.FX) global.FX.preset("record", global.innerWidth - 60, 70);
            } else if (r.xpGained > 0) {
                T.show({ icon: "⭐", title: `+${r.xpGained} XP`, text: game.title, duration: 2400 });
                if (global.Sfx) global.Sfx.play("coin");
            }
            if (r.error && !/rate_limited/.test(r.error)) {
                T.show({ icon: "⚠️", kind: "warn", title: "Chưa lưu được điểm lên máy chủ", text: "Điểm vẫn được giữ trên thiết bị này." });
            }
        }
    }

    global.BridgeHost = BridgeHost;
})(window);
