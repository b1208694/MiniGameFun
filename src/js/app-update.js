// @ts-check
/**
 * app-update.js - App Android: báo khi có bản APK mới (chỉ chạy trong app Capacitor).
 *  - Bản đang cài: app-version.json đóng gói sẵn trong APK (scripts/build.mjs tạo từ android/version.properties).
 *  - Bản mới nhất: GET <siteUrl>/api/app-version (Worker chỉ báo khi file đã thật sự có trên GitHub Releases).
 *  - "Cập nhật" mở trình duyệt tải APK; "Để sau" ẩn một ngày. Mất mạng/lỗi → im lặng.
 */
(function (global) {
    const LATER_KEY = "mg_app_update_later";
    const LATER_MS = 24 * 3600 * 1000;
    const RECHECK_MS = 6 * 3600 * 1000;
    const cfg = global.APP_CONFIG;
    const tr = (key, vars) => global.MiniI18n.t(key, vars);
    let lastCheck = 0;

    async function getJSON(url) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8000);
        try {
            const res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
            return res.ok ? await res.json() : null;
        } finally { clearTimeout(timer); }
    }

    function isSnoozed(code) {
        try {
            const v = JSON.parse(localStorage.getItem(LATER_KEY) || "null");
            return Boolean(v && v.code === code && v.until > Date.now() && v.until <= Date.now() + LATER_MS);
        } catch (_) { return false; }
    }

    function show(latest) {
        const old = document.getElementById("app-update-bar");
        if (old) old.remove();
        const bar = document.createElement("div");
        bar.id = "app-update-bar";
        bar.className = "sw-update-bar"; // cùng kiểu với dải "Có bản mới" của web, tự ẩn khi đang chơi
        bar.setAttribute("role", "status");
        const msg = document.createElement("span");
        msg.textContent = tr("appUpdate.msg", { version: latest.name });
        const get = document.createElement("a");
        get.className = "btn-3d";
        get.href = cfg.androidApkUrl; // khác host của app → Capacitor mở bằng trình duyệt
        get.style.cssText = "display:inline-flex;align-items:center;text-decoration:none";
        get.textContent = tr("update.btn");
        const later = document.createElement("button");
        later.type = "button";
        later.className = "sw-update-later";
        later.setAttribute("aria-label", tr("update.later"));
        later.textContent = "✕";
        later.addEventListener("click", () => {
            try { localStorage.setItem(LATER_KEY, JSON.stringify({ code: latest.code, until: Date.now() + LATER_MS })); } catch (_) {}
            bar.remove();
        });
        bar.append(msg, get, later);
        document.body.appendChild(bar);
    }

    async function check() {
        if (Date.now() - lastCheck < RECHECK_MS) return;
        lastCheck = Date.now();
        try {
            const [mine, latest] = await Promise.all([
                getJSON("app-version.json"),
                getJSON(String(cfg.siteUrl).replace(/\/+$/, "") + "/api/app-version")
            ]);
            if (!mine || !latest || !Number.isInteger(mine.code) || !Number.isInteger(latest.code)) return;
            if (latest.code <= mine.code || isSnoozed(latest.code)) return;
            show({ code: latest.code, name: String(latest.name || "").slice(0, 16) });
        } catch (_) { lastCheck = 0; } // mất mạng: thử lại khi quay lại app
    }

    if (!cfg || !cfg.isNativeApp() || !/^https:\/\//.test(cfg.androidApkUrl || "")) return;
    setTimeout(check, 2500); // nhường màn hình đầu tiên
    document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
})(window);
