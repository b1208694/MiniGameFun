/**
 * friends-ui.js - Bạn bè & phòng riêng (U.6.5), nằm trong tab Hồ Sơ.
 *  - "Mời bạn": mở game online với ?host=1 → game tự tạo phòng riêng, người chơi gửi link ?room= có sẵn trong game.
 *    Không cần tài khoản (Khách cũng mời được).
 *  - Đã đăng nhập: mã bạn bè, thêm bạn bằng mã, danh sách bạn kèm kỷ lục từng game (RPC list_friends, chỉ trường công khai).
 * Server: supabase/migrations/014_online_matches.sql. Client chỉ gọi qua MiniGameAPI.rpcSigned (anon key + token đăng nhập).
 */
(function (global) {
    "use strict";

    const tr = (key, vars) => global.MiniI18n.t(key, vars);
    const ONLINE_GAMES = ["caro1v1", "noitu", "ransanmoi"];
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const gameInfo = (id) => {
        const g = typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES.find((x) => x.id === id) : null;
        return { id, title: g ? (typeof global.portalGameText === "function" ? global.portalGameText(g).title : g.title) : id, icon: g ? g.icon : "🎮", hash: g ? g.hash : id };
    };
    const statusText = (status) => ({
        not_found: tr("friends.err.not_found"),
        self: tr("friends.err.self"),
        limit: tr("friends.err.limit"),
        rate_limited: tr("friends.err.rate_limited")
    }[status]);

    class FriendsUI {
        constructor(box) {
            this.box = box;
            this.code = "";
            this.friends = null;
            this.msg = "";
            this.loading = false;
            this.render();
            global.MiniGameAPI.onChange((evt) => { if (evt === "auth") { this.code = ""; this.friends = null; this.refresh(); } });
            this.refresh();
        }

        /** Đổi ngôn ngữ: vẽ lại (thông báo cũ đã là chuỗi ngôn ngữ trước nên xóa). */
        relocalize() { this.msg = ""; this.render(); }

        api() { return global.MiniGameAPI; }
        signedIn() { const a = this.api(); return Boolean(a && a.isConfigured() && a.isSignedIn() && typeof a.rpcSigned === "function"); }

        async refresh() {
            if (!this.signedIn()) { this.render(); return; }
            this.loading = true;
            this.render();
            try {
                const [code, list] = await Promise.all([
                    this.api().rpcSigned("get_my_friend_code"),
                    this.api().rpcSigned("list_friends")
                ]);
                this.code = typeof code === "string" ? code : "";
                this.friends = Array.isArray(list) ? list : [];
            } catch (_) {
                this.msg = tr("friends.loadFail");
            }
            this.loading = false;
            this.render();
        }

        invite(gameId) {
            const g = gameInfo(gameId);
            if (!ONLINE_GAMES.includes(g.id)) return;
            global.location.href = `${global.location.pathname}?game=${encodeURIComponent(g.id)}&host=1#${encodeURIComponent(g.hash)}`;
        }

        async addFriend(code) {
            const clean = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
            if (!/^[A-HJ-NP-Z2-9]{8}$/.test(clean)) { this.msg = tr("friends.codeFmt"); this.render(); return; }
            try {
                const r = await this.api().rpcSigned("add_friend_by_code", { p_code: clean });
                if (r && r.status === "ok") {
                    this.msg = tr("friends.added", { name: (r.friend && r.friend.display_name) || tr("friends.newFriend") });
                    await this.refresh();
                    return;
                }
                this.msg = statusText(r && r.status) || tr("friends.addFail");
            } catch (err) {
                this.msg = /rate_limited/.test(String(err && err.message)) ? statusText("rate_limited") : tr("friends.addFailNet");
            }
            this.render();
        }

        async removeFriend(id, name) {
            if (!global.confirm(tr("friends.confirmRemove", { name }))) return;
            try { await this.api().rpcSigned("remove_friend", { p_friend: id }); } catch (_) {}
            await this.refresh();
        }

        copyCode() {
            const code = this.code;
            if (!code) return;
            const done = () => { if (global.Toast3D) global.Toast3D.show({ icon: "📋", title: tr("friends.copied"), text: code, duration: 2200 }); };
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => {});
        }

        friendRow(f) {
            const best = f.best && typeof f.best === "object" ? f.best : {};
            const chips = Object.keys(best).slice(0, 7).map((gid) => {
                const g = gameInfo(gid);
                return `<span class="friend-best" title="${esc(g.title)}">${esc(g.icon)} ${Number(best[gid]) || 0}</span>`;
            }).join("");
            return `
                <li class="friend-row">
                    <span class="friend-avatar" aria-hidden="true">${esc(f.avatar_id || "🧑‍🚀")}</span>
                    <span class="friend-meta">
                        <strong>${esc(f.display_name)}</strong> <small>${tr("friends.level", { n: Number(f.level) || 1 })}</small>
                        <span class="friend-bests">${chips || `<small>${tr("friends.noRecord")}</small>`}</span>
                    </span>
                    <button type="button" class="btn-3d-ghost friend-remove" data-friend-remove="${esc(f.friend_id)}" data-friend-name="${esc(f.display_name)}" aria-label="${tr("friends.removeAria", { name: esc(f.display_name) })}">${tr("friends.remove")}</button>
                </li>`;
        }

        render() {
            const signed = this.signedIn();
            const invite = ONLINE_GAMES.map((id) => {
                const g = gameInfo(id);
                return `<button type="button" class="btn-3d-ghost" data-invite-game="${esc(id)}">${esc(g.icon)} ${tr("friends.invite", { game: esc(g.title) })}</button>`;
            }).join("");
            let social;
            if (!signed) {
                social = `<p class="friends-note">${tr("friends.needLogin")}</p>`;
            } else if (this.loading && !this.friends) {
                social = `<p class="friends-note">${tr("friends.loading")}</p>`;
            } else {
                const list = this.friends || [];
                social = `
                    <div class="friends-code">${tr("friends.myCode")}
                        <button type="button" class="btn-3d-ghost friends-code-btn" data-copy-code aria-label="${tr("friends.copyAria", { code: esc(this.code) })}">${esc(this.code || "—")} 📋</button>
                    </div>
                    <form class="friends-add" data-add-friend novalidate>
                        <input class="auth-input" name="code" maxlength="12" autocomplete="off" placeholder="${tr("friends.code.ph")}" aria-label="${tr("friends.code.aria")}">
                        <button type="submit" class="btn-3d">${tr("friends.add")}</button>
                    </form>
                    <ul class="friends-list">${list.length ? list.map((f) => this.friendRow(f)).join("") : `<li class="friends-note">${tr("friends.empty")}</li>`}</ul>`;
            }
            this.box.innerHTML = `
                <div class="profile-card-3d friends-card">
                    <h3 class="friends-title">${tr("friends.title")}</h3>
                    <div class="friends-invite">${invite}</div>
                    <p class="friends-note">${tr("friends.note")}</p>
                    ${social}
                    <div class="auth-msg" role="status">${esc(this.msg)}</div>
                </div>`;
            this.box.querySelectorAll("[data-invite-game]").forEach((b) => b.addEventListener("click", () => this.invite(b.getAttribute("data-invite-game"))));
            const copy = this.box.querySelector("[data-copy-code]");
            if (copy) copy.addEventListener("click", () => this.copyCode());
            const form = this.box.querySelector("[data-add-friend]");
            if (form) form.addEventListener("submit", (e) => { e.preventDefault(); this.addFriend(form.elements.code.value); });
            this.box.querySelectorAll("[data-friend-remove]").forEach((b) => b.addEventListener("click", () =>
                this.removeFriend(b.getAttribute("data-friend-remove"), b.getAttribute("data-friend-name"))));
        }
    }

    function init() {
        const box = document.getElementById("friends-view");
        if (!box || !global.MiniGameAPI || global.friendsUI) return;
        global.friendsUI = new FriendsUI(box);
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})(window);
