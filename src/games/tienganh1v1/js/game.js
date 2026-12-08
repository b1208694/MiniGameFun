/**
 * game.js - Bộ điều khiển chính của English Arena 3D
 */

class EnglishKidsGame {
    constructor() {
        this.p1Name = "Bạn";
        this.p2PlayerName = "Người chơi 2";
        this.currentMode = "vs_bot"; // "vs_bot" | "split_screen" | "listening" | "flashcard"
        this.botVariant = "classic";  // "classic" (mặc định: Nghe - Chọn hình) | "mix" (Hỗn hợp 3 pha)
        this.currentThemeKey = "animals";
        this.diffSetting = "auto";    // lựa chọn của người chơi: "auto" | "easy" | "medium" | "hard"
        this.botDifficulty = "medium"; // mức bot đang dùng (đã quy đổi nếu chọn Tự động)
        this.bot = new AIBot("medium");
        this.resolveDifficulty();

        this.roundCount = 10;
        this.currentRound = 0;
        this.p1Score = 0;
        this.p2Score = 0;
        this.p1Streak = 0;
        this.p2Streak = 0;
        this.maxP1Streak = 0;

        this.targetItem = null;
        this.currentOptions = [];
        this.canAnswer = false;
        this.roundTimer = null;
        this.timeLeft = 6;
        this.maxRoundTime = 6;

        this.isSplitRotated = true;
        this.nextTimer = null;
        this.toastTimer = null;
        this.sessionId = 0;
        this.lockedWrong = { 1: new Set(), 2: new Set() };
        this.usedWordIds = new Set();
        this.reviewWordIds = null;

        // Power-ups (chế độ 1 người)
        this.pu5050Left = 1;
        this.puHintLeft = 1;
        this.usedAnyHint = false;

        // Mix scramble state
        this.mixScrLetters = [];
        this.mixScrPicked = [];

        // Skill Lab (listening / typing / scramble)
        this.listeningIndex = 0;
        this.listeningCorrect = 0;
        this.listeningItems = [];
        this.listeningWrongIds = new Set();
        this.listeningTopicKey = "animals";
        this.listeningVariant = "choose";

        this.initDOM();
        this.bindEvents();
        this.renderThemeSelector();
        this.renderFlashcardTabs();
        this.renderFlashcardSection();
        this.bindContinueSaved();
        this.updateLobbyBanner();
        this.updateReviewButton();
    }

    initDOM() {
        this.screenMenu = document.getElementById("screen-menu");
        this.screenGame = document.getElementById("screen-game");
        this.screenGameOver = document.getElementById("screen-gameover");
        this.screenFlashcard = document.getElementById("screen-flashcard");

        this.promptSpeakerBtn = document.getElementById("prompt-speaker-btn");
        this.btnSlowAudio = document.getElementById("btn-slow-audio");
        this.promptWordHint = document.getElementById("prompt-word-hint");
        this.promptPhonetic = document.getElementById("prompt-phonetic");
        this.timerBar = document.getElementById("timer-bar");
        this.roundIndicator = document.getElementById("round-indicator");
        this.feverBadge = document.getElementById("fever-badge");

        this.p1ScoreEl = document.getElementById("p1-score");
        this.p2ScoreEl = document.getElementById("p2-score");
        this.p2NameEl = document.getElementById("p2-name");
        this.p2AvatarEl = document.getElementById("p2-avatar");

        this.cardsGridP1 = document.getElementById("cards-grid-p1");
        this.singleArena = document.getElementById("single-arena");
        this.mixScrambleBox = document.getElementById("mix-scramble-box");
        this.audioPromptBox = document.querySelector(".audio-prompt-box");
        this.arenaHeader = document.querySelector(".arena-header");
        this.timerContainer = document.querySelector(".timer-container");
        this.powerupsBar = document.getElementById("powerups-bar");
        this.btnPu5050 = document.getElementById("btn-powerup-5050");
        this.btnPuHint = document.getElementById("btn-powerup-hint");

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

        this.btnSound = document.getElementById("btn-sound");
        this.btnHome = document.getElementById("btn-home");
        this.btnPortalBack = document.getElementById("btn-portal-back");
        this.reviewButton = document.getElementById("btn-review-words");
        this.reviewModal = document.getElementById("review-words-modal");
        this.p2SetupModal = document.getElementById("p2-setup-modal");
        this.skillLabModal = document.getElementById("skill-lab-modal");

        this.updateSoundButtonUI();
    }

