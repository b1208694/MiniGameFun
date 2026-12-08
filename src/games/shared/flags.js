// @ts-check
/**
 * flags.js - Feature flags dùng chung cho Portal và game con (U.7.4).
 * Nguồn: localStorage "mg_flags" = { "<tên>": { on: boolean, pct?: 0..100 } }
 * Portal (site-config) ghi giá trị lấy từ máy chủ; game con (iframe cùng origin) chỉ đọc.
 * pct: bật cho pct% người chơi, chia theo mã khách "mg_visitor_id" (ổn định trên một máy).
 *
 * Dùng: MiniFlags.isOn("realtime_rooms", false)
 */
(function (global) {
    const KEY = "mg_flags";

    function read() {
        try { return JSON.parse(global.localStorage.getItem(KEY) || "{}") || {}; } catch (_) { return {}; }
    }

    function bucket(name) {
        let id = "";
        try { id = global.localStorage.getItem("mg_visitor_id") || ""; } catch (_) {}
        let h = 2166136261;
        for (const ch of name + ":" + id) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
        return (h >>> 0) % 100;
    }

    /** @param {string} name @param {boolean} [fallback] @returns {boolean} */
    function isOn(name, fallback) {
        const f = read()[name];
        if (!f || typeof f.on !== "boolean") return Boolean(fallback);
        if (!f.on) return false;
        const pct = typeof f.pct === "number" ? f.pct : 100;
        return pct >= 100 || bucket(name) < pct;
    }

    /** Portal gọi sau khi tải cấu hình từ máy chủ. @param {Record<string, {on:boolean, pct?:number}>} flags */
    function save(flags) {
        try { global.localStorage.setItem(KEY, JSON.stringify(flags || {})); } catch (_) {}
    }

    global.MiniFlags = { isOn, save, all: read };
})(window);
