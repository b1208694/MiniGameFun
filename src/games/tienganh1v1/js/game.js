/**
 * game.js - Bộ điều khiển chính của game English Duel 1v1
 */

class EnglishKidsGame {
    constructor() {
        this.p1Name = "Người chơi 1";
        this.p2PlayerName = "Người chơi 2";
        this.currentMode = "vs_bot"; // "vs_bot" | "split_screen" | "flashcard" | "listening"
        this.currentThemeKey = "animals";
        this.botDifficulty = "medium";
        this.bot = new AIBot("medium");

        this.roundCount = 10;
        this.currentRound = 0;
        this.p1Score = 0;
        this.p2Score = 0; // Điểm của Người chơi 2 hoặc Bot
        this.p1Streak = 0;
        this.p2Streak = 0;

        this.targetItem = null;
        this.currentOptions = [];
        this.canAnswer = false;
        this.roundTimer = null;
        this.timeLeft = 6;
        this.maxRoundTime = 6;

        this.isSplitRotated = false;
        this.nextTimer = null;   // id setTimeout sang vòng sau (để hủy khi thoát/đổi ván)
        this.toastTimer = null;  // id setTimeout ẩn toast
        this.sessionId = 0;      // token ván: callback trễ của ván cũ sẽ bị bỏ qua
        this.lockedWrong = { 1: new Set(), 2: new Set() }; // thẻ đã chọn sai trong vòng (khóa, không dò đáp án)
        this.usedWordIds = new Set();
        this.reviewWordIds = null;
        this.listeningIndex = 0;
        this.listeningCorrect = 0;
        this.listeningItems = [];
        this.listeningWrongIds = new Set();
        this.listeningTopicKey = "all";
        this.listeningVariant = "choose"; // "choose" (chọn nghĩa) | "type" (nghe và gõ)
        this.initDOM();
        this.bindEvents();
        this.renderThemeSelector();
        this.renderFlashcardSection();
        this.bindContinueSaved();
        this.reviewButton = document.getElementById("btn-review-words");
        this.reviewModal = document.getElementById("review-words-modal");
        this.updateReviewButton();
        this.reviewButton.addEventListener("click", () => this.openWordReview());
        document.getElementById("btn-review-close").addEventListener("click", () => this.reviewModal.classList.add("hidden"));
        document.getElementById("btn-review-start").addEventListener("click", () => {
            this.reviewModal.classList.add("hidden");
            this.reviewWordIds = window.WordReview.list(this.currentThemeKey);
            this.currentMode = "vs_bot";
            this.startGame();
        });
    }

    initDOM() {
        // Màn hình
        this.screenMenu = document.getElementById("screen-menu");
        this.screenGame = document.getElementById("screen-game");
        this.screenGameOver = document.getElementById("screen-gameover");
        this.screenFlashcard = document.getElementById("screen-flashcard");

        // Các thành phần trong game arena
        this.promptSpeakerBtn = document.getElementById("prompt-speaker-btn");
        this.promptWordHint = document.getElementById("prompt-word-hint");
        this.timerBar = document.getElementById("timer-bar");
        this.roundIndicator = document.getElementById("round-indicator");

        // Bảng điểm đơn / bot
        this.p1ScoreEl = document.getElementById("p1-score");
        this.p2ScoreEl = document.getElementById("p2-score");
        this.p2NameEl = document.getElementById("p2-name");
        this.p2AvatarEl = document.getElementById("p2-avatar");

        // Khung thẻ bài đơn
        this.cardsGridP1 = document.getElementById("cards-grid-p1");
        this.singleArena = document.getElementById("single-arena");
        this.audioPromptBox = document.querySelector(".audio-prompt-box");
        this.arenaHeader = document.querySelector(".arena-header");
        this.timerContainer = document.querySelector(".timer-container");

        // Khung thi đấu chia đôi màn hình (Split screen)
        this.splitArena = document.getElementById("split-arena");
        this.listeningArena = document.getElementById("listening-arena");
        this.listeningOptions = document.getElementById("listening-options");
        this.splitGridP1 = document.getElementById("split-grid-p1");
        this.splitGridP2 = document.getElementById("split-grid-p2");
        this.p2Zone = document.getElementById("p2-zone");
        this.splitSpeakerBtn = document.getElementById("split-speaker-btn");
        this.splitWordHint = document.getElementById("split-word-hint");
        this.splitTimerBar = document.getElementById("split-timer-bar");
        this.splitRoundBadge = document.getElementById("split-round-badge");
        this.splitP1Score = document.getElementById("split-p1-score");
        this.splitP2Score = document.getElementById("split-p2-score");
        this.btnSplitRotate = document.getElementById("btn-split-rotate");
        this.btnSplitFullscreen = document.getElementById("btn-split-fullscreen");

        // Header controls
        this.btnSound = document.getElementById("btn-sound");
        this.btnHome = document.getElementById("btn-home");
        this.btnPortalBack = document.getElementById("btn-portal-back");
        this.btnToggleOrientation = document.getElementById("btn-toggle-orientation");
        this.updateSoundButtonUI();
        this.updateOrientationButtonUI();
    }

