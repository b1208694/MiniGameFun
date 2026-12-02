/**
 * portal.js - Bộ điều khiển trung tâm Cổng Web Game
 */

class GamePortal {
    constructor() {
        this.currentCategory = "all";
        this.searchQuery = "";
        this.activeGame = null;

        this.initDOM();
        this.bindEvents();
        this.renderCategories();
        this.renderGames();
        this.handleInitialRoute();
    }

    initDOM() {
        this.lobbyScreen = document.getElementById("screen-lobby");
        this.playerScreen = document.getElementById("screen-player");
        this.gamesGrid = document.getElementById("games-grid");
        this.categoryPills = document.getElementById("category-pills");
        this.searchInput = document.getElementById("search-game-input");

        // Player elements
        this.gameIframe = document.getElementById("game-frame");
        this.playerTitle = document.getElementById("player-game-title");
        this.playerIcon = document.getElementById("player-game-icon");
        this.btnBackLobby = document.getElementById("btn-back-lobby");
        this.btnLobbyFullscreen = document.getElementById("btn-lobby-fullscreen");
        this.btnFullscreen = document.getElementById("btn-player-fullscreen");
        this.btnReload = document.getElementById("btn-player-reload");
        this.btnShare = document.getElementById("btn-player-share");
        this.frameLoader = document.getElementById("frame-loader");
    }

