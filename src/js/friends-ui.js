/**
 * friends-ui.js - Bạn bè & phòng riêng (U.6.5), nằm trong tab Hồ Sơ.
 *  - "Mời bạn": mở game online với ?host=1 → game tự tạo phòng riêng, người chơi gửi link ?room= có sẵn trong game.
 *    Không cần tài khoản (Khách cũng mời được).
 *  - Đã đăng nhập: mã bạn bè, thêm bạn bằng mã, danh sách bạn kèm kỷ lục từng game (RPC list_friends, chỉ trường công khai).
 * Server: supabase/migrations/014_online_matches.sql. Client chỉ gọi qua MiniGameAPI.rpcSigned (anon key + token đăng nhập).
 */
(function (global) {
    "use strict";

    const ONLINE_GAMES = ["caro1v1", "noitu", "ransanmoi"];
    const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const gameInfo = (id) => {
        const g = typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES.find((x) => x.id === id) : null;
        return { id, title: g ? g.title : id, icon: g ? g.icon : "🎮", hash: g ? g.hash : id };
    };
    const STATUS_TEXT = {
        not_found: "Không tìm thấy mã bạn bè này.",
        self: "Đây là mã của chính bạn.",
        limit: "Bạn đã có tối đa 100 bạn.",
        rate_limited: "Bạn thử quá nhiều lần. Hãy đợi ít phút rồi thử lại."
    };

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
                this.msg = "Chưa tải được danh sách bạn bè. Hãy thử lại sau.";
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
            if (!/^[A-HJ-NP-Z2-9]{8}$/.test(clean)) { this.msg = "Mã bạn bè gồm 8 ký tự (chữ và số)."; this.render(); return; }
            try {
                const r = await this.api().rpcSigned("add_friend_by_code", { p_code: clean });
                if (r && r.status === "ok") {
                    this.msg = `Đã kết bạn với ${(r.friend && r.friend.display_name) || "bạn mới"}.`;
                    await this.refresh();
                    return;
                }
                this.msg = STATUS_TEXT[r && r.status] || "Chưa thêm được bạn.";
            } catch (err) {
                this.msg = /rate_limited/.test(String(err && err.message)) ? STATUS_TEXT.rate_limited : "Chưa thêm được bạn. Hãy kiểm tra mạng.";
            }
            this.render();
        }

        async removeFriend(id, name) {
            if (!global.confirm(`Bỏ kết bạn với ${name}?`)) return;
            try { await this.api().rpcSigned("remove_friend", { p_friend: id }); } catch (_) {}
            await this.refresh();
        }

        copyCode() {
            const code = this.code;
            if (!code) return;
            const done = () => { if (global.Toast3D) global.Toast3D.show({ icon: "📋", title: "Đã sao chép mã bạn bè", text: code, duration: 2200 }); };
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
                        <strong>${esc(f.display_name)}</strong> <small>Cấp ${Number(f.level) || 1}</small>
                        <span class="friend-bests">${chips || "<small>Chưa có kỷ lục</small>"}</span>
                    </span>
                    <button type="button" class="btn-3d-ghost friend-remove" data-friend-remove="${esc(f.friend_id)}" data-friend-name="${esc(f.display_name)}" aria-label="Bỏ kết bạn với ${esc(f.display_name)}">Bỏ bạn</button>
                </li>`;
        }

        render() {
            const signed = this.signedIn();
            const invite = ONLINE_GAMES.map((id) => {
                const g = gameInfo(id);
                return `<button type="button" class="btn-3d-ghost" data-invite-game="${esc(id)}">${esc(g.icon)} Mời bạn: ${esc(g.title)}</button>`;
            }).join("");
            let social;
            if (!signed) {
                social = `<p class="friends-note">Đăng nhập để có mã bạn bè, kết bạn và so kỷ lục.</p>`;
            } else if (this.loading && !this.friends) {
                social = `<p class="friends-note">Đang tải...</p>`;
            } else {
                const list = this.friends || [];
                social = `
                    <div class="friends-code">Mã bạn bè của bạn:
                        <button type="button" class="btn-3d-ghost friends-code-btn" data-copy-code aria-label="Sao chép mã bạn bè ${esc(this.code)}">${esc(this.code || "—")} 📋</button>
                    </div>
                    <form class="friends-add" data-add-friend novalidate>
                        <input class="auth-input" name="code" maxlength="12" autocomplete="off" placeholder="Nhập mã bạn bè (8 ký tự)" aria-label="Mã bạn bè">
                        <button type="submit" class="btn-3d">Kết bạn</button>
                    </form>
                    <ul class="friends-list">${list.length ? list.map((f) => this.friendRow(f)).join("") : `<li class="friends-note">Chưa có bạn nào. Gửi mã của bạn cho bạn bè nhé!</li>`}</ul>`;
            }
            this.box.innerHTML = `
                <div class="profile-card-3d friends-card">
                    <h3 class="friends-title">👥 Bạn bè &amp; phòng riêng</h3>
                    <div class="friends-invite">${invite}</div>
                    <p class="friends-note">Game sẽ mở sẵn phòng riêng; bấm nút sao chép link mời trong game rồi gửi cho bạn.</p>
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