    bindEvents() {
        this.btnSound.addEventListener("click", () => {
            const muted = window.audioMgr.toggleMute();
            this.updateSoundButtonUI();
        });

        this.btnHome.addEventListener("click", () => {
            window.audioMgr.playClick();
            this.unlockOrientation();
            this.goToMenu();
        });

        if (this.btnPortalBack) {
            this.btnPortalBack.addEventListener("click", () => {
                window.audioMgr.playClick();
                this.returnToPortalLobby();
            });
        }

        if (this.btnToggleOrientation) {
            this.btnToggleOrientation.addEventListener("click", () => {
                window.audioMgr.playClick();
                this.toggleOrientation();
            });
        }

        // Lắng nghe khi thoát toàn màn hình (bằng phím ESC, phím back Android, hay cử chỉ)
        const onFsChange = () => this.handleFullscreenChange();
        document.addEventListener("fullscreenchange", onFsChange);
        document.addEventListener("webkitfullscreenchange", onFsChange);

        // Lắng nghe thay đổi kích thước / xoay thiết bị
        window.addEventListener("resize", () => this.updateOrientationButtonUI());
        if (screen.orientation && screen.orientation.addEventListener) {
            screen.orientation.addEventListener("change", () => this.updateOrientationButtonUI());
        }

        this.promptSpeakerBtn.addEventListener("click", () => {
            this.repeatWord();
        });

        if (this.splitSpeakerBtn) {
            this.splitSpeakerBtn.addEventListener("click", () => {
                this.repeatWord();
            });
        }

        // Điều khiển chế độ xoay 180 độ cho người chơi đối diện
        if (this.btnSplitRotate) {
            this.btnSplitRotate.addEventListener("click", () => {
                window.audioMgr.playClick();
                this.isSplitRotated = !this.isSplitRotated;
                if (this.isSplitRotated) {
                    this.p2Zone.classList.add("rotate-180");
                    this.btnSplitRotate.classList.add("active");
                    this.btnSplitRotate.textContent = "✅ Đang Xoay Đối Diện (180°)";
                } else {
                    this.p2Zone.classList.remove("rotate-180");
                    this.btnSplitRotate.classList.remove("active");
                    this.btnSplitRotate.textContent = "🔄 Xoay Đối Diện (180°)";
                }
            });
        }

        // Điều khiển toàn màn hình ngang
        if (this.btnSplitFullscreen) {
            this.btnSplitFullscreen.addEventListener("click", () => {
                window.audioMgr.playClick();
                this.toggleLandscapeFullscreen();
            });
        }

        // Nút chọn chế độ chơi ở Menu
        document.querySelectorAll(".mode-btn").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const mode = e.currentTarget.dataset.mode;
                window.audioMgr.playClick();
                this.selectMode(mode);
            });
        });

        // Khôi phục tên đã lưu
        try {
            const i1 = document.getElementById("input-name1");
            const i2 = document.getElementById("input-name2");
                        if (i2) i2.value = localStorage.getItem("eng_name2") || "";
        } catch (e) {}

        // Nút độ khó Bot
        document.querySelectorAll(".diff-badge").forEach(btn => {
            btn.addEventListener("click", (e) => {
                window.audioMgr.playClick();
                document.querySelectorAll(".diff-badge").forEach(b => b.classList.remove("active"));
                e.currentTarget.classList.add("active");
                this.botDifficulty = e.currentTarget.dataset.diff;
                this.bot.setDifficulty(this.botDifficulty);
            });
        });

        // Nút chơi lại ở Game Over
        document.getElementById("btn-restart").addEventListener("click", () => {
            window.audioMgr.playClick();
            window.adsMgr.showInterstitial(() => {
                this.startGame();
            });
        });

        const fcBack = document.getElementById("btn-flashcard-back");
        if (fcBack) fcBack.addEventListener("click", () => {
            window.audioMgr.playClick();
            this.goToMenu();
        });

        document.getElementById("btn-menu-back").addEventListener("click", () => {
            window.audioMgr.playClick();
            this.goToMenu();
        });
    }

    /**
     * Mở khóa xoay màn hình trên cả cửa sổ hiện tại và cửa sổ cha
     */
    unlockOrientation() {
        try {
            if (screen.orientation && screen.orientation.unlock) {
                screen.orientation.unlock();
            }
        } catch (e) {}
        try {
            if (window.top && window.top.screen && window.top.screen.orientation && window.top.screen.orientation.unlock) {
                window.top.screen.orientation.unlock();
            }
        } catch (e) {}
    }

    /**
     * Thoát toàn màn hình trên cả cửa sổ hiện tại và cửa sổ cha
     */
    exitFullscreen() {
        try {
            if (document.fullscreenElement && document.exitFullscreen) {
                document.exitFullscreen().catch(() => {});
            } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            }
        } catch (e) {}
        try {
            if (window.top && window.top.document) {
                const topDoc = window.top.document;
                if (topDoc.fullscreenElement && topDoc.exitFullscreen) {
                    topDoc.exitFullscreen().catch(() => {});
                } else if (topDoc.webkitFullscreenElement && topDoc.webkitExitFullscreen) {
                    topDoc.webkitExitFullscreen();
                }
            }
        } catch (e) {}
    }

    /**
     * Chuyển đổi giữa chế độ Màn hình dọc và Màn hình ngang
     */
    toggleOrientation() {
        const isLandscape = (screen.orientation && screen.orientation.type && screen.orientation.type.includes("landscape")) ||
                            (window.innerWidth > window.innerHeight);

        if (isLandscape) {
            // Đang ở màn ngang -> chuyển về màn dọc
            this.exitFullscreen();
            this.unlockOrientation();
            try {
                if (screen.orientation && screen.orientation.lock) {
                    screen.orientation.lock("portrait")
                        .then(() => {
                            setTimeout(() => this.unlockOrientation(), 400);
                        })
                        .catch(() => {
                            this.unlockOrientation();
                        });
                }
            } catch (e) {
                this.unlockOrientation();
            }
        } else {
            // Đang ở màn dọc -> xoay sang toàn màn hình ngang
            this.toggleLandscapeFullscreen();
        }
        setTimeout(() => this.updateOrientationButtonUI(), 300);
    }

    /**
     * Thoát game về Sảnh Cổng Game MiniGame Hub
     */
    returnToPortalLobby() {
        this.unlockOrientation();
        this.exitFullscreen();

        // 1. Nếu đang chạy trong Cổng MiniGame Hub (iframe)
        try {
            if (window.top && window.top.portalApp && typeof window.top.portalApp.returnToLobby === "function") {
                window.top.portalApp.returnToLobby();
                return;
            }
        } catch (e) {}

        // 2. Nếu ở cửa sổ nhúng có thể truy cập hash của top
        try {
            if (window.top && window.top !== window) {
                window.top.location.hash = "";
                return;
            }
        } catch (e) {}

        // 3. Nếu chạy độc lập
        window.location.href = window.location.pathname || "/";
    }

    handleFullscreenChange() {
        const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
        if (!isFs) {
            this.unlockOrientation();
            if (this.btnSplitFullscreen) {
                this.btnSplitFullscreen.textContent = "⛶ Chế Độ Màn Hình Ngang";
            }
        }
        this.updateOrientationButtonUI();
    }

    updateOrientationButtonUI() {
        if (!this.btnToggleOrientation) return;
        const isLandscape = (screen.orientation && screen.orientation.type && screen.orientation.type.includes("landscape")) ||
                            (window.innerWidth > window.innerHeight);

        if (isLandscape) {
            this.btnToggleOrientation.innerHTML = '<span>📱</span> <span class="action-text">Màn Dọc</span>';
            this.btnToggleOrientation.title = "Chuyển về Màn hình dọc / Mở khóa xoay";
        } else {
            this.btnToggleOrientation.innerHTML = '<span>🔄</span> <span class="action-text">Màn Ngang</span>';
            this.btnToggleOrientation.title = "Xoay ngang màn hình / Toàn màn hình";
        }
    }

    toggleLandscapeFullscreen() {
        const docEl = document.documentElement;
        const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);

        if (!isFs) {
            if (docEl.requestFullscreen) {
                docEl.requestFullscreen().catch(() => {});
            } else if (docEl.webkitRequestFullscreen) {
                docEl.webkitRequestFullscreen();
            }
            if (screen.orientation && screen.orientation.lock) {
                screen.orientation.lock("landscape").catch(() => {});
            }
            if (this.btnSplitFullscreen) {
                this.btnSplitFullscreen.textContent = "↙️ Màn Hình Dọc";
            }
        } else {
            this.exitFullscreen();
            this.unlockOrientation();
            if (this.btnSplitFullscreen) {
                this.btnSplitFullscreen.textContent = "⛶ Chế Độ Màn Hình Ngang";
            }
        }
        setTimeout(() => this.updateOrientationButtonUI(), 300);
    }

    updateSoundButtonUI() {
        this.btnSound.textContent = window.audioMgr.isMuted ? "🔇" : "🔊";
        this.btnSound.title = window.audioMgr.isMuted ? "Bật âm thanh" : "Tắt âm thanh";
    }

    renderThemeSelector() {
        const container = document.getElementById("theme-list");
        if (!container) return;
        container.innerHTML = "";

        const allCard = document.createElement("div");
        allCard.className = "theme-card active";
        allCard.dataset.theme = "all";
        allCard.innerHTML = '<div class="theme-icon">&#x1F30D;</div><div class="theme-info"><div class="theme-name">T&#x1EA5;t c&#x1EA3; ch&#x1EE7; &#x0111;&#x1EC1;</div><div class="theme-en">All topics</div></div>';
        allCard.addEventListener("click", () => {
            window.audioMgr.playClick();
            document.querySelectorAll(".theme-card").forEach(c => c.classList.remove("active"));
            allCard.classList.add("active");
            this.listeningTopicKey = "all";
        });
        container.appendChild(allCard);
        Object.keys(VOCABULARY_THEMES).forEach(key => {
            const theme = VOCABULARY_THEMES[key];
            const card = document.createElement("div");
            card.className = `theme-card ${this.currentThemeKey === key ? "active" : ""}`;
            card.dataset.theme = key;
            card.innerHTML = `
                <div class="theme-icon">${theme.icon}</div>
                <div class="theme-info">
                    <div class="theme-name">${theme.name}</div>
                    <div class="theme-en">${theme.nameEn} (${theme.items.length} từ)</div>
                </div>
            `;
            card.addEventListener("click", () => {
                window.audioMgr.playClick();
                document.querySelectorAll(".theme-card").forEach(c => c.classList.remove("active"));
                card.classList.add("active");
                this.currentThemeKey = key;
                this.listeningTopicKey = key;
                this.renderFlashcardSection();
                this.updateReviewButton();
            });
            container.appendChild(card);
        });
    }

    updateReviewButton() {
        const count = window.WordReview
            ? (this.currentMode === "listening" && this.listeningTopicKey === "all"
                ? Object.keys(VOCABULARY_THEMES).reduce((sum, key) => sum + window.WordReview.count(key), 0)
                : window.WordReview.count(this.currentThemeKey))
            : 0;
        document.getElementById("review-word-count").textContent = String(count);
        this.reviewButton.classList.toggle("hidden", count === 0);
    }

    openWordReview() {
        const ids = window.WordReview.list(this.currentThemeKey);
        const items = VOCABULARY_THEMES[this.currentThemeKey].items.filter((item) => ids.includes(String(item.id)));
        const list = document.getElementById("review-words-list");
        list.innerHTML = items.map((item) => `<div class="review-word-row"><span class="emoji">${item.emoji}</span><span><strong>${item.word}</strong><br><span>${item.vi}</span></span></div>`).join("");
        this.reviewModal.classList.remove("hidden");
    }

    selectMode(mode) {
        this.reviewWordIds = null;
        this.roundCount = 10;
        if (mode === "typing") { this.listeningVariant = "type"; mode = "listening"; }
        else if (mode === "scramble") { this.listeningVariant = "scramble"; mode = "listening"; }
        else if (mode === "listening") this.listeningVariant = "choose";
        this.currentMode = mode;
        if (mode === "flashcard") {
            this.showScreen("flashcard");
        } else if (mode === "listening") {
            this.listeningTopicKey = "all";
            document.querySelectorAll(".theme-card").forEach(card => card.classList.toggle("active", card.dataset.theme === "all"));
            this.startGame();
        } else {
            this.startGame();
        }
    }

    /** Đọc tên người chơi từ ô nhập (lưu localStorage) và cập nhật giao diện */
    applyPlayerNames() {
        const clean = (v, f) => String(v || "").trim().slice(0, 14) || f;
        const i1 = document.getElementById("input-name1");
        const i2 = document.getElementById("input-name2");
        try {
            if (i1) localStorage.setItem("eng_name1", i1.value.trim());
            if (i2) localStorage.setItem("eng_name2", i2.value.trim());
        } catch (e) {}
        this.p1Name = clean(i1 && i1.value, "Người chơi 1");
        this.p2PlayerName = clean(i2 && i2.value, "Người chơi 2");
        const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
        set("p1-name", `${this.p1Name}: `);
        set("split-p1-name", this.p1Name);
        set("split-p2-name", this.p2PlayerName);
        const opp = this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName;
        set("final-p1-title", `Điểm Của ${this.p1Name}`);
        set("final-p2-title", `Điểm ${opp}`);
    }

    /** Hủy mọi hẹn giờ của ván hiện tại (vòng, bot, chuyển vòng, toast) */
    clearRoundTimers() {
        clearInterval(this.roundTimer);
        this.roundTimer = null;
        if (this.nextTimer) { clearTimeout(this.nextTimer); this.nextTimer = null; }
        if (this.toastTimer) { clearTimeout(this.toastTimer); this.toastTimer = null; }
        this.bot.cancel();
    }

    /** Hẹn sang vòng sau, gắn token ván để không chạy nhầm ván khác / ở menu */
    scheduleNextRound(delayMs) {
        const sid = this.sessionId;
        if (this.nextTimer) clearTimeout(this.nextTimer);
        this.nextTimer = setTimeout(() => {
            this.nextTimer = null;
            if (sid !== this.sessionId) return;
            this.nextRound();
        }, delayMs);
    }

    bindContinueSaved() {
        const button = document.getElementById("btn-continue-saved");
        if (!button) return;
        try {
            const saved = JSON.parse(localStorage.getItem("tienganh1v1_last_match"));
            if (!saved || !Object.prototype.hasOwnProperty.call(VOCABULARY_THEMES, saved.theme) || !["easy", "medium", "hard"].includes(saved.difficulty) || !["vs_bot", "split_screen"].includes(saved.mode)) return;
            const theme = VOCABULARY_THEMES[saved.theme];
            const diffNames = { easy: "D\u1ec5", medium: "V\u1eeba", hard: "Kh\u00f3" };
            const modeName = saved.mode === "vs_bot" ? "\u0110\u1ea5u Bot" : "Hai ng\u01b0\u1eddi";
            button.textContent = `\u25b6 Ch\u01a1i ti\u1ebfp: ${theme.name} \u00b7 ${diffNames[saved.difficulty]} \u00b7 ${modeName}`;
            button.hidden = false;
            button.addEventListener("click", () => {
                this.currentThemeKey = saved.theme;
                this.botDifficulty = saved.difficulty;
                this.bot.setDifficulty(saved.difficulty);
                this.currentMode = saved.mode;
                this.reviewWordIds = null;
                document.querySelectorAll(".theme-card").forEach(card => card.classList.toggle("active", card.dataset.theme === saved.theme));
                document.querySelectorAll(".diff-badge").forEach(card => card.classList.toggle("active", card.dataset.diff === saved.difficulty));
                document.querySelectorAll(".mode-btn").forEach(card => card.classList.toggle("active", card.dataset.mode === saved.mode));
                this.startGame();
            });
        } catch (e) {}
    }

    startGame() {
        this.firstTryCorrectRounds = 0;
        if (["vs_bot", "split_screen"].includes(this.currentMode) && !this.reviewWordIds) {
            try { localStorage.setItem("tienganh1v1_last_match", JSON.stringify({ theme: this.currentThemeKey, difficulty: this.botDifficulty, mode: this.currentMode })); } catch (e) {}
        }
        this.clearRoundTimers();
        this.sessionId++;
        this.canAnswer = false;
        // Mỗi ván mới bắt đầu tính thời lượng từ đây
        try { if (window.MiniGameBridge && MiniGameBridge.startRound) MiniGameBridge.startRound(); } catch (e) {}
        this.applyPlayerNames();
        this.currentRound = 0;
        this.p1Score = 0;
        this.p2Score = 0;
        this.p1Streak = 0;
        this.p2Streak = 0;
        this.usedWordIds.clear();
        if (!this.reviewWordIds) this.roundCount = 10;
        else this.roundCount = Math.max(10, this.reviewWordIds.length);

        // Cấu hình giao diện tùy theo chế độ
        if (this.currentMode === "vs_bot") {
            const botInfo = this.bot.getInfo();
            this.p2NameEl.textContent = botInfo.name;
            this.p2AvatarEl.textContent = botInfo.avatar;
            this.singleArena.classList.remove("hidden");
            this.audioPromptBox.classList.remove("hidden");
            this.arenaHeader.classList.remove("hidden");
            this.timerContainer.classList.remove("hidden");
            this.splitArena.classList.add("hidden");
        } else if (this.currentMode === "split_screen") {
            this.singleArena.classList.add("hidden");
            this.audioPromptBox.classList.add("hidden");
            this.arenaHeader.classList.add("hidden");
            this.timerContainer.classList.add("hidden");
            this.splitArena.classList.remove("hidden");
        }

        if (this.currentMode === "listening") {
            this.singleArena.classList.add("hidden");
            this.audioPromptBox.classList.add("hidden");
            this.arenaHeader.classList.add("hidden");
            this.timerContainer.classList.add("hidden");
            this.splitArena.classList.add("hidden");
            this.listeningArena.classList.remove("hidden");
            const pool = this.listeningTopicKey === "all"
                ? Object.values(VOCABULARY_THEMES).flatMap(theme => theme.items.map(item => ({ item, theme: theme.id })))
                : (VOCABULARY_THEMES[this.listeningTopicKey] || VOCABULARY_THEMES.animals).items.map(item => ({ item, theme: this.listeningTopicKey }));
            this.listeningItems = pool.sort(() => Math.random() - 0.5).slice(0, 10);
            this.listeningIndex = 0;
            this.listeningCorrect = 0;
            this.listeningWrongIds = new Set();
            this.roundCount = this.listeningItems.length;
            document.getElementById("p1-name").textContent = "";
            this.showScreen("game");
            this.nextListeningQuestion();
            return;
        }
        this.listeningArena.classList.add("hidden");
        this.updateScoreUI();
        this.showScreen("game");
        this.nextRound();
    }

    nextRound() {
        // Không chạy khi đang ở menu / ngoài màn chơi
        if (this.screenGame.classList.contains("hidden")) return;
        if (this.currentMode === "listening") return;
        if (this.currentRound >= this.roundCount) {
            this.finishGame();
            return;
        }

        this.currentRound++;
        const roundText = `${this.currentRound}/${this.roundCount}`;
        this.roundIndicator.textContent = roundText;
        if (this.splitRoundBadge) this.splitRoundBadge.textContent = roundText;

        this.canAnswer = false;
        this.lockedWrong = { 1: new Set(), 2: new Set() };

        const theme = VOCABULARY_THEMES[this.currentThemeKey];
        const allItems = [...theme.items];

        // Lọc các từ chưa dùng trong ván
        let candidateItems = allItems.filter(item => !this.usedWordIds.has(item.id));
        if (candidateItems.length === 0) {
            this.usedWordIds.clear();
            candidateItems = allItems;
        }

        // Chọn 1 từ đích (6D.6: ưu tiên từ từng trả lời sai khi chơi với Bot)
        const reviewItems = this.reviewWordIds && this.currentMode === "vs_bot"
            ? allItems.filter((item) => this.reviewWordIds.includes(String(item.id))) : null;
        const forcedReview = reviewItems && reviewItems.length ? reviewItems[(this.currentRound - 1) % reviewItems.length] : null;
        const reviewPick = forcedReview || ((this.currentMode === "vs_bot" && window.WordReview) ? window.WordReview.pick(this.currentThemeKey, candidateItems) : null);
        const target = reviewPick || candidateItems[Math.floor(Math.random() * candidateItems.length)];
        this.isReviewRound = Boolean(reviewPick);
        this.usedWordIds.add(target.id);
        this.targetItem = target;
        if (this.isReviewRound) {
            const t = `${this.currentRound}/${this.roundCount} · 🔁 Ôn lại`;
            this.roundIndicator.textContent = t;
        }

        // Chọn 3 đáp án nhiễu (Tổng cộng 4 thẻ)
        const choicePool = reviewItems && reviewItems.length >= 4 ? reviewItems : allItems;
        const distractors = choicePool.filter(item => item.id !== target.id)
            .sort(() => 0.5 - Math.random())
            .slice(0, 3);

        this.currentOptions = [target, ...distractors].sort(() => 0.5 - Math.random());

        // Hiển thị gợi ý từ & nút loa
        this.promptWordHint.textContent = target.word;
        if (this.splitWordHint) this.splitWordHint.textContent = target.word;

        this.promptSpeakerBtn.classList.add("pulse");
        if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.add("pulse");

        // Render các thẻ lên bàn chơi
        this.renderCards();

        // Phát âm thanh
        window.audioMgr.speakWord(target.word, () => {
            this.promptSpeakerBtn.classList.remove("pulse");
            if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.remove("pulse");
        });

        // Bật quyền trả lời & Bắt đầu đếm ngược
        this.canAnswer = true;
        this.startTimer();

        // Nếu chơi với Bot, lên lịch cho Bot
        if (this.currentMode === "vs_bot") {
            const sid = this.sessionId;
            this.bot.scheduleMove(this.targetItem.id, this.currentOptions, (botResult) => {
                if (sid === this.sessionId && this.canAnswer) {
                    this.handleChoice(2, botResult.chosenId, null);
                }
            });
        }
    }

    startTimer() {
        clearInterval(this.roundTimer);
        this.timeLeft = this.maxRoundTime;
        this.timerBar.style.transform = "scaleX(1)";
        this.timerBar.classList.remove("urgent");
        if (this.splitTimerBar) {
            this.splitTimerBar.style.transform = "scaleX(1)";
            this.splitTimerBar.classList.remove("urgent");
        }

        const intervalMs = 100;
        const decrement = intervalMs / 1000;

        this.roundTimer = setInterval(() => {
            this.timeLeft -= decrement;
            const pct = Math.max(0, (this.timeLeft / this.maxRoundTime) * 100);
            this.timerBar.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
            if (this.splitTimerBar) this.splitTimerBar.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;

            if (this.timeLeft <= 2) {
                this.timerBar.classList.add("urgent");
                if (this.splitTimerBar) this.splitTimerBar.classList.add("urgent");
            }

            if (this.timeLeft <= 0) {
                clearInterval(this.roundTimer);
                this.handleTimeout();
            }
        }, intervalMs);
    }

    renderCards() {
        if (this.currentMode === "vs_bot") {
            this.cardsGridP1.innerHTML = "";
            this.currentOptions.forEach(opt => {
                const card = this.createCardElement(opt, 1);
                this.cardsGridP1.appendChild(card);
            });
        } else if (this.currentMode === "split_screen") {
            this.splitGridP1.innerHTML = "";
            this.splitGridP2.innerHTML = "";

            this.currentOptions.forEach(opt => {
                this.splitGridP1.appendChild(this.createCardElement(opt, 1));
                this.splitGridP2.appendChild(this.createCardElement(opt, 2));
            });
        }
    }

    createCardElement(item, playerId) {
        const card = document.createElement("div");
        card.className = "game-card";
        card.dataset.id = item.id;
        card.setAttribute("role", "button");
        card.tabIndex = 0;
        card.setAttribute("aria-label", `Chọn hình ${item.vi}, tiếng Anh là ${item.word}`);

        const visualHtml = (typeof getCardVisualHtml === "function") 
            ? getCardVisualHtml(item) 
            : item.emoji;

        card.innerHTML = `
            <div class="card-emoji">${visualHtml}</div>
            <div class="card-word">${item.word}</div>
            <div class="card-vi">${item.vi}</div>
        `;

        card.addEventListener("click", () => {
            if (!this.canAnswer) return;
            if (this.lockedWrong[playerId].has(item.id)) return; // thẻ đã chọn sai: khóa
            this.handleChoice(playerId, item.id, card);
        });
        card.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                card.click();
            }
        });

        return card;
    }

    handleChoice(playerId, chosenId, cardElement) {
        if (!this.canAnswer) return;
        if (this.lockedWrong[playerId] && this.lockedWrong[playerId].has(chosenId)) return;

        const isCorrect = chosenId === this.targetItem.id;

        if (isCorrect) {
            // Chỉ dừng đồng hồ / hủy Bot khi có người chọn ĐÚNG
            clearInterval(this.roundTimer);
            this.roundTimer = null;
            this.bot.cancel();
            this.canAnswer = false;
            window.audioMgr.playCorrect();
            if (playerId === 1 && !this.lockedWrong[1].size) this.firstTryCorrectRounds++;
            if (playerId === 1 && window.WordReview) window.WordReview.hit(this.currentThemeKey, this.targetItem.id);

            // Tính điểm thưởng theo thời gian phản xạ
            const speedBonus = Math.round(this.timeLeft * 10);
            const gainedScore = 100 + speedBonus;

            if (playerId === 1) {
                this.p1Score += gainedScore;
                this.p1Streak++;
                if (this.p1Streak === 3 && typeof Sfx !== "undefined" && Sfx.combo) Sfx.combo(3);
                this.showFloatingScore(cardElement || this.cardsGridP1, `+${gainedScore} ⭐`);
                if (cardElement) {
                    cardElement.classList.add("correct-highlight", "juice-correct");
                    if (typeof FX !== "undefined" && FX.pop) FX.pop(cardElement);
                }
            } else {
                this.p2Score += gainedScore;
                this.p2Streak++;
                if (this.p2Streak === 3 && typeof Sfx !== "undefined" && Sfx.combo) Sfx.combo(3);
                this.showFloatingScore(cardElement || this.p2ScoreEl, `+${gainedScore} ⭐`);
                if (cardElement) {
                    cardElement.classList.add("correct-highlight", "juice-correct");
                    if (typeof FX !== "undefined" && FX.pop) FX.pop(cardElement);
                }
            }

            this.updateScoreUI();
            this.showRoundResult(playerId, true, "", gainedScore);

            this.scheduleNextRound(1400);

        } else {
            // Chọn sai
            window.audioMgr.playWrong();
            if (playerId === 1 && window.WordReview && !this.lockedWrong[1].size) window.WordReview.miss(this.currentThemeKey, this.targetItem.id);
            // Khóa thẻ sai (Bot chỉ đi một lần mỗi vòng nên tự bị khóa)
            this.lockedWrong[playerId].add(chosenId);
            if (cardElement) {
                cardElement.classList.add("wrong-shake");
                cardElement.classList.remove("juice-wrong");
                void cardElement.offsetWidth;
                cardElement.classList.add("juice-wrong");
                if (typeof FX !== "undefined" && FX.shake) FX.shake(cardElement);
                cardElement.style.opacity = "0.45";
                cardElement.style.pointerEvents = "none";
                setTimeout(() => cardElement.classList.remove("wrong-shake"), 500);
            }

            if (playerId === 1) {
                this.p1Score = Math.max(0, this.p1Score - 20);
                this.p1Streak = 0;
            } else {
                this.p2Score = Math.max(0, this.p2Score - 20);
                this.p2Streak = 0;
            }
            this.updateScoreUI();
        }
    }

    handleTimeout() {
        this.canAnswer = false;
        this.bot.cancel();
        window.audioMgr.playWrong();
        if (window.WordReview && this.targetItem) window.WordReview.miss(this.currentThemeKey, this.targetItem.id);
        this.showRoundResult(0, false, "Hết giờ mất rồi!");

        this.scheduleNextRound(1500);
    }

    showRoundResult(winnerId, isSuccess, customMsg = "", gained = 100) {
        const toast = document.getElementById("round-toast");
        if (!toast) return;

        const splitToast = this.currentMode === "split_screen";

        if (isSuccess) {
            const winnerName = winnerId === 1 ? this.p1Name : (this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName);
            toast.textContent = `🎉 ${winnerName} đã chọn chính xác! (+${gained}đ)`;
            toast.className = "round-toast success";
        } else {
            toast.textContent = `⏰ ${customMsg || "Chưa ai chọn đúng!"} Đáp án là: ${this.targetItem.word}`;
            toast.className = "round-toast warning";
        }

        toast.classList.toggle("split-toast", splitToast);
        (splitToast ? document.querySelector(".split-center-hub") : this.screenGame)?.appendChild(toast);

        toast.classList.remove("hidden");
        if (this.toastTimer) clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => {
            this.toastTimer = null;
            toast.classList.add("hidden");
            toast.classList.remove("split-toast");
            this.screenGame?.appendChild(toast);
        }, 1200);
    }

    showFloatingScore(anchorEl, text) {
        if (!anchorEl) return;
        const floater = document.createElement("div");
        floater.className = "floating-score juice-float";
        floater.textContent = text;
        const rect = anchorEl.getBoundingClientRect();
        floater.style.left = `${rect.left + rect.width / 2}px`;
        floater.style.top = `${rect.top}px`;
        document.body.appendChild(floater);

        setTimeout(() => {
            if (floater.parentNode) floater.parentNode.removeChild(floater);
        }, 800);
    }

    updateScoreUI() {
        this.p1ScoreEl.textContent = this.p1Score;
        this.p2ScoreEl.textContent = this.p2Score;
        if (this.splitP1Score) this.splitP1Score.textContent = `${this.p1Score} ⭐`;
        if (this.splitP2Score) this.splitP2Score.textContent = `${this.p2Score} ⭐`;
    }

    nextListeningQuestion() {
        if (this.listeningIndex >= this.listeningItems.length) { this.finishListening(); return; }
        const entry = this.listeningItems[this.listeningIndex];
        this.targetItem = entry.item;
        document.getElementById("listening-progress").textContent = `${this.listeningIndex + 1}/10`;
        const hasSpeech = "speechSynthesis" in window && !!window.speechSynthesis;
        document.getElementById("listening-word").textContent = hasSpeech ? "" : entry.item.word;
        document.getElementById("listening-word").classList.toggle("hidden", hasSpeech);
        document.getElementById("listening-note").classList.toggle("hidden", hasSpeech);
        if (this.listeningVariant === "scramble") { this.renderScrambleQuestion(entry); window.audioMgr.speakWord(entry.item.word); return; }
        document.getElementById("listening-scramble")?.classList.add("hidden");
        if (this.listeningVariant === "type") { this.renderTypingQuestion(entry); window.audioMgr.speakWord(entry.item.word); return; }
        document.getElementById("listening-type")?.classList.add("hidden");
        this.listeningOptions.classList.remove("hidden");
        const sameTopic = this.listeningTopicKey === "all"
            ? VOCABULARY_THEMES[entry.theme].items
            : VOCABULARY_THEMES[this.listeningTopicKey].items;
        const distractors = sameTopic.filter(item => item.id !== entry.item.id).sort(() => Math.random() - 0.5).slice(0, 3);
        const options = [entry.item, ...distractors].sort(() => Math.random() - 0.5);
        this.listeningOptions.replaceChildren();
        options.forEach(item => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "game-card listening-option";
            button.innerHTML = `<span class="card-emoji">${item.emoji || ""}</span><span class="card-word">${item.vi}</span>`;
            button.addEventListener("click", () => {
                if (this.currentMode !== "listening" || this.screenGame.classList.contains("hidden")) return;
                this.listeningOptions.querySelectorAll("button").forEach(option => { option.disabled = true; });
                if (item.id === entry.item.id) this.listeningCorrect++;
                else {
                    this.listeningWrongIds.add(`${entry.theme}:${entry.item.id}`);
                    if (window.WordReview) window.WordReview.miss(entry.theme, entry.item.id);
                }
                this.listeningIndex++;
                this.nextTimer = setTimeout(() => { this.nextTimer = null; this.nextListeningQuestion(); }, 450);
            });
            this.listeningOptions.appendChild(button);
        });
        window.audioMgr.speakWord(entry.item.word);
    }

    /** Nghe và gõ: hiện nghĩa tiếng Việt + số chữ cái, người chơi gõ từ tiếng Anh */
    renderTypingQuestion(entry) {
        const form = document.getElementById("listening-type");
        const input = document.getElementById("listening-input");
        const feedback = document.getElementById("listening-type-feedback");
        this.listeningOptions.classList.add("hidden");
        form.classList.remove("hidden");
        document.getElementById("listening-type-hint").textContent = `${entry.item.emoji || ""} ${entry.item.vi}`;
        const word = entry.item.word;
        document.getElementById("listening-type-mask").textContent = word.split("").map((ch, i) => ch === " " ? "  " : (i === 0 ? ch.toUpperCase() : "_")).join(" ");
        feedback.textContent = "";
        feedback.className = "listening-type-feedback";
        input.value = "";
        input.disabled = false;
        document.getElementById("listening-submit").disabled = false;
        this.typingLocked = false;
        if (!form.dataset.bound) {
            form.dataset.bound = "1";
            form.addEventListener("submit", (e) => { e.preventDefault(); this.submitTypedWord(); });
        }
        setTimeout(() => { try { if (this.currentMode === "listening") input.focus({ preventScroll: true }); } catch (err) {} }, 50);
    }

    submitTypedWord() {
        if (this.currentMode !== "listening" || this.listeningVariant !== "type" || this.typingLocked) return;
        const entry = this.listeningItems[this.listeningIndex];
        if (!entry) return;
        const input = document.getElementById("listening-input");
        const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
        const typed = norm(input.value);
        if (!typed) return;
        this.typingLocked = true;
        input.disabled = true;
        document.getElementById("listening-submit").disabled = true;
        const feedback = document.getElementById("listening-type-feedback");
        const ok = typed === norm(entry.item.word);
        if (ok) {
            this.listeningCorrect++;
            feedback.textContent = "✅ Chính xác! " + entry.item.word;
            feedback.className = "listening-type-feedback ok";
            if (window.audioMgr.playCorrect) window.audioMgr.playCorrect();
        } else {
            this.listeningWrongIds.add(`${entry.theme}:${entry.item.id}`);
            if (window.WordReview) window.WordReview.miss(entry.theme, entry.item.id);
            feedback.textContent = "❌ Đáp án đúng: " + entry.item.word;
            feedback.className = "listening-type-feedback bad";
            if (window.audioMgr.playWrong) window.audioMgr.playWrong();
        }
        this.listeningIndex++;
        this.nextTimer = setTimeout(() => { this.nextTimer = null; this.nextListeningQuestion(); }, ok ? 900 : 1800);
    }

    /** Xếp chữ: các chữ cái bị xáo, bấm lần lượt để ghép thành từ tiếng Anh */
    renderScrambleQuestion(entry) {
        const panel = document.getElementById("listening-scramble");
        this.listeningOptions.classList.add("hidden");
        document.getElementById("listening-type")?.classList.add("hidden");
        panel.classList.remove("hidden");
        document.getElementById("scr-hint").textContent = `${entry.item.emoji || ""} ${entry.item.vi}`;
        const letters = entry.item.word.toLowerCase().replace(/[^a-z0-9]/g, "").split("");
        let tiles = letters.slice();
        for (let tries = 0; tries < 8 && tiles.length > 1; tries++) {
            tiles.sort(() => Math.random() - 0.5);
            if (tiles.join("") !== letters.join("")) break;
        }
        this.scramble = { target: letters.join(""), tiles, chosen: [], locked: false };
        const fb = document.getElementById("scr-feedback");
        fb.textContent = "";
        fb.className = "listening-type-feedback";
        this.renderScrambleState();
        if (!panel.dataset.bound) {
            panel.dataset.bound = "1";
            document.getElementById("scr-undo").addEventListener("click", () => {
                const sc = this.scramble;
                if (!sc || sc.locked || !sc.chosen.length) return;
                sc.chosen.pop();
                this.renderScrambleState();
            });
        }
    }

    renderScrambleState() {
        const sc = this.scramble;
        const slots = document.getElementById("scr-slots");
        const tilesEl = document.getElementById("scr-tiles");
        slots.replaceChildren();
        for (let i = 0; i < sc.target.length; i++) {
            const slot = document.createElement("span");
            slot.className = "scr-slot" + (sc.chosen[i] !== undefined ? " filled" : "");
            slot.textContent = sc.chosen[i] !== undefined ? sc.tiles[sc.chosen[i]].toUpperCase() : "";
            slots.appendChild(slot);
        }
        tilesEl.replaceChildren();
        sc.tiles.forEach((ch, idx) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "scr-tile";
            b.textContent = ch.toUpperCase();
            b.disabled = sc.locked || sc.chosen.includes(idx);
            b.addEventListener("click", () => this.pickScrambleTile(idx));
            tilesEl.appendChild(b);
        });
        document.getElementById("scr-undo").disabled = sc.locked || !sc.chosen.length;
    }

    pickScrambleTile(idx) {
        const sc = this.scramble;
        if (this.currentMode !== "listening" || this.listeningVariant !== "scramble" || !sc || sc.locked || sc.chosen.includes(idx)) return;
        sc.chosen.push(idx);
        this.renderScrambleState();
        if (sc.chosen.length < sc.target.length) return;
        sc.locked = true;
        const entry = this.listeningItems[this.listeningIndex];
        const typed = sc.chosen.map(i => sc.tiles[i]).join("");
        const ok = typed === sc.target;
        const fb = document.getElementById("scr-feedback");
        if (ok) {
            this.listeningCorrect++;
            fb.textContent = "✅ Chính xác! " + entry.item.word;
            fb.className = "listening-type-feedback ok";
            if (window.audioMgr.playCorrect) window.audioMgr.playCorrect();
        } else {
            this.listeningWrongIds.add(`${entry.theme}:${entry.item.id}`);
            if (window.WordReview) window.WordReview.miss(entry.theme, entry.item.id);
            fb.textContent = "❌ Đáp án đúng: " + entry.item.word;
            fb.className = "listening-type-feedback bad";
            if (window.audioMgr.playWrong) window.audioMgr.playWrong();
        }
        this.renderScrambleState();
        this.listeningIndex++;
        this.nextTimer = setTimeout(() => { this.nextTimer = null; this.nextListeningQuestion(); }, ok ? 900 : 1800);
    }

    finishListening() {
        if (this.screenGame.classList.contains("hidden")) return;
        this.clearRoundTimers();
        const total = this.listeningItems.length || 10;
        const accuracy = Math.round(this.listeningCorrect * 100 / total);
        const stars = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;
        this.updateReviewButton();
        this.showScreen("gameover");
        this.screenGameOver.classList.add("hidden");
        ResultScreen.show({
            title: this.listeningVariant === "type" ? "Nghe và gõ từ" : this.listeningVariant === "scramble" ? "Xếp chữ" : "Nghe và chọn nghĩa",
            isWin: accuracy >= 70,
            score: this.listeningCorrect,
            scoreLabel: "đúng / " + total,
            stars,
            stats: [
                { label: "Độ chính xác", value: accuracy + "%" },
                { label: "Từ cần ôn", value: this.listeningWrongIds.size }
            ],
            onReplay: () => this.startGame(),
            onLobby: () => this.goToMenu(),
            replayLabel: "Luyện lại"
        });
    }

    repeatWord() {
        if (this.currentMode === "listening" && this.targetItem) {
            window.audioMgr.playClick();
            window.audioMgr.speakWord(this.targetItem.word);
            return;
        }
        if (this.targetItem) {
            window.audioMgr.playClick();
            this.promptSpeakerBtn.classList.add("pulse");
            if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.add("pulse");

            window.audioMgr.speakWord(this.targetItem.word, () => {
                this.promptSpeakerBtn.classList.remove("pulse");
                if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.remove("pulse");
            });
        }
    }

    finishGame() {
        const wasReviewMatch = Boolean(this.reviewWordIds);
        this.updateReviewButton();
        this.reviewWordIds = null;
        // Không kết thúc từ menu / khi ván đã kết thúc
        if (this.screenGame.classList.contains("hidden")) return;
        this.clearRoundTimers();
        this.sessionId++;
        this.canAnswer = false;
        try {
            // Chỉ tính điểm khi đấu với Bot (2 người chung máy không tính), mỗi ván gửi đúng 1 lần.
            // Điểm gửi = điểm người chơi * hệ số độ khó, TRẦN: 10 vòng x (100 + bonus tối đa 60) = 1600 (hard);
            // easy x0.5 -> 800, medium x0.75 -> 1200. Hòa/thua isWin=false.
            if (window.MiniGameBridge && this.currentMode === "vs_bot") {
                const mult = { easy: 0.5, medium: 0.75, hard: 1 }[this.botDifficulty] || 0.75;
                const cap = Math.round(this.roundCount * (100 + Math.round(this.maxRoundTime * 10)) * mult);
                const score = Math.max(0, Math.min(cap, Math.round(this.p1Score * mult)));
                MiniGameBridge.submitScore({
                    mode: this.currentMode, score: score, isWin: this.p1Score > this.p2Score,
                    meta: { diff: this.botDifficulty, usedUndo: false, usedHint: false }
                });
                if (this.botDifficulty === "hard" && this.p1Score > this.p2Score) {
                    MiniGameBridge.unlockAchievement({ achievementKey: "eng_bot_hard", value: 1 });
                }
                if (!wasReviewMatch && this.firstTryCorrectRounds === this.roundCount) {
                    MiniGameBridge.unlockAchievement({ achievementKey: "eng_perfect", value: 1 });
                }
            }
        } catch (e) {}
        const hasResultScreen = typeof ResultScreen !== "undefined" && ResultScreen.show;
        if (!hasResultScreen) window.audioMgr.playVictory();
        this.showScreen("gameover");

        const winnerTitle = document.getElementById("gameover-title");
        const winnerBanner = document.getElementById("gameover-banner");
        const finalP1 = document.getElementById("final-p1-score");
        const finalP2 = document.getElementById("final-p2-score");
        const starContainer = document.getElementById("gameover-stars");

        finalP1.textContent = this.p1Score;
        finalP2.textContent = this.p2Score;

        if (this.p1Score > this.p2Score) {
            winnerTitle.textContent = `🏆 CHÚC MỪNG ${this.p1Name.toUpperCase()} CHIẾN THẮNG!`;
            winnerBanner.textContent = "Bạn nghe tiếng Anh thật siêu phàm! 🌟";
            starContainer.innerHTML = "⭐⭐⭐";
        } else if (this.p1Score === this.p2Score) {
            winnerTitle.textContent = "🤝 TRẬN ĐẤU BẤT PHÂN THẮNG BẠI!";
            winnerBanner.textContent = "Cả hai bạn đều trả lời rất xuất sắc!";
            starContainer.innerHTML = "⭐⭐";
        } else {
            const oppName = this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName;
            winnerTitle.textContent = `💪 ${oppName.toUpperCase()} ĐÃ CHIẾN THẮNG!`;
            winnerBanner.textContent = "Đừng buồn nhé, hãy bấm chơi lại để phục thù nào!";
            starContainer.innerHTML = "⭐";
        }

        // Khi dùng màn chung, âm thanh và hiệu ứng do ResultScreen đảm nhiệm.
        if (!hasResultScreen && typeof FX !== "undefined" && FX.preset) FX.preset("win");

        if (hasResultScreen) {
            const won = this.p1Score > this.p2Score;
            const tied = this.p1Score === this.p2Score;
            const mult = { easy: 0.5, medium: 0.75, hard: 1 }[this.botDifficulty] || 0.75;
            const score = this.currentMode === "vs_bot"
                ? Math.max(0, Math.min(Math.round(this.roundCount * (100 + Math.round(this.maxRoundTime * 10)) * mult), Math.round(this.p1Score * mult)))
                : this.p1Score;
            const bestKey = `eng_best_${this.currentMode}_${this.botDifficulty}`;
            let previousBest = 0;
            try { previousBest = Number(localStorage.getItem(bestKey)) || 0; } catch (_) {}
            try { localStorage.setItem(bestKey, String(Math.max(previousBest, score))); } catch (_) {}
            this.screenGameOver.classList.add("hidden");
            ResultScreen.show({
                title: won ? `🏆 CHÚC MỪNG ${this.p1Name.toUpperCase()} CHIẾN THẮNG!` : tied ? "🤝 TRẬN ĐẤU BẤT PHÂN THẮNG BẠI!" : `💪 ${this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName} ĐÃ CHIẾN THẮNG!`,
                isWin: won,
                score,
                scoreLabel: "điểm",
                stars: won ? 3 : tied ? 2 : 1,
                best: previousBest,
                stats: [
                    { label: this.p1Name || "Người chơi 1", value: this.p1Score },
                    { label: this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName, value: this.p2Score },
                    { label: "Số vòng", value: `${this.currentRound}/${this.roundCount}` }
                ],
                onReplay: () => {
                    window.audioMgr.playClick();
                    window.adsMgr.showInterstitial(() => this.startGame());
                },
                onLobby: () => this.goToMenu(),
                replayLabel: "Chơi Ván Mới"
            });
        }
    }

    spawnConfetti() {
        if (typeof FX !== "undefined" && FX.preset) FX.preset("win");
    }


    showScreen(screenId) {
        document.querySelectorAll(".game-screen").forEach(s => s.classList.add("hidden"));
        if (screenId === "menu") this.screenMenu.classList.remove("hidden");
        if (screenId === "game") this.screenGame.classList.remove("hidden");
        if (screenId === "gameover") this.screenGameOver.classList.remove("hidden");
        if (screenId === "flashcard") this.screenFlashcard.classList.remove("hidden");
    }

    goToMenu() {
        this.clearRoundTimers();
        this.sessionId++;
        this.canAnswer = false;
        this.showScreen("menu");
        this.updateReviewButton();
    }

    /**
     * Từ điển nhí (flashcard) hỗ trợ luyện phát âm
     */
    renderFlashcardSection() {
        const grid = document.getElementById("flashcard-grid");
        if (!grid) return;
        grid.innerHTML = "";

        const theme = VOCABULARY_THEMES[this.currentThemeKey];
        theme.items.forEach(item => {
            const card = document.createElement("div");
            card.className = "flashcard-item";

            const visualHtml = (typeof getCardVisualHtml === "function") 
                ? getCardVisualHtml(item) 
                : item.emoji;

            card.innerHTML = `
                <div class="fc-emoji">${visualHtml}</div>
                <div class="fc-word">${item.word}</div>
                <div class="fc-phonetic">${item.phonetic}</div>
                <div class="fc-vi">${item.vi}</div>
                <button class="fc-speak-btn" title="Nghe phát âm">🔊 Nghe</button>
            `;
            card.querySelector(".fc-speak-btn").addEventListener("click", () => {
                window.audioMgr.speakWord(item.word);
            });
            grid.appendChild(card);
        });
    }
}

// Khởi tạo game khi tài liệu đã tải xong (Hỗ trợ cả iframe srcdoc & trang độc lập)
function _initEnglishGame() {
    if (window._englishGameLoaded) return;
    window._englishGameLoaded = true;
    window.gameApp = new EnglishKidsGame();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", _initEnglishGame);
} else {
    _initEnglishGame();
}
