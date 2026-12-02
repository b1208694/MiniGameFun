/**
 * game.js - Bộ điều khiển chính Kids Math Arena (VI / EN)
 */

class KidsMathGame {
  constructor() {
    this.lang = localStorage.getItem("kidsMath_lang") || "vi";
    this.stars = parseInt(localStorage.getItem("kidsMath_stars") || "0", 10);
    this.unlockedAvatars = JSON.parse(localStorage.getItem("kidsMath_unlocked") || '["🦖"]');
    this.currentAvatar = localStorage.getItem("kidsMath_avatar") || "🦖";

    this.avatars = [
      { emoji: "🦖", price: 0, nameVi: "Khủng Long", nameEn: "Dino" },
      { emoji: "🐼", price: 15, nameVi: "Gấu Trúc", nameEn: "Panda" },
      { emoji: "🦊", price: 30, nameVi: "Cáo Nhỏ", nameEn: "Fox" },
      { emoji: "🚀", price: 50, nameVi: "Tên Lửa", nameEn: "Rocket" },
      { emoji: "🦄", price: 80, nameVi: "Kỳ Lân", nameEn: "Unicorn" },
      { emoji: "🤖", price: 120, nameVi: "Rô-bốt", nameEn: "Robot" }
    ];

    this.config = {
      operations: ["+", "-"],
      min: 0,
      max: 10,
      timesTable: "all",
      noNegative: true,
      exactDiv: true,
      visualCount: true,
      mode: "zen",
      aiLevel: "easy",
      questionType: "standard",
      inputType: "choice",
      autoSpeak: true,
      slowSpeak: false
    };

    this.state = {
      activeScreen: "menu",
      questionIndex: 0,
      totalQuestions: 10,
      score: 0,
      correctCount: 0,
      combo: 0,
      bestCombo: 0,
      earnedStars: 0,
      timeLeft: 60,
      timerId: null,
      nextTimerId: null,
      locked: false,
      currentQ: null,
      keypadValue: "",
      mistakes: [],
      botScore: 0,
      p1Score: 0,
      p2Score: 0,
      seoTable: 2
    };

    this.particles = [];
    this.fxAnimating = false;

    this.initDOM();
    this.bindEvents();
    try {
      const i1 = document.getElementById("input-name1");
      const i2 = document.getElementById("input-name2");
      if (i1) i1.value = localStorage.getItem("kidsMath_name1") || "";
      if (i2) i2.value = localStorage.getItem("kidsMath_name2") || "";
    } catch (e) {}
    this.applyLanguage();
    this.updateWalletUI();
    this.renderSeoTable(2);
    this.syncSetupVisibility();
  }

