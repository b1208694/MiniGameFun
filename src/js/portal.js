/**
 * portal.js - Bộ điều khiển trung tâm MiniGame Hub 3D (Phase 2)
 */

const INFO_TABS = ["about", "privacy", "terms", "contact"];   // nội dung từng tab: từ điển i18n, khóa "info.<tab>"

class GamePortal {
    constructor() {
        this.currentCategory = "all";
        this.currentTab = "lobby";
        this.searchQuery = "";
        this.activeGame = null;
        this.hudAutoCollapseTimer = null;

        if (window.SiteConfig) {
            window.SiteConfig.onChange(() => {
                this.renderGames();
                // Đang chơi một game vừa bị admin tắt → đưa về sảnh
                if (this.activeGame && !window.SiteConfig.isGameEnabled(this.activeGame.id)) this.showPlayerScreen(this.activeGame);
            });
            window.SiteConfig.load().then(() => window.SiteConfig.track("visit"));
            if (window.Funnel) window.Funnel.lobbyOpen();
        }
        this.initDOM();
        this.initSubModules();
        this.bindEvents();
        this.renderCategories();
        this.renderGames();
        this.handleInitialRoute();
        this.initLanguage();
        window.addEventListener("resize", () => this.updateDockPill());
        window.addEventListener("load", () => this.updateDockPill());
    }

    initDOM() {
        this.tabScreens = {
            lobby: document.getElementById("screen-lobby"),
            leaderboard: document.getElementById("screen-leaderboard"),
            achievements: document.getElementById("screen-achievements"),
            profile: document.getElementById("screen-profile")
        };
        this.categoryNavBar = document.getElementById("category-nav-bar");
        this.playerScreen = document.getElementById("screen-player");
        this.gamesGrid = document.getElementById("games-grid");
        this.categoryPills = document.getElementById("category-pills");
        this.searchInput = document.getElementById("search-game-input");

        this.gameIframe = document.getElementById("game-frame");
        this.playerHud = document.getElementById("player-hud");
        this.btnHudToggle = document.getElementById("btn-hud-toggle");
        this.playerTitle = document.getElementById("player-game-title");
        this.playerIcon = document.getElementById("player-game-icon");
        this.btnBackLobby = document.getElementById("btn-back-lobby");
        this.btnLobbyFullscreen = document.getElementById("btn-lobby-fullscreen");
        this.btnFullscreen = document.getElementById("btn-player-fullscreen");
        this.btnReload = document.getElementById("btn-player-reload");
        this.btnShare = document.getElementById("btn-player-share");
        this.btnHeroPlay = document.getElementById("btn-hero-play");
        this.frameLoader = document.getElementById("frame-loader");

        this.infoModal = document.getElementById("info-modal");
        this.infoModalBody = document.getElementById("info-modal-body");
        this.btnCloseInfoModal = document.getElementById("btn-close-info-modal");
    }

    /** Ngôn ngữ Việt/Anh (U.4.6): ô chọn ở header + tab Hồ sơ; đổi xong vẽ lại mọi phần có chữ dựng bằng JS. */
    initLanguage() {
        const i18n = window.MiniI18n;
        if (!i18n) return;
        const select = document.getElementById("lang-select");
        if (select) {
            select.value = i18n.lang();
            select.addEventListener("change", () => i18n.setLang(select.value));
        }
        i18n.onChange(() => {
            if (select) select.value = i18n.lang();
            this.applyLanguage();
        });
        if (i18n.lang() !== "vi") this.applyLanguage();
    }

