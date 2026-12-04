/**
 * game.js - Bộ điều khiển chính Math Arena (VI / EN)
 */

class KidsMathGame {
  constructor() {
    // Đọc/ghi lưu trữ an toàn: bị chặn hoặc dữ liệu hỏng thì dùng giá trị mặc định
    this.lang = this.storeGet("kidsMath_lang", "vi") === "en" ? "en" : "vi";
    const savedStars = parseInt(this.storeGet("kidsMath_stars", "0"), 10);
    this.stars = Number.isFinite(savedStars) && savedStars > 0 ? savedStars : 0;
    const savedUnlocked = this.storeGetJSON("kidsMath_unlocked", ["🦖"]);
    this.unlockedAvatars = Array.isArray(savedUnlocked) && savedUnlocked.length ? savedUnlocked : ["🦖"];
    this.currentAvatar = this.storeGet("kidsMath_avatar", "🦖") || "🦖";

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
      sessionId: 0,
      firstTry: 0,
      questionWrong: false,
      diff: "easy",
      locked: false,
      currentQ: null,
      keypadValue: "",
      mistakes: [],
      botScore: 0,
      p1Score: 0,
      p2Score: 0,
      seoTable: 2,
      tablePractice: "all",
      tablePracticeBs: [],
      replayMode: false,
      replayQueue: [],
      replayCorrect: 0
    };


