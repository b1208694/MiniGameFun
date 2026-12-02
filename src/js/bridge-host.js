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
            const msg = {
                type: "PORTAL_USER_CONTEXT",
                payload: {
                    uid: (api.getUser() && api.getUser().id) || null,
                    displayName: p.displayName,
                    avatarId: p.avatar,
                    isGuest: Boolean(p.isGuest),
                    soundEnabled: global.Sfx ? global.Sfx.isEnabled() : true,
                    theme: "dark"
                }
            };
            try { frame.contentWindow.postMessage(msg, global.location.origin); } catch (_) {}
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
                const r = await api.submitScore(payload);
                if (r) this.announceScore(game, r);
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