    applyLanguage() {
        this.renderCategories();
        this.renderGames();
        this.updateFullscreenButtons();
        if (this.activeGame) {
            const game = portalGameText(this.activeGame);
            this.playerTitle.textContent = game.title;
            document.title = `${game.title} - MiniGame Hub 3D`;
        } else {
            document.title = window.MiniI18n.t("portal.title");
        }
        if (this.infoModal && !this.infoModal.classList.contains("hidden")) {
            const active = this.infoModal.querySelector(".portal-modal-tab.active");
            this.openInfoModal(active ? active.getAttribute("data-info-tab") : "about");
        }
        // Các module giao diện tự vẽ lại phần chữ dựng bằng JS
        [window.DailyChallenge, window.Suggest, window.achievementsUI, window.leaderboardUI, window.friendsUI, window.authUI, window.OfflineUI].forEach((mod) => {
            try { if (mod && typeof mod.relocalize === "function") mod.relocalize(); } catch (e) { /* phần phụ, không chặn */ }
        });
        this.updateDockPill();
    }

    initSubModules() {
        this.stage3d = typeof HeroStage3D === "function" ? new HeroStage3D("hero-3d-canvas") : null;
        window.authUI = typeof AuthUI === "function" ? new AuthUI() : null;
        // Khach chua dat ten: hoi ten mot lan (co nut dung ten tu dong)
        setTimeout(() => {
            try {
                const api = window.MiniGameAPI;
                if (!api || !window.authUI || !window.authUI.promptName) return;
                const p = api.getProfile();
                if (p.isGuest && !p.nameSet) window.authUI.promptName(true);
            } catch (e) { /* khong chan portal */ }
        }, 700);
        if (window.MiniGameAPI) {
            window.MiniGameAPI.onChange((evt, data) => {
                if (evt === "unlock" && data && window.Toast3D) {
                    window.Toast3D.show({ icon: data.icon, kind: "gold", title: window.MiniI18n.t("toast.unlock"), text: typeof window.achievementLabel === "function" ? window.achievementLabel(data, "title") : data.title, duration: 4800 });
                    if (window.Sfx) { window.Sfx.play("level"); window.Sfx.vibrate([30, 40, 30]); }
                    if (window.FX) window.FX.preset("unlock", window.innerWidth - 60, 60);
                }
                if (evt === "score" || evt === "profile") this.renderGames();
                if ((evt === "score" || evt === "auth") && window.leaderboardUI) window.leaderboardUI.render();
            });
            window.MiniGameAPI.init();
        }
        if (typeof BridgeHost === "function") {
            this.bridgeHost = new BridgeHost(() => this.gameIframe, () => this.activeGame);
        }
        window.leaderboardUI = typeof LeaderboardUI === "function" ? new LeaderboardUI() : null;
        if (window.Emoji3D) window.Emoji3D.upgradeAll();
        this.bindUiSounds();
        window.achievementsUI = typeof AchievementsAndProfileUI === "function"
            ? new AchievementsAndProfileUI(this.stage3d)
            : null;
    }

    // Âm thanh giao diện Portal (CC0, xem public/ASSETS.md). Chỉ phát khi người dùng bật âm thanh.
    bindUiSounds() {
        if (!window.Sfx) return;
        const selector = ".btn-3d, .btn-3d-ghost, .category-pill, .nav-tab-btn, .dock-item, .portal-modal-tab, .avatar-choice, .card-hero, .hud-action-btn, .hud-pill-toggle, .player-hud-pill";
        document.addEventListener("click", (e) => {
            const el = e.target.closest && e.target.closest(selector);
            if (!el || el.classList.contains("disabled")) return;
            window.Sfx.play(el.classList.contains("avatar-choice") || el.classList.contains("category-pill") ? "select" : "click");
        }, true);
        // Tải sẵn vài âm hay dùng sau lần tương tác đầu tiên
        window.addEventListener("pointerdown", () => window.Sfx.preload(["click", "select", "whoosh", "back", "coin", "level", "record"]), { once: true });
    }