    this.initDOM();
    this.bindEvents();
    try {
      const i1 = document.getElementById("input-name1");
      const i2 = document.getElementById("input-name2");
      if (i1) i1.value = this.storeGet("kidsMath_name1", "");
      if (i2) i2.value = this.storeGet("kidsMath_name2", "");
    } catch (e) {}
    this.applyLanguage();
    this.updateWalletUI();
    this.renderSeoTable(2);
    this.syncSetupVisibility();
  }

  /** Bọc localStorage: ưu tiên SafeStorage, không bao giờ ném lỗi */
  storeGet(key, fallback) {
    try {
      if (window.SafeStorage) return window.SafeStorage.get(key, fallback);
      const v = localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) { return fallback; }
  }

  storeGetJSON(key, fallback) {
    try {
      const raw = this.storeGet(key, null);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  storeSet(key, value) {
    try {
      if (window.SafeStorage) return window.SafeStorage.set(key, value);
      localStorage.setItem(key, String(value));
      return true;
    } catch (e) { return false; }
  }

  initDOM() {
    this.screens = {
      menu: document.getElementById("screen-menu"),
      play: document.getElementById("screen-play"),
      split: document.getElementById("screen-split"),
      result: document.getElementById("screen-result")
    };

    this.fxCanvas = document.getElementById("fx-canvas");
    this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext("2d") : null;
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
          const cmin = Math.max(0, Math.floor(Number(this.inputMin.value) || 0));
          const cmax = Math.max(cmin + 1, Math.floor(Number(this.inputMax.value) || 20));
          this.config.min = cmin;
          this.config.max = cmax;
          this.inputMin.value = String(cmin);
          this.inputMax.value = String(cmax);
        } else {
          this.customRangeBox.classList.add("hidden");
          this.config.min = Number(btn.dataset.min);
          this.config.max = Number(btn.dataset.max);
        }
      });
    });

    // Chuẩn hóa min/max: min >= 0, max > min và cập nhật lại giá trị hiển thị trong ô nhập
    const syncRangeInputs = () => {
      const min = Math.max(0, Math.floor(Number(this.inputMin.value) || 0));
      const max = Math.max(min + 1, Math.floor(Number(this.inputMax.value) || 10));
      this.config.min = min;
      this.config.max = max;
      this.inputMin.value = String(min);
      this.inputMax.value = String(max);
    };
    this.inputMin.addEventListener("change", syncRangeInputs);
    this.inputMax.addEventListener("change", syncRangeInputs);

    // Lộ trình lớp 1–5: áp một bộ cấu hình có sẵn (phép tính, phạm vi, dạng bài)
    document.querySelectorAll("#grade-path .grade-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.applyGrade(Number(btn.dataset.grade)));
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

    document.querySelectorAll("#table-practice-options .table-practice-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.mathAudio.playPop();
        document.querySelectorAll("#table-practice-options .table-practice-option").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.state.tablePractice = btn.dataset.table;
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
    this.bindContinueSaved();
    document.getElementById("btn-exit-play").addEventListener("click", () => this.exitToMenu());
    document.getElementById("btn-split-exit").addEventListener("click", () => this.exitToMenu());
    document.getElementById("btn-play-again").addEventListener("click", () => {
      window.mathAds.showInterstitial(() => this.startGame());
    });
    document.getElementById("btn-review-wrong-again").addEventListener("click", () => this.startMistakeReview());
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
        else if (e.key === "-" && !this.config.noNegative) this.handleKeypadInput("-");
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
    this.storeSet("kidsMath_lang", this.lang);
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

  /** Bộ cấu hình theo lớp (tham khảo chương trình phổ thông, chỉ mang tính gợi ý luyện tập) */
  applyGrade(grade) {
    const G = {
      1: { ops: ["+", "-"], max: 10, qType: "standard", noNeg: true },
      2: { ops: ["+", "-"], max: 100, qType: "standard", noNeg: true },
      3: { ops: ["+", "-", "*", "/"], max: 100, qType: "standard", noNeg: true },
      4: { ops: ["+", "-", "*", "/"], max: 1000, qType: "mixed", noNeg: true },
      5: { ops: ["+", "-", "*", "/"], max: 1000, qType: "word", noNeg: true }
    }[grade];
    if (!G) return;
    window.mathAudio.playPop();
    this.config.operations = G.ops.slice();
    document.querySelectorAll("#op-selector .op-btn").forEach((b) => b.classList.toggle("active", G.ops.includes(b.dataset.op)));
    this.config.min = 0;
    this.config.max = G.max;
    document.querySelectorAll("#range-presets .preset-btn").forEach((b) => b.classList.toggle("active", !b.dataset.custom && Number(b.dataset.min) === 0 && Number(b.dataset.max) === G.max));
    this.customRangeBox.classList.add("hidden");
    this.config.questionType = G.qType;
    this.selectQuestionType.value = G.qType;
    this.config.noNegative = G.noNeg;
    const neg = document.getElementById("chk-no-negative");
    if (neg) neg.checked = G.noNeg;
    this.config.timesTable = "all";
    document.querySelectorAll("#times-pills .times-pill").forEach((b) => b.classList.toggle("active", b.dataset.table === "all"));
    document.querySelectorAll("#grade-path .grade-btn").forEach((b) => b.classList.toggle("active", Number(b.dataset.grade) === grade));
    this.syncSetupVisibility();
  }

  syncSetupVisibility() {
    const hasMulDiv = this.config.operations.includes("*") || this.config.operations.includes("/");
    this.timesTableBox.classList.toggle("hidden", !hasMulDiv);
    this.aiLevelBox.classList.toggle("hidden", this.config.mode !== "ai");
    document.getElementById("table-practice-picker").classList.toggle("hidden", this.config.mode !== "tables");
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

  bindContinueSaved() {
    const button = document.getElementById("btn-continue-saved");
    if (!button) return;
    try {
      const saved = JSON.parse(localStorage.getItem("hoctoan_last_match"));
      const validOps = ["+", "-", "*", "/"];
      if (!saved || !Array.isArray(saved.operations) || !saved.operations.length || saved.operations.some(op => !validOps.includes(op)) || !Number.isInteger(saved.min) || !Number.isInteger(saved.max) || saved.min < 0 || saved.max <= saved.min || !["zen", "speed", "ai", "split"].includes(saved.mode) || !["easy", "medium", "hard"].includes(saved.aiLevel) || !["standard", "missing", "compare", "word", "mixed"].includes(saved.questionType) || !["choice", "keypad"].includes(saved.inputType) || (saved.timesTable !== "all" && !/^[2-9]$/.test(String(saved.timesTable)))) return;
      const opNames = { "+": this.t("opAdd"), "-": this.t("opSub"), "*": this.t("opMul"), "/": this.t("opDiv") };
      const modeNames = { zen: "Luy\u1ec7n t\u1eadp", speed: "60 gi\u00e2y", ai: "Bot", split: "Hai ng\u01b0\u1eddi" };
      button.textContent = `\u25b6 Ch\u01a1i ti\u1ebfp: ${saved.operations.map(op => opNames[op]).join("/")} \u00b7 ${saved.min}-${saved.max} \u00b7 ${modeNames[saved.mode]}`;
      button.hidden = false;
      button.addEventListener("click", () => {
        this.config.operations = saved.operations.slice(); this.config.min = saved.min; this.config.max = saved.max;
        this.config.timesTable = saved.timesTable; this.config.mode = saved.mode; this.config.aiLevel = saved.aiLevel;
        this.config.questionType = saved.questionType; this.config.inputType = saved.inputType;
        document.querySelectorAll("#op-selector .op-btn").forEach(b => b.classList.toggle("active", saved.operations.includes(b.dataset.op)));
        document.querySelectorAll("#range-presets .preset-btn").forEach(b => b.classList.toggle("active", b.dataset.min === String(saved.min) && b.dataset.max === String(saved.max) || b.dataset.custom === "true" && !["10", "20", "100", "1000"].includes(String(saved.max))));
        const preset = document.querySelector(`#range-presets .preset-btn[data-min="${saved.min}"][data-max="${saved.max}"]`);
        if (preset) preset.classList.add("active"); else { document.querySelector('#range-presets [data-custom="true"]')?.classList.add("active"); this.customRangeBox.classList.remove("hidden"); this.inputMin.value = saved.min; this.inputMax.value = saved.max; }
        document.querySelectorAll("#mode-selector .mode-btn").forEach(b => b.classList.toggle("active", b.dataset.mode === saved.mode));
        document.querySelectorAll("#ai-pills .ai-pill").forEach(b => b.classList.toggle("active", b.dataset.ai === saved.aiLevel));
        document.querySelectorAll("#times-pills .times-pill").forEach(b => b.classList.toggle("active", b.dataset.table === String(saved.timesTable)));
        this.selectQuestionType.value = saved.questionType; this.selectInputType.value = saved.inputType;
        this.syncSetupVisibility(); this.state.replayMode = false; this.startGame();
      });
    } catch (e) {}
  }

  startGame() {
    if (!this.state.replayMode) {
      try { localStorage.setItem("hoctoan_last_match", JSON.stringify({ operations: this.config.operations, min: this.config.min, max: this.config.max, timesTable: this.config.timesTable, mode: this.config.mode, aiLevel: this.config.aiLevel, questionType: this.config.questionType, inputType: this.config.inputType, diff: this.computeDifficulty() })); } catch (e) {}
    }
    window.mathAudio.playPop();
    this.clearTimers();
    // Token ván mới: mọi callback trễ của ván cũ (bot, split, giọng đọc) sẽ bị bỏ qua
    this.state.sessionId++;
    try { if (window.MiniGameBridge && !this.state.replayMode) MiniGameBridge.startRound(); } catch (e) {}

    const replayMode = this.state.replayMode;
    this.state.diff = this.computeDifficulty();
    this.state.firstTry = 0;
    this.state.questionWrong = false;
    this.state.questionIndex = 0;
    this.state.totalQuestions = replayMode ? this.state.replayQueue.length : this.config.mode === "speed" ? 999 : 10;
    if (!replayMode && this.config.mode === "tables") this.state.tablePracticeBs = this.shuffle(Array.from({ length: 10 }, (_, i) => i + 1));
    this.state.score = 0;
    this.state.correctCount = 0;
    this.state.combo = 0;
    this.state.bestCombo = 0;
    this.state.earnedStars = 0;
    this.state.timeLeft = 60;
    if (!replayMode) this.state.mistakes = [];
    this.state.replayCorrect = 0;
    this.state.locked = false;
    this.state.botScore = 0;
    this.state.p1Score = 0;
    this.state.p2Score = 0;
    this.applyPlayerNames();
    this.storeSet("kidsMath_name1", this.p1Name);
    this.storeSet("kidsMath_name2", this.p2Name);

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
    if (this.config.mode === "speed" && !replayMode) {
      this.pillTimer.classList.remove("hidden");
      this.playTimerEl.textContent = "60s";
      this.state.timerId = setInterval(() => {
        this.state.timeLeft--;
        this.playTimerEl.textContent = `${this.state.timeLeft}s`;
        if (this.state.timeLeft <= 0) {
          this.state.timeLeft = 0;
          this.finishGame();
        }
      }, 1000);
    } else {
      this.pillTimer.classList.add("hidden");
    }

    // AI Strip
    if (this.config.mode === "ai" && !this.state.replayMode) {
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

  startMistakeReview() {
    const queue = this.state.mistakes.map((mistake) => mistake.question).filter(Boolean);
    if (!queue.length) return;
    this.state.replayQueue = queue;
    this.state.replayMode = true;
    this.startGame();
  }

  /** Độ khó suy ra từ phạm vi số & phép toán: easy | medium | hard */
  computeDifficulty() {
    const ops = this.config.operations || [];
    const hasMulDiv = ops.includes("*") || ops.includes("/");
    const max = Number(this.config.max) || 10;
    let level = max > 100 ? 2 : max > 20 ? 1 : 0;
    if (hasMulDiv) level += 1;
    return level >= 2 ? "hard" : level === 1 ? "medium" : "easy";
  }

  nextQuestion() {
    // Ván đã kết thúc / đã thoát menu thì không chạy tiếp (chặn timer mồ côi)
    if (this.state.activeScreen !== "play" && this.state.activeScreen !== "split") return;
    if (this.config.mode !== "speed" && this.state.questionIndex >= this.state.totalQuestions) {
      this.finishGame();
      return;
    }

    this.state.questionIndex++;
    this.state.locked = false;
    this.state.questionWrong = false;
    this.state.keypadValue = "";
    this.keypadDisplay.textContent = "?";

    const q = this.state.replayMode
      ? this.state.replayQueue[this.state.questionIndex - 1]
      : this.config.mode === "tables" ? this.generateTablePracticeQuestion() : window.mathEngine.generateQuestion({ ...this.config, lang: this.lang });
    this.state.currentQ = q;

    if (this.config.mode === "split") {
      this.splitRoundText.textContent = `${this.state.questionIndex} / ${this.state.totalQuestions}`;
      this.splitQP1.textContent = q.display;
      this.splitQP2.textContent = q.display;
      [this.splitQP1, this.splitQP2].forEach((el) => {
        el.classList.remove("juice-question");
        void el.offsetWidth;
        el.classList.add("juice-question");
        setTimeout(() => el.classList.remove("juice-question"), 420);
      });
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
    this.questionTextEl.classList.toggle("is-story", Boolean(q.story));
    this.questionTextEl.classList.remove("juice-question");
    void this.questionTextEl.offsetWidth;
    this.questionTextEl.classList.add("juice-question");
    setTimeout(() => this.questionTextEl.classList.remove("juice-question"), 420);
    this.renderVisualHint(q);

    const useKeypad = this.config.inputType === "keypad" && q.type !== "compare";
    this.choicesGrid.classList.toggle("hidden", useKeypad);
    this.keypadWrapper.classList.toggle("hidden", !useKeypad);
    // Phím âm chỉ hiện khi có thể ra đáp án âm (tắt "Trừ không ra số âm" và có phép trừ)
    const negBtn = document.getElementById("btn-key-neg");
    if (negBtn) {
      const canNeg = !this.config.noNegative && (this.config.operations || []).includes("-");
      negBtn.classList.toggle("hidden", !canNeg);
    }

    if (!useKeypad) {
      this.choiceButtons.forEach((btn, idx) => {
        btn.classList.remove("correct", "wrong");
        btn.disabled = false;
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

    if (this.config.mode === "ai" && !this.state.replayMode) {
      const sid = this.state.sessionId;
      window.mathBot.scheduleAnswer(this.config.aiLevel, (botCorrect) => {
        if (sid !== this.state.sessionId || this.state.locked || this.state.activeScreen !== "play") return;
        if (botCorrect) {
          this.state.locked = true;
          this.state.botScore += 10;
          this.updateVersusUI();
          window.mathAudio.playWrong();
          const bot = window.mathBot.getProfile(this.config.aiLevel, this.lang);
          this.stageFeedbackEl.textContent =
            this.lang === "vi" ? `${bot.name} trả lời nhanh hơn rồi!` : `${bot.name} answered faster!`;
          // Bot cướp câu: không đụng tới combo/correctCount của người chơi
          this.state.nextTimerId = setTimeout(() => {
            this.state.nextTimerId = null;
            if (sid === this.state.sessionId) this.nextQuestion();
          }, 950);
        }
      });
    }
  }

  shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }

  generateTablePracticeQuestion() {
    const b = this.state.tablePracticeBs[this.state.questionIndex - 1];
    const a = this.state.tablePractice === "all" ? 2 + Math.floor(Math.random() * 8) : Number(this.state.tablePractice);
    const answer = a * b;
    const candidates = [answer - a, answer + a, a * Math.max(1, b - 1), a * Math.min(10, b + 1)];
    const choices = [...new Set(candidates.filter((n) => Number.isInteger(n) && n >= 0 && n !== answer))];
    while (choices.length < 3) {
      const offset = (choices.length + 1) * a;
      const candidate = answer + (choices.length % 2 ? offset : -offset);
      if (candidate >= 0 && candidate !== answer && !choices.includes(candidate)) choices.push(candidate);
    }
    const options = this.shuffle([answer, ...choices.slice(0, 3)]);
    return { type: "standard", a, b, op: "*", result: answer, answer, display: `${a} × ${b} = ?`, choices: options, canVisual: false };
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
    // Đang khóa (đọc đáp án / chờ chuyển câu) thì không đọc chen để khỏi làm đứt chuỗi chuyển câu
    if (!this.state.currentQ || this.state.locked) return;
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
      // Chỉ nhận số nguyên hợp lệ (không nhận "-" đơn lẻ)
      if (!/^-?\d+$/.test(this.state.keypadValue)) return;
      this.submitAnswer(this.state.keypadValue, this.keypadDisplay);
    } else if (key === "-") {
      // Phím âm: chỉ khi được phép ra đáp án âm; bấm lại để bỏ dấu
      if (this.config.noNegative) return;
      const v = this.state.keypadValue;
      this.state.keypadValue = v.startsWith("-") ? v.slice(1) : (v.length < 5 ? "-" + v : v);
      this.keypadDisplay.textContent = this.state.keypadValue || "?";
    } else if (/^\d$/.test(key) && this.state.keypadValue.length < 5) {
      const v = this.state.keypadValue;
      // Chặn số 0 đứng đầu vô nghĩa: "0" + số → thay bằng số mới; "0" + "0" → bỏ qua
      if (v === "0" || v === "-0") {
        if (key === "0") return;
        this.state.keypadValue = v.slice(0, -1) + key;
      } else {
        this.state.keypadValue = v + key;
      }
      this.keypadDisplay.textContent = this.state.keypadValue;
    }
  }

  /** 6D.6: lời giải ngắn, dễ hiểu cho câu làm sai (theo ngôn ngữ đang chọn). */
  explainQuestion(q) {
    const en = this.lang === "en";
    const sym = { "+": "+", "-": "−", "*": "×", "/": "÷" };
    const op = q.op;
    if (q.type === "compare") {
      return en
        ? `Work out the left side first: ${q.leftText} = ${q.leftVal}. Then compare ${q.leftVal} with ${q.right}.`
        : `Tính vế trái trước: ${q.leftText} = ${q.leftVal}. Rồi so sánh ${q.leftVal} với ${q.right}.`;
    }
    const a = q.a, b = q.b, r = q.result;
    if (q.type === "missing") {
      return en
        ? `Think backwards: ${a} ${sym[op] || op} ? = ${r}, so the missing number is ${b}.`
        : `Nghĩ ngược lại: ${a} ${sym[op] || op} ? = ${r}, nên số còn thiếu là ${b}.`;
    }
    if (op === "+") return en ? `Start at ${a} and count up ${b} more: ${a} + ${b} = ${r}.` : `Bắt đầu từ ${a}, đếm thêm ${b}: ${a} + ${b} = ${r}.`;
    if (op === "-") return en ? `Start at ${a} and take away ${b}: ${a} − ${b} = ${r}.` : `Có ${a}, bớt đi ${b}: ${a} − ${b} = ${r}.`;
    if (op === "*") return en ? `${a} groups of ${b}: ${a} × ${b} = ${r}.` : `${a} nhóm, mỗi nhóm ${b}: ${a} × ${b} = ${r}.`;
    if (op === "/") return en ? `${a} ÷ ${b} = ${r} because ${r} × ${b} = ${a}.` : `${a} ÷ ${b} = ${r} vì ${r} × ${b} = ${a}.`;
    return "";
  }

  submitAnswer(rawVal, targetEl) {
    const q = this.state.currentQ;
    if (!q || this.state.locked) return;
    // So sánh bằng số (parseInt) để "07" = 7; câu so sánh (<, =, >) so chuỗi
    const isCorrect =
      q.type === "compare"
        ? String(rawVal) === String(q.answer)
        : /^-?\d+$/.test(String(rawVal).trim()) && parseInt(rawVal, 10) === Number(q.answer);
    const sid = this.state.sessionId;
    const isChoiceBtn = targetEl && targetEl !== this.keypadDisplay;

    if (isCorrect) {
      this.state.locked = true;
      window.mathBot.cancel();

      // Chỉ câu đúng ngay lần đầu mới tính correctCount / combo / điểm / sao
      const firstTry = !this.state.questionWrong;
      let bonus = 0;
      if (this.state.replayMode) {
        this.state.replayCorrect++;
      } else if (firstTry) {
        this.state.correctCount++;
        this.state.firstTry++;
        this.state.combo++;
        if (this.state.combo > this.state.bestCombo) this.state.bestCombo = this.state.combo;
        bonus = this.state.combo >= 3 ? 2 : 1;
        this.state.earnedStars += bonus;
        this.state.score += 10 * bonus;
        this.playScoreEl.textContent = this.state.score;
      }

      if (!this.state.replayMode && firstTry && this.state.combo >= 2) {
        this.pillCombo.classList.remove("hidden");
        this.playComboEl.textContent = `x${this.state.combo}`;
        window.mathAudio.playCombo();
      } else {
        window.mathAudio.playCorrect();
      }

      if (targetEl) {
        targetEl.classList.add("correct");
        targetEl.classList.remove("juice-answer-pop");
        void targetEl.offsetWidth;
        targetEl.classList.add("juice-answer-pop");
        setTimeout(() => targetEl.classList.remove("juice-answer-pop"), 420);
      }
      this.stageMascotEl.classList.add("happy");
      setTimeout(() => this.stageMascotEl.classList.remove("happy"), 550);

      const praises = window.MATH_I18N[this.lang].praises;
      this.stageFeedbackEl.textContent = praises[Math.floor(Math.random() * praises.length)];

      if (this.config.mode === "ai") {
        this.updateVersusUI();
      }

      if (typeof FX !== "undefined") {
        if (targetEl && FX.pop) FX.pop(targetEl);
        if (this.state.combo >= 2 && FX.floatText) FX.floatText(`COMBO x${this.state.combo}`, window.innerWidth / 2, window.innerHeight * 0.3);
      }

      // Chuyển câu kế: kiểm tra token ván + màn hình để không chạy sau khi thoát / hết giờ
      const advance = () => {
        if (sid !== this.state.sessionId) return;
        if (this.state.nextTimerId) clearTimeout(this.state.nextTimerId);
        this.state.nextTimerId = setTimeout(() => {
          this.state.nextTimerId = null;
          if (targetEl) targetEl.classList.remove("correct");
          if (sid === this.state.sessionId && this.state.activeScreen === "play") {
            this.nextQuestion();
          }
        }, 350);
      };

      if (this.config.autoSpeak) {
        // Dùng speakAnswer (đọc 2 phần riêng) để tránh Chrome cắt kết quả
        window.mathAudio.speakAnswer(q, window.mathAudio.getEffectiveSpeechLang(this.lang), this.config.slowSpeak, advance);
      } else {
        this.state.nextTimerId = setTimeout(() => {
          this.state.nextTimerId = null;
          if (targetEl) targetEl.classList.remove("correct");
          if (sid === this.state.sessionId && this.state.activeScreen === "play") {
            this.nextQuestion();
          }
        }, 900);
      }
    } else {
      this.state.combo = 0;
      this.pillCombo.classList.add("hidden");
      window.mathAudio.playWrong();
      if (typeof FX !== "undefined" && targetEl && FX.shake) FX.shake(targetEl);
      if (targetEl) {
        targetEl.classList.remove("juice-answer-shake");
        void targetEl.offsetWidth;
        targetEl.classList.add("juice-answer-shake");
        setTimeout(() => targetEl.classList.remove("juice-answer-shake"), 360);
        targetEl.classList.add("wrong");
        if (isChoiceBtn) {
          // Khóa nút sai đã bấm để không bấm lại (đến khi sang câu mới)
          targetEl.disabled = true;
        } else {
          setTimeout(() => targetEl.classList.remove("wrong"), 400);
        }
      }

      const encourages = window.MATH_I18N[this.lang].encourages;
      this.stageFeedbackEl.textContent = encourages[Math.floor(Math.random() * encourages.length)];

      // Ghi câu sai đúng một lần cho mỗi câu hỏi (dedupe theo q.display)
      if (!this.state.questionWrong) {
        this.state.questionWrong = true;
        if (!this.state.mistakes.some((m) => m.key === q.display)) {
          this.state.mistakes.push({
            key: q.display,
            display: q.display.replace("?", q.answer),
            explain: this.explainQuestion(q),
            question: q
          });
        }
      }
      if (this.state.replayMode) {
        this.stageFeedbackEl.textContent = `${encourages[Math.floor(Math.random() * encourages.length)]} 💡 ${this.explainQuestion(q)}`;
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
      btnEl.classList.remove("juice-answer-pop");
      void btnEl.offsetWidth;
      btnEl.classList.add("juice-answer-pop");
      setTimeout(() => btnEl.classList.remove("juice-answer-pop"), 420);
      window.mathAudio.playCorrect();
      if (typeof FX !== "undefined") {
        if (btnEl && FX.pop) FX.pop(btnEl);
        
      }

      if (player === 1) {
        this.state.p1Score += 10;
        this.splitScoreP1.textContent = this.state.p1Score;
      } else {
        this.state.p2Score += 10;
        this.splitScoreP2.textContent = this.state.p2Score;
      }
      this.state.earnedStars += 1;
      const sid = this.state.sessionId;
      this.state.nextTimerId = setTimeout(() => {
        this.state.nextTimerId = null;
        if (sid === this.state.sessionId) this.nextQuestion();
      }, 800);
    } else {
      btnEl.classList.add("wrong");
      btnEl.classList.remove("juice-answer-shake");
      void btnEl.offsetWidth;
      btnEl.classList.add("juice-answer-shake");
      setTimeout(() => btnEl.classList.remove("juice-answer-shake"), 360);
      window.mathAudio.playWrong();
      if (typeof FX !== "undefined" && FX.shake) FX.shake(btnEl);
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

  /**
   * Điểm gửi Portal = (câu đúng lần đầu*10 + combo tốt nhất*5) * hệ số độ khó.
   * TRẦN thô: ván 10 câu = 150, speed (60s) = 600; hệ số easy x1 / medium x1.5 / hard x2
   * => tối đa 150/225/300 (zen, ai) và 600/900/1200 (speed).
   */
  computeSubmitScore() {
    const rawCap = this.config.mode === "speed" ? 600 : 150;
    const mult = { easy: 1, medium: 1.5, hard: 2 }[this.state.diff] || 1;
    const raw = Math.min(rawCap, Math.max(0, this.state.firstTry * 10 + this.state.bestCombo * 5));
    return Math.max(0, Math.round(raw * mult));
  }

  finishGame() {
    // Chỉ kết thúc một lần, và chỉ khi đang trong ván
    if (this.state.activeScreen !== "play" && this.state.activeScreen !== "split") return;
    this.clearTimers();
    if (this.state.replayMode) {
      const total = this.state.replayQueue.length;
      this.state.replayMode = false;
      this.state.replayQueue = [];
      this.state.mistakes = [];
      this.reviewMistakes.classList.add("hidden");
      this.resultTrophy.textContent = "✅";
      this.resultTitle.textContent = "Đã sửa " + this.state.replayCorrect + "/" + total + " câu";
      this.resultSubtitle.textContent = "Con đã hoàn thành lượt ôn tập!";
      document.getElementById("btn-review-wrong-again").classList.add("hidden");
      this.showScreen("result");
      return;
    }
    const hasResultScreen = typeof ResultScreen !== "undefined" && ResultScreen.show;
    if (!hasResultScreen) {
      window.mathAudio.playWin();
      if (typeof FX !== "undefined" && FX.preset) FX.preset("win");
    }

    // Hòa không phải thắng
    const aiWon = this.state.score > this.state.botScore;
    try {
      // Chế độ 2 người chung máy (split) không tính điểm
      if (window.MiniGameBridge && this.config.mode !== "split") {
        const won = this.config.mode === "ai" ? aiWon : true;
        MiniGameBridge.submitScore({
          mode: this.config.mode === "tables" ? "zen" : this.config.mode,
          score: this.computeSubmitScore(),
          isWin: won,
          meta: { diff: this.state.diff, usedUndo: false, usedHint: false }
        });
        // Chiến tích chỉ cho độ khó >= trung bình (bestCombo là chuỗi đúng-lần-đầu liên tiếp)
        if (this.state.diff !== "easy") {
          MiniGameBridge.unlockAchievement({ achievementKey: "math_genius", value: this.state.bestCombo });
        }
        if (this.config.mode !== "speed" && this.config.mode !== "split" && !this.state.replayMode && this.state.totalQuestions >= 10 && this.state.mistakes.length === 0) {
          MiniGameBridge.unlockAchievement({ achievementKey: "math_perfect", value: 1 });
        }
        if (this.config.mode === "ai" && this.config.aiLevel === "hard" && won) {
          MiniGameBridge.unlockAchievement({ achievementKey: "math_bot_hard", value: 1 });
        }
      }
    } catch (e) {}

    this.stars += this.state.earnedStars;
    this.storeSet("kidsMath_stars", String(this.stars));
    this.updateWalletUI();

    let resultTitle;
    let resultWon = this.config.mode === "split"
      ? this.state.p1Score > this.state.p2Score
      : this.config.mode === "ai" ? aiWon : true;
    if (this.config.mode === "ai") {
      const won = aiWon;
      resultTitle = won ? this.t("resAiWinTitle") : this.t("resAiLoseTitle");
    } else if (this.config.mode === "split") {
      if (this.state.p1Score > this.state.p2Score) resultTitle = this.p1Name ? `${this.p1Name} ${this.lang === "vi" ? "Chiến Thắng!" : "Wins!"} 🦖` : this.t("resSplitP1Win");
      else if (this.state.p2Score > this.state.p1Score) resultTitle = this.p2Name ? `${this.p2Name} ${this.lang === "vi" ? "Chiến Thắng!" : "Wins!"} 🐼` : this.t("resSplitP2Win");
      else resultTitle = this.t("resSplitDraw");
    } else {
      resultTitle = this.t("resWinTitle");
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
        .map((m) => `<div class="mistake-item"><span class="mistake-chip">${m.display}</span>${m.explain ? `<small class="mistake-explain">💡 ${m.explain}</small>` : ""}</div>`)
        .join("");
    } else {
      this.reviewMistakes.classList.add("hidden");
    }
    document.getElementById("btn-review-wrong-again").classList.toggle("hidden", this.state.mistakes.length === 0);

    if (hasResultScreen) {
      const resultScore = this.config.mode === "split" ? this.state.p1Score : this.computeSubmitScore();
      const bestMode = this.config.mode === "tables" ? "zen" : this.config.mode;
      const bestKey = `kidsMath_best_${bestMode}_${this.state.diff}`;
      const previousBest = Number(this.storeGet(bestKey, "0")) || 0;
      this.storeSet(bestKey, String(Math.max(previousBest, resultScore)));
      const resultStars = this.config.mode === "tables"
        ? (this.state.correctCount >= 9 ? 3 : this.state.correctCount >= 7 ? 2 : 1)
        : this.config.mode === "speed"
        ? (this.state.correctCount >= 20 ? 3 : this.state.correctCount >= 12 ? 2 : this.state.correctCount >= 5 ? 1 : 0)
        : Math.max(0, Math.min(3, Math.round(this.state.correctCount / Math.max(1, this.state.totalQuestions) * 3)));
      ResultScreen.show({
        title: resultTitle,
        isWin: resultWon,
        score: resultScore,
        scoreLabel: this.lang === "vi" ? "điểm" : "points",
        stars: resultStars,
        best: previousBest,
        stats: [
          { label: this.lang === "vi" ? "Câu đúng" : "Correct", value: this.config.mode === "speed" ? this.state.correctCount : `${this.state.correctCount}/${this.state.totalQuestions}` },
          { label: this.lang === "vi" ? "Combo cao nhất" : "Best combo", value: this.state.bestCombo },
          { label: this.lang === "vi" ? "Sao nhận được" : "Stars earned", value: this.state.earnedStars }
        ],
        onReplay: () => window.mathAds.showInterstitial(() => this.startGame()),
        replayLabel: this.lang === "vi" ? "Chơi ván mới" : "Play again",
        extraAction: this.state.mistakes.length ? {
          label: this.lang === "vi" ? "🔁 Làm lại các câu sai" : "🔁 Retry mistakes",
          onClick: () => this.startMistakeReview()
        } : null
      });
    } else {
      this.showScreen("result");
      this.resultTrophy.textContent = resultWon ? "🏆" : "🌟";
      this.resultTitle.textContent = resultTitle;
    }
  }

  exitToMenu() {
    this.clearTimers();
    this.state.sessionId++; // vô hiệu mọi callback trễ còn sót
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
    // Hủy giọng đọc + callback trễ + keepAlive
    try { window.mathAudio.stopAll(); } catch (e) {}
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
          this.storeSet("kidsMath_avatar", av.emoji);
          this.updateWalletUI();
          this.openShop();
        } else if (this.stars >= av.price) {
          this.stars -= av.price;
          this.unlockedAvatars.push(av.emoji);
          this.currentAvatar = av.emoji;
          this.storeSet("kidsMath_stars", String(this.stars));
          this.storeSet("kidsMath_unlocked", JSON.stringify(this.unlockedAvatars));
          this.storeSet("kidsMath_avatar", av.emoji);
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
    if (this.fxCanvas) {
      this.fxCanvas.width = window.innerWidth;
      this.fxCanvas.height = window.innerHeight;
    }
  }

  burstConfetti() {
    if (typeof FX !== "undefined" && FX.preset) FX.preset("win");
  }

}

document.addEventListener("DOMContentLoaded", () => {
  window.kidsMathGame = new KidsMathGame();
});
