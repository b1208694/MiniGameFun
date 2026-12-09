/**
 * leaderboard-ui.js - Giao diện Bảng Xếp Hạng 3D Podium (Phase 2: Local Preview + Sẵn sàng Phase 3 Supabase)
 */
(function (global) {
    const tr = (key, vars) => global.MiniI18n.t(key, vars);
    const gameTitle = (g) => (typeof global.portalGameText === "function" ? global.portalGameText(g) : g).title;
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const DIFFICULTY_GAMES = new Set(["caro1v1", "noitu", "chemtraicay", "ransanmoi", "hoctoan", "tienganh1v1"]);
    // PORTAL_GAMES khai báo bằng `const` ở games-data.js nên KHÔNG là thuộc tính của window: đọc qua tên trần
    const portalGames = () => (typeof PORTAL_GAMES !== "undefined" && Array.isArray(PORTAL_GAMES) ? PORTAL_GAMES : (Array.isArray(global.PORTAL_GAMES) ? global.PORTAL_GAMES : []));
    // 6I.3: game có BXH theo màn (mode "level1..N" lưu sẵn ở server; RPC get_leaderboard_by_mode, migration 019)
    const LEVEL_GAMES = { ghepthe: 7 };
    const DAY_MS = 86400000, VN_OFFSET_MS = 7 * 3600000; // Việt Nam UTC+7, không đổi giờ

    /** U.6.4: mốc tuần mùa giải (Thứ Hai 00:00 giờ VN), khớp public.season_week_start() ở server. */
    function seasonWeek(now = Date.now()) {
        const local = now + VN_OFFSET_MS;
        const dow = (new Date(local).getUTCDay() + 6) % 7; // Thứ Hai = 0
        const start = Math.floor(local / DAY_MS) * DAY_MS - dow * DAY_MS - VN_OFFSET_MS;
        return { start, end: start + 7 * DAY_MS };
    }

    class LeaderboardUI {
        constructor() {
            this.selectedGame = "all";
            this.timeframe = "week";
            this.podiumEl = document.getElementById("leaderboard-podium");
            if (this.podiumEl && !document.getElementById("lb-season-note")) {
                this.seasonEl = document.createElement("p");
                this.seasonEl.id = "lb-season-note";
                this.seasonEl.className = "lb-season-note";
                this.seasonEl.setAttribute("aria-live", "polite");
                this.podiumEl.parentNode.insertBefore(this.seasonEl, this.podiumEl);
            }
            this.listEl = document.getElementById("leaderboard-list");
            this.gameSelect = document.getElementById("lb-game-filter");
            this.difficultySelect = document.getElementById("lb-difficulty-filter");
            this.selectedDifficulty = "all";
            this.levelSelect = document.getElementById("lb-level-filter");
            this.selectedLevel = "all";
            this.bindEvents();
            this.render();
        }

        bindEvents() {
            if (this.gameSelect && portalGames().length) {
                portalGames().forEach((g) => {
                    const opt = document.createElement("option");
                    opt.value = g.id;
                    opt.textContent = `${g.icon} ${gameTitle(g)}`;
                    this.gameSelect.appendChild(opt);
                });
                this.gameSelect.addEventListener("change", (e) => {
                    this.selectedGame = e.target.value;
                    if (!DIFFICULTY_GAMES.has(this.selectedGame)) {
                        this.selectedDifficulty = "all";
                        if (this.difficultySelect) this.difficultySelect.value = "all";
                    }
                    if (!LEVEL_GAMES[this.selectedGame]) this.selectedLevel = "all";
                    this.fillLevelOptions();
                    this.updateDifficultyVisibility();
                    this.render();
                });
            }

            if (this.levelSelect) {
                this.levelSelect.addEventListener("change", (e) => {
                    this.selectedLevel = e.target.value;
                    this.render();
                });
                this.fillLevelOptions();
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

        /** Đổi ngôn ngữ: tên game trong ô lọc + vẽ lại bảng. */
        relocalize() {
            if (this.gameSelect && portalGames().length) {
                Array.from(this.gameSelect.options).forEach((opt) => {
                    const g = portalGames().find((x) => x.id === opt.value);
                    if (g) opt.textContent = `${g.icon} ${gameTitle(g)}`;
                });
            }
            this.fillLevelOptions();
            this.render();
        }

        /** Ô lọc theo màn: chỉ cho game có BXH theo màn, và không hiện ở tab Tuần trước / Elo. */
        fillLevelOptions() {
            const sel = this.levelSelect;
            if (!sel) return;
            const n = LEVEL_GAMES[this.selectedGame] || 0;
            sel.replaceChildren(sel.options[0]);
            for (let i = 1; i <= n; i++) {
                const opt = document.createElement("option");
                opt.value = String(i);
                opt.textContent = tr("lb.level", { n: i });
                sel.appendChild(opt);
            }
            sel.value = this.selectedLevel;
            this.updateLevelVisibility();
        }

        updateLevelVisibility() {
            if (!this.levelSelect) return;
            this.levelSelect.hidden = !LEVEL_GAMES[this.selectedGame] || this.timeframe === "elo" || this.timeframe === "lastweek";
        }

        updateDifficultyVisibility() {
            if (this.difficultySelect) this.difficultySelect.hidden = !DIFFICULTY_GAMES.has(this.selectedGame);
        }

        async render() {
            if (!this.podiumEl || !this.listEl) return;
            const token = ++this.renderToken || (this.renderToken = 1);
            const api = global.MiniGameAPI;
            if (this.gameSelect) this.gameSelect.hidden = this.timeframe === "elo";
            if (this.timeframe === "elo") { await this.renderElo(token); return; }
            this.updateDifficultyVisibility();
            this.updateLevelVisibility();
            const difficulty =DIFFICULTY_GAMES.has(this.selectedGame) ? this.selectedDifficulty : "all";
            const weekly = (this.timeframe === "week" || this.timeframe === "lastweek") && typeof api.getWeeklyLeaderboard === "function";
            const levelMode = LEVEL_GAMES[this.selectedGame] && this.selectedLevel !== "all" && this.timeframe !== "lastweek"
                && typeof api.getModeLeaderboard === "function" ? `level${this.selectedLevel}` : null;
            const { source, entries } = levelMode
                ? await api.getModeLeaderboard({ gameId: this.selectedGame, mode: levelMode, period: this.timeframe === "all" ? "all" : "week" })
                : weekly
                ? await api.getWeeklyLeaderboard({ gameId: this.selectedGame, difficulty, weekOffset: this.timeframe === "lastweek" ? 1 : 0 })
                : await api.getLeaderboard({ gameId: this.selectedGame, period: this.timeframe, difficulty });
            if (token !== this.renderToken) return; // có yêu cầu mới hơn
            this.renderSeasonNote(source);
            const unit = this.selectedGame === "all" ? "XP" : tr("lb.unit");
            const fmt = (n) => Number(n).toLocaleString(global.MiniI18n.locale());

            if (!entries.length) {
                this.podiumEl.innerHTML = "";
                this.listEl.innerHTML = `<div class="empty-state" style="text-align:center;padding:32px 16px;color:var(--text-muted);">
                    <div style="font-size:2.4rem;">🏆</div>
                    <p>${tr("lb.empty")}</p></div>`;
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
                    ${tr("lb.localNote")}</div>` : "";

            this.listEl.innerHTML = note + entries.map((p) => `
                <div class="leaderboard-row ${p.isMe ? "is-me" : ""}">
                    <div style="display:flex;align-items:center;gap:12px;">
                        <strong style="width:28px;color:var(--neon-amber);">#${p.rank}</strong>
                        <span style="font-size:1.4rem;">${Emoji3D.render(p.avatar)}</span>
                        <div>
                            <div style="font-weight:900;">${esc(p.name)}${p.isMe ? " " + tr("lb.me") : ""}</div>
                            <div style="font-size:0.78rem;color:var(--text-muted);">${tr("lb.wins", { n: fmt(p.wins) })}</div>
                        </div>
                    </div>
                    <div style="font-weight:900;color:var(--neon-cyan);">${fmt(p.value)} ${unit}</div>
                </div>
            `).join("");
        }
    }

    /** 6D.5: tab Elo Caro (Elo do máy chủ tính từ trận online hai phía xác nhận). Khách/offline: trạng thái rỗng thân thiện. */
    LeaderboardUI.prototype.renderElo = async function (token) {
        const api = global.MiniGameAPI;
        if (this.difficultySelect) this.difficultySelect.hidden = true;
        const res = typeof api.getEloLeaderboard === "function" ? await api.getEloLeaderboard({ gameId: "caro1v1" }) : { source: "local", entries: [] };
        if (token !== this.renderToken) return;
        this.renderSeasonNote(res.source);
        const fmt = (n) => Number(n).toLocaleString(global.MiniI18n.locale());
        const entries = res.entries;
        if (!entries.length) {
            this.podiumEl.innerHTML = "";
            this.listEl.innerHTML = `<div class="empty-state" style="text-align:center;padding:32px 16px;color:var(--text-muted);">
                <div style="font-size:2.4rem;">♟️</div>
                <p>${tr(res.source === "local" ? "lb.eloOffline" : "lb.eloEmpty")}</p></div>`;
            return;
        }
        const byRank = [entries[1], entries[0], entries[2]];
        const rankClasses = ["rank-2", "rank-1", "rank-3"];
        const rankNums = ["2", "1", "3"];
        const unit = tr("lb.eloUnit");
        this.podiumEl.innerHTML = byRank.map((p, idx) => p ? `
            <div class="podium-slot ${rankClasses[idx]}">
                <div class="podium-avatar">${Emoji3D.render(p.avatar)}</div>
                <div class="podium-name">${esc(p.name)}</div>
                <div class="podium-score">${fmt(p.rating)} ${unit}</div>
                <div class="podium-block">${rankNums[idx]}</div>
            </div>` : "").join("");
        this.listEl.innerHTML = entries.map((p) => `
            <div class="leaderboard-row ${p.isMe ? "is-me" : ""}">
                <div style="display:flex;align-items:center;gap:12px;">
                    <strong style="width:28px;color:var(--neon-amber);">#${p.rank}</strong>
                    <span style="font-size:1.4rem;">${Emoji3D.render(p.avatar)}</span>
                    <div>
                        <div style="font-weight:900;">${esc(p.name)}${p.isMe ? " " + tr("lb.me") : ""}</div>
                        <div style="font-size:0.78rem;color:var(--text-muted);">${tr("lb.eloGames", { n: fmt(p.games) })}</div>
                    </div>
                </div>
                <div style="font-weight:900;color:var(--neon-cyan);">${fmt(p.rating)} ${unit}</div>
            </div>`).join("");
    };

    LeaderboardUI.prototype.renderSeasonNote =function (source) {
        const el = this.seasonEl;
        if (!el) return;
        if (this.timeframe !== "week" && this.timeframe !== "lastweek") { el.hidden = true; return; }
        el.hidden = false;
        const w = seasonWeek();
        const fmtDay = (ms) => new Date(ms + VN_OFFSET_MS).toISOString().slice(5, 10).split("-").reverse().join("/");
        if (this.timeframe === "lastweek") {
            el.textContent = tr("lb.season.last", { from: fmtDay(w.start - 7 * DAY_MS), to: fmtDay(w.start - DAY_MS) });
            return;
        }
        const left = Math.max(0, w.end - Date.now());
        const d = Math.floor(left / DAY_MS), h = Math.floor((left % DAY_MS) / 3600000);
        el.textContent = tr("lb.season.now", {
            from: fmtDay(w.start), to: fmtDay(w.end - DAY_MS),
            left: d > 0 ? tr("lb.left.dh", { d, h }) : tr("lb.left.h", { h }),
            tail: source === "local" ? tr("lb.tail.local") : "."
        });
    };
    LeaderboardUI.seasonWeek = seasonWeek;

    global.LeaderboardUI = LeaderboardUI;
})(window);
