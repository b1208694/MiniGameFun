/**
 * api-client.js - Adapter dữ liệu cho MiniGame Hub (Phase 3)
 *  - Chế độ Khách: lưu LocalStorage (luôn chạy được, kể cả offline).
 *  - Chế độ Tài khoản: Supabase (Auth + RPC) qua fetch thuần, không cần thư viện ngoài.
 * Mọi module UI chỉ gọi window.MiniGameAPI, không gọi Supabase trực tiếp.
 * Chỉ dùng ANON KEY; ghi điểm đi qua RPC submit_game_score (kiểm tra ở server).
 */
(function (global) {
    const LS_PROFILE = "mg_guest_profile";
    const LS_BEST = "mg_local_best_scores";
    const LS_SESSION = "mg_sb_session";

    const ACHIEVEMENTS = [
        { id: "first_play", icon: "🎮", title: "Khởi Động", desc: "Chơi ván đầu tiên trên MiniGame Hub 3D.", target: 1, kind: "plays" },
        { id: "caro_master", icon: "❌", title: "Kỳ Thủ Caro", desc: "Thắng 10 ván Cờ Caro 1v1.", target: 10, kind: "wins", gameId: "caro1v1" },
        { id: "word_chain", icon: "🔗", title: "Vua Nối Từ", desc: "Nối được 20 từ trong một ván Nối Từ Vui.", target: 20, kind: "metric", gameId: "noitu" },
        { id: "sheep_clear", icon: "🐑", title: "Bậc Thầy Ghép Thẻ", desc: "Vượt qua Màn 2 Siêu Thử Thách Ghép Thẻ.", target: 2, kind: "metric", gameId: "ghepthe" },
        { id: "fruit_combo", icon: "🍉", title: "Kiếm Khách Hoa Quả", desc: "Đạt Combo x10 trong Chém Trái Cây.", target: 10, kind: "metric", gameId: "chemtraicay" },
        { id: "sheep_lvl7", icon: "👑", title: "Huyền Thoại Ghép Thẻ", desc: "Vượt qua Màn 7 Siêu Thử Thách Ghép Thẻ.", target: 7, kind: "metric", gameId: "ghepthe" },
        { id: "sheep_pure", icon: "🧠", title: "Ghép Thẻ Thuần Túy", desc: "Thắng một màn mà không dùng hoàn tác hay trợ giúp.", target: 1, kind: "metric", gameId: "ghepthe" },
        { id: "caro_hard", icon: "🤖", title: "Hạ Bot Caro Khó", desc: "Thắng Bot Caro ở độ khó Khó.", target: 1, kind: "metric", gameId: "caro1v1" },
        { id: "snake_hard", icon: "🐍", title: "Thuần Phục Rồng Lửa", desc: "Thắng Bot Rắn ở độ khó Rồng Lửa.", target: 1, kind: "metric", gameId: "ransanmoi" },
        { id: "fruit_score", icon: "🍓", title: "Cơn Lốc Trái Cây", desc: "Đạt 300 điểm trong một ván Chém Trái Cây.", target: 300, kind: "metric", gameId: "chemtraicay" },
        { id: "math_perfect", icon: "💯", title: "Ván Toán Hoàn Hảo", desc: "Làm đúng hết một ván Toán từ 10 câu trở lên, không sai câu nào.", target: 1, kind: "metric", gameId: "hoctoan" },
        { id: "math_bot_hard", icon: "🦉", title: "Hạ Cú Mèo Toán Học", desc: "Thắng Đấu Bot Toán ở mức Khó (Cú Mèo) hoặc Siêu khó (Rồng Lửa).", target: 1, kind: "metric", gameId: "hoctoan" },
        { id: "math_boss", icon: "🐉", title: "Hạ Boss Toán", desc: "Vượt qua một màn Boss trong Hành trình Toán Nhanh Trí.", target: 1, kind: "metric", gameId: "hoctoan" },
        { id: "math_stars_60", icon: "🏝️", title: "Nhà Thám Hiểm Đảo Số", desc: "Gom đủ 60 sao Hành trình trong Toán Nhanh Trí.", target: 60, kind: "metric", gameId: "hoctoan" },
        { id: "eng_bot_hard", icon: "🐰", title: "Hạ Thỏ Nhanh", desc: "Thắng Bot Tiếng Anh ở mức Khó.", target: 1, kind: "metric", gameId: "tienganh1v1" },
        { id: "eng_perfect", icon: "🌟", title: "Tai Thính Mắt Tinh", desc: "Trả lời đúng cả 10 vòng trong một ván Tiếng Anh.", target: 1, kind: "metric", gameId: "tienganh1v1" },
        { id: "noitu_hard_win", icon: "🎯", title: "Chuẩn Từng Dấu", desc: "Thắng một ván Nối Từ luật Khó (khớp cả dấu thanh).", target: 1, kind: "metric", gameId: "noitu" },
        { id: "noitu_streak_40", icon: "🚀", title: "Chuỗi Từ Siêu Dài", desc: "Nối được 40 từ trong một ván Nối Từ.", target: 40, kind: "metric", gameId: "noitu" },
        { id: "math_genius", icon: "🧮", title: "Thần Đồng Toán Học", desc: "Trả lời đúng 30 phép tính liên tiếp.", target: 30, kind: "metric", gameId: "hoctoan" }
    ];

    // 6D.3: chiến tích bậc thang theo số ván thắng từng game (Đồng 10 / Bạc 25 / Vàng 50).
    // id phải khớp bảng achievements ở server (supabase/migrations/004_tiered_achievements.sql).
    const WIN_TIERS = [
        { n: 10, name: "Đồng", icon: "🥉" },
        { n: 25, name: "Bạc", icon: "🥈" },
        { n: 50, name: "Vàng", icon: "🥇" }
    ];
    const WIN_GAMES = [
        { id: "ghepthe", name: "Ghép Thẻ" }, { id: "tienganh1v1", name: "Tiếng Anh" },
        { id: "caro1v1", name: "Caro" }, { id: "hoctoan", name: "Học Toán" },
        { id: "ransanmoi", name: "Rắn Săn Mồi" }, { id: "noitu", name: "Nối Từ" },
        { id: "chemtraicay", name: "Chém Trái Cây" }
    ];
    WIN_GAMES.forEach((g) => WIN_TIERS.forEach((t) => {
        if (g.id === "caro1v1" && t.n === 10) return; // đã có caro_master (cùng ngưỡng)
        ACHIEVEMENTS.push({ id: `win_${g.id}_${t.n}`, icon: t.icon, title: `${g.name} ${t.name}`, desc: `Thắng ${t.n} ván ${g.name}.`, target: t.n, kind: "wins", gameId: g.id });
    }));

    // Giới hạn điểm hợp lệ mỗi game (phải khớp bảng game_limits ở server)
    const MAX_SCORE = { ghepthe: 4830, tienganh1v1: 1600, caro1v1: 100, hoctoan: 5000, ransanmoi: 1200, noitu: 120, chemtraicay: 1500 };

    const listeners = new Set();
    function emit(evt, data) { listeners.forEach((fn) => { try { fn(evt, data); } catch (_) {} }); }

    function readJSON(key, fallback) {
        try { return JSON.parse(localStorage.getItem(key) || "null") || fallback; } catch (_) { return fallback; }
    }
    function writeJSON(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {}
    }

    const cfg = () => (global.APP_CONFIG && global.APP_CONFIG.supabase) || {};
    const isConfigured = () => Boolean(cfg().url && cfg().anonKey);
    const levelFromXp = (xp) => 1 + Math.floor(Math.sqrt(Math.max(xp, 0) / 100));
    const xpForResult = (score, isWin) => 10 + (isWin ? 20 : 0) + Math.min(Math.floor(score / 10), 100);

    /* ───────────── Phiên đăng nhập ───────────── */
    let session = readJSON(LS_SESSION, null);
    let remoteProfile = null; // { displayName, avatar, xp, level, wins, plays, progress, best }

    function saveSession(s) {
        session = s;
        if (s) writeJSON(LS_SESSION, s); else { try { localStorage.removeItem(LS_SESSION); } catch (_) {} }
    }

    function sessionFromTokenResponse(r) {
        return {
            access_token: r.access_token,
            refresh_token: r.refresh_token,
            expires_at: Date.now() + (Number(r.expires_in || 3600) * 1000),
            user: r.user || (session && session.user) || null
        };
    }

    // Đăng nhập Google (OAuth implicit) trả token trên URL hash -> xử lý sớm, trước khi router của Portal chạy.
    let oauthFresh = false;
    let recoveryFresh = false; // vừa mở từ link "đặt lại mật khẩu" trong email
    function consumeOAuthHash() {
        const h = global.location.hash || "";
        // Chẩn đoán đăng nhập Google: chỉ ghi TÊN tham số (không ghi giá trị/token) + mô tả lỗi nếu có.
        try {
            const q = new URLSearchParams(global.location.search || "");
            const hp = new URLSearchParams(h.replace(/^#/, ""));
            if (q.toString() || hp.toString()) {
                const err = q.get("error_description") || hp.get("error_description") || q.get("error") || hp.get("error") || "";
                sessionStorage.setItem("mg_auth_dbg", JSON.stringify({ path: global.location.pathname, query: [...q.keys()], hash: [...hp.keys()], error: err }));
                if (err) { global.__mgAuthError = err; console.warn("[auth] " + err); }
            }
        } catch (_) {}
        if (!/access_token=/.test(h)) return;
        oauthFresh = true;
        const params = new URLSearchParams(h.replace(/^#/, ""));
        const access = params.get("access_token");
        const refresh = params.get("refresh_token");
        if (access && params.get("type") === "recovery") recoveryFresh = true;
        if (access) {
            saveSession({
                access_token: access,
                refresh_token: refresh,
                expires_at: Date.now() + Number(params.get("expires_in") || 3600) * 1000,
                user: null
            });
        }
        try { history.replaceState(null, "", global.location.pathname); } catch (_) {}
    }
    consumeOAuthHash();

    async function sbFetch(path, { method = "GET", body, auth = true, headers = {} } = {}) {
        const { url, anonKey } = cfg();
        const h = { apikey: anonKey, "Content-Type": "application/json", ...headers };
        h.Authorization = "Bearer " + ((auth && session && session.access_token) || anonKey);
        const res = await fetch(url.replace(/\/$/, "") + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
        let data = null;
        try { data = await res.json(); } catch (_) {}
        if (!res.ok) {
            const msg = (data && (data.message || data.msg || data.error_description || data.error)) || ("HTTP " + res.status);
            const err = new Error(msg);
            err.status = res.status;
            throw err;
        }
        return data;
    }

    async function ensureFreshSession() {
        if (!session) return false;
        if (session.expires_at - Date.now() > 60000) return true;
        if (!session.refresh_token) { saveSession(null); return false; }
        try {
            const r = await sbFetch("/auth/v1/token?grant_type=refresh_token", { method: "POST", auth: false, body: { refresh_token: session.refresh_token } });
            saveSession(sessionFromTokenResponse(r));
            return true;
        } catch (_) {
            saveSession(null);
            emit("auth", null);
            return false;
        }
    }

    const rpc = (name, args) => sbFetch("/rest/v1/rpc/" + name, { method: "POST", body: args || {} });

    /* ───────────── Hồ sơ Khách (LocalStorage) ───────────── */
    function getGuestProfile() {
        const s = readJSON(LS_PROFILE, {});
        // Khach chua dat ten: tu tao ten "Khách ####" va luu lai de giu nguyen cac lan sau
        if (!s.displayName || s.displayName === "Người Chơi Khách") {
            s.displayName = "Khách " + (1000 + Math.floor(Math.random() * 9000));
            s.nameSet = false;
            writeJSON(LS_PROFILE, s);
        }
        return {
            displayName: s.displayName,
            nameSet: Boolean(s.nameSet),
            avatar: s.avatar || "🧑‍🚀",
            xp: Number(s.xp || 0),
            wins: Number(s.wins || 0),
            plays: Number(s.plays || 0),
            progress: s.progress || {},
            gameWins: s.gameWins || {}
        };
    }
    function saveGuestProfile(p) { writeJSON(LS_PROFILE, p); }
    function getLocalBest() { return readJSON(LS_BEST, {}); }

    /* ───────────── Hồ sơ từ server ───────────── */
    async function refreshRemoteProfile() {
        if (!(await ensureFreshSession())) { remoteProfile = null; return null; }
        const uid = session.user && session.user.id;
        try {
            if (!uid) {
                session.user = await sbFetch("/auth/v1/user");
                saveSession(session);
            }
            const id = session.user.id;
            const [prof, ach, stats] = await Promise.all([
                sbFetch(`/rest/v1/profiles?id=eq.${id}&select=display_name,avatar_id,xp,level,coins`),
                sbFetch(`/rest/v1/user_achievements?user_id=eq.${id}&select=achievement_id,progress`),
                sbFetch(`/rest/v1/user_game_stats?user_id=eq.${id}&select=game_id,best_score,total_wins,total_plays`)
            ]);
            const p = (prof && prof[0]) || {};
            const progress = {};
            (ach || []).forEach((a) => { progress[a.achievement_id] = a.progress; });
            const best = {};
            let wins = 0, plays = 0;
            (stats || []).forEach((s) => { best[s.game_id] = s.best_score; wins += s.total_wins; plays += s.total_plays; });
            remoteProfile = {
                displayName: p.display_name || "Người Chơi",
                avatar: p.avatar_id || "🧑‍🚀",
                xp: p.xp || 0, level: p.level || 1, coins: p.coins || 0,
                wins, plays, progress, best
            };
            writeJSON(LS_BEST, { ...getLocalBest(), ...best });
            return remoteProfile;
        } catch (err) {
            if (err.status === 401) { saveSession(null); remoteProfile = null; emit("auth", null); }
            return remoteProfile;
        }
    }

    /* ───────────── API công khai ───────────── */
    const API = {
        ACHIEVEMENTS,
        isConfigured,
        isSignedIn: () => Boolean(session && session.access_token),
        getUser: () => (session && session.user) || null,
        onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

        /** U.3.3/U.6.5: gọi RPC cần đăng nhập (bạn bè, xác nhận trận online). Kiểm tra quyền nằm ở server. */
        async rpcSigned(name, args) {
            if (!isConfigured() || !API.isSignedIn() || !(await ensureFreshSession())) throw new Error("Bạn chưa đăng nhập.");
            return rpc(name, args);
        },

        getProfile() {
            if (API.isSignedIn() && remoteProfile) {
                return { ...remoteProfile, isGuest: false };
            }
            return { ...getGuestProfile(), level: levelFromXp(getGuestProfile().xp), isGuest: true };
        },

        getBestScore(gameId) {
            const b = getLocalBest()[gameId];
            return b ? Number(b) : 0;
        },

        async updateProfile(patch) {
            if (API.isSignedIn() && (await ensureFreshSession())) {
                const body = {};
                if (patch.displayName) body.display_name = String(patch.displayName).slice(0, 24);
                if (patch.avatar) body.avatar_id = patch.avatar;
                await sbFetch(`/rest/v1/profiles?id=eq.${session.user.id}`, { method: "PATCH", body, headers: { Prefer: "return=minimal" } });
                await refreshRemoteProfile();
            } else {
                saveGuestProfile({ ...getGuestProfile(), ...patch });
            }
            emit("profile", API.getProfile());
        },

        /** Ghi điểm một ván. Trả về { xpGained, newBest, unlocked:[achievementId], bestScore, offlineQueued } */
        async submitScore(data) {
            const gameId = String(data.gameId || "");
            const max = MAX_SCORE[gameId];
            if (!max) return null;
            const score = Math.max(0, Math.min(max, Math.round(Number(data.score) || 0)));
            const isWin = Boolean(data.isWin);
            const mode = String(data.mode || "default").slice(0, 32);
            const durationSec = Math.max(0, Math.min(3600, Math.round(Number(data.durationSec) || 0)));
            const m = data.meta && typeof data.meta === "object" ? data.meta : {};
            // Chỉ cho qua các khóa meta đã biết, giá trị ngắn gọn (server cũng kiểm tra lại)
            const meta = {
                diff: String(m.diff || "").slice(0, 16),
                usedUndo: Boolean(m.usedUndo),
                usedHint: Boolean(m.usedHint),
                byForfeit: Boolean(m.byForfeit)
            };

            const prevBest = API.getBestScore(gameId);
            const newBest = score > prevBest;
            if (newBest) writeJSON(LS_BEST, { ...getLocalBest(), [gameId]: score });

            let result = { xpGained: xpForResult(score, isWin), newBest, unlocked: [], bestScore: Math.max(prevBest, score) };

            if (API.isSignedIn() && (await ensureFreshSession())) {
                try {
                    const args = {
                        p_game_id: gameId, p_mode: mode, p_score: score, p_is_win: isWin,
                        p_duration_sec: durationSec, p_meta: meta
                    };
                    // U.3.2: token phiên chơi (chỉ có khi server đã chạy migration 010) + nhật ký thao tác (game có seed)
                    const token = typeof data.sessionToken === "string" && /^[0-9a-f-]{36}$/i.test(data.sessionToken) ? data.sessionToken : "";
                    if (token) {
                        args.p_session = token;
                        if (Array.isArray(data.log) && data.log.length) args.p_log = data.log.slice(0, 2000);
                    }
                    let r;
                    try {
                        r = await rpc("submit_game_score", args);
                    } catch (err) {
                        // Phiên hết hạn/không hợp lệ (để tab quá lâu...) → gửi lại không kèm token; server quyết định có nhận không
                        if (!token || !/invalid_session|session_expired/.test(err.message)) throw err;
                        delete args.p_session; delete args.p_log;
                        r = await rpc("submit_game_score", args);
                    }
                    result = { xpGained: r.xp_gained, newBest: r.new_best, unlocked: r.unlocked || [], bestScore: r.best_score };
                    await refreshRemoteProfile();
                } catch (err) {
                    result.error = err.message;
                    if (/rate_limited/.test(err.message)) result.xpGained = 0;
                }
            } else {
                const p = getGuestProfile();
                p.xp += result.xpGained;
                p.plays += 1;
                if (isWin) { p.wins += 1; p.gameWins[gameId] = (p.gameWins[gameId] || 0) + 1; }
                if (!p.progress.first_play) { p.progress.first_play = 1; result.unlocked.push("first_play"); }
                ACHIEVEMENTS.filter((a) => a.kind === "wins" && a.gameId === gameId).forEach((a) => {
                    const before = p.progress[a.id] || 0;
                    p.progress[a.id] = Math.min(a.target, p.gameWins[gameId] || 0);
                    if (before < a.target && p.progress[a.id] >= a.target) result.unlocked.push(a.id);
                });
                saveGuestProfile(p);
            }
            emit("score", { gameId, score, ...result });
            emit("profile", API.getProfile());
            result.unlocked.forEach((id) => emit("unlock", ACHIEVEMENTS.find((a) => a.id === id)));
            return result;
        },

        /**
         * U.3.2: xin máy chủ cấp phiên chơi cho một ván. Khách / chưa cấu hình / lỗi mạng → null (không gọi mạng với Khách).
         * @returns {Promise<{token:string, seed:number, startedAt:number}|null>}
         */
        async startGameSession(gameId, mode) {
            if (!MAX_SCORE[gameId] || !isConfigured() || !API.isSignedIn()) return null;
            try {
                if (!(await ensureFreshSession())) return null;
                const r = await rpc("start_game_session", { p_game: gameId, p_mode: mode ? String(mode).slice(0, 32) : null });
                return r && r.token ? { token: String(r.token), seed: Number(r.seed) || 0, startedAt: Date.now() } : null;
            } catch (_) { return null; }
        },

        /** Báo tiến độ chiến tích dạng metric (combo, chuỗi từ, màn đã qua...). Lấy giá trị lớn nhất. */
        async reportAchievement(key, value) {
            const a = ACHIEVEMENTS.find((x) => x.id === key && x.kind === "metric");
            if (!a) return null;
            const v = Math.max(0, Math.min(a.target * 3, Math.round(Number(value) || 0)));
            let unlocked = false;
            if (API.isSignedIn() && (await ensureFreshSession())) {
                try {
                    const r = await rpc("report_achievement", { p_key: key, p_value: v });
                    unlocked = Boolean(r && r.unlocked);
                    await refreshRemoteProfile();
                } catch (_) {}
            } else {
                const p = getGuestProfile();
                const before = p.progress[key] || 0;
                p.progress[key] = Math.min(a.target, Math.max(before, v));
                unlocked = before < a.target && p.progress[key] >= a.target;
                saveGuestProfile(p);
            }
            emit("profile", API.getProfile());
            if (unlocked) emit("unlock", a);
            return { unlocked };
        },

        /**
         * Bảng xếp hạng. Khách/chưa cấu hình: chỉ có chính mình (không có người chơi giả).
         * @returns {Promise<{source:"server"|"local", entries:Array<{rank,name,avatar,value,wins,isMe}>}>}
         */
        async getLeaderboard({ gameId = "all", period = "week", difficulty = "all" } = {}) {
            if (isConfigured()) {
                try {
                    await ensureFreshSession();
                    const rows = await rpc("get_leaderboard_by_difficulty", {
                        p_game_id: gameId, p_period: period, p_diff: difficulty === "all" ? null : difficulty, p_limit: 20
                    });
                    const myId = session && session.user && session.user.id;
                    return {
                        source: "server",
                        entries: (rows || []).map((r) => ({
                            rank: Number(r.rank), name: r.display_name, avatar: r.avatar_id,
                            value: Number(r.value), wins: Number(r.wins), isMe: Boolean(myId && r.user_id === myId)
                        }))
                    };
                } catch (_) { /* rơi xuống chế độ local */ }
            }
            const p = API.getProfile();
            const value = gameId === "all" ? p.xp : API.getBestScore(gameId);
            return {
                source: "local",
                entries: value > 0 ? [{ rank: 1, name: p.displayName, avatar: p.avatar, value, wins: p.wins, isMe: true }] : []
            };
        },

        /**
         * U.6.4: BXH mùa giải tuần (Thứ Hai 00:00 giờ VN, bỏ điểm chờ duyệt). weekOffset 1 = tuần trước.
         * Server chưa có migration 012 → dùng BXH "week" cũ; Khách/offline → như getLeaderboard (chỉ mình).
         * @returns {Promise<{source:"server"|"local", entries:Array, weekStart?:string, weekEnd?:string}>}
         */
        async getWeeklyLeaderboard({ gameId = "all", difficulty = "all", weekOffset = 0 } = {}) {
            if (isConfigured()) {
                try {
                    await ensureFreshSession();
                    const rows = await rpc("get_weekly_leaderboard", {
                        p_game_id: gameId, p_diff: difficulty === "all" ? null : difficulty,
                        p_week_offset: Math.max(0, Math.min(52, Number(weekOffset) || 0)), p_limit: 20
                    });
                    const myId = session && session.user && session.user.id;
                    const first = (rows || [])[0];
                    return {
                        source: "server",
                        weekStart: first ? first.week_start : undefined,
                        weekEnd: first ? first.week_end : undefined,
                        entries: (rows || []).map((r) => ({
                            rank: Number(r.rank), name: r.display_name, avatar: r.avatar_id,
                            value: Number(r.value), wins: Number(r.wins), isMe: Boolean(myId && r.user_id === myId)
                        }))
                    };
                } catch (_) { /* chưa có RPC mới hoặc mất mạng → rơi xuống BXH tuần cũ */ }
            }
            if (Number(weekOffset) > 0) return { source: "local", entries: [] }; // tuần trước chỉ có trên máy chủ
            return API.getLeaderboard({ gameId, period: "week", difficulty });
        },

        /**
         * 6D.5: BXH Elo Caro online (Elo chỉ do máy chủ tính từ trận hai phía xác nhận).
         * Khách/offline/chưa có migration 017 → source "local" với danh sách rỗng.
         * @returns {Promise<{source:"server"|"local", entries:Array<{rank,name,avatar,rating,games,isMe}>}>}
         */
        async getEloLeaderboard({ gameId = "caro1v1", limit = 20 } = {}) {
            if (isConfigured()) {
                try {
                    await ensureFreshSession();
                    const rows = await rpc("get_elo_leaderboard", { p_game: gameId, p_limit: limit });
                    const myId = session && session.user && session.user.id;
                    return {
                        source: "server",
                        entries: (rows || []).map((r) => ({
                            rank: Number(r.rank), name: r.display_name, avatar: r.avatar_id,
                            rating: Number(r.rating), games: Number(r.games), isMe: Boolean(myId && r.user_id === myId)
                        }))
                    };
                } catch (_) { /* chưa có RPC hoặc mất mạng */ }
            }
            return { source: "local", entries: [] };
        },

        /**
         * 6I.3: BXH theo màn/chế độ (game_scores.mode, vd Ghép Thẻ "level3"). Cần migration 019.
         * Khách/offline/chưa có RPC → source "local" với danh sách rỗng (máy chỉ lưu điểm cao nhất của cả game).
         * @returns {Promise<{source:"server"|"local", entries:Array<{rank,name,avatar,value,wins,isMe}>}>}
         */
        async getModeLeaderboard({ gameId, mode, period = "week", limit = 20 } = {}) {
            if (isConfigured() && gameId && mode) {
                try {
                    await ensureFreshSession();
                    const rows = await rpc("get_leaderboard_by_mode", {
                        p_game_id: gameId, p_mode: String(mode).slice(0, 32), p_period: period === "all" ? "all" : "week",
                        p_week_offset: 0, p_limit: limit
                    });
                    const myId = session && session.user && session.user.id;
                    return {
                        source: "server",
                        entries: (rows || []).map((r) => ({
                            rank: Number(r.rank), name: r.display_name, avatar: r.avatar_id,
                            value: Number(r.value), wins: Number(r.wins), isMe: Boolean(myId && r.user_id === myId)
                        }))
                    };
                } catch (_) { /* chưa có RPC hoặc mất mạng */ }
            }
            return { source: "local", entries: [] };
        },

        /* ───────────── Xác thực ───────────── */
        // captchaToken (U.3.4): token Cloudflare Turnstile, bắt buộc khi đã bật Captcha ở Supabase Auth.
        async signUp(email, password, displayName, captchaToken) {
            if (!isConfigured()) throw new Error("Chưa cấu hình Supabase.");
            const body = { email, password, data: { display_name: displayName || undefined } };
            if (captchaToken) body.gotrue_meta_security = { captcha_token: captchaToken };
            const r = await sbFetch("/auth/v1/signup", { method: "POST", auth: false, body });
            if (r && r.access_token) {
                saveSession(sessionFromTokenResponse(r));
                await API._afterSignIn();
                return { needsConfirm: false };
            }
            return { needsConfirm: true };
        },

        async signIn(email, password, captchaToken) {
            if (!isConfigured()) throw new Error("Chưa cấu hình Supabase.");
            const body = { email, password };
            if (captchaToken) body.gotrue_meta_security = { captcha_token: captchaToken };
            const r = await sbFetch("/auth/v1/token?grant_type=password", { method: "POST", auth: false, body });
            saveSession(sessionFromTokenResponse(r));
            await API._afterSignIn();
        },

        /** Gửi email đặt lại mật khẩu. Luôn báo thành công (server không tiết lộ email có tồn tại hay không). */
        async resetPassword(email, captchaToken) {
            if (!isConfigured()) throw new Error("Chưa cấu hình Supabase.");
            const redirect = encodeURIComponent(global.location.origin + global.location.pathname);
            const body = { email };
            if (captchaToken) body.gotrue_meta_security = { captcha_token: captchaToken };
            await sbFetch("/auth/v1/recover?redirect_to=" + redirect, { method: "POST", auth: false, body });
        },

        /** true (một lần) nếu trang vừa được mở từ link đặt lại mật khẩu: UI nên hiện hộp "Đặt mật khẩu mới". */
        takeRecovery() { const r = recoveryFresh && Boolean(session); recoveryFresh = false; return r; },

        /** Tài khoản có đăng nhập bằng email/mật khẩu không (Google thuần thì không có mật khẩu hiện tại). */
        hasPasswordLogin() {
            const u = session && session.user;
            const ids = (u && u.identities) || [];
            return !u || !ids.length || ids.some((i) => i.provider === "email");
        },

        /** Đặt/đổi mật khẩu. currentPassword: bắt buộc khi đổi (không cần khi vừa dùng link khôi phục). */
        async changePassword(newPassword, currentPassword) {
            if (!isConfigured() || !API.isSignedIn()) throw new Error("Bạn chưa đăng nhập.");
            if (String(newPassword || "").length < 6) throw new Error("Mật khẩu cần ít nhất 6 ký tự.");
            if (currentPassword !== undefined) {
                const email = session.user && session.user.email;
                if (!email) await refreshRemoteProfile();
                const mail = session.user && session.user.email;
                if (!mail) throw new Error("Không xác định được email tài khoản.");
                try {
                    await sbFetch("/auth/v1/token?grant_type=password", { method: "POST", auth: false, body: { email: mail, password: currentPassword } });
                } catch (_) { throw new Error("Mật khẩu hiện tại chưa đúng."); }
            }
            if (!(await ensureFreshSession())) throw new Error("Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.");
            await sbFetch("/auth/v1/user", { method: "PUT", body: { password: newPassword } });
        },

        signInWithGoogle() {
            if (!isConfigured()) throw new Error("Chưa cấu hình Supabase.");
            const redirect = encodeURIComponent(global.location.origin + global.location.pathname);
            global.location.href = `${cfg().url.replace(/\/$/, "")}/auth/v1/authorize?provider=google&redirect_to=${redirect}`;
        },

        async signOut() {
            try { if (session) await sbFetch("/auth/v1/logout", { method: "POST" }); } catch (_) {}
            saveSession(null);
            remoteProfile = null;
            emit("auth", null);
            emit("profile", API.getProfile());
        },

        // Nâng cấp từ Khách: đẩy kỷ lục + XP cục bộ lên tài khoản (một lần, server tự giới hạn).
        async _afterSignIn() {
            await refreshRemoteProfile();
            try {
                const g = getGuestProfile();
                const best = getLocalBest();
                if (g.xp > 0 || Object.keys(best).length) {
                    await rpc("import_guest_progress", { p_best: best, p_xp: g.xp });
                    await refreshRemoteProfile();
                }
            } catch (_) {}
            emit("auth", API.getUser());
            emit("profile", API.getProfile());
        },

        async init() {
            if (isConfigured() && session) {
                if (oauthFresh) { oauthFresh = false; await API._afterSignIn(); return; }
                await refreshRemoteProfile();
                emit("auth", API.getUser());
                emit("profile", API.getProfile());
            }
        }
    };

    global.MiniGameAPI = API;
})(window);
