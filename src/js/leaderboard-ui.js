/**
 * leaderboard-ui.js - Giao diện Bảng Xếp Hạng 3D Podium (Phase 2: Local Preview + Sẵn sàng Phase 3 Supabase)
 */
(function (global) {
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const DIFFICULTY_GAMES = new Set(["caro1v1", "noitu", "chemtraicay", "ransanmoi", "hoctoan", "tienganh1v1"]);

    class LeaderboardUI {
        constructor() {
            this.selectedGame = "all";
            this.timeframe = "week";
            this.podiumEl = document.getElementById("leaderboard-podium");
            this.listEl = document.getElementById("leaderboard-list");
            this.gameSelect = document.getElementById("lb-game-filter");
            this.difficultySelect = document.getElementById("lb-difficulty-filter");
            this.selectedDifficulty = "all";
            this.bindEvents();
            this.render();
        }

        bindEvents() {
            if (this.gameSelect && Array.isArray(global.PORTAL_GAMES)) {
                global.PORTAL_GAMES.forEach((g) => {
                    const opt = document.createElement("option");
                    opt.value = g.id;
                    opt.textContent = `${g.icon} ${g.title}`;
                    this.gameSelect.appendChild(opt);
                });
                this.gameSelect.addEventListener("change", (e) => {
                    this.selectedGame = e.target.value;
                    if (!DIFFICULTY_GAMES.has(this.selectedGame)) {
                        this.selectedDifficulty = "all";
                        if (this.difficultySelect) this.difficultySelect.value = "all";
                    }
                    this.updateDifficultyVisibility();
                    this.render();
                });
            }

            if (this.difficultySelect) {
                this.difficultySelect.addEventListener("change", (e) => {
                    this.selectedDifficulty = e.target.value;
                    this.render();
                });
                this.updateDifficultyVisibility();
            }

            document.querySelectorAll("[data-lb-time]").forEach((btn) => {
                btn.addEventListener("click", () => {
                    this.timeframe = btn.getAttribute("data-lb-time");
                    document.querySelectorAll("[data-lb-time]").forEach((b) => b.classList.remove("active"));
                    btn.classList.add("active");
                    this.render();
                });
            });
        }

        updateDifficultyVisibility() {
            if (this.difficultySelect) this.difficultySelect.hidden = !DIFFICULTY_GAMES.has(this.selectedGame);
        }

        async render() {
            if (!this.podiumEl || !this.listEl) return;
            const token = ++this.renderToken || (this.renderToken = 1);
            const api = global.MiniGameAPI;
            const { source, entries } = await api.getLeaderboard({
                gameId: this.selectedGame, period: this.timeframe,
                difficulty: DIFFICULTY_GAMES.has(this.selectedGame) ? this.selectedDifficulty : "all"
            });
            if (token !== this.renderToken) return; // có yêu cầu mới hơn
            const unit = this.selectedGame === "all" ? "XP" : "điểm";
            const fmt = (n) => Number(n).toLocaleString("vi-VN");

            if (!entries.length) {
                this.podiumEl.innerHTML = "";
                this.listEl.innerHTML = `<div class="empty-state" style="text-align:center;padding:32px 16px;color:var(--text-muted);">
                    <div style="font-size:2.4rem;">🏆</div>
                    <p>Chưa có ai trên bảng xếp hạng này. Hãy chơi một ván để ghi tên!</p></div>`;
                return;
            }

            const byRank = [entries[1], entries[0], entries[2]];
            const rankClasses = ["rank-2", "rank-1", "rank-3"];
            const rankNums = ["2", "1", "3"];
            this.podiumEl.innerHTML = byRank.map((p, idx) => p ? `
                <div class="podium-slot ${rankClasses[idx]}">
                    <div class="podium-avatar">${Emoji3D.render(p.avatar)}</div>
                    <div class="podium-name">${esc(p.name)}</div>
                    <div class="podium-score">${fmt(p.value)} ${unit}</div>
                    <div class="podium-block">${rankNums[idx]}</div>
                </div>` : "").join("");

            const note = source === "local"
                ? `<div style="text-align:center;font-size:0.82rem;color:var(--text-muted);padding:6px 8px 10px;">
                    Bảng xếp hạng toàn cầu cần kết nối tài khoản. Đang hiển thị thành tích trên thiết bị của bạn.</div>` : "";

            this.listEl.innerHTML = note + entries.map((p) => `
                <div class="leaderboard-row ${p.isMe ? "is-me" : ""}">
                    <div style="display:flex;align-items:center;gap:12px;">
                        <strong style="width:28px;color:var(--neon-amber);">#${p.rank}</strong>
                        <span style="font-size:1.4rem;">${Emoji3D.render(p.avatar)}</span>
                        <div>
                            <div style="font-weight:900;">${esc(p.name)}${p.isMe ? " (Bạn)" : ""}</div>
                            <div style="font-size:0.78rem;color:var(--text-muted);">${fmt(p.wins)} trận thắng</div>
                        </div>
                    </div>
                    <div style="font-weight:900;color:var(--neon-cyan);">${fmt(p.value)} ${unit}</div>
                </div>
            `).join("");
        }
    }

    global.LeaderboardUI = LeaderboardUI;
})(window);