    bindEvents() {
        const themeSelect = document.getElementById("theme-select");
        if (themeSelect && window.MGTheme) {
            themeSelect.value = window.MGTheme.get();
            themeSelect.addEventListener("change", () => window.MGTheme.set(themeSelect.value));
            window.addEventListener("mg-theme-change", (event) => {
                themeSelect.value = event.detail.preference;
            });
        }
        window.addEventListener("message", (e) => {
            if (!e.data || e.origin !== window.location.origin) return;
            if (this.gameIframe && e.source !== this.gameIframe.contentWindow) return;
            if (e.data.type === "PORTAL_BACK") {
                this.returnToLobby();
            }
        });

        window.addEventListener("hashchange", () => this.handleHashChange());
        window.addEventListener("popstate", () => {
            const hash = window.location.hash.replace("#", "").trim();
            if (!hash) this.showLobbyScreen();
        });

        document.querySelectorAll("[data-nav-tab]").forEach((btn) => {
            btn.addEventListener("click", () => {
                const tab = btn.getAttribute("data-nav-tab");
                if (this.activeGame) this.returnToLobby();
                this.switchTab(tab);
            });
        });

        if (this.searchInput) {
            this.searchInput.addEventListener("input", (e) => {
                this.searchQuery = e.target.value.trim().toLowerCase();
                if (this.currentTab !== "lobby") this.switchTab("lobby");
                this.renderGames();
            });
        }

        if (this.btnHeroPlay) {
            this.btnHeroPlay.addEventListener("click", () => {
                const featured = PORTAL_GAMES.find((g) => g.id === "tienganh1v1") || PORTAL_GAMES[0];
                if (featured) this.launchGame(featured);
            });
        }

        if (this.btnHudToggle && this.playerHud) {
            this.btnHudToggle.addEventListener("click", () => {
                const isCollapsed = this.playerHud.classList.contains("is-collapsed");
                this.setHudCollapsed(!isCollapsed);
                if (isCollapsed) this.scheduleHudAutoCollapse(5000);
            });
        }

        document.querySelectorAll("[data-return-lobby]").forEach((el) => {
            el.addEventListener("click", (ev) => { ev.preventDefault(); this.returnToLobby(); });
        });

        if (this.btnBackLobby) {
            this.btnBackLobby.addEventListener("click", () => this.returnToLobby());
        }

        if (this.btnLobbyFullscreen) {
            this.btnLobbyFullscreen.addEventListener("click", () => {
                this.toggleFullscreen(document.documentElement);
            });
        }

        if (this.btnFullscreen) {
            this.btnFullscreen.addEventListener("click", () => {
                this.toggleFullscreen(this.playerScreen);
            });
        }

        const onFullscreenChange = () => this.updateFullscreenButtons();
        document.addEventListener("fullscreenchange", onFullscreenChange);
        document.addEventListener("webkitfullscreenchange", onFullscreenChange);

        if (this.btnReload) {
            this.btnReload.addEventListener("click", () => {
                if (this.gameIframe && this.activeGame) {
                    this.frameLoader.classList.remove("hidden");
                    this.gameIframe.src = this.gameFrameUrl(this.activeGame);
                }
            });
        }

        if (this.btnShare) {
            this.btnShare.addEventListener("click", () => this.shareCurrentGame());
        }

        if (this.gameIframe) {
            this.gameIframe.addEventListener("load", () => {
                setTimeout(() => this.frameLoader.classList.add("hidden"), 250);
            });
        }

        document.querySelectorAll("[data-info-tab]").forEach((el) => {
            el.addEventListener("click", (e) => {
                e.preventDefault();
                this.openInfoModal(el.getAttribute("data-info-tab"));
            });
        });

        if (this.btnCloseInfoModal) {
            this.btnCloseInfoModal.addEventListener("click", () => this.closeInfoModal());
        }

        if (this.infoModal) {
            this.infoModal.addEventListener("click", (e) => {
                if (e.target === this.infoModal) this.closeInfoModal();
            });
        }
    }

    switchTab(tabId) {
        const target = this.tabScreens[tabId] ? tabId : "lobby";
        const changed = this.currentTab && this.currentTab !== target;
        const canVT = changed && typeof document.startViewTransition === "function" &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
            document.documentElement.getAttribute("data-fx-level") !== "off";
        if (canVT) {
            try {
                document.startViewTransition(() => this.applyTab(target));
                return;
            } catch (e) { /* fallback below */ }
        }
        this.applyTab(target);
        if (changed && this.tabScreens[target]) {
            const el = this.tabScreens[target];
            el.classList.remove("tab-enter");
            void el.offsetWidth;
            el.classList.add("tab-enter");
        }
    }

