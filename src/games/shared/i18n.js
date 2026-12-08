// @ts-check
/**
 * i18n.js - Đa ngôn ngữ Việt/Anh cho vỏ Portal và vỏ game dùng chung (U.4.6).
 * Không dịch nội dung học (từ vựng, câu hỏi, từ điển) và không dịch chữ riêng của từng game.
 *
 *   MiniI18n.t("key", { n: 3 })     -> chuỗi theo ngôn ngữ hiện tại, {n} được thay bằng biến; thiếu khóa -> Việt -> chính khóa
 *   MiniI18n.tv("Chơi lại")         -> nếu chuỗi tiếng Việt này có trong từ điển Việt và đang ở EN thì trả bản Anh, không thì giữ nguyên
 *   MiniI18n.lang() / setLang("en") -> ngôn ngữ hiện tại ("vi" | "en"), lưu localStorage "mg_lang" (mặc định "vi")
 *   MiniI18n.apply(root)            -> điền mọi phần tử [data-i18n="khóa"] (textContent) và
 *                                      [data-i18n-attr="aria-label:khóa;title:khóa2"] (thuộc tính)
 *   MiniI18n.onChange(fn)           -> gọi khi đổi ngôn ngữ (sự kiện "mg-lang-change" trên window, detail.lang)
 *
 * Từ điển: src/i18n/*.js là script cổ điển gọi MiniI18n.register("vi" | "en", { khóa: chuỗi }) (CSP: không nội tuyến, không eval).
 * Cùng origin: Portal đổi ngôn ngữ thì iframe game nhận sự kiện "storage" và đổi theo, giống theme-init.js.
 */
(function (global) {
    "use strict";
    var KEY = "mg_lang";
    var dicts = { vi: {}, en: {} };
    var root = document.documentElement;
    var reverse = null;   // chuỗi Việt -> khóa (xây khi cần)

    function read() { try { return global.localStorage.getItem(KEY); } catch (_) { return null; } }
    function write(v) { try { global.localStorage.setItem(KEY, v); } catch (_) {} }
    function norm(v) { return v === "en" ? "en" : "vi"; }

    var current = norm(read());

    function register(lang, entries) {
        var d = dicts[norm(lang)];
        for (var k in entries) if (Object.prototype.hasOwnProperty.call(entries, k)) d[k] = entries[k];
        reverse = null;
        if (document.readyState !== "loading" && lang === current) apply(document);
    }

    function lookup(key) {
        var v = dicts[current][key];
        if (v == null && current !== "vi") v = dicts.vi[key];
        return v == null ? key : v;
    }

    function t(key, vars) {
        var s = String(lookup(key));
        if (vars) s = s.replace(/\{(\w+)\}/g, function (m, name) { return vars[name] != null ? String(vars[name]) : m; });
        return s;
    }

    /** Như t() nhưng thiếu khóa thì trả `fallback` (dùng cho dữ liệu có thể thêm mới như chiến tích). */
    function tOr(key, fallback, vars) {
        return dicts[current][key] == null && dicts.vi[key] == null ? fallback : t(key, vars);
    }

    /** Dịch ngược: chuỗi do game truyền vào trùng đúng một giá trị trong từ điển Việt thì đổi sang ngôn ngữ hiện tại. */
    function tv(text) {
        if (current === "vi" || typeof text !== "string" || !text) return text;
        if (!reverse) {
            reverse = {};
            for (var k in dicts.vi) if (Object.prototype.hasOwnProperty.call(dicts.vi, k) && !(dicts.vi[k] in reverse)) reverse[dicts.vi[k]] = k;
        }
        var key = reverse[text];
        return key && dicts[current][key] != null ? dicts[current][key] : text;
    }

    function apply(scope) {
        var host = scope || document;
        var nodes = host.querySelectorAll ? host.querySelectorAll("[data-i18n], [data-i18n-attr]") : [];
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            var key = el.getAttribute("data-i18n");
            if (key) el.textContent = t(key);
            var spec = el.getAttribute("data-i18n-attr");
            if (spec) spec.split(";").forEach(function (pair) {
                var at = pair.indexOf(":");
                if (at > 0) el.setAttribute(pair.slice(0, at).trim(), t(pair.slice(at + 1).trim()));
            });
        }
    }

    function syncRoot() {
        if (!root.hasAttribute("data-i18n-keep-lang")) root.setAttribute("lang", current);
    }

    function changed() {
        syncRoot();
        apply(document);
        try { global.dispatchEvent(new CustomEvent("mg-lang-change", { detail: { lang: current } })); } catch (_) {}
    }

    function setLang(lang) {
        var next = norm(lang);
        write(next);
        if (next === current) return;
        current = next;
        changed();
    }

    syncRoot();
    document.addEventListener("DOMContentLoaded", function () { apply(document); });
    // Portal (hoặc tab khác) đổi ngôn ngữ: iframe game cùng origin nhận "storage" và đổi theo
    global.addEventListener("storage", function (e) {
        if (e.key && e.key !== KEY) return;
        var next = norm(read());
        if (next !== current) { current = next; changed(); }
    });

    global.MiniI18n = {
        t: t,
        tOr: tOr,
        tv: tv,
        register: register,
        apply: apply,
        lang: function () { return current; },
        setLang: setLang,
        onChange: function (fn) { global.addEventListener("mg-lang-change", fn); },
        locale: function () { return current === "en" ? "en-US" : "vi-VN" }
    };
})(window);
