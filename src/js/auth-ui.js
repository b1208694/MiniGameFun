/**
 * auth-ui.js - Modal Đăng nhập / Đăng ký / Google / Chơi thử (Khách)
 * Không có Supabase cấu hình => chỉ hiển thị thông báo và cho chơi Khách.
 */
(function (global) {
    const tr = (key, vars) => global.MiniI18n.t(key, vars);
    /**
     * U.3.4: Cloudflare Turnstile (vô hình) cho đăng ký / đăng nhập / quên mật khẩu bằng email.
     * Site key: APP_CONFIG.turnstileSiteKey. Rỗng = tắt hoàn toàn (không tải script, không gửi token).
     * Token gửi lên Supabase Auth trong gotrue_meta_security.captcha_token (xem MiniGameAPI.signUp/signIn/resetPassword).
     */
    const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    const Captcha = {
        siteKey() { return String((global.APP_CONFIG && global.APP_CONFIG.turnstileSiteKey) || "").trim(); },
        enabled() { return Boolean(this.siteKey()); },
        loadScript() {
            if (!this.enabled()) return Promise.resolve(null);
            if (global.turnstile) return Promise.resolve(global.turnstile);
            if (!this._loading) {
                this._loading = new Promise((resolve, reject) => {
                    const el = document.createElement("script");
                    el.src = TURNSTILE_SRC;
                    el.async = true;
                    el.onload = () => (global.turnstile ? resolve(global.turnstile) : reject(new Error("captcha_unavailable")));
                    el.onerror = () => { this._loading = null; el.remove(); reject(new Error("captcha_unavailable")); };
                    document.head.appendChild(el);
                });
            }
            return this._loading;
        },
        /** Lấy một token dùng một lần. Tắt → null. Lỗi/hết giờ → ném lỗi "captcha_failed". */
        async getToken(container) {
            if (!this.enabled()) return null;
            const ts = await this.loadScript();
            return new Promise((resolve, reject) => {
                let done = false;
                const finish = (fn, v) => { if (done) return; done = true; global.clearTimeout(timer); fn(v); };
                const timer = global.setTimeout(() => finish(reject, new Error("captcha_failed")), 30000);
                const opts = {
                    sitekey: this.siteKey(),
                    execution: "execute",
                    appearance: "interaction-only",
                    language: global.MiniI18n.lang(),
                    callback: (token) => finish(resolve, token),
                    "error-callback": () => finish(reject, new Error("captcha_failed")),
                    "expired-callback": () => finish(reject, new Error("captcha_failed"))
                };
                try {
                    // Token chỉ dùng được một lần: mỗi lần lấy token dựng lại widget với callback mới
                    if (this.widget !== undefined) { try { ts.remove(this.widget); } catch (_) {} }
                    container.textContent = "";
                    this.widget = ts.render(container, opts);
                    ts.execute(this.widget);
                } catch (_) { finish(reject, new Error("captcha_failed")); }
            });
        }
    };

    class AuthUI {
        constructor() {
            this.mode = "login";
            this.build();
            // Mở từ link "đặt lại mật khẩu" trong email -> hiện hộp đặt mật khẩu mới
            setTimeout(() => {
                try { if (global.MiniGameAPI && global.MiniGameAPI.takeRecovery()) this.openChangePassword(true); } catch (_) {}
            }, 400);
        }

        build() {
            const wrap = document.createElement("div");
            wrap.id = "auth-modal";
            wrap.className = "portal-modal-backdrop hidden";
            wrap.setAttribute("role", "dialog");
            wrap.setAttribute("aria-modal", "true");
            wrap.setAttribute("aria-label", tr("auth.aria"));
            wrap.setAttribute("data-i18n-attr", "aria-label:auth.aria");
            wrap.innerHTML = `
                <div class="portal-modal-card auth-card">
                    <div class="portal-modal-header">
                        <div class="portal-modal-tabs">
                            <button class="portal-modal-tab active" data-auth-tab="login" data-i18n="auth.tab.login">${tr("auth.tab.login")}</button>
                            <button class="portal-modal-tab" data-auth-tab="register" data-i18n="auth.tab.register">${tr("auth.tab.register")}</button>
                        </div>
                        <button class="portal-modal-close" data-auth-close aria-label="${tr("common.close")}" data-i18n-attr="aria-label:common.close">✕</button>
                    </div>
                    <div class="portal-modal-body auth-body">
                        <div id="auth-unconfigured" class="auth-note hidden"></div>
                        <form id="auth-form" class="auth-form" novalidate>
                            <input id="auth-name" class="auth-input hidden" type="text" maxlength="24" placeholder="${tr("auth.name.ph")}" data-i18n-attr="placeholder:auth.name.ph" autocomplete="nickname" required>
                            <input id="auth-email" class="auth-input" type="email" placeholder="${tr("auth.email.ph")}" data-i18n-attr="placeholder:auth.email.ph" autocomplete="email" required>
                            <input id="auth-password" class="auth-input" type="password" minlength="6" placeholder="${tr("auth.pw.ph")}" data-i18n-attr="placeholder:auth.pw.ph" autocomplete="current-password" required>
                            <div id="auth-captcha" class="auth-captcha"></div>
                            <div id="auth-msg" class="auth-msg" role="alert"></div>
                            <button id="auth-submit" type="submit" class="btn-3d">${tr("auth.submit.login")}</button>
                            <button id="auth-forgot" type="button" class="auth-link">${tr("auth.forgot")}</button>
                        </form>
                        <button id="auth-google" class="btn-3d-ghost" type="button" data-i18n="auth.google">${tr("auth.google")}</button>
                        <button id="auth-guest" class="btn-3d-ghost" type="button" data-i18n="auth.guest">${tr("auth.guest")}</button>
                    </div>
                </div>`;
            document.body.appendChild(wrap);
            this.el = wrap;
            this.form = wrap.querySelector("#auth-form");
            this.msg = wrap.querySelector("#auth-msg");
            this.nameInput = wrap.querySelector("#auth-name");
            this.submitBtn = wrap.querySelector("#auth-submit");

            wrap.addEventListener("click", (e) => { if (e.target === wrap) this.close(); });
            wrap.querySelector("[data-auth-close]").addEventListener("click", () => this.close());
            wrap.querySelectorAll("[data-auth-tab]").forEach((b) =>
                b.addEventListener("click", () => this.setMode(b.getAttribute("data-auth-tab"))));
            this.pwInput = wrap.querySelector("#auth-password");
            this.forgotBtn = wrap.querySelector("#auth-forgot");
            this.forgotBtn.addEventListener("click", () => this.setMode(this.mode === "forgot" ? "login" : "forgot"));
            wrap.querySelector("#auth-guest").addEventListener("click", () => this.close());
            wrap.querySelector("#auth-google").addEventListener("click", () => this.run(() => global.MiniGameAPI.signInWithGoogle()));
            this.form.addEventListener("submit", (e) => { e.preventDefault(); this.submit(); });
            document.addEventListener("keydown", (e) => { if (e.key === "Escape") this.close(); });
        }

        setMode(mode) {
            this.mode = mode === "register" ? "register" : mode === "forgot" ? "forgot" : "login";
            this.el.querySelectorAll("[data-auth-tab]").forEach((b) =>
                b.classList.toggle("active", b.getAttribute("data-auth-tab") === this.mode));
            this.nameInput.classList.toggle("hidden", this.mode !== "register");
            this.pwInput.classList.toggle("hidden", this.mode === "forgot");
            this.forgotBtn.classList.toggle("hidden", this.mode === "register");
            this.forgotBtn.textContent = this.mode === "forgot" ? tr("auth.back") : tr("auth.forgot");
            this.submitBtn.textContent = this.mode === "register" ? tr("auth.submit.register") : this.mode === "forgot" ? tr("auth.submit.forgot") : tr("auth.submit.login");
            this.setMsg("");
        }

        /** Đổi ngôn ngữ: [data-i18n] đã do MiniI18n.apply lo; vẽ lại phần chữ đổi theo chế độ + ghi chú chưa cấu hình. */
        relocalize() {
            this.setMode(this.mode);
            const note = this.el.querySelector("#auth-unconfigured");
            if (note && !note.classList.contains("hidden")) note.textContent = tr("auth.unconfigured");
        }

        setMsg(text, ok = false) {
            this.msg.textContent = text;
            this.msg.classList.toggle("ok", ok);
        }

        open(mode = "login") {
            const api = global.MiniGameAPI;
            const note = this.el.querySelector("#auth-unconfigured");
            const configured = api && api.isConfigured();
            note.classList.toggle("hidden", configured);
            note.textContent = configured ? "" : tr("auth.unconfigured");
            this.form.classList.toggle("hidden", !configured);
            this.el.querySelector("#auth-google").classList.toggle("hidden", !configured);
            this.setMode(mode);
            this.el.classList.remove("hidden");
            // Tải trước script Turnstile (chỉ khi đã cấu hình site key) để lúc bấm nút không phải chờ
            if (configured && Captcha.enabled()) Captcha.loadScript().catch(() => {});
            if (configured) this.el.querySelector("#auth-email").focus();
        }

        close() { this.el.classList.add("hidden"); }

        captchaBox() { return this.el.querySelector("#auth-captcha"); }

        /** Hop thoai dat/doi ten hien thi. first=true: lan dau cho khach (co nut dung ten tu dong). */
        promptName(first = false) {
            const api = global.MiniGameAPI;
            if (!api) return;
            const profile = api.getProfile();
            let box = document.getElementById("name-modal");
            if (box) box.remove();
            box = document.createElement("div");
            box.id = "name-modal";
            box.className = "portal-modal-backdrop";
            box.setAttribute("role", "dialog");
            box.setAttribute("aria-modal", "true");
            box.setAttribute("aria-label", tr("name.aria"));
            const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
            box.innerHTML = `
                <div class="portal-modal-card auth-card">
                    <div class="portal-modal-header"><strong>${first ? tr("name.titleFirst") : tr("name.titleEdit")}</strong>
                        <button class="portal-modal-close" data-name-close aria-label="${tr("common.close")}">✕</button></div>
                    <div class="portal-modal-body auth-body">
                        <form id="name-form" class="auth-form" novalidate>
                            <input id="name-input" class="auth-input" type="text" maxlength="14" value="${esc(profile.displayName)}" placeholder="${tr("name.ph")}" autocomplete="nickname">
                            <div id="name-msg" class="auth-msg" role="alert"></div>
                            <button type="submit" class="btn-3d">${tr("name.save")}</button>
                        </form>
                        ${first ? `<button id="name-auto" class="btn-3d-ghost" type="button">${tr("name.auto", { name: esc(profile.displayName) })}</button>` : ""}
                    </div>
                </div>`;
            document.body.appendChild(box);
            const input = box.querySelector("#name-input");
            const close = () => box.remove();
            const save = async (name) => {
                const clean = String(name || "").replace(/\s+/g, " ").trim().slice(0, 14);
                if (clean.length < 2) { box.querySelector("#name-msg").textContent = tr("name.short"); return; }
                try { await api.updateProfile({ displayName: clean, nameSet: true }); } catch (_) {}
                close();
            };
            box.querySelector("#name-form").addEventListener("submit", (e) => { e.preventDefault(); save(input.value); });
            const auto = box.querySelector("#name-auto");
            if (auto) auto.addEventListener("click", () => save(profile.displayName));
            box.querySelector("[data-name-close]").addEventListener("click", () => {
                if (first) save(profile.displayName); else close();
            });
            setTimeout(() => { input.focus(); input.select(); }, 50);
        }

        /** Hộp đổi mật khẩu. recovery=true: vừa mở link trong email -> không cần mật khẩu hiện tại. */
        openChangePassword(recovery = false) {
            const api = global.MiniGameAPI;
            if (!api || !api.isSignedIn()) return;
            const needCurrent = !recovery && api.hasPasswordLogin();
            let box = document.getElementById("pw-modal");
            if (box) box.remove();
            box = document.createElement("div");
            box.id = "pw-modal";
            box.className = "portal-modal-backdrop";
            box.setAttribute("role", "dialog");
            box.setAttribute("aria-modal", "true");
            box.setAttribute("aria-label", tr("pw.aria"));
            box.innerHTML = `
                <div class="portal-modal-card auth-card">
                    <div class="portal-modal-header"><strong>${recovery ? tr("pw.titleRecovery") : tr("pw.title")}</strong>
                        <button class="portal-modal-close" data-pw-close aria-label="${tr("common.close")}">✕</button></div>
                    <div class="portal-modal-body auth-body">
                        <form id="pw-form" class="auth-form" novalidate>
                            ${needCurrent ? `<input id="pw-current" class="auth-input" type="password" placeholder="${tr("pw.current.ph")}" autocomplete="current-password">` : ""}
                            <input id="pw-new" class="auth-input" type="password" minlength="6" placeholder="${tr("pw.new.ph")}" autocomplete="new-password">
                            <input id="pw-new2" class="auth-input" type="password" minlength="6" placeholder="${tr("pw.new2.ph")}" autocomplete="new-password">
                            <div id="pw-msg" class="auth-msg" role="alert"></div>
                            <button id="pw-submit" type="submit" class="btn-3d">${tr("pw.save")}</button>
                        </form>
                    </div>
                </div>`;
            document.body.appendChild(box);
            const msg = box.querySelector("#pw-msg");
            const btn = box.querySelector("#pw-submit");
            const close = () => box.remove();
            const setMsg = (t, ok) => { msg.textContent = t; msg.classList.toggle("ok", Boolean(ok)); };
            box.querySelector("[data-pw-close]").addEventListener("click", close);
            box.addEventListener("click", (e) => { if (e.target === box) close(); });
            box.querySelector("#pw-form").addEventListener("submit", async (e) => {
                e.preventDefault();
                const cur = needCurrent ? box.querySelector("#pw-current").value : undefined;
                const n1 = box.querySelector("#pw-new").value;
                const n2 = box.querySelector("#pw-new2").value;
                if (needCurrent && !cur) { setMsg(tr("pw.err.current")); return; }
                if (n1.length < 6) { setMsg(tr("pw.err.short")); return; }
                if (n1 !== n2) { setMsg(tr("pw.err.mismatch")); return; }
                btn.disabled = true;
                try {
                    await api.changePassword(n1, cur);
                    setMsg(tr("pw.ok"), true);
                    if (global.Toast3D) global.Toast3D.show({ icon: "✅", title: tr("toast.pwTitle"), text: tr("toast.pwText") });
                    setTimeout(close, 1200);
                } catch (err) {
                    setMsg(this.humanize(err));
                    btn.disabled = false;
                }
            });
            setTimeout(() => { const f = box.querySelector("input"); if (f) f.focus(); }, 50);
        }

        async run(fn) {
            try { this.setMsg(""); await fn(); } catch (err) { this.setMsg(this.humanize(err)); }
        }

        humanize(err) {
            const m = String((err && err.message) || err);
            if (/Invalid login/i.test(m)) return tr("auth.err.invalid");
            if (/already registered|already exists/i.test(m)) return tr("auth.err.exists");
            if (/password/i.test(m) && /6/.test(m)) return tr("auth.err.pw6");
            if (/rate limit|too many|seconds/i.test(m)) return tr("auth.err.rate");
            if (/same password|different from the old/i.test(m)) return tr("auth.err.samepw");
            if (/Failed to fetch|NetworkError/i.test(m)) return tr("auth.err.network");
            if (/captcha_unavailable/i.test(m)) return tr("auth.err.captchaUnavailable");
            if (/captcha/i.test(m)) return tr("auth.err.captcha");
            return m;
        }

        async submit() {
            const email = this.el.querySelector("#auth-email").value.trim();
            const password = this.el.querySelector("#auth-password").value;
            if (this.mode === "forgot") {
                if (!/^\S+@\S+\.\S+$/.test(email)) { this.setMsg(tr("auth.err.email")); return; }
                this.submitBtn.disabled = true;
                try {
                    const captcha = await Captcha.getToken(this.captchaBox());
                    await global.MiniGameAPI.resetPassword(email, captcha || undefined);
                    this.setMsg(tr("auth.forgotSent"), true);
                } catch (err) {
                    this.setMsg(this.humanize(err));
                } finally {
                    this.submitBtn.disabled = false;
                }
                return;
            }
            if (!email || !password) { this.setMsg(tr("auth.err.fields")); return; }
            this.submitBtn.disabled = true;
            try {
                const api = global.MiniGameAPI;
                if (this.mode === "register") {
                    if (!this.nameInput.value.trim()) { this.setMsg(tr("auth.err.name")); return; }
                    const captcha = await Captcha.getToken(this.captchaBox());
                    const r = await api.signUp(email, password, this.nameInput.value.trim(), captcha || undefined);
                    if (r.needsConfirm) {
                        this.setMsg(tr("auth.confirmSent"), true);
                        return;
                    }
                } else {
                    const captcha = await Captcha.getToken(this.captchaBox());
                    await api.signIn(email, password, captcha || undefined);
                }
                this.close();
                if (global.Toast3D) global.Toast3D.show({ icon: "✅", title: tr("toast.loginTitle"), text: tr("toast.loginText") });
            } catch (err) {
                this.setMsg(this.humanize(err));
            } finally {
                this.submitBtn.disabled = false;
            }
        }
    }

    global.AuthUI = AuthUI;
    global.AuthCaptcha = Captcha;
})(window);