  initDOM() {
    this.screens = {
      menu: document.getElementById("screen-menu"),
      play: document.getElementById("screen-play"),
      split: document.getElementById("screen-split"),
      result: document.getElementById("screen-result")
    };

    this.fxCanvas = document.getElementById("fx-canvas");
    this.fxCtx = this.fxCanvas.getContext("2d");
    this.resizeCanvas();

    // Menu elements
    this.walletStarsEl = document.getElementById("wallet-stars");
    this.menuMascotEl = document.getElementById("menu-mascot");
    this.mascotGreetingEl = document.getElementById("mascot-greeting");
    this.btnLangToggle = document.getElementById("btn-lang-toggle");
    this.langFlagEl = document.getElementById("lang-flag");
    this.langLabelEl = document.getElementById("lang-label");
    this.btnSoundMenu = document.getElementById("btn-sound-menu");
    this.customRangeBox = document.getElementById("custom-range-box");
    this.inputMin = document.getElementById("input-min");
    this.inputMax = document.getElementById("input-max");
    this.timesTableBox = document.getElementById("times-table-box");
    this.aiLevelBox = document.getElementById("ai-level-box");
    this.selectQuestionType = document.getElementById("select-question-type");
    this.selectInputType = document.getElementById("select-input-type");

    // Play elements
    this.playProgressEl = document.getElementById("play-progress-text");
    this.playScoreEl = document.getElementById("play-score");
    this.pillCombo = document.getElementById("pill-combo");
    this.playComboEl = document.getElementById("play-combo");
    this.pillTimer = document.getElementById("pill-timer");
    this.playTimerEl = document.getElementById("play-timer");
    this.playLangFlagEl = document.getElementById("play-lang-flag");
    this.btnPlaySound = document.getElementById("btn-play-sound");
    this.stageMascotEl = document.getElementById("stage-mascot");
    this.stageFeedbackEl = document.getElementById("stage-feedback");
    this.questionTextEl = document.getElementById("question-text");
    this.visualHintBox = document.getElementById("visual-hint-box");
    this.choicesGrid = document.getElementById("choices-grid");
    this.choiceButtons = Array.from(this.choicesGrid.querySelectorAll(".choice-card"));
    this.keypadWrapper = document.getElementById("keypad-wrapper");
    this.keypadDisplay = document.getElementById("keypad-display");

    // AI Versus
    this.aiVersusStrip = document.getElementById("ai-versus-strip");
    this.vsPlayerAvatar = document.getElementById("vs-player-avatar");
    this.vsPlayerScore = document.getElementById("vs-player-score");
    this.vsBotScore = document.getElementById("vs-bot-score");
    this.vsBotName = document.getElementById("vs-bot-name");
    this.vsBotAvatar = document.getElementById("vs-bot-avatar");
    this.vsBarPlayer = document.getElementById("vs-bar-player");

    // Split Screen
    this.splitScoreP1 = document.getElementById("split-score-p1");
    this.splitScoreP2 = document.getElementById("split-score-p2");
    this.splitQP1 = document.getElementById("split-q-p1");
    this.splitQP2 = document.getElementById("split-q-p2");
    this.splitRoundText = document.getElementById("split-round-text");
    this.splitBtnsP1 = Array.from(document.querySelectorAll("#split-choices-p1 .split-choice-btn"));
    this.splitBtnsP2 = Array.from(document.querySelectorAll("#split-choices-p2 .split-choice-btn"));

    // Result & Shop
    this.resultTrophy = document.getElementById("result-trophy");
    this.resultTitle = document.getElementById("result-title");
    this.resultSubtitle = document.getElementById("result-subtitle");
    this.resCorrect = document.getElementById("res-correct");
    this.resStars = document.getElementById("res-stars");
    this.resCombo = document.getElementById("res-combo");
    this.reviewMistakes = document.getElementById("review-mistakes");
    this.mistakesList = document.getElementById("mistakes-list");
    this.modalShop = document.getElementById("modal-shop");
    this.avatarGrid = document.getElementById("avatar-grid");
    this.shopStars = document.getElementById("shop-stars");

    // SEO
    this.seoTimesGrid = document.getElementById("seo-times-grid");
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resizeCanvas());

    // Language toggles
    this.btnLangToggle.addEventListener("click", () => this.toggleLanguage());
    document.getElementById("btn-play-lang").addEventListener("click", () => {
      this.toggleLanguage();
      if (this.state.currentQ && this.config.autoSpeak) {
        this.speakCurrentQuestion();
      }
    });

    // Sound toggles
    const onToggleSound = () => {
      const muted = window.mathAudio.toggleMute();
      const icon = muted ? "🔇" : "🔊";
      this.btnSoundMenu.textContent = icon;
      this.btnPlaySound.textContent = icon;
    };
    this.btnSoundMenu.addEventListener("click", onToggleSound);
    this.btnPlaySound.addEventListener("click", onToggleSound);