    applyTab(target) {
        this.currentTab = target;

        Object.entries(this.tabScreens).forEach(([key, el]) => {
            if (el) el.classList.toggle("hidden", key !== target);
        });

        if (this.categoryNavBar) {
            this.categoryNavBar.classList.toggle("hidden", target !== "lobby");
        }

        document.querySelectorAll("[data-nav-tab]").forEach((btn) => {
            const on = btn.getAttribute("data-nav-tab") === target;
            btn.classList.toggle("active", on);
            if (on) btn.setAttribute("aria-current", "page"); else btn.removeAttribute("aria-current");
        });
        this.updateDockPill();
    }

    openInfoModal(tab = "about") {
        const key = INFO_TABS.includes(tab) ? tab : "about";
        if (this.infoModalBody) this.infoModalBody.innerHTML = window.MiniI18n.t("info." + key);
        document.querySelectorAll(".portal-modal-tab").forEach((btn) => {
            btn.classList.toggle("active", btn.getAttribute("data-info-tab") === key);
        });
        if (this.infoModal) this.infoModal.classList.remove("hidden");
    }

    closeInfoModal() {
        if (this.infoModal) this.infoModal.classList.add("hidden");
    }

    renderCategories() {
        if (!this.categoryPills) return;
        this.categoryPills.innerHTML = "";

        PORTAL_CATEGORIES.forEach((cat) => {
            const pill = document.createElement("button");
            pill.className = `category-pill ${this.currentCategory === cat.id ? "active" : ""}`;
            pill.innerHTML = `<span>${cat.icon}</span> <span>${portalCategoryName(cat)}</span>`;
            pill.addEventListener("click", () => {
                this.currentCategory = cat.id;
                document.querySelectorAll(".category-pill[data-lb-time]").length; // no-op
                this.categoryPills.querySelectorAll(".category-pill").forEach((p) => p.classList.remove("active"));
                pill.classList.add("active");
                this.renderGames();
            });
            this.categoryPills.appendChild(pill);
        });
    }

    getLocalBestScore(gameId) {
        const best = window.MiniGameAPI ? window.MiniGameAPI.getBestScore(gameId) : 0;
        return best ? window.MiniI18n.t("card.points", { n: best }) : window.MiniI18n.t("card.noRecord");
    }

