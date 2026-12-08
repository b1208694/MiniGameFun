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
            enableWebGLStage: true,
            respectReducedMotion: true
        },
        supabase: {
            url: "https://busjrwuiytpdajjaageo.supabase.co",
            anonKey: "sb_publishable_5hIXPDFcjyq96Nsc0f3_QQ_Q-PcsXDH"
        },
        // U.3.4: Cloudflare Turnstile (vô hình) cho đăng ký/đăng nhập email. Rỗng = tắt, không tải script.
        // Khi điền site key phải bật Captcha (Turnstile + secret key) ở Supabase: Authentication → Attack Protection.
        turnstileSiteKey: "",
        contactEmail: "minigamehubvn@gmail.com"
    };

    global.APP_CONFIG = Object.freeze(APP_CONFIG);
})(window);
