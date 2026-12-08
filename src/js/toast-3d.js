// @ts-check
/**
 * toast-3d.js - Thông báo nổi 3D (phá kỷ lục, mở khóa chiến tích, XP)
 * Dùng textContent nên an toàn với dữ liệu từ game/server.
 */
(function (global) {
    let stack = null;

    function ensureStack() {
        if (stack && document.body.contains(stack)) return stack;
        stack = document.createElement("div");
        stack.className = "toast-3d-stack";
        stack.setAttribute("role", "status");
        stack.setAttribute("aria-live", "polite");
        document.body.appendChild(stack);
        return stack;
    }

    function show({ icon = "✨", title = "", text = "", kind = "info", duration = 3600 } = {}) {
        const el = document.createElement("div");
        el.className = `toast-3d toast-${kind}`;
        const i = document.createElement("div");
        // kind "gold" (mở khóa chiến tích): huy hiệu xoay 3D quanh trục dọc
        i.className = kind === "gold" ? "toast-3d-icon toast-3d-badge" : "toast-3d-icon";
        if (global.Emoji3D) i.appendChild(global.Emoji3D.element(icon)); else i.textContent = icon;
        const body = document.createElement("div");
        const t = document.createElement("div");
        t.className = "toast-3d-title";
        t.textContent = title;
        body.appendChild(t);
        if (text) {
            const p = document.createElement("div");
            p.className = "toast-3d-text";
            p.textContent = text;
            body.appendChild(p);
        }
        el.append(i, body);
        const host = ensureStack();
        host.appendChild(el);
        // Giữ tối đa 3 toast
        while (host.children.length > 3) host.removeChild(host.firstChild);
        requestAnimationFrame(() => el.classList.add("show"));
        setTimeout(() => {
            el.classList.remove("show");
            setTimeout(() => el.remove(), 350);
        }, duration);
    }

    global.Toast3D = { show };
})(window);
