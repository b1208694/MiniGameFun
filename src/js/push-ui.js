/**
 * push-ui.js - Bật/tắt thông báo nhắc nhở (Web Push, U.6.3). Mặc định TẮT, chỉ bật khi người chơi bấm.
 * Chỉ nhắc: chuỗi ngày sắp đứt và thử thách ngày mới, tối đa 1 thông báo/ngày.
 * Ẩn hoàn toàn khi APP_CONFIG.vapidPublicKey để trống hoặc trình duyệt không hỗ trợ.
 * Cần đăng nhập (đăng ký lưu theo tài khoản qua RPC trong supabase/migrations/015_push.sql, RLS chỉ cho thao tác của mình).
 * Dùng module riêng (không đụng api-client.js): đọc phiên đăng nhập từ localStorage "mg_sb_session" như site-config.js.
 */
(function (global) {
    "use strict";
    var LS_SESSION = "mg_sb_session";

    function cfg() { return global.APP_CONFIG || {}; }
    function key() { return String(cfg().vapidPublicKey || "").trim(); }
    function supported() {
        return Boolean(key() && "serviceWorker" in global.navigator && "PushManager" in global && "Notification" in global);
    }
    function session() {
        try { return JSON.parse(global.localStorage.getItem(LS_SESSION) || "null"); } catch (_) { return null; }
    }
    function loggedIn() { var s = session(); return Boolean(s && s.access_token); }

    function rpc(name, body) {
        var sb = cfg().supabase || {}, s = session();
        if (!sb.url || !sb.anonKey || !s || !s.access_token) return Promise.reject(new Error("Chưa đăng nhập"));
        return global.fetch(sb.url.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
            method: "POST",
            headers: { apikey: sb.anonKey, Authorization: "Bearer " + s.access_token, "Content-Type": "application/json" },
            body: JSON.stringify(body)
        }).then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
        });
    }

    function b64ToBytes(b64) {
        var pad = "=".repeat((4 - (b64.length % 4)) % 4);
        var raw = global.atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
        var out = new Uint8Array(raw.length);
        for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
        return out;
    }
    function bytesToB64Url(buf) {
        var s = "", a = new Uint8Array(buf);
        for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
        return global.btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }

    /** Chuỗi ngày và ngày làm thử thách gần nhất lấy từ daily.js (localStorage "mg_daily"). */
    function dailyState() {
        try {
            var s = JSON.parse(global.localStorage.getItem("mg_daily") || "null") || {};
            var d = new Date(), t = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
            var last = /^\d{4}-\d{2}-\d{2}$/.test(s.last || "") ? s.last : null;
            // streak đã quá hạn (last không phải hôm nay/hôm qua) thì tính 0; daily.js tự xử lý lúc mở app
            return { streak: Math.max(0, Math.floor(Number(s.streak) || 0)), last: last, today: t };
        } catch (_) { return { streak: 0, last: null }; }
    }

    function currentSub() {
        return global.navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); });
    }

    function enable() {
        if (!loggedIn()) return Promise.reject(new Error("login"));
        return global.Notification.requestPermission().then(function (perm) {
            if (perm !== "granted") throw new Error("denied");
            return global.navigator.serviceWorker.ready;
        }).then(function (reg) {
            return reg.pushManager.getSubscription().then(function (sub) {
                return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key()) });
            });
        }).then(function (sub) {
            var st = dailyState();
            return rpc("save_push_subscription", {
                p_endpoint: sub.endpoint,
                p_p256dh: bytesToB64Url(sub.getKey("p256dh")),
                p_auth: bytesToB64Url(sub.getKey("auth")),
                p_user_agent: global.navigator.userAgent.slice(0, 200),
                p_streak: st.streak,
                p_last_day: st.last
            }).then(function () { return sub; });
        });
    }

    function disable() {
        return currentSub().then(function (sub) {
            if (!sub) return null;
            var ep = sub.endpoint;
            return sub.unsubscribe().then(function () {
                return rpc("delete_push_subscription", { p_endpoint: ep }).catch(function () {});
            });
        });
    }

    /** Cập nhật chuỗi/ngày hoạt động cho đăng ký hiện có (gọi khi mở Portal). */
    function sync() {
        if (!supported() || !loggedIn() || global.Notification.permission !== "granted") return Promise.resolve();
        return currentSub().then(function (sub) {
            if (!sub) return;
            var st = dailyState();
            return rpc("touch_push_state", { p_endpoint: sub.endpoint, p_streak: st.streak, p_last_day: st.last });
        }).catch(function () {});
    }

    /** Vẽ mục cài đặt vào container (Hồ sơ). Không vẽ gì nếu tính năng chưa cấu hình. */
    function mount(container) {
        if (!container || !supported()) return;
        container.replaceChildren();
        var wrap = document.createElement("div");
        wrap.className = "push-setting";
        var title = document.createElement("strong");
        title.textContent = "🔔 Nhắc nhở hằng ngày";
        var note = document.createElement("p");
        note.className = "push-note";
        note.style.cssText = "margin:4px 0 8px;font-size:.85rem;color:var(--text-muted);";
        note.textContent = "Mặc định tắt. Khi bật, chúng tôi chỉ nhắc khi chuỗi ngày của bạn sắp đứt hoặc có thử thách ngày mới, tối đa 1 thông báo mỗi ngày. Tắt bất cứ lúc nào.";
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-3d-ghost";
        btn.id = "btn-push-toggle";
        var msg = document.createElement("div");
        msg.className = "push-msg";
        msg.setAttribute("role", "status");
        msg.style.cssText = "margin-top:6px;font-size:.85rem;";
        wrap.append(title, note, btn, msg);
        container.appendChild(wrap);

        function paint(on) {
            btn.textContent = on ? "🔔 Nhắc nhở: Bật (bấm để tắt)" : "🔕 Nhắc nhở: Tắt (bấm để bật)";
            btn.setAttribute("aria-pressed", String(on));
            btn.dataset.on = on ? "1" : "0";
        }
        if (!loggedIn()) {
            btn.disabled = true;
            paint(false);
            msg.textContent = "Đăng nhập để bật nhắc nhở.";
            return;
        }
        paint(false);
        if (global.Notification.permission === "denied") msg.textContent = "Thông báo đang bị chặn trong cài đặt trình duyệt.";
        currentSub().then(function (sub) { paint(Boolean(sub) && global.Notification.permission === "granted"); }).catch(function () {});

        btn.addEventListener("click", function () {
            var turningOn = btn.dataset.on !== "1";
            btn.disabled = true;
            msg.textContent = "";
            (turningOn ? enable() : disable()).then(function () {
                paint(turningOn);
                msg.textContent = turningOn ? "Đã bật nhắc nhở." : "Đã tắt nhắc nhở.";
            }).catch(function (err) {
                paint(!turningOn);
                msg.textContent = err && err.message === "denied" ? "Bạn chưa cho phép thông báo trên trình duyệt." :
                    err && err.message === "login" ? "Đăng nhập để bật nhắc nhở." : "Chưa bật được, vui lòng thử lại sau.";
            }).then(function () { btn.disabled = false; });
        });
    }

    global.PushUI = { supported: supported, mount: mount, enable: enable, disable: disable, sync: sync, dailyState: dailyState };
    global.addEventListener("load", function () { global.setTimeout(sync, 3000); });
})(window);