    bindEvents() {
        this.btnSound.addEventListener("click", () => {
            window.audioMgr.toggleMute();
            this.updateSoundButtonUI();
        });

        const goHome = () => {
            window.audioMgr.playClick();
            this.goToMenu();
        };
        this.btnHome.addEventListener("click", goHome);
        document.getElementById("btn-arena-pause")?.addEventListener("click", goHome);
        document.getElementById("btn-split-pause")?.addEventListener("click", goHome);
        document.getElementById("btn-menu-back")?.addEventListener("click", goHome);
        document.getElementById("btn-flashcard-back")?.addEventListener("click", goHome);

        if (this.btnPortalBack) {
            this.btnPortalBack.addEventListener("click", () => {
                window.audioMgr.playClick();
                if (window.MiniGameBridge && window.MiniGameBridge.backToPortal) {
                    window.MiniGameBridge.backToPortal();
                } else {
                    try { window.parent.postMessage({ type: "PORTAL_BACK" }, window.location.origin); } catch (e) {}
                }
            });
        }

        // Độ khó Bot
        document.querySelectorAll(".diff-badge").forEach(btn => {
            btn.addEventListener("click", () => {
                window.audioMgr.playClick();
                document.querySelectorAll(".diff-badge").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                this.diffSetting = btn.dataset.diff;
                this.resolveDifficulty();
                this.updateLobbyBanner();
            });
        });

        // Kiểu đấu Bot: Classic (mặc định) vs Mix
        document.querySelectorAll(".variant-pill").forEach(btn => {
            btn.addEventListener("click", () => {
                window.audioMgr.playClick();
                document.querySelectorAll(".variant-pill").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                this.botVariant = btn.dataset.variant || "classic";
            });
        });

        // CTA chính: Đấu Bot
        document.getElementById("btn-play-bot")?.addEventListener("click", () => {
            window.audioMgr.playClick();
            this.currentMode = "vs_bot";
            this.reviewWordIds = null;
            this.startGame();
        });

        // CTA thứ 2: Đấu 2 Người -> Mở modal nhập tên nhanh
        document.getElementById("btn-play-split")?.addEventListener("click", () => {
            window.audioMgr.playClick();
            const inp = document.getElementById("modal-p2-name");
            if (inp) inp.value = this.p2PlayerName === "Người chơi 2" ? "" : this.p2PlayerName;
            this.p2SetupModal.classList.remove("hidden");
        });
        document.getElementById("btn-p2-cancel")?.addEventListener("click", () => this.p2SetupModal.classList.add("hidden"));
        document.getElementById("btn-p2-start")?.addEventListener("click", () => {
            window.audioMgr.playClick();
            const inp = document.getElementById("modal-p2-name");
            const i2 = document.getElementById("input-name2");
            const val = inp ? inp.value.trim() : "";
            this.p2PlayerName = val || "Người chơi 2";
            if (i2) i2.value = this.p2PlayerName;
            this.p2SetupModal.classList.add("hidden");
            this.currentMode = "split_screen";
            this.reviewWordIds = null;
            this.startGame();
        });

        // Dock đáy: Skill Lab, Flashcard, Ôn từ
        document.getElementById("btn-open-skill-lab")?.addEventListener("click", () => {
            window.audioMgr.playClick();
            const theme = VOCABULARY_THEMES[this.currentThemeKey];
            const el = document.getElementById("skill-lab-theme-name");
            if (el && theme) el.textContent = theme.name;
            this.skillLabModal.classList.remove("hidden");
        });
        document.getElementById("btn-skill-lab-close")?.addEventListener("click", () => this.skillLabModal.classList.add("hidden"));
        document.querySelectorAll(".skill-lab-item").forEach(btn => {
            btn.addEventListener("click", () => {
                window.audioMgr.playClick();
                this.skillLabModal.classList.add("hidden");
                const skill = btn.dataset.skill;
                this.currentMode = "listening";
                this.listeningTopicKey = this.currentThemeKey;
                this.listeningVariant = skill === "typing" ? "type" : skill === "scramble" ? "scramble" : "choose";
                this.startGame();
            });
        });

        document.getElementById("btn-open-flashcard")?.addEventListener("click", () => {
            window.audioMgr.playClick();
            this.renderFlashcardTabs();
            this.renderFlashcardSection();
            this.showScreen("flashcard");
        });

        this.reviewButton?.addEventListener("click", () => this.openWordReview());
        document.getElementById("btn-review-close")?.addEventListener("click", () => this.reviewModal.classList.add("hidden"));
        document.getElementById("btn-review-start")?.addEventListener("click", () => {
            this.reviewModal.classList.add("hidden");
            this.reviewWordIds = window.WordReview ? window.WordReview.list(this.currentThemeKey) : null;
            this.currentMode = "vs_bot";
            this.startGame();
        });

        // Audio controls trong trận
        this.promptSpeakerBtn.addEventListener("click", () => this.repeatWord(false));
        this.btnSlowAudio?.addEventListener("click", () => this.repeatWord(true));
        if (this.splitSpeakerBtn) this.splitSpeakerBtn.addEventListener("click", () => this.repeatWord(false));

        // Power-ups trong trận
        this.btnPu5050?.addEventListener("click", () => this.usePowerup5050());
        this.btnPuHint?.addEventListener("click", () => this.usePowerupHint());

        // Mix Scramble Undo
        document.getElementById("mix-scr-undo")?.addEventListener("click", () => this.undoMixScramble());

        // Split rotate 180°
        this.btnSplitRotate?.addEventListener("click", () => {
            window.audioMgr.playClick();
            this.isSplitRotated = !this.isSplitRotated;
            this.p2Zone.classList.toggle("rotated-180", this.isSplitRotated);
        });

        // Skill Lab controls
        document.getElementById("listening-replay")?.addEventListener("click", () => this.repeatWord(false));
        document.getElementById("scr-undo")?.addEventListener("click", () => this.undoScrambleLetter());
        document.getElementById("listening-type")?.addEventListener("submit", (e) => {
            e.preventDefault();
            this.submitListeningType();
        });

        document.getElementById("btn-restart")?.addEventListener("click", () => {
            window.audioMgr.playClick();
            window.adsMgr.showInterstitial(() => this.startGame());
        });

        // Hỗ trợ nút đặt tên chuẩn của hệ thống PlayerName
        window.addEventListener("player-name-ready", () => this.updateLobbyBanner());
    }

    updateSoundButtonUI() {
        this.btnSound.textContent = window.audioMgr.isMuted ? "🔇" : "🔊";
    }

    /** "Tự động" → mức bot theo điểm kỹ năng (MGSkill) để tỉ lệ thắng ~55–65%; còn lại dùng đúng mức đã chọn. */
    resolveDifficulty() {
        const levels = ["easy", "medium", "hard"];
        this.botDifficulty = levels.includes(this.diffSetting)
            ? this.diffSetting
            : levels[window.MGSkill ? window.MGSkill.pickLevel("en_vs_bot", levels) : 1];
        this.bot.setDifficulty(this.botDifficulty);
    }

    updateLobbyBanner() {
        const i1 = document.getElementById("input-name1");
        const clean = (s, fb) => { const t = (s || "").trim(); return t && t.length <= 14 ? t : fb; };
        this.p1Name = clean(i1 && i1.value, "Bạn");
        const nameEl = document.getElementById("lobby-player-name");
        if (nameEl) nameEl.textContent = this.p1Name;
        const bestKey = `eng_best_vs_bot_${this.botDifficulty}`;
        let best = 0;
        try { best = Number(localStorage.getItem(bestKey)) || 0; } catch (_) {}
        const bestEl = document.getElementById("lobby-best-score");
        if (bestEl) bestEl.textContent = `🏆 Kỷ lục: ${best}`;
    }