    renderGames() {
        if (!this.gamesGrid) return;
        const isFilterUpdate = this.gamesGrid.children.length > 0;
        const oldRects = new Map();
        this.gamesGrid.querySelectorAll(".game-portal-card[data-game-id]").forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width > 0) oldRects.set(el.dataset.gameId, r);
        });
        this.gamesGrid.innerHTML = "";
        this.gamesGrid.classList.remove("is-loading");

        const t = window.MiniI18n.t;
        const filtered = PORTAL_GAMES.filter((g) => {
            const matchCategory = this.currentCategory === "all" || g.category === this.currentCategory;
            const matchSearch = !this.searchQuery || [g, portalGameText(g)].some((x) =>
                x.title.toLowerCase().includes(this.searchQuery) ||
                x.desc.toLowerCase().includes(this.searchQuery) ||
                x.tags.some((tag) => tag.toLowerCase().includes(this.searchQuery)));
            return matchCategory && matchSearch;
        });

        if (filtered.length === 0) {
            this.gamesGrid.innerHTML = `
                <div class="empty-state" style="grid-column:1/-1;text-align:center;padding:40px 16px;">
                    <div style="font-size: 3rem;">🔍</div>
                    <h3>${t("lobby.empty.title")}</h3>
                    <p style="color:var(--text-muted);">${t("lobby.empty.text")}</p>
                </div>
            `;
            return;
        }

        const allowTilt = window.matchMedia("(pointer: fine)").matches &&
            !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        filtered.forEach((rawGame, idx) => {
            const game = portalGameText(rawGame);
            const card = document.createElement("div");
            card.className = isFilterUpdate ? "game-portal-card" : "game-portal-card card-enter";
            card.dataset.gameId = game.id;
            card.style.setProperty("--enter-delay", `${Math.min(idx, 10) * 50}ms`);
            card.innerHTML = `
                <div class="card-hero" style="background: ${game.gradient}">
                    <div class="card-badge" style="background: ${game.badgeColor}">${game.badge}</div>
                    <div class="card-big-icon">${Emoji3D.render(game.icon)}</div>
                </div>
                <div class="card-content">
                    <div class="card-category-label">${game.categoryName}</div>
                    <h3 class="card-title">${game.title}</h3>
                    <p class="card-desc">${game.desc}</p>
                    <div class="card-personal-stats">
                        <span>🏆 ${t("card.record")}: ${this.getLocalBestScore(game.id)}</span>
                        <span>⭐ ${game.rating}</span>
                    </div>
                    <div class="card-tags">
                        ${game.tags.map((t) => `<span class="game-tag">#${t}</span>`).join("")}
                    </div>
                    <div class="card-footer-meta">
                        <div class="card-stats">
                            <span class="plays">👥 ${game.plays}</span>
                        </div>
                        <button class="btn-3d btn-play-game ${game.isComingSoon ? "disabled" : ""}">
                            ${game.isComingSoon ? t("card.soon") : t("card.play")}
                        </button>
                    </div>
                </div>
            `;

            const sc = window.SiteConfig;
            const maintenance = Boolean(sc && !sc.isGameEnabled(game.id));
            if (maintenance) {
                card.classList.add("is-maintenance");
                const btn = card.querySelector(".btn-play-game");
                btn.textContent = t("card.maintenance");
                btn.setAttribute("aria-disabled", "true");
                const note = sc.gameNote(game.id);
                const p = document.createElement("p");
                p.className = "maintenance-note";
                p.textContent = note || t("card.maintenanceNote");
                card.querySelector(".card-footer-meta").before(p);
            }

            if (allowTilt) {
                card.addEventListener("mousemove", (e) => {
                    const rect = card.getBoundingClientRect();
                    const x = (e.clientX - rect.left) / rect.width - 0.5;
                    const y = (e.clientY - rect.top) / rect.height - 0.5;
                    card.style.setProperty("--tilt-x", `${(-y * 6).toFixed(2)}deg`);
                    card.style.setProperty("--tilt-y", `${(x * 6).toFixed(2)}deg`);
                });
                card.addEventListener("mouseleave", () => {
                    card.style.setProperty("--tilt-x", "0deg");
                    card.style.setProperty("--tilt-y", "0deg");
                });
            }

            if (!game.isComingSoon && !maintenance) {
                // Tải trước trang game khi người chơi sắp bấm (rê chuột / chạm / focus) để mở nhanh hơn
                const warm = () => this.prefetchGame(rawGame);
                card.addEventListener("pointerenter", warm, { once: true });
                card.addEventListener("touchstart", warm, { once: true, passive: true });
                card.addEventListener("focusin", warm, { once: true });
                card.querySelector(".btn-play-game").addEventListener("click", () => this.launchGame(rawGame));
                card.querySelector(".card-hero").addEventListener("click", () => this.launchGame(rawGame));
            }

            if (window.OfflineUI) window.OfflineUI.decorate(card, game.id);
            this.gamesGrid.appendChild(card);
        });

        // FLIP: the cac the da co truoc do truot tu cho cu sang cho moi (chi transform)
        if (oldRects.size && this.fxAllowed() && typeof Element.prototype.animate === "function") {
            this.gamesGrid.querySelectorAll(".game-portal-card[data-game-id]").forEach((el) => {
                const old = oldRects.get(el.dataset.gameId);
                if (!old) return;
                const now = el.getBoundingClientRect();
                const dx = old.left - now.left;
                const dy = old.top - now.top;
                if ((!dx && !dy) || Math.abs(dy) > 120) { el.classList.remove("card-enter"); return; }
                el.classList.remove("card-enter");
                el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 380, easing: "cubic-bezier(0.34, 1.2, 0.64, 1)" });
            });
        }
    }

    setGameFavicon(game) {
        try {
            const links = document.querySelectorAll('link[rel="icon"]');
            links.forEach((l) => {
                if (!l.dataset.orig) l.dataset.orig = l.getAttribute("href");
                if (game) { l.setAttribute("href", `assets/gameicons/${game.id}.svg`); l.setAttribute("type", "image/svg+xml"); }
                else { l.setAttribute("href", l.dataset.orig); }
            });
            if (!game) {
                links.forEach((l) => { if (/\.png$/.test(l.dataset.orig || "")) l.setAttribute("type", "image/png"); });
            }
        } catch (e) { /* favicon la phan phu */ }
    }

    fxAllowed() {
        return !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
            document.documentElement.getAttribute("data-fx-level") !== "off";
    }

    prefetchGame(game) {
        this.prefetched = this.prefetched || new Set();
        if (this.prefetched.has(game.id)) return;
        const conn = navigator.connection;
        if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ""))) return;
        this.prefetched.add(game.id);
        const link = document.createElement("link");
        link.rel = "prefetch";
        link.href = game.url;
        document.head.appendChild(link);
    }

    withTransition(fn) {
        if (typeof document.startViewTransition === "function" && this.fxAllowed()) {
            try { document.startViewTransition(fn); return; } catch (e) { /* fallback */ }
        }
        fn();
    }

    updateDockPill() {
        const dock = document.getElementById("bottom-dock");
        if (!dock) return;
        let pill = dock.querySelector(".dock-pill");
        if (!pill) {
            pill = document.createElement("span");
            pill.className = "dock-pill";
            pill.setAttribute("aria-hidden", "true");
            dock.insertBefore(pill, dock.firstChild);
        }
        const active = dock.querySelector(".dock-item.active");
        if (!active || !active.offsetWidth) { dock.classList.remove("has-pill"); return; }
        pill.style.width = `${active.offsetWidth}px`;
        pill.style.height = `${active.offsetHeight}px`;
        pill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
        dock.classList.add("has-pill");
    }

    /** Địa chỉ iframe của game; chuyển ?seed=&challenge=&by= của link thách đấu (U.6.2) vào game. */
    gameFrameUrl(game) {
        try {
            const q = new URLSearchParams(window.location.search), out = new URLSearchParams();
            if (/^[0-9A-Za-z_-]{1,20}$/.test(q.get("seed") || "")) {
                out.set("seed", q.get("seed"));
                if (/^\d{1,9}$/.test(q.get("challenge") || "")) out.set("challenge", q.get("challenge"));
                if (q.get("by")) out.set("by", q.get("by").slice(0, 14));
            }
            const s = out.toString();
            return s ? `${game.url}?${s}` : game.url;
        } catch (_) { return game.url; }
    }

    launchGame(game) {
        this.activeGame = game;
        if (window.Sfx) window.Sfx.play("whoosh");
        try {
            history.pushState(null, "", `${window.location.pathname}#${game.hash}`);
            this.withTransition(() => this.showPlayerScreen(game));
        } catch (e) {
            window.location.hash = `#${game.hash}`;
        }
        // Không tự vào toàn màn hình; người chơi tự bấm nút phóng to nếu muốn
    }

    enterMobileFullscreen() {
        try {
            const isMobile = window.matchMedia("(pointer: coarse)").matches || window.innerWidth <= 900;
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            if (!isMobile || fsEl || !this.playerScreen) return;
            if (this.playerScreen.requestFullscreen) {
                this.playerScreen.requestFullscreen().catch(() => {});
            } else if (this.playerScreen.webkitRequestFullscreen) {
                this.playerScreen.webkitRequestFullscreen();
            }
        } catch (e) {}
    }

    handleInitialRoute() {
        const hash = window.location.hash.replace("#", "").trim();
        let targetId = hash.split("?")[0];

        try {
            const urlParams = new URLSearchParams(window.location.search);
            const gameParam = urlParams.get("game");
            if (gameParam) targetId = gameParam;
        } catch (e) {}

        if (targetId && INFO_TABS.includes(targetId)) {
            this.showLobbyScreen();
            this.openInfoModal(targetId);
            return;
        }

        if (targetId && this.tabScreens[targetId]) {
            this.showLobbyScreen();
            this.switchTab(targetId);
            return;
        }

        if (targetId) {
            const targetGame = PORTAL_GAMES.find((g) => (g.hash === targetId || g.id === targetId) && !g.isComingSoon);
            if (targetGame) {
                this.showPlayerScreen(targetGame);
                return;
            }
        }
        this.showLobbyScreen();
    }

    handleHashChange() {
        const rawHash = window.location.hash.replace("#", "").trim();
        const hash = rawHash.split("?")[0];
        if (!hash) {
            this.showLobbyScreen();
            return;
        }

        if (INFO_TABS.includes(hash)) {
            this.showLobbyScreen();
            this.openInfoModal(hash);
            return;
        }

        const targetGame = PORTAL_GAMES.find((g) => (g.hash === hash || g.id === hash) && !g.isComingSoon);
        if (targetGame) {
            this.showPlayerScreen(targetGame);
        } else {
            this.showLobbyScreen();
        }
    }

    showPlayerScreen(game) {
        if (window.SiteConfig && !window.SiteConfig.isGameEnabled(game.id)) {
            // Game bị admin tắt: không mở, quay về sảnh
            if (window.Toast3D) window.Toast3D.show({ icon: "🛠️", kind: "gold", title: window.MiniI18n.t("toast.maintenance"), text: window.SiteConfig.gameNote(game.id) || portalGameText(game).title, duration: 4200 });
            if (window.location.hash) { try { history.replaceState(null, "", window.location.pathname); } catch (_) {} }
            this.showLobbyScreen();
            return;
        }
        this.activeGame = game;
        if (window.SiteConfig) window.SiteConfig.track("play", game.id);
        if (window.Funnel) window.Funnel.gameOpen(game.id);   // phễu ẩn danh (U.7.3)
        document.body.classList.add("is-playing");
        Object.values(this.tabScreens).forEach((el) => el && el.classList.add("hidden"));
        this.playerScreen.classList.remove("hidden");

        const gameText = portalGameText(game);
        this.playerTitle.textContent = gameText.title;
        this.playerIcon.innerHTML = Emoji3D.render(game.icon);
        document.title = `${gameText.title} - MiniGame Hub 3D`;
        this.setGameFavicon(game);

        this.frameLoader.classList.remove("hidden");
        this.gameIframe.removeAttribute("srcdoc");
        this.gameIframe.src = this.gameFrameUrl(game);

        // Mặc định thu gọn nút nổi, người chơi tự bấm để mở
        clearTimeout(this.hudAutoCollapseTimer);
        this.setHudCollapsed(true);

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    setHudCollapsed(collapsed) {
        if (!this.playerHud || !this.btnHudToggle) return;
        this.playerHud.classList.toggle("is-collapsed", collapsed);
        this.btnHudToggle.setAttribute("aria-expanded", String(!collapsed));
    }

    scheduleHudAutoCollapse(delayMs = 2800) {
        clearTimeout(this.hudAutoCollapseTimer);
        this.hudAutoCollapseTimer = setTimeout(() => {
            if (this.activeGame) this.setHudCollapsed(true);
        }, delayMs);
    }

    returnToLobby() {
        if (window.Sfx) window.Sfx.play("back");
        try {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            if (fsEl && fsEl !== document.documentElement) {
                this.exitFullscreen();
            }
            if (screen.orientation && screen.orientation.unlock) {
                screen.orientation.unlock();
            }
        } catch (e) {}
        this.cleanUrlToLobby();
        this.withTransition(() => this.showLobbyScreen());
    }

    cleanUrlToLobby() {
        try {
            if (window.location.search || window.location.hash) {
                history.replaceState(null, "", window.location.pathname);
            }
        } catch (e) {
            window.location.hash = "";
        }
    }

    showLobbyScreen() {
        try {
            const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
            if (fsEl && fsEl !== document.documentElement) {
                this.exitFullscreen();
            }
        } catch (e) {}
        clearTimeout(this.hudAutoCollapseTimer);
        this.activeGame = null;
        document.body.classList.remove("is-playing");
        this.playerScreen.classList.add("hidden");
        this.switchTab(this.currentTab || "lobby");
        document.title = window.MiniI18n.t("portal.title");
        this.setGameFavicon(null);
        this.cleanUrlToLobby();

        if (this.gameIframe) {
            this.gameIframe.removeAttribute("srcdoc");
            this.gameIframe.src = "about:blank";
        }
    }

    exitFullscreen() {
        if (document.fullscreenElement && document.exitFullscreen) {
            document.exitFullscreen().catch(() => {});
        } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        }
    }

    updateFullscreenButtons() {
        const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        if (this.btnLobbyFullscreen) {
            this.btnLobbyFullscreen.innerHTML = isFs
                ? `<span>↙️</span> <span class="btn-fs-label">${window.MiniI18n.t("fs.exit")}</span>`
                : `<span>⛶</span> <span class="btn-fs-label">${window.MiniI18n.t("fs.label")}</span>`;
        }
        if (this.btnFullscreen) {
            this.btnFullscreen.innerHTML = isFs
                ? `<span>↙️</span> <span class="btn-tool-label">${window.MiniI18n.t("fs.exit")}</span>`
                : `<span>⛶</span> <span class="btn-tool-label">${window.MiniI18n.t("fs.label")}</span>`;
        }
    }

    toggleFullscreen(target = this.playerScreen) {
        const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
        if (!fsEl) {
            if (target.requestFullscreen) {
                target.requestFullscreen().catch(() => {});
            } else if (target.webkitRequestFullscreen) {
                target.webkitRequestFullscreen();
            }
        } else {
            this.exitFullscreen();
        }
    }

    shareCurrentGame() {
        const shareUrl = window.location.href;
        const shareData = {
            title: this.activeGame ? portalGameText(this.activeGame).title : "MiniGame Hub 3D",
            text: window.MiniI18n.t("share.text"),
            url: shareUrl
        };

        if (navigator.share) {
            navigator.share(shareData).catch(() => {});
        } else {
            navigator.clipboard.writeText(shareUrl).then(() => {
                alert(window.MiniI18n.t("share.copied"));
            }).catch(() => {
                prompt(window.MiniI18n.t("share.prompt"), shareUrl);
            });
        }
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
        window.portalApp = new GamePortal();
        initPWAInstall();
        initApkDownload();
    });
} else {
    window.portalApp = new GamePortal();
    initPWAInstall();
    initApkDownload();
}

/** Nút tải APK: chỉ trên trình duyệt Android, không hiện trong app, ẩn khi chưa cấu hình link. */
function initApkDownload() {
    const c = window.APP_CONFIG || {};
    const box = document.getElementById("android-apk");
    if (!box || !/^https:\/\//.test(c.androidApkUrl || "") || c.isNativeApp() || !/android/i.test(navigator.userAgent)) return;
    document.getElementById("btn-android-apk").setAttribute("href", c.androidApkUrl);
    box.classList.remove("hidden");
}

function initPWAInstall() {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const btnInstall = document.getElementById("btn-install-pwa");

    // Đăng ký Service Worker: js/offline-ui.js (kèm nút "Tải offline" và dải "Có bản mới")

    if (isStandalone || !btnInstall) return;

    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt = e;
        btnInstall.classList.remove("hidden");
    });

    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) btnInstall.classList.remove("hidden");

    btnInstall.addEventListener("click", async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === "accepted") btnInstall.classList.add("hidden");
            deferredPrompt = null;
        } else if (isIOS) {
            alert(window.MiniI18n.t("pwa.ios"));
        }
    });

    window.addEventListener("appinstalled", () => {
        btnInstall.classList.add("hidden");
    });
}
