/**
 * funnel.js - Phễu sản phẩm ẩn danh (U.7.3): lobby_open → game_open → round_start → round_end → replay.
 *  - Ghi qua RPC track_funnel (supabase/migrations/013_funnel_flags.sql); máy chủ tự ghi ngày đầu thấy khách để tính D1/D7.
 *  - Chỉ gửi mã khách ngẫu nhiên (mg_visitor_id) + tên bước + mã game. Không gửi tên, điểm, IP.
 *  - Không gửi khi: chưa cấu hình Supabase, bật Do Not Track, chạy localhost/127.0.0.1 (trừ khi mg_telemetry_local=1 để test E2E).
 *  - GAME_START / GAME_SCORE từ game con đến qua MiniGameBridge → bridge-host.js gọi Funnel.roundStart / Funnel.track.
 */
(function (global) {
    "use strict";
    var STEPS = ["lobby_open", "game_open", "round_start", "round_end", "replay"];
    var rounds = {};      // gameId -> số ván đã bắt đầu từ lần mở game gần nhất
    var sentKeys = {};

    function cfg() { return (global.APP_CONFIG && global.APP_CONFIG.supabase) || {}; }
    function enabled() {
        var c = cfg();
        if (!c.url || !c.anonKey) return false;
        if (global.navigator && global.navigator.doNotTrack === "1") return false;
        var h = global.location.hostname, local = false;
        try { local = global.localStorage.getItem("mg_telemetry_local") === "1"; } catch (_) {}
        if ((h === "localhost" || h === "127.0.0.1" || h === "[::1]") && !local) return false;
        return true;
    }
    function visitorId() {
        var id = "";
        try { id = global.localStorage.getItem("mg_visitor_id") || ""; } catch (_) {}
        if (!/^[a-z0-9]{8,64}$/.test(id)) {
            var bytes = global.crypto && global.crypto.getRandomValues ? Array.from(global.crypto.getRandomValues(new Uint8Array(12))) : [Date.now() % 255];
            id = ("v" + bytes.map(function (b) { return b.toString(36).padStart(2, "0"); }).join("")).replace(/[^a-z0-9]/g, "").slice(0, 32);
            try { global.localStorage.setItem("mg_visitor_id", id); } catch (_) {}
        }
        return id;
    }
    function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

    function send(step, gameId) {
        if (STEPS.indexOf(step) < 0 || !enabled()) return;
        var key = step + "|" + (gameId || "");
        if (sentKeys[key]) return;      // mỗi bước/game chỉ gửi 1 lần mỗi lần mở trang (máy chủ cũng gộp theo ngày)
        sentKeys[key] = 1;
        var c = cfg();
        try {
            fetch(c.url.replace(/\/$/, "") + "/rest/v1/rpc/track_funnel", {
                method: "POST", keepalive: true,
                headers: { apikey: c.anonKey, Authorization: "Bearer " + c.anonKey, "Content-Type": "application/json" },
                body: JSON.stringify({ p_step: step, p_game: gameId || "", p_visitor: visitorId() })
            }).catch(function () {});
        } catch (_) {}
    }

    var Funnel = {
        track: function (step, gameId) { send(step, gameId); },
        /** Mở sảnh: tối đa 1 lần/ngày/trình duyệt. */
        lobbyOpen: function () {
            try {
                if (global.localStorage.getItem("mg_funnel_lobby") === today()) return;
                global.localStorage.setItem("mg_funnel_lobby", today());
            } catch (_) {}
            send("lobby_open", "");
        },
        gameOpen: function (gameId) { rounds[gameId] = 0; delete sentKeys["round_start|" + gameId]; delete sentKeys["round_end|" + gameId]; send("game_open", gameId); },
        /** Ván đầu = round_start, các ván sau trong cùng lần mở game = replay. */
        roundStart: function (gameId) {
            rounds[gameId] = (rounds[gameId] || 0) + 1;
            send(rounds[gameId] === 1 ? "round_start" : "replay", gameId);
        },
        _enabled: enabled
    };
    global.Funnel = Funnel;
})(window);