    renderThemeSelector() {
        const container = document.getElementById("theme-list");
        if (!container) return;
        container.innerHTML = "";
        Object.values(VOCABULARY_THEMES).forEach(theme => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `theme-card ${theme.id === this.currentThemeKey ? "active" : ""}`;
            btn.dataset.theme = theme.id;
            btn.innerHTML = `
                <div class="theme-icon">${theme.icon}</div>
                <div class="theme-name">${theme.name}</div>
            `;
            btn.addEventListener("click", () => {
                window.audioMgr.playClick();
                this.currentThemeKey = theme.id;
                document.querySelectorAll("#theme-list .theme-card").forEach(el => el.classList.remove("active"));
                btn.classList.add("active");
                const badge = document.getElementById("selected-theme-badge");
                if (badge) badge.textContent = theme.name;
                this.updateReviewButton();
            });
            container.appendChild(btn);
        });
        const badge = document.getElementById("selected-theme-badge");
        if (badge && VOCABULARY_THEMES[this.currentThemeKey]) {
            badge.textContent = VOCABULARY_THEMES[this.currentThemeKey].name;
        }
    }

    updateReviewButton() {
        if (!this.reviewButton) return;
        const count = window.WordReview ? window.WordReview.count(this.currentThemeKey) : 0;
        const countEl = document.getElementById("review-word-count");
        if (countEl) countEl.textContent = String(count);
        this.reviewButton.disabled = count === 0;
        this.reviewButton.style.opacity = count === 0 ? "0.55" : "1";
    }

    openWordReview() {
        if (!window.WordReview) return;
        const ids = window.WordReview.list(this.currentThemeKey);
        if (!ids.length) {
            this.showToast("Chưa có từ nào đến hạn ôn trong chủ đề này. Bạn làm tốt lắm!", "success");
            return;
        }
        const items = (VOCABULARY_THEMES[this.currentThemeKey] || {}).items || [];
        const dueEl = document.getElementById("review-due-count");
        if (dueEl) dueEl.textContent = String(ids.length);
        const list = document.getElementById("review-words-list");
        list.innerHTML = "";
        ids.forEach(id => {
            const w = items.find(x => String(x.id) === String(id));
            if (!w) return;
            const row = document.createElement("div");
            row.className = "review-word-chip";
            row.innerHTML = `<span>${w.emoji || ""} <strong>${w.word}</strong> — ${w.vi}</span><button type="button" class="fc-speak-btn">🔊</button>`;
            row.querySelector("button").addEventListener("click", () => window.audioMgr.speakWord(w.word));
            list.appendChild(row);
        });
        this.reviewModal.classList.remove("hidden");
    }

    applyPlayerNames() {
        const i1 = document.getElementById("input-name1");
        const i2 = document.getElementById("input-name2");
        const clean = (s, fb) => { const t = (s || "").trim(); return t && t.length <= 14 ? t : fb; };
        this.p1Name = clean(i1 && i1.value, "Bạn");
        this.p2PlayerName = clean(i2 && i2.value, "Người chơi 2");
        const set = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
        set("p1-name", this.p1Name);
        set("split-p1-name", this.p1Name);
        set("split-p2-name", this.p2PlayerName);
        const opp = this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName;
        set("final-p1-title", this.p1Name);
        set("final-p2-title", opp);
    }

    clearRoundTimers() {
        clearInterval(this.roundTimer);
        this.roundTimer = null;
        if (this.nextTimer) { clearTimeout(this.nextTimer); this.nextTimer = null; }
        if (this.toastTimer) { clearTimeout(this.toastTimer); this.toastTimer = null; }
        this.bot.cancel();
    }

    scheduleNextRound(delayMs) {
        if (this.nextTimer) clearTimeout(this.nextTimer);
        const sid = this.sessionId;
        this.nextTimer = setTimeout(() => {
            this.nextTimer = null;
            if (sid !== this.sessionId || this.screenGame.classList.contains("hidden")) return;
            this.nextRound();
        }, delayMs);
    }

    bindContinueSaved() {
        const button = document.getElementById("btn-continue-saved");
        if (!button) return;
        try {
            const saved = JSON.parse(localStorage.getItem("tienganh1v1_last_match"));
            if (!saved || !VOCABULARY_THEMES[saved.theme] || !["auto", "easy", "medium", "hard"].includes(saved.difficulty) || !["vs_bot", "split_screen"].includes(saved.mode)) return;
            const theme = VOCABULARY_THEMES[saved.theme];
            const diffNames = { auto: "Tự động", easy: "Dễ", medium: "Vừa", hard: "Khó" };
            const modeName = saved.mode === "vs_bot" ? "Đấu Bot" : "2 Người";
            button.textContent = `▶ Chơi tiếp: ${theme.name} · ${diffNames[saved.difficulty]} · ${modeName}`;
            button.hidden = false;
            button.addEventListener("click", () => {
                this.currentThemeKey = saved.theme;
                this.diffSetting = saved.difficulty;
                this.resolveDifficulty();
                this.currentMode = saved.mode;
                this.botVariant = saved.variant || "classic";
                this.reviewWordIds = null;
                this.renderThemeSelector();
                document.querySelectorAll(".diff-badge").forEach(b => b.classList.toggle("active", b.dataset.diff === saved.difficulty));
                document.querySelectorAll(".variant-pill").forEach(b => b.classList.toggle("active", b.dataset.variant === this.botVariant));
                this.startGame();
            });
        } catch (e) {}
    }

    startGame() {
        this.firstTryCorrectRounds = 0;
        if (this.currentMode === "vs_bot") { this.resolveDifficulty(); this.updateLobbyBanner(); }
        if (["vs_bot", "split_screen"].includes(this.currentMode) && !this.reviewWordIds) {
            try {
                localStorage.setItem("tienganh1v1_last_match", JSON.stringify({
                    theme: this.currentThemeKey,
                    difficulty: this.diffSetting,
                    mode: this.currentMode,
                    variant: this.botVariant
                }));
            } catch (e) {}
        }
        this.clearRoundTimers();
        this.sessionId++;
        this.canAnswer = false;
        try { if (window.MiniGameBridge && MiniGameBridge.startRound) MiniGameBridge.startRound(); } catch (e) {}
        this.applyPlayerNames();
        this.currentRound = 0;
        this.p1Score = 0;
        this.p2Score = 0;
        this.p1Streak = 0;
        this.p2Streak = 0;
        this.maxP1Streak = 0;
        this.usedWordIds.clear();
        this.roundCount = this.reviewWordIds ? Math.max(10, this.reviewWordIds.length) : 10;

        this.pu5050Left = 1;
        this.puHintLeft = 1;
        this.usedAnyHint = false;
        this.updatePowerupsUI();

        this.screenGame.classList.remove("fever-active", "single-landscape");
        this.feverBadge.classList.add("hidden");

        if (this.currentMode === "vs_bot") {
            const botInfo = this.bot.getInfo();
            this.p2NameEl.textContent = botInfo.name;
            this.p2AvatarEl.textContent = botInfo.avatar;
            this.screenGame.classList.add("single-landscape");
            this.singleArena.classList.remove("hidden");
            this.audioPromptBox.classList.remove("hidden");
            this.arenaHeader.classList.remove("hidden");
            this.timerContainer.classList.remove("hidden");
            this.powerupsBar.classList.remove("hidden");
            this.splitArena.classList.add("hidden");
            this.listeningArena.classList.add("hidden");
        } else if (this.currentMode === "split_screen") {
            this.singleArena.classList.add("hidden");
            this.audioPromptBox.classList.add("hidden");
            this.arenaHeader.classList.add("hidden");
            this.timerContainer.classList.add("hidden");
            this.powerupsBar.classList.add("hidden");
            this.listeningArena.classList.add("hidden");
            this.splitArena.classList.remove("hidden");
            this.p2Zone.classList.toggle("rotated-180", this.isSplitRotated);
        } else if (this.currentMode === "listening") {
            this.singleArena.classList.add("hidden");
            this.audioPromptBox.classList.add("hidden");
            this.arenaHeader.classList.add("hidden");
            this.timerContainer.classList.add("hidden");
            this.powerupsBar.classList.add("hidden");
            this.splitArena.classList.add("hidden");
            this.listeningArena.classList.remove("hidden");
            const pool = (VOCABULARY_THEMES[this.listeningTopicKey] || VOCABULARY_THEMES.animals).items
                .map(item => ({ item, theme: this.listeningTopicKey }));
            this.listeningItems = pool.sort(() => Math.random() - 0.5).slice(0, 10);
            this.listeningIndex = 0;
            this.listeningCorrect = 0;
            this.listeningWrongIds = new Set();
            this.roundCount = this.listeningItems.length;
            this.showScreen("game");
            this.nextListeningQuestion();
            return;
        }

        this.updateScoreUI();
        this.showScreen("game");
        this.nextRound();
    }

    getPoolByDifficulty(allItems) {
        if (this.botDifficulty === "easy" && typeof getWordLevel === "function") {
            const easyItems = allItems.filter(it => getWordLevel(it) <= 2);
            if (easyItems.length >= 6) return easyItems;
        }
        return allItems;
    }

    isMixScrambleRound() {
        return this.currentMode === "vs_bot" && this.botVariant === "mix" && this.currentRound >= 5 && this.currentRound <= 7;
    }

    nextRound() {
        if (this.screenGame.classList.contains("hidden") || this.currentMode === "listening") return;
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
        const allItems = this.getPoolByDifficulty([...theme.items]);
        let candidateItems = allItems.filter(item => !this.usedWordIds.has(item.id));
        if (candidateItems.length === 0) {
            this.usedWordIds.clear();
            candidateItems = allItems;
        }

        const reviewItems = this.reviewWordIds && this.currentMode === "vs_bot"
            ? allItems.filter(item => this.reviewWordIds.includes(String(item.id))) : null;
        const forcedReview = reviewItems && reviewItems.length ? reviewItems[(this.currentRound - 1) % reviewItems.length] : null;
        const reviewPick = forcedReview || ((this.currentMode === "vs_bot" && window.WordReview) ? window.WordReview.pick(this.currentThemeKey, candidateItems) : null);
        const target = reviewPick || candidateItems[Math.floor(Math.random() * candidateItems.length)];

        this.isReviewRound = Boolean(reviewPick);
        this.usedWordIds.add(target.id);
        this.targetItem = target;
        if (this.isReviewRound) this.roundIndicator.textContent = `${roundText} · 🔁`;

        const choicePool = reviewItems && reviewItems.length >= 4 ? reviewItems : theme.items;
        const distractors = choicePool.filter(item => item.id !== target.id).sort(() => 0.5 - Math.random()).slice(0, 3);
        this.currentOptions = [target, ...distractors].sort(() => 0.5 - Math.random());

        // Ẩn/hiện chữ theo độ khó (Dễ hiện chữ, Vừa/Khó ẩn chữ khi đang hỏi)
        const hideText = this.currentMode === "vs_bot" && this.botDifficulty !== "easy";
        this.promptWordHint.textContent = hideText ? "🎧 Nghe và chọn đáp án" : target.word;
        this.promptPhonetic.textContent = target.phonetic || "";
        this.promptPhonetic.classList.toggle("hidden", hideText);
        if (this.splitWordHint) {
            this.splitWordHint.textContent = this.botDifficulty === "easy" ? target.word : "🎧 Nghe...";
        }

        this.promptSpeakerBtn.classList.add("pulse");
        if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.add("pulse");

        if (this.isMixScrambleRound()) {
            this.cardsGridP1.classList.add("hidden");
            this.mixScrambleBox.classList.remove("hidden");
            this.renderMixScramble(target);
            this.btnPu5050.disabled = true;
        } else {
            this.mixScrambleBox.classList.add("hidden");
            this.cardsGridP1.classList.remove("hidden");
            this.cardsGridP1.classList.toggle("hide-labels", hideText);
            this.renderCards();
            this.updatePowerupsUI();
        }

        window.audioMgr.speakWord(target.word, () => {
            this.promptSpeakerBtn.classList.remove("pulse");
            if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.remove("pulse");
        });

        this.canAnswer = true;
        this.startTimer();

        if (this.currentMode === "vs_bot") {
            const sid = this.sessionId;
            const botDelayScale = this.isMixScrambleRound() ? 1.5 : 1;
            this.bot.scheduleMove(this.targetItem.id, this.currentOptions, (botResult) => {
                if (sid === this.sessionId && this.canAnswer) {
                    if (this.isMixScrambleRound()) {
                        // Trong pha xếp chữ của Mix, Bot chỉ báo hoàn thành muộn hơn chút
                        setTimeout(() => {
                            if (sid === this.sessionId && this.canAnswer) {
                                this.handleChoice(2, botResult.chosenId, null);
                            }
                        }, 900);
                    } else {
                        this.handleChoice(2, botResult.chosenId, null);
                    }
                }
            });
        }
    }

    renderMixScramble(item) {
        const cleanWord = item.word.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
        this.mixScrLetters = cleanWord.split("").sort(() => Math.random() - 0.5);
        this.mixScrPicked = [];
        const visual = document.getElementById("mix-scr-visual");
        visual.innerHTML = typeof getCardVisualHtml === "function" ? getCardVisualHtml(item) : (item.emoji || "");
        this.drawMixScramble(cleanWord);
    }

    drawMixScramble(cleanWord) {
        const slotsEl = document.getElementById("mix-scr-slots");
        const tilesEl = document.getElementById("mix-scr-tiles");
        slotsEl.innerHTML = "";
        tilesEl.innerHTML = "";

        for (let i = 0; i < cleanWord.length; i++) {
            const slot = document.createElement("span");
            slot.className = "scr-slot" + (i < this.mixScrPicked.length ? " filled" : "");
            slot.textContent = i < this.mixScrPicked.length ? this.mixScrLetters[this.mixScrPicked[i]] : "";
            slotsEl.appendChild(slot);
        }

        this.mixScrLetters.forEach((ch, idx) => {
            const tile = document.createElement("button");
            tile.type = "button";
            tile.className = "scr-tile";
            tile.textContent = ch;
            tile.disabled = this.mixScrPicked.includes(idx);
            tile.addEventListener("click", () => {
                if (!this.canAnswer || this.mixScrPicked.includes(idx)) return;
                window.audioMgr.playClick();
                this.mixScrPicked.push(idx);
                this.drawMixScramble(cleanWord);
                if (this.mixScrPicked.length === cleanWord.length) {
                    const attempt = this.mixScrPicked.map(i => this.mixScrLetters[i]).join("");
                    if (attempt === cleanWord) {
                        this.handleChoice(1, this.targetItem.id, this.mixScrambleBox);
                    } else {
                        window.audioMgr.playWrong();
                        this.p1Streak = 0;
                        this.updateFeverUI();
                        this.mixScrPicked = [];
                        setTimeout(() => this.drawMixScramble(cleanWord), 320);
                    }
                }
            });
            tilesEl.appendChild(tile);
        });
    }

    undoMixScramble() {
        if (!this.canAnswer || !this.mixScrPicked.length) return;
        this.mixScrPicked.pop();
        const cleanWord = this.targetItem.word.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
        this.drawMixScramble(cleanWord);
    }

    usePowerup5050() {
        if (!this.canAnswer || this.pu5050Left <= 0 || this.isMixScrambleRound()) return;
        const cards = Array.from(this.cardsGridP1.querySelectorAll(".game-card"))
            .filter(c => c.dataset.id !== this.targetItem.id && !c.classList.contains("eliminated") && !this.lockedWrong[1].has(c.dataset.id));
        if (cards.length < 2) return;
        window.audioMgr.playClick();
        this.pu5050Left--;
        this.usedAnyHint = true;
        cards.sort(() => 0.5 - Math.random()).slice(0, 2).forEach(c => {
            c.classList.add("eliminated");
            this.lockedWrong[1].add(c.dataset.id);
        });
        this.updatePowerupsUI();
    }

    usePowerupHint() {
        if (!this.canAnswer || this.puHintLeft <= 0 || !this.targetItem) return;
        window.audioMgr.playClick();
        this.puHintLeft--;
        this.usedAnyHint = true;
        this.promptPhonetic.textContent = `💡 Nghĩa: ${this.targetItem.vi}`;
        this.promptPhonetic.classList.remove("hidden");
        this.updatePowerupsUI();
    }

    updatePowerupsUI() {
        const c1 = document.getElementById("pu-5050-count");
        const c2 = document.getElementById("pu-hint-count");
        if (c1) c1.textContent = String(this.pu5050Left);
        if (c2) c2.textContent = String(this.puHintLeft);
        if (this.btnPu5050) this.btnPu5050.disabled = this.pu5050Left <= 0;
        if (this.btnPuHint) this.btnPuHint.disabled = this.puHintLeft <= 0;
    }

    updateFeverUI() {
        const isFever = this.currentMode === "vs_bot" && this.p1Streak >= 3;
        this.screenGame.classList.toggle("fever-active", isFever);
        this.feverBadge.classList.toggle("hidden", !isFever);
        if (isFever) {
            this.feverBadge.textContent = `🔥 FEVER x${this.p1Streak}`;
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
            this.currentOptions.forEach(opt => this.cardsGridP1.appendChild(this.createCardElement(opt, 1)));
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
        card.setAttribute("aria-label", `Chọn hình ${item.vi}`);

        const visualHtml = typeof getCardVisualHtml === "function" ? getCardVisualHtml(item) : item.emoji;
        card.innerHTML = `
            <div class="card-emoji">${visualHtml}</div>
            <div class="card-word">${item.word}</div>
            <div class="card-vi">${item.vi}</div>
        `;
        card.addEventListener("click", () => {
            if (!this.canAnswer || this.lockedWrong[playerId].has(item.id)) return;
            this.handleChoice(playerId, item.id, card);
        });
        card.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); card.click(); }
        });
        return card;
    }

    revealCurrentAnswer() {
        if (!this.targetItem) return;
        this.promptWordHint.textContent = this.targetItem.word;
        this.promptPhonetic.textContent = `${this.targetItem.phonetic || ""} · ${this.targetItem.vi}`;
        this.promptPhonetic.classList.remove("hidden");
        this.cardsGridP1.querySelectorAll(".game-card").forEach(c => {
            if (c.dataset.id === this.targetItem.id) c.classList.add("revealed", "correct-highlight");
        });
    }

    handleChoice(playerId, chosenId, cardElement) {
        if (!this.canAnswer) return;
        if (this.lockedWrong[playerId] && this.lockedWrong[playerId].has(chosenId)) return;

        const isCorrect = chosenId === this.targetItem.id;
        if (isCorrect) {
            clearInterval(this.roundTimer);
            this.roundTimer = null;
            this.bot.cancel();
            this.canAnswer = false;
            window.audioMgr.playCorrect();
            if (playerId === 1 && !this.lockedWrong[1].size) this.firstTryCorrectRounds++;
            if (playerId === 1 && window.WordReview) window.WordReview.hit(this.currentThemeKey, this.targetItem.id);

            const speedBonus = Math.round(this.timeLeft * 10);
            const isFeverRound = this.currentMode === "vs_bot" && (this.p1Streak >= 3 || (this.botVariant === "mix" && this.currentRound >= 8));
            const baseGain = 100 + speedBonus;
            const gainedScore = (playerId === 1 && isFeverRound) ? Math.min(160, Math.round(baseGain * 1.25)) : baseGain;

            if (playerId === 1) {
                this.p1Score += gainedScore;
                this.p1Streak++;
                this.maxP1Streak = Math.max(this.maxP1Streak, this.p1Streak);
                if (this.p1Streak === 3 && typeof Sfx !== "undefined" && Sfx.combo) Sfx.combo(3);
            } else {
                this.p2Score += gainedScore;
                this.p2Streak++;
            }

            if (cardElement) {
                cardElement.classList.add("correct-highlight", "juice-correct");
                if (typeof FX !== "undefined" && FX.pop) FX.pop(cardElement);
            }
            this.revealCurrentAnswer();
            this.updateFeverUI();
            this.updateScoreUI();
            this.showRoundResult(playerId, true, "", gainedScore);
            this.scheduleNextRound(1350);
        } else {
            window.audioMgr.playWrong();
            if (playerId === 1 && window.WordReview && !this.lockedWrong[1].size) {
                window.WordReview.miss(this.currentThemeKey, this.targetItem.id);
            }
            this.lockedWrong[playerId].add(chosenId);
            if (cardElement) {
                cardElement.classList.add("juice-wrong");
                if (typeof FX !== "undefined" && FX.shake) FX.shake(cardElement);
                cardElement.style.opacity = "0.4";
                cardElement.style.pointerEvents = "none";
            }
            if (playerId === 1) {
                this.p1Score = Math.max(0, this.p1Score - 20);
                this.p1Streak = 0;
                this.updateFeverUI();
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
        this.p1Streak = 0;
        this.updateFeverUI();
        window.audioMgr.playWrong();
        if (window.WordReview && this.targetItem) window.WordReview.miss(this.currentThemeKey, this.targetItem.id);
        this.revealCurrentAnswer();
        this.showRoundResult(0, false, "Hết giờ!");
        this.scheduleNextRound(1500);
    }

    showRoundResult(winnerId, isSuccess, customMsg = "", gained = 100) {
        const toast = document.getElementById("round-toast");
        if (!toast) return;
        if (isSuccess) {
            const winnerName = winnerId === 1 ? this.p1Name : (this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName);
            toast.textContent = `🎉 ${winnerName} +${gained}đ`;
            toast.className = "round-toast success";
        } else {
            toast.textContent = `⏰ ${customMsg} Đáp án: ${this.targetItem.word}`;
            toast.className = "round-toast warning";
        }
        toast.classList.remove("hidden");
        if (this.toastTimer) clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => {
            this.toastTimer = null;
            toast.classList.add("hidden");
        }, 1150);
    }

    updateScoreUI() {
        this.p1ScoreEl.textContent = this.p1Score;
        this.p2ScoreEl.textContent = this.p2Score;
        if (this.splitP1Score) this.splitP1Score.textContent = `${this.p1Score} ⭐`;
        if (this.splitP2Score) this.splitP2Score.textContent = `${this.p2Score} ⭐`;
    }

    /* ───────── SKILL LAB (LISTENING / TYPING / SCRAMBLE) ───────── */
    nextListeningQuestion() {
        if (this.listeningIndex >= this.listeningItems.length) { this.finishListening(); return; }
        const entry = this.listeningItems[this.listeningIndex];
        this.targetItem = entry.item;
        const themeItems = (VOCABULARY_THEMES[entry.theme] || VOCABULARY_THEMES.animals).items;
        const distractors = themeItems.filter(it => it.id !== entry.item.id).sort(() => Math.random() - 0.5).slice(0, 3);
        const options = [entry.item, ...distractors].sort(() => Math.random() - 0.5);
        const progress = `${this.listeningIndex + 1}/${this.listeningItems.length}`;
        document.getElementById("listening-progress").textContent = progress;

        const wordEl = document.getElementById("listening-word");
        const noVoice = !window.speechSynthesis || !window.speechSynthesis.getVoices().length;
        wordEl.textContent = entry.item.word;
        wordEl.classList.toggle("hidden", !noVoice || this.listeningVariant !== "choose");
        document.getElementById("listening-note").classList.toggle("hidden", !noVoice);
        window.audioMgr.speakWord(entry.item.word);

        const typeForm = document.getElementById("listening-type");
        const scrambleBox = document.getElementById("listening-scramble");

        if (this.listeningVariant === "type") {
            this.listeningOptions.classList.add("hidden");
            scrambleBox.classList.add("hidden");
            typeForm.classList.remove("hidden");
            this.setupListeningType(entry);
            return;
        }
        if (this.listeningVariant === "scramble") {
            this.listeningOptions.classList.add("hidden");
            typeForm.classList.add("hidden");
            scrambleBox.classList.remove("hidden");
            this.setupListeningScramble(entry);
            return;
        }
        typeForm.classList.add("hidden");
        scrambleBox.classList.add("hidden");
        this.listeningOptions.classList.remove("hidden");
        this.listeningOptions.innerHTML = "";
        let wrongThisRound = false;
        options.forEach(opt => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "game-card listening-option";
            const visual = typeof getCardVisualHtml === "function" ? getCardVisualHtml(opt) : (opt.emoji || "");
            btn.innerHTML = `<div class="card-emoji">${visual}</div><div class="card-word">${opt.vi}</div>`;
            btn.addEventListener("click", () => {
                if (opt.id === entry.item.id) {
                    btn.classList.add("correct-highlight");
                    window.audioMgr.playCorrect();
                    if (!wrongThisRound) this.listeningCorrect++;
                    this.listeningIndex++;
                    setTimeout(() => this.nextListeningQuestion(), 500);
                } else {
                    wrongThisRound = true;
                    btn.disabled = true;
                    btn.style.opacity = "0.4";
                    window.audioMgr.playWrong();
                    this.listeningWrongIds.add(entry.item.id);
                    if (window.WordReview) window.WordReview.miss(entry.theme, entry.item.id);
                }
            });
            this.listeningOptions.appendChild(btn);
        });
    }

    setupListeningType(entry) {
        this.typeEntry = entry;
        this.typeWrong = false;
        const input = document.getElementById("listening-input");
        const fb = document.getElementById("listening-type-feedback");
        const visual = typeof getCardVisualHtml === "function" ? getCardVisualHtml(entry.item) : (entry.item.emoji || "");
        document.getElementById("listening-type-hint").innerHTML = `${visual} <span>${entry.item.vi}</span>`;
        document.getElementById("listening-type-mask").textContent = entry.item.word.replace(/[A-Za-z]/g, "_").split("").join(" ");
        input.value = "";
        fb.textContent = "";
        fb.className = "listening-type-feedback";
        input.focus();
    }

    submitListeningType() {
        const entry = this.typeEntry;
        if (!entry) return;
        const norm = s => String(s || "").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
        const got = norm(document.getElementById("listening-input").value);
        const want = norm(entry.item.word);
        const fb = document.getElementById("listening-type-feedback");
        if (got && got === want) {
            window.audioMgr.playCorrect();
            fb.textContent = "Chính xác! " + entry.item.word;
            fb.className = "listening-type-feedback ok";
            if (!this.typeWrong) this.listeningCorrect++;
            this.listeningIndex++;
            setTimeout(() => this.nextListeningQuestion(), 650);
        } else {
            this.typeWrong = true;
            window.audioMgr.playWrong();
            fb.textContent = "Chưa đúng, thử lại nhé!";
            fb.className = "listening-type-feedback bad";
            this.listeningWrongIds.add(entry.item.id);
            if (window.WordReview) window.WordReview.miss(entry.theme, entry.item.id);
        }
    }

    setupListeningScramble(entry) {
        this.scrambleEntry = entry;
        this.scrambleWrong = false;
        this.scrambleWord = entry.item.word.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
        this.scrambleLetters = this.scrambleWord.split("").sort(() => Math.random() - 0.5);
        this.scramblePicked = [];
        const visual = typeof getCardVisualHtml === "function" ? getCardVisualHtml(entry.item) : (entry.item.emoji || "");
        document.getElementById("scr-hint").innerHTML = `${visual} <span>${entry.item.vi}</span>`;
        document.getElementById("scr-feedback").textContent = "";
        this.renderScrambleState();
    }

    renderScrambleState() {
        const slotsEl = document.getElementById("scr-slots");
        const tilesEl = document.getElementById("scr-tiles");
        slotsEl.innerHTML = "";
        tilesEl.innerHTML = "";
        for (let i = 0; i < this.scrambleWord.length; i++) {
            const slot = document.createElement("span");
            slot.className = "scr-slot" + (i < this.scramblePicked.length ? " filled" : "");
            slot.textContent = i < this.scramblePicked.length ? this.scrambleLetters[this.scramblePicked[i]] : "";
            slotsEl.appendChild(slot);
        }
        this.scrambleLetters.forEach((ch, idx) => {
            const tile = document.createElement("button");
            tile.type = "button";
            tile.className = "scr-tile";
            tile.textContent = ch;
            tile.disabled = this.scramblePicked.includes(idx);
            tile.addEventListener("click", () => {
                this.scramblePicked.push(idx);
                this.renderScrambleState();
                if (this.scramblePicked.length === this.scrambleWord.length) this.checkScrambleAttempt();
            });
            tilesEl.appendChild(tile);
        });
    }

    undoScrambleLetter() {
        if (!this.scramblePicked || !this.scramblePicked.length) return;
        this.scramblePicked.pop();
        this.renderScrambleState();
    }

    checkScrambleAttempt() {
        const attempt = this.scramblePicked.map(i => this.scrambleLetters[i]).join("");
        const fb = document.getElementById("scr-feedback");
        if (attempt === this.scrambleWord) {
            window.audioMgr.playCorrect();
            fb.textContent = "Chính xác! " + this.scrambleEntry.item.word;
            fb.className = "listening-type-feedback ok";
            if (!this.scrambleWrong) this.listeningCorrect++;
            this.listeningIndex++;
            setTimeout(() => this.nextListeningQuestion(), 650);
        } else {
            this.scrambleWrong = true;
            window.audioMgr.playWrong();
            fb.textContent = "Chưa đúng, thử xếp lại nhé!";
            fb.className = "listening-type-feedback bad";
            this.listeningWrongIds.add(this.scrambleEntry.item.id);
            if (window.WordReview) window.WordReview.miss(this.scrambleEntry.theme, this.scrambleEntry.item.id);
            setTimeout(() => { this.scramblePicked = []; this.renderScrambleState(); }, 450);
        }
    }

    finishListening() {
        const total = this.listeningItems.length || 10;
        const accuracy = Math.round(this.listeningCorrect * 100 / total);
        const stars = accuracy >= 90 ? 3 : accuracy >= 70 ? 2 : 1;
        this.updateReviewButton();
        this.showScreen("gameover");
        if (typeof ResultScreen !== "undefined" && ResultScreen.show) {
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
                customSound: () => {
                    if (accuracy >= 70) window.audioMgr.playVictory(false);
                    else window.audioMgr.playLose();
                },
                onReplay: () => this.startGame(),
                onLobby: () => this.goToMenu(),
                replayLabel: "Luyện lại"
            });
        }
    }

    repeatWord(slow = false) {
        if (!this.targetItem) return;
        window.audioMgr.playClick();
        const rate = slow ? 0.65 : null;
        this.promptSpeakerBtn.classList.add("pulse");
        if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.add("pulse");
        window.audioMgr.speakWord(this.targetItem.word, () => {
            this.promptSpeakerBtn.classList.remove("pulse");
            if (this.splitSpeakerBtn) this.splitSpeakerBtn.classList.remove("pulse");
        }, rate);
    }

    finishGame() {
        const wasReviewMatch = Boolean(this.reviewWordIds);
        this.updateReviewButton();
        this.reviewWordIds = null;
        if (this.screenGame.classList.contains("hidden")) return;
        this.clearRoundTimers();
        this.sessionId++;
        this.canAnswer = false;

        try {
            if (window.MiniGameBridge && this.currentMode === "vs_bot") {
                const mult = { easy: 0.5, medium: 0.75, hard: 1 }[this.botDifficulty] || 0.75;
                const cap = Math.round(this.roundCount * (100 + Math.round(this.maxRoundTime * 10)) * mult);
                const score = Math.max(0, Math.min(cap, Math.round(this.p1Score * mult)));
                if (window.MGSkill && !wasReviewMatch) {
                    const lv = ["easy", "medium", "hard"];
                    window.MGSkill.record("en_vs_bot", Math.max(0, lv.indexOf(this.botDifficulty)), lv, this.p1Score > this.p2Score ? 1 : this.p1Score === this.p2Score ? 0.5 : 0);
                }
                MiniGameBridge.submitScore({
                    mode: this.currentMode,
                    score,
                    isWin: this.p1Score > this.p2Score,
                    meta: { diff: this.botDifficulty, usedUndo: false, usedHint: this.usedAnyHint }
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

        const won = this.p1Score > this.p2Score;
        const tied = this.p1Score === this.p2Score;
        const oppName = this.currentMode === "vs_bot" ? this.bot.getInfo().name : this.p2PlayerName;

        document.getElementById("final-p1-score").textContent = this.p1Score;
        document.getElementById("final-p2-score").textContent = this.p2Score;
        document.getElementById("gameover-title").textContent = won
            ? `🏆 CHÚC MỪNG ${this.p1Name.toUpperCase()} CHIẾN THẮNG!`
            : tied ? "🤝 TRẬN ĐẤU HÒA!" : `💪 ${oppName.toUpperCase()} ĐÃ CHIẾN THẮNG!`;

        if (hasResultScreen) {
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
                title: won ? `🏆 ${this.p1Name} Chiến Thắng!` : tied ? "🤝 Trận Đấu Hòa!" : `💪 ${oppName} Thắng!`,
                isWin: won,
                score,
                scoreLabel: "điểm",
                stars: won ? 3 : tied ? 2 : 1,
                best: previousBest,
                stats: [
                    { label: this.p1Name, value: this.p1Score },
                    { label: oppName, value: this.p2Score },
                    { label: "Chuỗi cao nhất", value: `🔥 ${this.maxP1Streak}` }
                ],
                customSound: (isRecord) => {
                    if (won || tied || isRecord) window.audioMgr.playVictory(isRecord);
                    else window.audioMgr.playLose();
                },
                onReplay: () => {
                    window.audioMgr.playClick();
                    window.adsMgr.showInterstitial(() => this.startGame());
                },
                onLobby: () => this.goToMenu(),
                replayLabel: "Chơi Ván Mới"
            });
        }
    }

    showScreen(screenId) {
        document.querySelectorAll(".game-screen").forEach(s => s.classList.add("hidden"));
        document.body.classList.toggle("in-match", screenId === "game");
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
        this.updateLobbyBanner();
        this.updateReviewButton();
    }

    renderFlashcardTabs() {
        const tabs = document.getElementById("fc-theme-tabs");
        if (!tabs) return;
        tabs.innerHTML = "";
        Object.values(VOCABULARY_THEMES).forEach(theme => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `theme-card ${theme.id === this.currentThemeKey ? "active" : ""}`;
            btn.innerHTML = `<div class="theme-icon">${theme.icon}</div><div class="theme-name">${theme.name}</div>`;
            btn.addEventListener("click", () => {
                window.audioMgr.playClick();
                this.currentThemeKey = theme.id;
                this.renderThemeSelector();
                this.renderFlashcardTabs();
                this.renderFlashcardSection();
            });
            tabs.appendChild(btn);
        });
    }

    renderFlashcardSection() {
        const grid = document.getElementById("flashcard-grid");
        if (!grid) return;
        grid.innerHTML = "";
        const theme = VOCABULARY_THEMES[this.currentThemeKey];
        theme.items.forEach(item => {
            const card = document.createElement("div");
            card.className = "fc-flip-card";
            card.setAttribute("role", "button");
            card.tabIndex = 0;
            const visualHtml = typeof getCardVisualHtml === "function" ? getCardVisualHtml(item) : item.emoji;
            card.innerHTML = `
                <div class="fc-flip-inner">
                    <div class="fc-face fc-front">
                        <div class="fc-emoji">${visualHtml}</div>
                        <button class="fc-speak-btn" type="button">🔊 Nghe</button>
                    </div>
                    <div class="fc-face fc-back">
                        <div class="fc-word">${item.word}</div>
                        <div class="fc-phonetic">${item.phonetic}</div>
                        <div class="fc-vi">${item.vi}</div>
                        <button class="fc-speak-btn" type="button">🔊 Nghe</button>
                    </div>
                </div>
            `;
            card.addEventListener("click", () => {
                card.classList.toggle("is-flipped");
            });
            card.querySelectorAll(".fc-speak-btn").forEach(btn => {
                btn.addEventListener("click", (e) => {
                    e.stopPropagation();
                    window.audioMgr.speakWord(item.word);
                });
            });
            grid.appendChild(card);
        });
    }

    showToast(msg, type = "warning") {
        const toast = document.getElementById("round-toast");
        if (!toast) return;
        toast.textContent = msg;
        toast.className = `round-toast ${type}`;
        toast.classList.remove("hidden");
        setTimeout(() => toast.classList.add("hidden"), 2000);
    }
}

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
