// @ts-check
/**
 * safe-storage.js - Chống crash khi trình duyệt/iframe chặn localStorage (chế độ Khách vẫn phải chạy).
 * Nạp ĐẦU TIÊN trong <head> của mọi game. Nếu truy cập localStorage ném lỗi (SecurityError, chế độ riêng tư,
 * iframe sandbox...) thì thay bằng bộ nhớ tạm trong RAM có cùng API, nên mã game cũ không cần sửa.
 * Ngoài ra cung cấp helper window.SafeStorage cho mã mới.
 */
(function (global) {
    function createMemoryStorage() {
        const data = Object.create(null);
        return {
            get length() { return Object.keys(data).length; },
            key(i) { return Object.keys(data)[i] || null; },
            getItem(k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
            setItem(k, v) { data[String(k)] = String(v); },
            removeItem(k) { delete data[k]; },
            clear() { Object.keys(data).forEach((k) => delete data[k]); }
        };
    }

    let working = true;
    try {
        const probe = "__mg_probe__";
        global.localStorage.setItem(probe, "1");
        global.localStorage.removeItem(probe);
    } catch (_) {
        working = false;
        try {
            Object.defineProperty(global, "localStorage", { value: createMemoryStorage(), configurable: true });
        } catch (__) { /* không thay được: các helper bên dưới vẫn an toàn */ }
    }

    const mem = createMemoryStorage();
    function store() {
        try { return global.localStorage || mem; } catch (_) { return mem; }
    }

    global.SafeStorage = {
        persistent: working,
        get(key, fallback) {
            try { const v = store().getItem(key); return v === null ? fallback : v; } catch (_) { return fallback; }
        },
        set(key, value) {
            try { store().setItem(key, String(value)); return true; } catch (_) { return false; }
        },
        remove(key) {
            try { store().removeItem(key); } catch (_) {}
        },
        getJSON(key, fallback) {
            try { const raw = store().getItem(key); return raw === null ? fallback : JSON.parse(raw); } catch (_) { return fallback; }
        },
        setJSON(key, value) {
            try { store().setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
        }
    };

    // Khởi tạo sớm (script nằm đầu <head>): báo CSS biết game đang chạy trong Portal để không bị nháy bố cục.
    // html.in-portal ẩn khối SEO/footer; --portal-hud-offset chừa chỗ cho HUD nổi góc trên-trái của Portal.
    try {
        if (global.parent && global.parent !== global) {
            document.documentElement.classList.add("in-portal");
            if (!document.documentElement.style.getPropertyValue("--portal-hud-offset")) document.documentElement.style.setProperty("--portal-hud-offset", "56px");
        }
    } catch (_) {}
})(window);