    bindEvents() {
        // Game con (vd: Rắn Săn Mồi) gửi postMessage PORTAL_BACK khi bấm nút "Sảnh Game"
        window.addEventListener("message", (e) => {
            if (e.data && e.data.type === "PORTAL_BACK" && e.origin === window.location.origin) {
                this.returnToLobby();
            }
        });

        // Lắng nghe thay đổi URL Hash / Popstate để tự động mở game hoặc về sảnh
        window.addEventListener("hashchange", () => {
            this.handleHashChange();
        });
        window.addEventListener("popstate", () => {
            const hash = window.location.hash.replace("#", "").trim();
            if (!hash) {
                this.showLobbyScreen();
            }
        });

        // Tìm kiếm game
        if (this.searchInput) {
            this.searchInput.addEventListener("input", (e) => {
                this.searchQuery = e.target.value.trim().toLowerCase();
                this.renderGames();
            });
        }

        // Điều khiển ở thanh trên cùng của màn hình chơi game
        if (this.btnBackLobby) {
            this.btnBackLobby.addEventListener("click", () => {
                this.returnToLobby();
            });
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
                    this.gameIframe.src = this.gameIframe.src;
                }
            });
        }

        if (this.btnShare) {
            this.btnShare.addEventListener("click", () => {
                this.shareCurrentGame();
            });
        }

        // Ẩn spinner khi iframe đã nạp xong
        if (this.gameIframe) {
            this.gameIframe.addEventListener("load", () => {
                setTimeout(() => {
                    this.frameLoader.classList.add("hidden");
                }, 300);
            });
        }
    }

    renderCategories() {
        if (!this.categoryPills) return;
        this.categoryPills.innerHTML = "";

        PORTAL_CATEGORIES.forEach(cat => {
            const pill = document.createElement("button");
            pill.className = `category-pill ${this.currentCategory === cat.id ? "active" : ""}`;
            pill.innerHTML = `<span>${cat.icon}</span> <span>${cat.name}</span>`;
            pill.addEventListener("click", () => {
                this.currentCategory = cat.id;
                document.querySelectorAll(".category-pill").forEach(p => p.classList.remove("active"));
                pill.classList.add("active");
                this.renderGames();
            });
            this.categoryPills.appendChild(pill);
        });
    }

    renderGames() {
        if (!this.gamesGrid) return;
        this.gamesGrid.innerHTML = "";

        const filtered = PORTAL_GAMES.filter(g => {
            const matchCategory = this.currentCategory === "all" || g.category === this.currentCategory;
            const matchSearch = !this.searchQuery || 
                g.title.toLowerCase().includes(this.searchQuery) ||
                g.desc.toLowerCase().includes(this.searchQuery) ||
                g.tags.some(t => t.toLowerCase().includes(this.searchQuery));
            return matchCategory && matchSearch;
        });

        if (filtered.length === 0) {
            this.gamesGrid.innerHTML = `
                <div class="empty-state">
                    <div style="font-size: 3rem;">🔍</div>
                    <h3>Không tìm thấy tựa game nào phù hợp!</h3>
                    <p>Hãy thử tìm bằng từ khóa khác hoặc bấm chọn Tất Cả Game.</p>
                </div>
            `;
            return;
        }

        filtered.forEach(game => {
            const card = document.createElement("div");
            card.className = "game-portal-card";
            card.innerHTML = `
                <div class="card-hero" style="background: ${game.gradient}">
                    <div class="card-badge" style="background: ${game.badgeColor}">${game.badge}</div>
                    <div class="card-big-icon">${game.icon}</div>
                </div>
                <div class="card-content">
                    <div class="card-category-label">${game.categoryName}</div>
                    <h3 class="card-title">${game.title}</h3>
                    <p class="card-desc">${game.desc}</p>
                    
                    <div class="card-tags">
                        ${game.tags.map(t => `<span class="game-tag">#${t}</span>`).join("")}
                    </div>

                    <div class="card-footer-meta">
                        <div class="card-stats">
                            <span class="rating">⭐ ${game.rating}</span>
                            <span class="plays">👥 ${game.plays}</span>
                        </div>
                        <button class="btn-play-game ${game.isComingSoon ? "disabled" : ""}">
                            ${game.isComingSoon ? "Sắp Ra Mắt" : "Chơi Ngay 🎮"}
                        </button>
                    </div>
                </div>
            `;

            if (!game.isComingSoon) {
                card.querySelector(".btn-play-game").addEventListener("click", () => {
                    this.launchGame(game);
                });
                card.querySelector(".card-hero").addEventListener("click", () => {
                    this.launchGame(game);
                });
            }

            this.gamesGrid.appendChild(card);
        });
    }

    launchGame(game) {
        this.activeGame = game;
        try {
            history.pushState(null, "", `${window.location.pathname}#${game.hash}`);
            this.showPlayerScreen(game);
        } catch (e) {
            window.location.hash = `#${game.hash}`;
        }
        this.enterMobileFullscreen();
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

        // Đọc query parameters: ?game=ghepthe hoặc ?level=X hoặc ?room=X
        try {
            const urlParams = new URLSearchParams(window.location.search);
            const gameParam = urlParams.get("game");
            const levelParam = urlParams.get("level");
            const roomParam = urlParams.get("room");

            if (gameParam) {
                targetId = gameParam;
            } else if (!targetId && levelParam) {
                targetId = "ghepthe"; // Nếu có ?level=X thì tự động khởi chạy Siêu Ghép Thẻ
            } else if (!targetId && roomParam) {
                targetId = "caro1v1"; // Nếu có ?room=X thì tự động khởi chạy Cờ Caro
            }
        } catch (e) {}

        // Đọc pathname nếu vào bằng link trang tĩnh Blogger (ví dụ: /p/sieu-ghep-man-1.html)
        if (!targetId) {
            const pathname = (window.location.pathname || "").toLowerCase();
            if (pathname.includes("ghep") || pathname.includes("man-")) {
                targetId = "ghepthe";
            } else if (pathname.includes("tienganh") || pathname.includes("tieng-anh")) {
                targetId = "tienganh1v1";
            } else if (pathname.includes("caro")) {
                targetId = "caro1v1";
            } else if (pathname.includes("toan") || pathname.includes("math")) {
                targetId = "hoctoan";
            } else if (pathname.includes("noi-tu") || pathname.includes("noitu")) {
                targetId = "noitu";
            } else if (pathname.includes("chem-trai-cay") || pathname.includes("chemtraicay")) {
                targetId = "chemtraicay";
            } else if (pathname.includes("ran") || pathname.includes("snake")) {
                targetId = "ransanmoi";
            }
        }

        if (targetId) {
            const targetGame = PORTAL_GAMES.find(g => (g.hash === targetId || g.id === targetId) && !g.isComingSoon);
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

        const targetGame = PORTAL_GAMES.find(g => (g.hash === hash || g.id === hash) && !g.isComingSoon);
        if (targetGame) {
            this.showPlayerScreen(targetGame);
        } else {
            this.showLobbyScreen();
            const section = document.getElementById(hash);
            if (section) {
                setTimeout(() => section.scrollIntoView({ behavior: "smooth" }), 50);
            }
        }
    }

    showPlayerScreen(game) {
        this.activeGame = game;
        document.body.classList.add("is-playing");
        this.lobbyScreen.classList.add("hidden");
        this.playerScreen.classList.remove("hidden");

        this.playerTitle.textContent = game.title;
        this.playerIcon.textContent = game.icon;
        document.title = `${game.title} - MiniGame Hub`;

        // Hiển thị vòng xoay đang tải
        this.frameLoader.classList.remove("hidden");

        // Kiểm tra xem có nguồn inlined nội bộ từ Blogger hay nạp qua iframe src
        if (window.PORTAL_INLINED_GAMES && window.PORTAL_INLINED_GAMES[game.id]) {
            this.gameIframe.removeAttribute("src");
            this.gameIframe.srcdoc = window.PORTAL_INLINED_GAMES[game.id];
        } else {
            this.gameIframe.removeAttribute("srcdoc");
            this.gameIframe.src = game.url;
        }

        // Cuộn lên đầu trang
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    returnToLobby() {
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
        this.showLobbyScreen();
    }

    cleanUrlToLobby() {
        try {
            // Xóa sạch query parameters (?game=...&level=...), hash (#...) hoặc pathname trang tĩnh /p/ trên thanh địa chỉ URL
            const isPageUrl = window.location.pathname.toLowerCase().startsWith('/p/');
            if (window.location.search || window.location.hash || isPageUrl) {
                history.replaceState(null, "", isPageUrl ? "/" : window.location.pathname);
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
            if (screen.orientation && screen.orientation.unlock) {
                screen.orientation.unlock();
            }
        } catch (e) {}
        this.activeGame = null;
        document.body.classList.remove("is-playing");
        this.playerScreen.classList.add("hidden");
        this.lobbyScreen.classList.remove("hidden");
        document.title = "MiniGame Hub - Cổng Game Trực Tuyến Đa Năng";

        // Tự động dọn sạch query parameters và hash khi về sảnh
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
                ? '<span>↙️</span> <span class="btn-fs-label">Thu Nhỏ</span>'
                : '<span>⛶</span> <span class="btn-fs-label">Toàn Màn Hình</span>';
            this.btnLobbyFullscreen.title = isFs ? "Thoát toàn màn hình" : "Mở toàn màn hình";
        }
        if (this.btnFullscreen) {
            this.btnFullscreen.innerHTML = isFs
                ? '<span>↙️</span> <span class="btn-tool-label">Thu Nhỏ</span>'
                : '<span>⛶</span> <span class="btn-tool-label">Toàn Màn Hình</span>';
            this.btnFullscreen.title = isFs ? "Thoát toàn màn hình" : "Mở toàn màn hình";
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
            title: this.activeGame ? this.activeGame.title : "Cổng Web MiniGame",
            text: "Cùng chơi game vui vẻ không cần cài đặt tại đây nhé!",
            url: shareUrl
        };

        if (navigator.share) {
            navigator.share(shareData).catch(() => {});
        } else {
            navigator.clipboard.writeText(shareUrl).then(() => {
                alert("🎉 Đã sao chép liên kết game vào bộ nhớ tạm! Bạn có thể dán để gửi qua Zalo hoặc Facebook.");
            }).catch(() => {
                prompt("Sao chép link này để chia sẻ:", shareUrl);
            });
        }
    }
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
        window.portalApp = new GamePortal();
        initPWAInstall();
    });
} else {
    window.portalApp = new GamePortal();
    initPWAInstall();
}

function initPWAInstall() {
    const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
    const btnInstall = document.getElementById("btn-install-pwa");

    // 1. Đăng ký Service Worker nếu chạy trên HTTP/HTTPS (hosting tĩnh)
    if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
        navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    if (isStandalone || !btnInstall) return;

    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", (e) => {
        e.preventDefault();
        deferredPrompt = e;
        btnInstall.classList.remove("hidden");
    });

    // Trên iOS Safari: không có beforeinstallprompt, hiện nút hướng dẫn "Thêm vào MH chính"
    const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS) {
        btnInstall.classList.remove("hidden");
    }

    btnInstall.addEventListener("click", async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const choice = await deferredPrompt.userChoice;
            if (choice.outcome === "accepted") {
                btnInstall.classList.add("hidden");
            }
            deferredPrompt = null;
        } else if (isIOS) {
            alert("📲 Để cài thành App trên iPhone/iPad:\n1. Bấm nút Chia sẻ (biểu tượng mũi tên lên ở thanh dưới).\n2. Chọn 'Thêm vào Màn hình chính' (Add to Home Screen).");
        }
    });

    window.addEventListener("appinstalled", () => {
        btnInstall.classList.add("hidden");
    });
}
