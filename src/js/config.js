/**
 * config.js - Cấu hình trung tâm cho MiniGame Hub 3D
 * Tách biệt cấu hình Web / PWA / Capacitor APK và cờ AdSense.
 * Deploy: Cloudflare Workers (wrangler.jsonc), build tự chạy khi push lên nhánh main.
 */
(function (global) {
    const isCapacitorNative = Boolean(
        global.Capacitor &&
        typeof global.Capacitor.isNativePlatform === "function" &&
        global.Capacitor.isNativePlatform()
    );

    const isPWAStandalone = Boolean(
        (global.matchMedia && global.matchMedia("(display-mode: standalone)").matches) ||
        (global.navigator && global.navigator.standalone === true)
    );

    const APP_CONFIG = {
        appName: "MiniGame Hub",
        version: "2.0.0-alpha",
        // Tạm thời gỡ bỏ hoàn toàn AdSense để tối ưu giao diện 3D & App
        adsEnabled: false,
        environment: isCapacitorNative ? "capacitor" : (isPWAStandalone ? "pwa" : "web"),
        isNativeApp: () => isCapacitorNative,
        isPWA: () => isPWAStandalone,
        graphics: {
            respectReducedMotion: true
        },
        supabase: {
            url: "https://busjrwuiytpdajjaageo.supabase.co",
            anonKey: "sb_publishable_5hIXPDFcjyq96Nsc0f3_QQ_Q-PcsXDH"
        },
        // Địa chỉ gốc của bản chạy thật: dùng cho sitemap, canonical, og:url, thẻ chia sẻ (scripts/build.mjs đọc dòng này)
        siteUrl: "https://minigamehub.tnhweb.workers.dev",
        // Khóa công khai VAPID (Web Push). Để trống = ẩn mục bật thông báo (xem supabase/functions/send-reminders/README.md)
        vapidPublicKey: "",
        // U.3.4: Cloudflare Turnstile (vô hình) cho đăng ký/đăng nhập email. Rỗng = tắt, không tải script.
        // Khi điền site key phải bật Captcha (Turnstile + secret key) ở Supabase: Authentication → Attack Protection.
        turnstileSiteKey: "",
        // Link tải APK đã ký (nút chỉ hiện trên điện thoại/máy tính bảng Android, ngoài app). Rỗng = ẩn nút.
        // File đính kèm của GitHub Release mới nhất: giữ đúng tên MiniGameHub.apk (xem RELEASE.md)
        androidApkUrl: "https://github.com/b1208694/MiniGameFun/releases/latest/download/MiniGameHub.apk",
        contactEmail: "minigamehubvn@gmail.com"
    };

    global.APP_CONFIG = Object.freeze(APP_CONFIG);
})(window);
