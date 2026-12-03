/**
 * auth-ui.js - Modal Đăng nhập / Đăng ký / Google / Chơi thử (Khách)
 * Không có Supabase cấu hình => chỉ hiển thị thông báo và cho chơi Khách.
 */
(function (global) {
    class AuthUI {
        constructor() {
            this.mode = "login";
            this.build();
        }

        build() {
            const wrap = document.createElement("div");
            wrap.id = "auth-modal";
            wrap.className = "portal-modal-backdrop hidden";
            wrap.setAttribute("role", "dialog");
            wrap.setAttribute("aria-modal", "true");
            wrap.setAttribute("aria-label", "Đăng nhập");
            wrap.innerHTML = `
                <div class="portal-modal-card auth-card">
                    <div class="portal-modal-header">
                        <div class="portal-modal-tabs">
                            <button class="portal-modal-tab active" data-auth-tab="login">🔑 Đăng nhập</button>
                            <button class="portal-modal-tab" data-auth-tab="register">✨ Đăng ký</button>
                        </div>
                        <button class="portal-modal-close" data-auth-close aria-label="Đóng">✕</button>
                    </div>
                    <div class="portal-modal-body auth-body">
                        <div id="auth-unconfigured" class="auth-note hidden"></div>
                        <form id="auth-form" class="auth-form" novalidate>
                            <input id="auth-name" class="auth-input hidden" type="text" maxlength="24" placeholder="Tên hiển thị (bắt buộc)" autocomplete="nickname" required>
                            <input id="auth-email" class="auth-input" type="email" placeholder="Email" autocomplete="email" required>
                            <input id="auth-password" class="auth-input" type="password" minlength="6" placeholder="Mật khẩu (từ 6 ký tự)" autocomplete="current-password" required>
                            <div id="auth-msg" class="auth-msg" role="alert"></div>
                            <button id="auth-submit" type="submit" class="btn-3d">Đăng nhập</button>
                        </form>
                        <button id="auth-google" class="btn-3d-ghost" type="button">🌐 Tiếp tục với Google</button>
                        <button id="auth-guest" class="btn-3d-ghost" type="button">🎮 Chơi thử (Khách)</button>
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
            wrap.querySelector("#auth-guest").addEventListener("click", () => this.close());
            wrap.querySelector("#auth-google").addEventListener("click", () => this.run(() => global.MiniGameAPI.signInWithGoogle()));
            this.form.addEventListener("submit", (e) => { e.preventDefault(); this.submit(); });
            document.addEventListener("keydown", (e) => { if (e.key === "Escape") this.close(); });
        }

        setMode(mode) {
            this.mode = mode === "register" ? "register" : "login";
            this.el.querySelectorAll("[data-auth-tab]").forEach((b) =>
                b.classList.toggle("active", b.getAttribute("data-auth-tab") === this.mode));
            this.nameInput.classList.toggle("hidden", this.mode !== "register");
            this.submitBtn.textContent = this.mode === "register" ? "Tạo tài khoản" : "Đăng nhập";
            this.setMsg("");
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
            note.textContent = configured ? "" :
                "Đăng nhập chưa được bật trên bản này. Bạn vẫn chơi bình thường ở chế độ Khách — điểm lưu ngay trên thiết bị.";
            this.form.classList.toggle("hidden", !configured);
            this.el.querySelector("#auth-google").classList.toggle("hidden", !configured);
            this.setMode(mode);
            this.el.classList.remove("hidden");
            if (configured) this.el.querySelector("#auth-email").focus();
        }

        close() { this.el.classList.add("hidden"); }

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
            box.setAttribute("aria-label", "Đặt tên người chơi");
            const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
            box.innerHTML = `
                <div class="portal-modal-card auth-card">
                    <div class="portal-modal-header"><strong>${first ? "👋 Chào bạn! Đặt tên người chơi" : "✏️ Đổi tên hiển thị"}</strong>
                        <button class="portal-modal-close" data-name-close aria-label="Đóng">✕</button></div>
                    <div class="portal-modal-body auth-body">
                        <form id="name-form" class="auth-form" novalidate>
                            <input id="name-input" class="auth-input" type="text" maxlength="14" value="${esc(profile.displayName)}" placeholder="Tên của bạn (tối đa 14 ký tự)" autocomplete="nickname">
                            <div id="name-msg" class="auth-msg" role="alert"></div>
                            <button type="submit" class="btn-3d">Lưu tên</button>
                        </form>
                        ${first ? `<button id="name-auto" class="btn-3d-ghost" type="button">🎲 Dùng tên tự động: ${esc(profile.displayName)}</button>` : ""}
                    </div>
                </div>`;
            document.body.appendChild(box);
            const input = box.querySelector("#name-input");
            const close = () => box.remove();
            const save = async (name) => {
                const clean = String(name || "").replace(/\s+/g, " ").trim().slice(0, 14);
                if (clean.length < 2) { box.querySelector("#name-msg").textContent = "Tên cần ít nhất 2 ký tự."; return; }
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

        async run(fn) {
            try { this.setMsg(""); await fn(); } catch (err) { this.setMsg(this.humanize(err)); }
        }

        humanize(err) {
            const m = String((err && err.message) || err);
            if (/Invalid login/i.test(m)) return "Email hoặc mật khẩu chưa đúng.";
            if (/already registered|already exists/i.test(m)) return "Email này đã được đăng ký.";
            if (/password/i.test(m) && /6/.test(m)) return "Mật khẩu cần ít nhất 6 ký tự.";
            if (/Failed to fetch|NetworkError/i.test(m)) return "Không kết nối được máy chủ. Hãy kiểm tra mạng.";
            return m;
        }

        async submit() {
            const email = this.el.querySelector("#auth-email").value.trim();
            const password = this.el.querySelector("#auth-password").value;
            if (!email || !password) { this.setMsg("Vui lòng nhập email và mật khẩu."); return; }
            this.submitBtn.disabled = true;
            try {
                const api = global.MiniGameAPI;
                if (this.mode === "register") {
                    if (!this.nameInput.value.trim()) { this.setMsg("Vui lòng nhập tên hiển thị."); return; }
                    const r = await api.signUp(email, password, this.nameInput.value.trim());
                    if (r.needsConfirm) {
                        this.setMsg("Đã gửi email xác nhận. Hãy bấm liên kết trong email rồi đăng nhập.", true);
                        return;
                    }
                } else {
                    await api.signIn(email, password);
                }
                this.close();
                if (global.Toast3D) global.Toast3D.show({ icon: "✅", title: "Đăng nhập thành công", text: "Điểm của bạn sẽ được lưu lên bảng xếp hạng." });
            } catch (err) {
                this.setMsg(this.humanize(err));
            } finally {
                this.submitBtn.disabled = false;
            }
        }
    }

    global.AuthUI = AuthUI;
})(window);