    // Operations
    document.querySelectorAll("#op-selector .op-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.mathAudio.playPop();
        const op = btn.dataset.op;
        const activeBtns = document.querySelectorAll("#op-selector .op-btn.active");
        if (btn.classList.contains("active") && activeBtns.length === 1) {
          alert(this.t("selectOpAlert"));
          return;
        }
        btn.classList.toggle("active");
        this.config.operations = Array.from(document.querySelectorAll("#op-selector .op-btn.active")).map(
          (b) => b.dataset.op
        );
        this.syncSetupVisibility();
      });
    });

    // Range presets
    document.querySelectorAll("#range-presets .preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.mathAudio.playPop();
        document.querySelectorAll("#range-presets .preset-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        if (btn.dataset.custom === "true") {
          this.customRangeBox.classList.remove("hidden");
          this.config.min = Number(this.inputMin.value) || 0;
          this.config.max = Number(this.inputMax.value) || 20;
        } else {
          this.customRangeBox.classList.add("hidden");
          this.config.min = Number(btn.dataset.min);
          this.config.max = Number(btn.dataset.max);
        }
      });
    });

    this.inputMin.addEventListener("change", () => {
      this.config.min = Math.max(0, Number(this.inputMin.value) || 0);
    });
    this.inputMax.addEventListener("change", () => {
      this.config.max = Math.max(this.config.min + 1, Number(this.inputMax.value) || 10);
    });

    // Times table pills
    document.querySelectorAll("#times-pills .times-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.mathAudio.playPop();
        document.querySelectorAll("#times-pills .times-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.config.timesTable = btn.dataset.table;
      });
    });

    // Mode selector
    document.querySelectorAll("#mode-selector .mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.mathAudio.playPop();
        document.querySelectorAll("#mode-selector .mode-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.config.mode = btn.dataset.mode;
        this.syncSetupVisibility();
      });
    });

    // AI level
    document.querySelectorAll("#ai-pills .ai-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.mathAudio.playPop();
        document.querySelectorAll("#ai-pills .ai-pill").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.config.aiLevel = btn.dataset.ai;
      });
    });

    // Toggles & selects
    document.getElementById("chk-no-negative").addEventListener("change", (e) => {
      this.config.noNegative = e.target.checked;
    });
    document.getElementById("chk-exact-div").addEventListener("change", (e) => {
      this.config.exactDiv = e.target.checked;
    });
    document.getElementById("chk-visual-count").addEventListener("change", (e) => {
      this.config.visualCount = e.target.checked;
    });
    document.getElementById("chk-auto-speak").addEventListener("change", (e) => {
      this.config.autoSpeak = e.target.checked;
    });
    document.getElementById("chk-slow-speak").addEventListener("change", (e) => {
      this.config.slowSpeak = e.target.checked;
    });
    this.selectQuestionType.addEventListener("change", (e) => {
      this.config.questionType = e.target.value;
    });
    this.selectInputType.addEventListener("change", (e) => {
      this.config.inputType = e.target.value;
    });

    // Start & Navigation
    document.getElementById("btn-start-game").addEventListener("click", () => this.startGame());
    document.getElementById("btn-exit-play").addEventListener("click", () => this.exitToMenu());
    document.getElementById("btn-split-exit").addEventListener("click", () => this.exitToMenu());
    document.getElementById("btn-play-again").addEventListener("click", () => {
      window.mathAds.showInterstitial(() => this.startGame());
    });
    document.getElementById("btn-back-menu").addEventListener("click", () => this.exitToMenu());

    // Speak buttons
    document.getElementById("btn-speak-question").addEventListener("click", () => this.speakCurrentQuestion());
    document.getElementById("btn-split-speak").addEventListener("click", () => this.speakCurrentQuestion());

    // Choice buttons
    this.choiceButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.state.locked) return;
        const val = btn.dataset.val;
        this.submitAnswer(val, btn);
      });
    });

    // Keypad
    document.querySelectorAll("#keypad-grid .key-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.handleKeypadInput(btn.dataset.key));
    });
    document.getElementById("btn-keypad-submit").addEventListener("click", () => this.handleKeypadInput("ok"));

    // Split screen choices
    [...this.splitBtnsP1, ...this.splitBtnsP2].forEach((btn) => {
      btn.addEventListener("click", () => {
        if (this.state.locked) return;
        const player = Number(btn.dataset.player);
        const val = btn.dataset.val;
        this.handleSplitAnswer(player, val, btn);
      });
    });

    // Keyboard support for Laptop/PC
    window.addEventListener("keydown", (e) => {
      if (this.state.activeScreen !== "play" || this.state.locked) return;
      if (e.code === "Space") {
        e.preventDefault();
        this.speakCurrentQuestion();
        return;
      }
      if (this.config.inputType === "keypad" && this.state.currentQ?.type !== "compare") {
        if (e.key >= "0" && e.key <= "9") this.handleKeypadInput(e.key);
        else if (e.key === "Backspace") this.handleKeypadInput("clear");
        else if (e.key === "Enter") this.handleKeypadInput("ok");
      } else {
        const idx = ["1", "2", "3", "4"].indexOf(e.key);
        if (idx !== -1 && this.choiceButtons[idx] && !this.choiceButtons[idx].classList.contains("hidden")) {
          this.choiceButtons[idx].click();
        }
      }
    });

    // Shop modal
    document.getElementById("btn-open-shop").addEventListener("click", () => this.openShop());
    document.getElementById("btn-close-shop").addEventListener("click", () => {
      this.modalShop.classList.add("hidden");
    });

    // SEO Table Tabs
    document.querySelectorAll("#seo-table-tabs .seo-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        window.mathAudio.playPop();
        document.querySelectorAll("#seo-table-tabs .seo-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        this.renderSeoTable(Number(tab.dataset.n));
      });
    });
  }

  t(key) {
    return (window.MATH_I18N[this.lang] && window.MATH_I18N[this.lang][key]) || key;
  }

  toggleLanguage() {
    window.mathAudio.playPop();
    this.lang = this.lang === "vi" ? "en" : "vi";
    localStorage.setItem("kidsMath_lang", this.lang);
    this.applyLanguage();
    this.renderSeoTable(this.state.seoTable);
  }

  applyLanguage() {
    const dict = window.MATH_I18N[this.lang];
    document.documentElement.lang = this.lang;
    this.langFlagEl.textContent = this.lang === "vi" ? "🇻🇳" : "🇬🇧";
    this.langLabelEl.textContent = this.lang === "vi" ? "Tiếng Việt" : "English";
    this.playLangFlagEl.textContent = this.lang === "vi" ? "🇻🇳" : "🇬🇧";
    this.mascotGreetingEl.textContent = dict.greeting;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.getAttribute("data-i18n");
      if (dict[k]) el.textContent = dict[k];
    });

    this.applyPlayerNames && this.applyPlayerNames();

    // Hiện thông báo khi UI Tiếng Việt nhưng không có giọng vi-VN → tự động đọc bằng Tiếng Anh
    this._updateSpeechLangNotice();
  }

  /** Tên người chơi do người dùng nhập (nếu trống thì dùng nhãn mặc định theo ngôn ngữ) */
  applyPlayerNames() {
    const clean = (v) => String(v || "").trim().slice(0, 14);
    const i1 = document.getElementById("input-name1");
    const i2 = document.getElementById("input-name2");
    this.p1Name = clean(i1 && i1.value);
    this.p2Name = clean(i2 && i2.value);
    const dict = window.MATH_I18N[this.lang];
    const set = (id, name, key) => {
      const el = document.getElementById(id);
      if (el) el.textContent = name || dict[key];
    };
    set("split-name-p1", this.p1Name, "player1Label");
    set("split-name-p2", this.p2Name, "player2Label");
  }

  _updateSpeechLangNotice() {
    let notice = document.getElementById("speech-lang-notice");
    if (this.lang === "vi" && !window.mathAudio.hasViVoice()) {
      if (!notice) {
        notice = document.createElement("div");
        notice.id = "speech-lang-notice";
        notice.style.cssText = [
          "position:fixed",
          "top:62px",           /* ngay dưới top bar, KHÔNG che đáp án */
          "left:50%",
          "transform:translateX(-50%)",
          "z-index:800",
          "background:#1e293b",
          "color:#f8fafc",
          "padding:7px 16px",
          "border-radius:999px",
          "font-size:0.80rem",
          "font-weight:800",
          "box-shadow:0 4px 20px rgba(0,0,0,0.25)",
          "white-space:nowrap",
          "pointer-events:none",
          "opacity:1",
          "transition:opacity 0.6s ease"
        ].join(";");
        document.body.appendChild(notice);
      }
      notice.textContent = "🔊 Chưa có giọng Tiếng Việt → đọc bằng Tiếng Anh";
      notice.style.display = "block";
      notice.style.opacity = "1";

      // Tự động mờ dần và ẩn sau 4 giây
      clearTimeout(notice._hideTimer);
      notice._hideTimer = setTimeout(() => {
        notice.style.opacity = "0";
        setTimeout(() => { notice.style.display = "none"; }, 650);
      }, 4000);
    } else {
      if (notice) notice.style.display = "none";
    }
  }

  syncSetupVisibility() {
    const hasMulDiv = this.config.operations.includes("*") || this.config.operations.includes("/");
    this.timesTableBox.classList.toggle("hidden", !hasMulDiv);
    this.aiLevelBox.classList.toggle("hidden", this.config.mode !== "ai");
  }

  updateWalletUI() {
    this.walletStarsEl.textContent = this.stars;
    this.menuMascotEl.textContent = this.currentAvatar;
    this.stageMascotEl.textContent = this.currentAvatar;
    this.vsPlayerAvatar.textContent = this.currentAvatar;
  }

  showScreen(name) {
    this.state.activeScreen = name;
    Object.keys(this.screens).forEach((k) => {
      this.screens[k].classList.toggle("active", k === name);
    });
  }

  startGame() {
    window.mathAudio.playPop();
    this.clearTimers();

    this.state.questionIndex = 0;
    this.state.totalQuestions = this.config.mode === "speed" ? 999 : 10;
    this.state.score = 0;
    this.state.correctCount = 0;
    this.state.combo = 0;
    this.state.bestCombo = 0;
    this.state.earnedStars = 0;
    this.state.timeLeft = 60;
    this.state.mistakes = [];
    this.state.locked = false;
    this.state.botScore = 0;
    this.state.p1Score = 0;
    this.state.p2Score = 0;
    this.applyPlayerNames();
    try {
      localStorage.setItem("kidsMath_name1", this.p1Name);
      localStorage.setItem("kidsMath_name2", this.p2Name);
    } catch (e) {}

    if (this.config.mode === "split") {
      this.showScreen("split");
      this.splitScoreP1.textContent = "0";
      this.splitScoreP2.textContent = "0";
      this.nextQuestion();
      return;
    }

    this.showScreen("play");
    this.playScoreEl.textContent = "0";
    this.pillCombo.classList.add("hidden");
    this.stageFeedbackEl.textContent = this.t("readyMsg");

    // Timer for Speed Mode
    if (this.config.mode === "speed") {
      this.pillTimer.classList.remove("hidden");
      this.playTimerEl.textContent = "60s";
      this.state.timerId = setInterval(() => {
        this.state.timeLeft--;
        this.playTimerEl.textContent = `${this.state.timeLeft}s`;
        if (this.state.timeLeft <= 0) {
          this.finishGame();
        }
      }, 1000);
    } else {
      this.pillTimer.classList.add("hidden");
    }

    // AI Strip
    if (this.config.mode === "ai") {
      const bot = window.mathBot.getProfile(this.config.aiLevel, this.lang);
      this.aiVersusStrip.classList.remove("hidden");
      this.vsBotAvatar.textContent = bot.avatar;
      this.vsBotName.textContent = bot.name;
      this.vsPlayerScore.textContent = "0";
      this.vsBotScore.textContent = "0";
      this.vsBarPlayer.style.width = "50%";
    } else {
      this.aiVersusStrip.classList.add("hidden");
    }

    this.nextQuestion();
  }

  nextQuestion() {
    if (this.config.mode !== "speed" && this.state.questionIndex >= this.state.totalQuestions) {
      this.finishGame();
      return;
    }

    this.state.questionIndex++;
    this.state.locked = false;
    this.state.keypadValue = "";
    this.keypadDisplay.textContent = "?";

    const q = window.mathEngine.generateQuestion(this.config);
    this.state.currentQ = q;

    if (this.config.mode === "split") {
      this.splitRoundText.textContent = `${this.state.questionIndex} / ${this.state.totalQuestions}`;
      this.splitQP1.textContent = q.display;
      this.splitQP2.textContent = q.display;
      [...this.splitBtnsP1, ...this.splitBtnsP2].forEach((btn) => {
        btn.classList.remove("correct", "wrong");
        const idx = Number(btn.dataset.idx);
        const val = q.choices[idx];
        if (val === undefined) {
          btn.classList.add("hidden");
        } else {
          btn.classList.remove("hidden");
          btn.textContent = val;
          btn.dataset.val = String(val);
        }
      });
      if (this.config.autoSpeak) this.speakCurrentQuestion();
      return;
    }

    this.playProgressEl.textContent =
      this.config.mode === "speed"
        ? `#${this.state.questionIndex}`
        : `${this.state.questionIndex} / ${this.state.totalQuestions}`;

    this.questionTextEl.textContent = q.display;
    this.renderVisualHint(q);

    const useKeypad = this.config.inputType === "keypad" && q.type !== "compare";
    this.choicesGrid.classList.toggle("hidden", useKeypad);
    this.keypadWrapper.classList.toggle("hidden", !useKeypad);

    if (!useKeypad) {
      this.choiceButtons.forEach((btn, idx) => {
        btn.classList.remove("correct", "wrong");
        const val = q.choices[idx];
        if (val === undefined) {
          btn.classList.add("hidden");
        } else {
          btn.classList.remove("hidden");
          btn.textContent = val;
          btn.dataset.val = String(val);
        }
      });
    }

    if (this.config.autoSpeak) {
      this.speakCurrentQuestion();
    }

    if (this.config.mode === "ai") {
      window.mathBot.scheduleAnswer(this.config.aiLevel, (botCorrect) => {
        if (this.state.locked || this.state.activeScreen !== "play") return;
        if (botCorrect) {
          this.state.locked = true;
          this.state.botScore += 10;
          this.updateVersusUI();
          window.mathAudio.playWrong();
          const bot = window.mathBot.getProfile(this.config.aiLevel, this.lang);
          this.stageFeedbackEl.textContent =
            this.lang === "vi" ? `${bot.name} trả lời nhanh hơn rồi!` : `${bot.name} answered faster!`;
          setTimeout(() => this.nextQuestion(), 950);
        }
      });
    }
  }

  renderVisualHint(q) {
    if (!q.canVisual) {
      this.visualHintBox.classList.add("hidden");
      this.visualHintBox.innerHTML = "";
      return;
    }
    this.visualHintBox.classList.remove("hidden");
    const g1 = q.visualIcon.repeat(q.a);
    const g2 = q.visualIcon.repeat(q.b);
    const sym = window.mathEngine.opSymbol(q.op);
    this.visualHintBox.innerHTML = `<span class="visual-group">${g1}</span><span class="visual-op">${sym}</span><span class="visual-group">${g2}</span>`;
  }

  speakCurrentQuestion() {
    if (!this.state.currentQ) return;
    const effectiveLang = window.mathAudio.getEffectiveSpeechLang(this.lang);
    const text = window.buildMathSpeech(this.state.currentQ, effectiveLang, false);
    window.mathAudio.speak(text, effectiveLang, this.config.slowSpeak);
  }

  handleKeypadInput(key) {
    if (this.state.locked) return;
    window.mathAudio.playPop();
    if (key === "clear") {
      this.state.keypadValue = this.state.keypadValue.slice(0, -1);
      this.keypadDisplay.textContent = this.state.keypadValue || "?";
    } else if (key === "ok") {
      if (this.state.keypadValue === "") return;
      this.submitAnswer(this.state.keypadValue, this.keypadDisplay);
    } else if (this.state.keypadValue.length < 5) {
      this.state.keypadValue += key;
      this.keypadDisplay.textContent = this.state.keypadValue;
    }
  }

  submitAnswer(rawVal, targetEl) {
    const q = this.state.currentQ;
    const isCorrect = String(rawVal) === String(q.answer);

    if (isCorrect) {
      this.state.locked = true;
      window.mathBot.cancel();

      this.state.correctCount++;
      this.state.combo++;
      if (this.state.combo > this.state.bestCombo) this.state.bestCombo = this.state.combo;

      const bonus = this.state.combo >= 3 ? 2 : 1;
      this.state.earnedStars += bonus;
      this.state.score += 10 * bonus;
      this.playScoreEl.textContent = this.state.score;

      if (this.state.combo >= 2) {
        this.pillCombo.classList.remove("hidden");
        this.playComboEl.textContent = `x${this.state.combo}`;
        window.mathAudio.playCombo();
      } else {
        window.mathAudio.playCorrect();
      }

      if (targetEl) targetEl.classList.add("correct");
      this.stageMascotEl.classList.add("happy");
      setTimeout(() => this.stageMascotEl.classList.remove("happy"), 550);

      const praises = window.MATH_I18N[this.lang].praises;
      this.stageFeedbackEl.textContent = praises[Math.floor(Math.random() * praises.length)];

      if (this.config.mode === "ai") {
        this.state.score = this.state.score; // player score updated
        this.updateVersusUI();
      }

      this.burstConfetti();

      const advanceNext = () => {
        this.state.nextTimerId = setTimeout(() => {
          if (targetEl) targetEl.classList.remove("correct");
          if (this.state.activeScreen === "play") {
            this.nextQuestion();
          }
        }, 350);
      };

      if (this.config.autoSpeak) {
        // Dùng speakAnswer (đọc 2 phần riêng) để tránh Chrome cắt kết quả
        window.mathAudio.speakAnswer(q, window.mathAudio.getEffectiveSpeechLang(this.lang), this.config.slowSpeak, advanceNext);
      } else {
        this.state.nextTimerId = setTimeout(() => {
          if (targetEl) targetEl.classList.remove("correct");
          if (this.state.activeScreen === "play") {
            this.nextQuestion();
          }
        }, 900);
      }
    } else {
      this.state.combo = 0;
      this.pillCombo.classList.add("hidden");
      window.mathAudio.playWrong();
      if (targetEl) {
        targetEl.classList.add("wrong");
        setTimeout(() => targetEl.classList.remove("wrong"), 400);
      }

      const encourages = window.MATH_I18N[this.lang].encourages;
      this.stageFeedbackEl.textContent = encourages[Math.floor(Math.random() * encourages.length)];

      if (!this.state.mistakes.some((m) => m.display === q.display)) {
        this.state.mistakes.push({
          display: q.display.replace("?", q.answer)
        });
      }

      if (this.config.inputType === "keypad") {
        this.state.keypadValue = "";
        this.keypadDisplay.textContent = "?";
      }
    }
  }

  handleSplitAnswer(player, rawVal, btnEl) {
    const q = this.state.currentQ;
    if (String(rawVal) === String(q.answer)) {
      this.state.locked = true;
      btnEl.classList.add("correct");
      window.mathAudio.playCorrect();
      this.burstConfetti();

      if (player === 1) {
        this.state.p1Score += 10;
        this.splitScoreP1.textContent = this.state.p1Score;
      } else {
        this.state.p2Score += 10;
        this.splitScoreP2.textContent = this.state.p2Score;
      }
      this.state.earnedStars += 1;
      setTimeout(() => this.nextQuestion(), 800);
    } else {
      btnEl.classList.add("wrong");
      window.mathAudio.playWrong();
      setTimeout(() => btnEl.classList.remove("wrong"), 350);
    }
  }

  updateVersusUI() {
    this.vsPlayerScore.textContent = this.state.score;
    this.vsBotScore.textContent = this.state.botScore;
    const total = this.state.score + this.state.botScore;
    const pct = total === 0 ? 50 : Math.round((this.state.score / total) * 100);
    this.vsBarPlayer.style.width = `${Math.max(10, Math.min(90, pct))}%`;
  }

  finishGame() {
    this.clearTimers();
    window.mathAudio.playWin();
    this.burstConfetti(45);

    this.stars += this.state.earnedStars;
    localStorage.setItem("kidsMath_stars", String(this.stars));
    this.updateWalletUI();

    this.showScreen("result");

    if (this.config.mode === "ai") {
      const won = this.state.score >= this.state.botScore;
      this.resultTrophy.textContent = won ? "🏆" : "🌟";
      this.resultTitle.textContent = won ? this.t("resAiWinTitle") : this.t("resAiLoseTitle");
    } else if (this.config.mode === "split") {
      this.resultTrophy.textContent = "🏆";
      if (this.state.p1Score > this.state.p2Score) this.resultTitle.textContent = this.p1Name ? `${this.p1Name} ${this.lang === "vi" ? "Chiến Thắng!" : "Wins!"} 🦖` : this.t("resSplitP1Win");
      else if (this.state.p2Score > this.state.p1Score) this.resultTitle.textContent = this.p2Name ? `${this.p2Name} ${this.lang === "vi" ? "Chiến Thắng!" : "Wins!"} 🐼` : this.t("resSplitP2Win");
      else this.resultTitle.textContent = this.t("resSplitDraw");
    } else {
      this.resultTrophy.textContent = "🏆";
      this.resultTitle.textContent = this.t("resWinTitle");
    }

    this.resCorrect.textContent =
      this.config.mode === "speed"
        ? `${this.state.correctCount}`
        : `${this.state.correctCount} / ${this.state.totalQuestions}`;
    this.resStars.textContent = `+${this.state.earnedStars} ⭐`;
    this.resCombo.textContent = `🔥 ${this.state.bestCombo}`;

    if (this.state.mistakes.length > 0) {
      this.reviewMistakes.classList.remove("hidden");
      this.mistakesList.innerHTML = this.state.mistakes
        .map((m) => `<span class="mistake-chip">${m.display}</span>`)
        .join("");
    } else {
      this.reviewMistakes.classList.add("hidden");
    }
  }

  exitToMenu() {
    this.clearTimers();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    this.showScreen("menu");
  }

  clearTimers() {
    if (this.state.timerId) {
      clearInterval(this.state.timerId);
      this.state.timerId = null;
    }
    if (this.state.nextTimerId) {
      clearTimeout(this.state.nextTimerId);
      this.state.nextTimerId = null;
    }
    window.mathBot.cancel();
  }

  openShop() {
    window.mathAudio.playPop();
    this.shopStars.textContent = this.stars;
    this.avatarGrid.innerHTML = "";
    this.avatars.forEach((av) => {
      const unlocked = this.unlockedAvatars.includes(av.emoji);
      const selected = this.currentAvatar === av.emoji;
      const item = document.createElement("button");
      item.type = "button";
      item.className = `avatar-item ${selected ? "selected" : ""}`;
      item.innerHTML = `
        <span class="av-emoji">${av.emoji}</span>
        <strong>${this.lang === "en" ? av.nameEn : av.nameVi}</strong>
        <div class="av-price">${unlocked ? (selected ? "✓" : this.t("unlockedMsg")) : `${av.price} ⭐`}</div>
      `;
      item.addEventListener("click", () => {
        if (unlocked) {
          this.currentAvatar = av.emoji;
          localStorage.setItem("kidsMath_avatar", av.emoji);
          this.updateWalletUI();
          this.openShop();
        } else if (this.stars >= av.price) {
          this.stars -= av.price;
          this.unlockedAvatars.push(av.emoji);
          this.currentAvatar = av.emoji;
          localStorage.setItem("kidsMath_stars", String(this.stars));
          localStorage.setItem("kidsMath_unlocked", JSON.stringify(this.unlockedAvatars));
          localStorage.setItem("kidsMath_avatar", av.emoji);
          window.mathAudio.playWin();
          this.updateWalletUI();
          this.openShop();
        } else {
          window.mathAudio.playWrong();
          alert(this.t("needMoreStars"));
        }
      });
      this.avatarGrid.appendChild(item);
    });
    this.modalShop.classList.remove("hidden");
  }

  renderSeoTable(n) {
    this.state.seoTable = n;
    this.seoTimesGrid.innerHTML = "";
    for (let i = 1; i <= 10; i++) {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = "seo-math-pill";
      pill.innerHTML = `<span>${n} × ${i} = ${n * i}</span><span>🔊</span>`;
      pill.addEventListener("click", () => {
        window.mathAudio.playPop();
        const text =
          this.lang === "en"
            ? `${n} times ${i} equals ${n * i}`
            : `${n} nhân ${i} bằng ${n * i}`;
        window.mathAudio.speak(text, this.lang, this.config.slowSpeak);
      });
      this.seoTimesGrid.appendChild(pill);
    }
  }

  /* =========================================================
     CANVAS PHÁO HOA / SAO RƠI SINH ĐỘNG
     ========================================================= */
  resizeCanvas() {
    this.fxCanvas.width = window.innerWidth;
    this.fxCanvas.height = window.innerHeight;
  }

  burstConfetti(count = 24) {
    const colors = ["#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6"];
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.42;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 6;
      this.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3,
        size: 5 + Math.random() * 6,
        color: colors[i % colors.length],
        life: 1
      });
    }
    if (!this.fxAnimating) this.animateFx();
  }

  animateFx() {
    this.fxAnimating = true;
    const ctx = this.fxCtx;
    ctx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);

    this.particles = this.particles.filter((p) => p.life > 0);
    this.particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.22;
      p.life -= 0.022;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalAlpha = 1;

    if (this.particles.length > 0) {
      requestAnimationFrame(() => this.animateFx());
    } else {
      this.fxAnimating = false;
      ctx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  window.kidsMathGame = new KidsMathGame();
});
