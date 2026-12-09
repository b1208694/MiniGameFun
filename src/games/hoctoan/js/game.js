/**
 * game.js - Bộ điều khiển Toán Nhanh Trí (Math Rush).
 * Màn: Sảnh → Bản đồ Hành trình → Đang chơi (quiz | Gom số) → Kết quả; Đấu Bot kéo co; 2 người 1 máy.
 * Câu hỏi: QuestionBank (question-bank.js), dữ liệu đảo: JOURNEY (journey-data.js).
 */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const QB = window.QuestionBank;
  const J = window.JOURNEY;
  const audio = () => window.mathAudio;

  /* ---------- Lưu trữ an toàn ---------- */
  const store = {
    get(k, f) { try { if (window.SafeStorage) return window.SafeStorage.get(k, f); const v = localStorage.getItem(k); return v === null ? f : v; } catch (e) { return f; } },
    set(k, v) { try { if (window.SafeStorage) return window.SafeStorage.set(k, v); localStorage.setItem(k, String(v)); } catch (e) {} },
    getJSON(k, f) { try { const raw = store.get(k, null); if (raw === null) return f; const v = JSON.parse(raw); return v && typeof v === "object" ? v : f; } catch (e) { return f; } },
    setJSON(k, v) { store.set(k, JSON.stringify(v)); }
  };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtTime = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const fmtNum = (n) => Number(n).toLocaleString("vi-VN");
  const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const dayIndex = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const now = () => performance.now();

  const AVATARS = [
    { emoji: "🦖", price: 0, vi: "Khủng Long", en: "Dino" },
    { emoji: "🐼", price: 15, vi: "Gấu Trúc", en: "Panda" },
    { emoji: "🦊", price: 30, vi: "Cáo Nhỏ", en: "Fox" },
    { emoji: "🚀", price: 50, vi: "Tên Lửa", en: "Rocket" },
    { emoji: "🦄", price: 80, vi: "Kỳ Lân", en: "Unicorn" },
    { emoji: "🤖", price: 120, vi: "Rô-bốt", en: "Robot" }
  ];
  const PU_PRICE = { freeze: 20, fifty: 15, skip: 10 };
  const FEVER_MS = 8000;
  const FREEZE_MS = 5000;
  const BLITZ_MS = 60000;
  const VERSUS_MS = 60000;
  const BOT_LEVELS = ["easy", "medium", "hard", "expert"];
  const SRS_DECK = "math_facts";
  const ROPE_WIN = 5;
  const CHOICE_COLORS = ["c-sky", "c-mint", "c-yellow", "c-pink"];

  class MathRush {
    constructor() {
      this.lang = store.get("kidsMath_lang", "vi") === "en" ? "en" : "vi";
      const st = parseInt(store.get("kidsMath_stars", "0"), 10);
      this.stars = Number.isFinite(st) && st > 0 ? st : 0;
      const un = store.getJSON("kidsMath_unlocked", ["🦖"]);
      this.unlocked = Array.isArray(un) && un.length ? un : ["🦖"];
      this.avatar = store.get("kidsMath_avatar", "🦖") || "🦖";

      const jr = store.getJSON("toan_journey", {});
      this.journey = { stars: jr.stars && typeof jr.stars === "object" ? jr.stars : {}, best: jr.best && typeof jr.best === "object" ? jr.best : {} };
      const pu = store.getJSON("toan_powerups", { freeze: 2, fifty: 2, skip: 2 });
      this.pu = { freeze: pu.freeze | 0, fifty: pu.fifty | 0, skip: pu.skip | 0 };
      this.daily = store.getJSON("toan_daily", { last: "", streak: 0, bestDate: "", best: 0 });
      this.records = store.getJSON("toan_records", {});
      this.voice = Object.assign({ auto: true, slow: false }, store.getJSON("toan_voice", {}));
      this.practiceCfg = Object.assign({ ops: ["+", "-"], max: 20, table: "all", kind: "arith", input: "choice", n: 10, visual: true }, store.getJSON("toan_practice", {}));
      this.versusCfg = Object.assign({ level: "auto", input: "keypad" }, store.getJSON("toan_versus", {}));
      this.splitTopic = 1;

      this.mapIsland = this.currentIsland();
      this.mapLevel = this.nextLevelOf(this.mapIsland);
      this.g = null;
      this.sid = 0;
      this.tickId = null;
      this.timeouts = new Set();
      this.screen = "home";

      this.bind();
      this.applyLanguage();
      this.renderHome();
      try { if (window.HowToPlay) HowToPlay.attach({ sources: ["#howto-content"], headerTarget: "#home-foot", buttonLabel: this.lang === "en" ? "How to play" : "Cách chơi", title: this.lang === "en" ? "How to play" : "Cách chơi" }); } catch (e) {}
      const foot = $("home-foot"), howBtn = foot && foot.querySelector(".howto-btn");
      if (howBtn) { howBtn.className = "btn btn-ghost howto-btn"; foot.insertBefore(howBtn, foot.firstChild); }
      window.addEventListener("portal-user-context", () => this.renderHome());
      window.addEventListener("portal-score-result", (e) => this.onPortalResult(e.detail || {}));
      document.addEventListener("visibilitychange", () => { if (document.hidden && this.isPlaying() && !this.g.paused) this.pause(); });
    }

    /* =========================================================
       Chữ & ngôn ngữ
       ========================================================= */
    tr(vi, en) { return this.lang === "en" ? en : vi; }

    applyLanguage() {
      document.documentElement.lang = this.lang;
      const ui = window.MATH_I18N.ui;
      document.querySelectorAll("[data-i18n]").forEach((el) => {
        if (el.dataset.vi === undefined) el.dataset.vi = el.textContent;
        const k = el.getAttribute("data-i18n");
        el.textContent = this.lang === "en" && ui[k] ? ui[k] : el.dataset.vi;
      });
      $("btn-lang").textContent = this.lang === "en" ? "EN" : "VI";
      $("btn-lang").setAttribute("aria-label", `${$("btn-lang").textContent}: đổi ngôn ngữ / Switch language`);
      const how = document.querySelector(".howto-btn");
      if (how) how.textContent = this.tr("Cách chơi", "How to play");
      $("input-name2").placeholder = this.tr("Người chơi 2", "Player 2");
    }

    toggleLanguage() {
      this.click();
      this.lang = this.lang === "vi" ? "en" : "vi";
      store.set("kidsMath_lang", this.lang);
      this.applyLanguage();
      this.renderHome();
      if (this.screen === "map") this.renderMap();
    }

    click() { try { audio().playPop(); } catch (e) {} }

    /* =========================================================
       Sự kiện
       ========================================================= */
    bind() {
      $("btn-lang").addEventListener("click", () => this.toggleLanguage());
      $("btn-sound").addEventListener("click", () => this.toggleSound());
      $("btn-daily").addEventListener("click", () => this.startDaily());
      $("btn-journey").addEventListener("click", () => this.openMap(this.currentIsland()));
      $("btn-blitz").addEventListener("click", () => this.startBlitz());
      $("btn-versus").addEventListener("click", () => this.openVersusSheet());
      $("btn-split").addEventListener("click", () => this.openSplitSheet());
      $("btn-practice").addEventListener("click", () => this.openPracticeSheet());
      $("btn-shop").addEventListener("click", () => this.openShop());
      $("btn-review").addEventListener("click", () => { this.click(); this.startSrsReview(); });
      $("btn-records").addEventListener("click", () => this.openRecords());

      $("btn-map-back").addEventListener("click", () => { this.click(); this.show("home"); this.renderHome(); });
      $("btn-level-start").addEventListener("click", () => this.startLevel(this.mapIsland, this.mapLevel));

      $("btn-pause").addEventListener("click", () => this.pause());
      $("btn-gs-pause").addEventListener("click", () => this.pause());
      $("btn-resume").addEventListener("click", () => this.resume());
      $("btn-restart").addEventListener("click", () => { this.closeSheets(); this.restart(); });
      $("btn-quit").addEventListener("click", () => { this.closeSheets(); this.quit(); });
      $("btn-speak").addEventListener("click", () => this.speakQuestion(true));

      $("keypad").addEventListener("click", (e) => { const b = e.target.closest(".key"); if (b) this.keyInput(b.dataset.key); });
      $("choices").addEventListener("click", (e) => { const b = e.target.closest(".choice"); if (b && !b.disabled) this.answer(b.dataset.val, b); });
      $("pu-freeze").addEventListener("click", () => this.usePowerup("freeze"));
      $("pu-fifty").addEventListener("click", () => this.usePowerup("fifty"));
      $("pu-skip").addEventListener("click", () => this.usePowerup("skip"));

      $("gs-grid").addEventListener("click", (e) => { const b = e.target.closest(".gs-tile"); if (b) this.gsTap(Number(b.dataset.i)); });
      $("gs-ops").addEventListener("click", (e) => { const b = e.target.closest(".gs-op"); if (b) this.gsOp(b.dataset.op); });

      $("split-choices-p1").addEventListener("click", (e) => { const b = e.target.closest(".choice"); if (b && !b.disabled) this.splitAnswer(1, b); });
      $("split-choices-p2").addEventListener("click", (e) => { const b = e.target.closest(".choice"); if (b && !b.disabled) this.splitAnswer(2, b); });
      $("btn-split-exit").addEventListener("click", () => this.quit());

      $("res-primary").addEventListener("click", () => this.resultAction("primary"));
      $("res-replay").addEventListener("click", () => this.resultAction("replay"));
      $("res-share").addEventListener("click", async (e) => {
        const o = this.resultOpts, btn = e.currentTarget, old = btn.textContent;
        if (!o || o.seed == null || !window.ShareCard) return;
        btn.disabled = true;
        const r = await ShareCard.share(ShareCard.info({ gameId: "hoctoan", seed: o.seed, scoreLabel: this.tr("điểm", "points") }, o.rawScore));
        btn.disabled = false;
        const msg = r === "saved" ? this.tr("Đã lưu ảnh", "Image saved") : r === "copied" ? this.tr("Đã chép liên kết", "Link copied") : r === "error" ? this.tr("Chưa chia sẻ được", "Couldn't share") : "";
        if (msg) { btn.textContent = msg; setTimeout(() => { btn.textContent = old; }, 2600); }
      });
      $("res-retry").addEventListener("click", () => this.resultAction("retry"));
      $("res-home").addEventListener("click", () => this.resultAction("home"));

      $("btn-versus-go").addEventListener("click", () => { this.closeSheets(); this.startVersus(); });
      $("btn-split-go").addEventListener("click", () => { this.closeSheets(); this.startSplit(); });
      $("btn-practice-go").addEventListener("click", () => { this.closeSheets(); this.startPractice(); });

      document.querySelectorAll(".sheet").forEach((sh) => {
        sh.addEventListener("click", (e) => { if (e.target === sh && sh.id !== "sheet-pause") this.closeSheets(); });
        const x = sh.querySelector(".sheet-close");
        if (x) x.addEventListener("click", () => this.closeSheets());
      });
      this.bindPracticeSheet();

      window.addEventListener("keydown", (e) => this.onKey(e));
      window.addEventListener("sfx-change", () => this.syncSoundIcon());
      this.syncSoundIcon();
    }

    onKey(e) {
      const open = document.querySelector(".sheet:not(.hidden)");
      if (e.key === "Escape") {
        if (open && open.id === "sheet-pause") { this.resume(); return; }
        if (open) { this.closeSheets(); return; }
        if (this.isPlaying()) { this.pause(); return; }
      }
      if (open || !this.g || this.g.paused || this.screen !== "play") return;
      if (e.code === "Space") { e.preventDefault(); this.speakQuestion(true); return; }
      if (!$("keypad").classList.contains("hidden")) {
        if (/^\d$/.test(e.key)) this.keyInput(e.key);
        else if (e.key === "Backspace") this.keyInput("clear");
        else if (e.key === "Enter") this.keyInput("ok");
        return;
      }
      const idx = ["1", "2", "3", "4"].indexOf(e.key);
      if (idx >= 0) { const b = $("choices").children[idx]; if (b && !b.disabled) b.click(); }
    }

    toggleSound() {
      const muted = audio().toggleMute();
      this.syncSoundIcon(muted);
    }

    syncSoundIcon(muted) {
      const m = muted === undefined ? Boolean(audio() && audio().muted) : muted;
      const use = document.querySelector("#btn-sound use");
      if (use) use.setAttribute("href", m ? "#i-mute" : "#i-sound");
    }

    /* =========================================================
       Màn hình & hộp thoại
       ========================================================= */
    show(name) {
      this.screen = name;
      document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === `screen-${name}`));
      window.scrollTo(0, 0);
    }

    openSheet(id) { this.closeSheets(); $(id).classList.remove("hidden"); const f = $(id).querySelector("button, input"); if (f) setTimeout(() => f.focus(), 30); }
    closeSheets() { document.querySelectorAll(".sheet").forEach((s) => s.classList.add("hidden")); }
    isPlaying() { return Boolean(this.g) && (this.screen === "play" || this.screen === "gomso" || this.screen === "split"); }

    /* =========================================================
       Dữ liệu Hành trình
       ========================================================= */
    starOf(island, lvl) { return this.journey.stars[`${island}-${lvl}`] | 0; }
    islandStars(island) { let s = 0; for (let i = 1; i <= 12; i++) s += this.starOf(island, i); return s; }
    totalStars() { return J.ISLANDS.reduce((s, is) => s + this.islandStars(is.id), 0); }
    islandUnlocked(island) { return island === 1 || this.starOf(island - 1, 12) > 0; }
    levelUnlocked(island, lvl) { return this.islandUnlocked(island) && (lvl === 1 || this.starOf(island, lvl - 1) > 0); }
    nextLevelOf(island) { for (let i = 1; i <= 12; i++) if (!this.starOf(island, i)) return i; return 12; }
    currentIsland() { let cur = 1; J.ISLANDS.forEach((is) => { if (this.islandUnlocked(is.id)) cur = is.id; }); return cur; }
    islandDef(id) { return J.ISLANDS[id - 1]; }
    levelDef(island, lvl) { return this.islandDef(island).levels[lvl - 1]; }

    saveJourney() { store.setJSON("toan_journey", this.journey); }
    saveWallet() { store.set("kidsMath_stars", String(this.stars)); }
    savePU() { store.setJSON("toan_powerups", this.pu); }

    /* =========================================================
       SẢNH
       ========================================================= */
    renderHome() {
      const due = this.dueCount(), rv = $("btn-review");
      rv.textContent = this.tr(`Ôn câu sai (${due})`, `Review mistakes (${due})`);
      rv.disabled = due === 0;
      $("wallet-stars").textContent = fmtNum(this.stars);
      $("home-avatar").textContent = this.avatar;
      let name = "";
      try { name = window.PlayerName ? PlayerName.get() : ""; } catch (e) {}
      $("home-name").textContent = name || this.tr("bạn", "friend");
      const ctx = window.MiniGameBridge && MiniGameBridge.userContext;
      const row = $("home-level-row");
      if (ctx && ctx.level) {
        const L = Math.max(1, ctx.level | 0), xp = Math.max(0, ctx.xp | 0);
        const lo = 100 * (L - 1) * (L - 1), hi = 100 * L * L;
        row.hidden = false;
        $("home-level").textContent = this.tr(`Cấp ${L}`, `Level ${L}`);
        $("home-level-bar").style.width = `${Math.max(4, Math.min(100, ((xp - lo) / Math.max(1, hi - lo)) * 100))}%`;
        $("home-xp").textContent = `${fmtNum(xp - lo)}/${fmtNum(hi - lo)} XP`;
      } else {
        row.hidden = false;
        const total = this.totalStars();
        $("home-level").textContent = this.tr("Sao hành trình", "Journey stars");
        $("home-level-bar").style.width = `${Math.max(4, (total / 180) * 100)}%`;
        $("home-xp").textContent = `${total}/180`;
      }

      // Thử thách hôm nay
      const isl = this.islandDef(this.dailyIsland());
      $("daily-title").textContent = this.tr(`20 câu ${isl.short.vi.toLowerCase()}`, `20 questions · ${isl.short.en}`);
      const doneToday = this.daily.last === todayKey();
      const streak = this.currentStreak();
      $("daily-sub").textContent = doneToday
        ? this.tr(`Đã xong hôm nay · Chuỗi ${streak} ngày`, `Done today · ${streak}-day streak`)
        : this.tr(`Cùng đề cho mọi người · Chuỗi ${streak} ngày`, `Same set for everyone · ${streak}-day streak`);

      // Hành trình
      const ci = this.currentIsland(), cd = this.islandDef(ci), nl = this.nextLevelOf(ci);
      $("jc-stars").textContent = `${this.totalStars()}/180`;
      $("jc-island").textContent = cd.name[this.lang];
      $("jc-sub").textContent = this.tr(`Màn ${nl}/12 · Boss: ${cd.boss.vi}`, `Level ${nl}/12 · Boss: ${cd.boss.en}`);
      const seg = $("jc-seg");
      seg.innerHTML = "";
      for (let i = 1; i <= 12; i++) { const s = document.createElement("i"); if (this.starOf(ci, i)) s.className = "on"; seg.appendChild(s); }
      $("btn-journey").querySelector("span").textContent = this.totalStars() ? this.tr("Tiếp tục", "Continue") : this.tr("Bắt đầu", "Start");

      $("blitz-best").textContent = this.tr(`Kỷ lục ${fmtNum(this.records.blitz || 0)}`, `Best ${fmtNum(this.records.blitz || 0)}`);
    }

    dailyIsland() { return (dayIndex() % 5) + 1; }
    currentStreak() {
      const last = this.daily.last;
      if (!last) return 0;
      const d = new Date(); const y = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
      const yKey = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(y.getDate()).padStart(2, "0")}`;
      return last === todayKey() || last === yKey ? this.daily.streak | 0 : 0;
    }

    /* =========================================================
       BẢN ĐỒ
       ========================================================= */
    openMap(island) {
      this.click();
      this.mapIsland = island;
      this.mapLevel = this.nextLevelOf(island);
      this.show("map");
      this.renderMap(true);
    }

    renderMap(scroll) {
      const isl = this.islandDef(this.mapIsland);
      document.documentElement.style.setProperty("--island", isl.color);
      $("screen-map").style.setProperty("--island-tint", isl.tint);
      $("map-kicker").textContent = this.tr(`ĐẢO ${isl.id}/5`, `ISLAND ${isl.id}/5`);
      $("map-island").textContent = isl.name[this.lang];
      $("map-stars").textContent = `${this.islandStars(isl.id)}/36`;

      const tabs = $("island-tabs");
      tabs.innerHTML = "";
      J.ISLANDS.forEach((is) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "island-tab" + (is.id === this.mapIsland ? " active" : "");
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(is.id === this.mapIsland));
        b.style.setProperty("--c", is.color);
        const open = this.islandUnlocked(is.id);
        b.disabled = !open;
        b.innerHTML = open ? esc(is.short[this.lang]) : `<svg class="ico"><use href="#i-lock"/></svg>${esc(is.short[this.lang])}`;
        if (!open) b.setAttribute("aria-label", `${is.short[this.lang]} – ${this.tr("chưa mở", "locked")}`);
        b.addEventListener("click", () => { this.click(); this.mapIsland = is.id; this.mapLevel = this.nextLevelOf(is.id); this.renderMap(true); });
        tabs.appendChild(b);
      });

      // Đường đi 12 màn (màn 1 ở dưới cùng)
      const path = $("map-path");
      const SP = 84, PAD = 56, H = SP * 11 + PAD * 2;
      const xs = [50, 26, 44, 72, 54, 28, 46, 74, 56, 30, 50, 50];
      path.style.height = `${H}px`;
      const pts = [];
      let html = "";
      for (let i = 1; i <= 12; i++) {
        const y = H - PAD - (i - 1) * SP, x = xs[i - 1];
        pts.push(`${x},${y}`);
        const stars = this.starOf(isl.id, i), open = this.levelUnlocked(isl.id, i), boss = i === 12;
        const cur = open && !stars && i === this.nextLevelOf(isl.id);
        const cls = ["node", boss ? "node-boss" : "", stars ? "node-done" : "", cur ? "node-cur" : "", !open ? "node-locked" : "", i === this.mapLevel ? "node-sel" : ""].join(" ");
        const label = boss ? "BOSS" : String(i);
        const starTxt = stars ? "★".repeat(stars) + "☆".repeat(3 - stars) : cur ? this.tr("ĐANG CHƠI", "NEXT") : "";
        const aria = `${boss ? "Boss" : this.tr("Màn", "Level") + " " + i}${stars ? `, ${stars} ${this.tr("sao", "stars")}` : ""}${!open ? `, ${this.tr("chưa mở", "locked")}` : ""}`;
        html += `<div class="node-wrap" style="left:${x}%;top:${y}px"><button type="button" class="${cls}" data-lvl="${i}" ${open ? "" : "disabled"} aria-label="${esc(aria)}">${label}</button><span class="node-stars">${starTxt}</span></div>`;
      }
      path.innerHTML = `<svg class="path-line" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(" ")}" vector-effect="non-scaling-stroke"/></svg>` + html;
      path.querySelectorAll(".node").forEach((b) => b.addEventListener("click", () => { this.click(); this.mapLevel = Number(b.dataset.lvl); this.renderMap(false); }));

      this.renderLevelSheet();
      if (scroll) {
        const sc = $("map-scroll");
        requestAnimationFrame(() => {
          const y = H - PAD - (this.mapLevel - 1) * SP;
          sc.scrollTop = Math.max(0, y - sc.clientHeight / 2);
        });
      }
    }

    renderLevelSheet() {
      const isl = this.mapIsland, lvl = this.mapLevel, def = this.levelDef(isl, lvl);
      const boss = def.type === "boss", gom = def.type === "gomso";
      $("ls-num").textContent = boss ? "B" : String(lvl);
      $("ls-title").textContent = boss
        ? this.tr(`Boss · ${this.islandDef(isl).boss.vi}`, `Boss · ${this.islandDef(isl).boss.en}`)
        : this.tr(`Màn ${lvl} · ${def.title.vi}`, `Level ${lvl} · ${def.title.en}`);
      let sample = "";
      if (!gom) {
        try { const q = QB.make(def.kinds[0], this.lang); sample = q.story ? "" : ` · ${q.display}`; } catch (e) {}
      }
      $("ls-sub").textContent = gom
        ? this.tr(`Gom ${def.targets} lần · phép ${def.ops.map((o) => QB.SYM[o]).join(" ")}`, `${def.targets} merges · ${def.ops.map((o) => QB.SYM[o]).join(" ")}`)
        : boss ? this.tr(`${def.n} câu · 3 tim${sample}`, `${def.n} questions · 3 hearts${sample}`)
          : this.tr(`${def.n} câu${def.input === "keypad" ? " · bàn phím số" : ""}${sample}`, `${def.n} questions${def.input === "keypad" ? " · number pad" : ""}${sample}`);
      const goals = gom
        ? [this.tr("1 sao: xong màn", "1★ finish"), this.tr("2 sao: sai ≤ 2 lần", "2★ ≤ 2 misses"), this.tr(`3 sao: dưới ${def.t}s`, `3★ under ${def.t}s`)]
        : boss ? [this.tr("1 sao: hạ Boss", "1★ beat it"), this.tr("2 sao: còn ≥ 2 tim", "2★ ≥ 2 hearts"), this.tr(`3 sao: đủ 3 tim, dưới ${def.t}s`, `3★ 3 hearts, < ${def.t}s`)]
          : [this.tr("1 sao: đúng ≥ 60%", "1★ ≥ 60%"), this.tr("2 sao: đúng ≥ 90%", "2★ ≥ 90%"), this.tr(`3 sao: dưới ${def.t}s`, `3★ under ${def.t}s`)];
      const got = this.starOf(isl, lvl);
      $("ls-goals").innerHTML = goals.map((g, i) => `<span class="goal${i < got ? " goal-done" : ""}">${esc(g)}</span>`).join("");
      $("btn-level-start").disabled = !this.levelUnlocked(isl, lvl);
    }

    /* =========================================================
       BẮT ĐẦU VÁN
       ========================================================= */
    baseSession(extra) {
      this.clearTimers();
      this.sid++;
      try { if (window.MiniGameBridge) MiniGameBridge.startRound(); } catch (e) {}
      return Object.assign({
        sid: this.sid, idx: 0, total: 10, q: null, qStart: 0, qWrong: false, locked: false,
        score: 0, correct: 0, answered: 0, combo: 0, bestCombo: 0, fever: 0, feverEnd: 0,
        elapsed: 0, freezeUntil: 0, paused: false, mistakes: [], times: [], keypadVal: "",
        input: "choice", kinds: null, lastDisplay: "", usedPU: false, powerups: false, autoSpeak: false
      }, extra);
    }

    startLevel(island, lvl) {
      if (!this.levelUnlocked(island, lvl)) return;
      this.click();
      this.closeSheets();
      const def = this.levelDef(island, lvl), isl = this.islandDef(island);
      const kicker = this.tr(`${isl.name.vi.toUpperCase()} · ${def.type === "boss" ? "BOSS" : "MÀN " + lvl}`, `${isl.name.en.toUpperCase()} · ${def.type === "boss" ? "BOSS" : "LEVEL " + lvl}`);
      if (def.type === "gomso") { this.startGomso(island, lvl, def, kicker); return; }
      this.g = this.baseSession({
        mode: "journey", island, lvl, def, kinds: def.kinds, total: def.n, input: def.input,
        boss: def.type === "boss", hearts: 3, diff: isl.diff, kicker, target: def.t * 1000,
        title: def.type === "boss" ? isl.boss[this.lang] : this.tr(`Màn ${lvl}`, `Level ${lvl}`),
        powerups: true, autoSpeak: this.voice.auto
      });
      this.enterPlay();
    }

    startBlitz() {
      this.click();
      const round = typeof Challenge !== "undefined" ? Challenge.round() : { seed: null };
      if (typeof Challenge !== "undefined") Challenge.showBanner();
      this.g = this.baseSession({ mode: "blitz", seed: round.seed, total: Infinity, countdown: BLITZ_MS, tier: 0, diff: "medium", title: this.tr("Chạy 60 giây", "60s Rush"), kicker: this.tr("CHẠY 60 GIÂY", "60-SECOND RUSH") });
      this.enterPlay();
    }

    startDaily() {
      this.click();
      const island = this.dailyIsland(), isl = this.islandDef(island);
      const kinds = [];
      isl.levels.slice(0, 11).forEach((l) => { if (l.kinds) l.kinds.forEach((k) => { if (k.k !== "word") kinds.push(k); }); });
      const seed = dayIndex() * 7919 + 17;
      const queue = QB.withSeed(seed, () => { const out = []; let last = ""; for (let i = 0; i < 20; i++) { const q = QB.fromList(kinds, this.lang, last); last = q.display; out.push(q); } return out; });
      this.g = this.baseSession({ mode: "daily", queue, total: 20, diff: "medium", target: 150000, title: this.tr("Thử thách hôm nay", "Today's challenge"), kicker: this.tr(`THỬ THÁCH HÔM NAY · ${isl.short.vi.toUpperCase()}`, `TODAY'S CHALLENGE · ${isl.short.en.toUpperCase()}`), autoSpeak: this.voice.auto });
      this.enterPlay();
    }

    startPractice() {
      const c = this.practiceCfg;
      const add = c.ops.filter((o) => o === "+" || o === "-"), mul = c.ops.filter((o) => o === "*" || o === "/");
      const tbl = c.table === "all" ? { lo: 2, hi: 9 } : { lo: Number(c.table), hi: Number(c.table) };
      const groups = [];
      if (add.length) groups.push({ ops: add, max: c.max, visual: c.visual });
      if (mul.length) groups.push(Object.assign({ ops: mul }, tbl));
      const kindsFor = (k) => groups.map((p) => ({ k, p }));
      let kinds;
      if (c.kind === "mixed") kinds = [].concat(kindsFor("arith").map((x) => Object.assign(x, { w: 3 })), kindsFor("missing"), kindsFor("compare"), kindsFor("sign"), kindsFor("truefalse"));
      else if (c.kind === "word") kinds = [{ k: "word", p: { ops: c.ops, max: Math.min(c.max, 50) } }];
      else if (c.kind === "sign") kinds = [{ k: "sign", p: Object.assign({ ops: c.ops, max: c.max }, tbl) }];
      else kinds = kindsFor(c.kind);
      const hasMul = mul.length > 0, lvl = (c.max > 100 ? 2 : c.max > 20 ? 1 : 0) + (hasMul ? 1 : 0);
      this.g = this.baseSession({ mode: "practice", kinds, total: c.n, input: c.input, diff: lvl >= 2 ? "hard" : lvl === 1 ? "medium" : "easy", target: c.n * 6000, title: this.tr("Luyện tự do", "Free practice"), kicker: this.tr("LUYỆN TỰ DO", "FREE PRACTICE"), powerups: true, autoSpeak: this.voice.auto });
      this.enterPlay();
    }

    /** "Tự động" → mức bot theo điểm kỹ năng (MGSkill) để tỉ lệ thắng ~55–65%. */
    resolveBotLevel() {
      const levels = BOT_LEVELS, cur = this.versusCfg.level;
      if (levels.includes(cur)) return cur;
      return levels[window.MGSkill ? MGSkill.pickLevel("math_versus", levels) : 1];
    }

    startVersus() {
      const lv = this.resolveBotLevel(), bot = window.mathBot.getProfile(lv, this.lang);
      this.g = this.baseSession({ mode: "versus", kinds: J.POOLS.bot[lv], total: Infinity, input: this.versusCfg.input, countdown: VERSUS_MS, rope: 0, me: 0, bot: 0, botLevel: lv, botName: bot.name, diff: lv === "easy" ? "easy" : lv === "medium" ? "medium" : "hard", title: this.tr("Ai kéo được dây về mình?", "Pull the rope!"), kicker: this.tr(`ĐẤU BOT · ${bot.name.toUpperCase()}`, `BOT BATTLE · ${bot.name.toUpperCase()}`) });
      this.enterPlay();
    }

    startRetry(list) {
      const queue = list.map((m) => m.q);
      this.g = this.baseSession({ mode: "retry", queue, total: queue.length, input: "choice", diff: "easy", title: this.tr("Làm lại câu sai", "Retry mistakes"), kicker: this.tr("LÀM LẠI CÂU SAI", "RETRY MISTAKES"), autoSpeak: this.voice.auto, prev: this.lastConfig });
      this.enterPlay();
    }

    /** Ghi lại cách bắt đầu ván để "Chơi lại" */
    rememberStart() {
      const g = this.g;
      if (!g || g.mode === "retry") return;
      this.lastConfig = { mode: g.mode, island: g.island, lvl: g.lvl };
    }

    restart() {
      const c = this.g && this.g.mode === "retry" ? this.g.prev : this.lastConfig;
      if (this.g && this.g.mode === "retry" && this.g.queue) { this.startRetry(this.g.queue.map((q) => ({ q }))); return; }
      if (!c) { this.quit(); return; }
      if (c.mode === "journey") this.startLevel(c.island, c.lvl);
      else if (c.mode === "blitz") this.startBlitz();
      else if (c.mode === "daily") this.startDaily();
      else if (c.mode === "practice") this.startPractice();
      else if (c.mode === "versus") this.startVersus();
      else if (c.mode === "split") this.startSplit();
    }

    quit() {
      const g = this.g;
      this.clearTimers();
      this.sid++;
      this.g = null;
      if (g && g.mode === "journey") this.openMap(g.island);
      else { this.show("home"); this.renderHome(); }
    }

    /* =========================================================
       MÀN CHƠI (quiz)
       ========================================================= */
    enterPlay() {
      const g = this.g;
      this.rememberStart();
      this.show("play");
      const vs = g.mode === "versus";
      $("play-title").textContent = g.title;
      $("chip-score").classList.toggle("hidden", vs || g.mode === "retry");
      $("chip-combo").classList.add("hidden");
      $("play-score").textContent = "0";
      $("fever-row").classList.toggle("hidden", vs || g.mode === "retry");
      $("play-meters").classList.toggle("hidden", vs);
      $("versus-panel").classList.toggle("hidden", !vs);
      $("boss-panel").classList.toggle("hidden", !g.boss);
      $("powerups").classList.toggle("hidden", !g.powerups);
      $("q-feedback").textContent = "";
      $("screen-play").style.setProperty("--island", g.island ? this.islandDef(g.island).color : "#7C5CFF");
      if (vs) {
        $("vs-bot-name").textContent = `${g.botName} · ${window.mathBot.getProfile(g.botLevel, this.lang).label}`;
        $("vs-avatar").textContent = this.avatar;
        this.renderRope();
      }
      if (g.boss) {
        $("boss-name").textContent = g.title;
        this.renderBoss();
      }
      this.renderPowerups();
      this.renderMeters();
      this.lastTick = now();
      this.tickId = setInterval(() => this.tick(), 100);
      this.nextQuestion();
    }

    tick() {
      const g = this.g;
      if (!g) return;
      const t = now(), dt = t - this.lastTick;
      this.lastTick = t;
      if (g.paused) return;
      const frozen = t < g.freezeUntil;
      if (!frozen) {
        g.elapsed += dt;
        if (g.countdown !== undefined) g.countdown -= dt;
      }
      if (g.feverEnd && g.elapsed >= g.feverEnd) { g.feverEnd = 0; g.fever = 0; }
      if (this.screen === "gomso") { this.renderGsClock(); return; }
      this.renderMeters();
      if (g.countdown !== undefined && g.countdown <= 0) { g.countdown = 0; this.finish("time"); }
    }

    renderMeters() {
      const g = this.g;
      if (!g) return;
      const frozen = now() < g.freezeUntil;
      if (g.mode === "blitz") {
        $("play-progress").textContent = this.tr(`Đúng ${g.correct}`, `Correct ${g.correct}`);
        $("play-clock").textContent = fmtTime(g.countdown);
        $("time-fill").style.width = `${(g.countdown / BLITZ_MS) * 100}%`;
      } else if (g.mode === "versus") {
        $("play-clock").textContent = fmtTime(g.countdown);
      } else {
        $("play-progress").textContent = this.tr(`Câu ${Math.min(g.idx, g.total)}/${g.total}`, `Question ${Math.min(g.idx, g.total)}/${g.total}`);
        $("play-clock").textContent = fmtTime(g.elapsed);
        const tgt = g.target || 60000;
        $("time-fill").style.width = `${Math.max(0, 1 - g.elapsed / tgt) * 100}%`;
      }
      $("time-fill").classList.toggle("is-frozen", frozen);
      $("time-fill").classList.toggle("is-low", g.mode === "blitz" ? g.countdown < 10000 : g.target ? g.elapsed > g.target : false);
      // Cơn sốt
      const active = g.feverEnd > 0;
      const pct = active ? Math.max(0, (g.feverEnd - g.elapsed) / FEVER_MS) : g.fever;
      $("fever-fill").style.width = `${pct * 100}%`;
      $("fever-row").classList.toggle("is-on", active);
      $("fever-label").textContent = active ? "×2!" : g.fever >= 0.6 ? this.tr("sắp ×2", "almost ×2") : "";
      if (g.mode === "versus") $("play-title").textContent = `${g.title} ${fmtTime(g.countdown)}`;
    }

    /* ---- Ôn lặp lại ngắt quãng (U.5.3): câu sai vào hàng ôn 'math_facts', câu đến hạn được trộn vào các ván sau ---- */
    srsId(q) { return `${q.kind || "q"}:${q.display}`; }
    srsFail(q) {
      const g = this.g;
      if (!window.MGSrs || !q || !g || g.mode === "versus" || g.gomso) return;
      try {
        const payload = JSON.parse(JSON.stringify(q));
        if (JSON.stringify(payload).length > 1500) return;
        MGSrs.fail(SRS_DECK, this.srsId(q), payload);
      } catch (e) {}
    }
    srsPass(q) {
      const g = this.g;
      if (!window.MGSrs || !q || !g || g.mode === "versus" || g.gomso) return;
      if (MGSrs.has(SRS_DECK, this.srsId(q))) MGSrs.pass(SRS_DECK, this.srsId(q));
    }
    /** Có thể thay câu mới bằng một câu đến hạn ôn không (≈20% câu, chỉ ở journey thường/daily/practice). */
    srsPick(g) {
      if (!window.MGSrs || g.queue || g.boss || !["journey", "daily", "practice"].includes(g.mode)) return null;
      if (Math.random() >= 0.2) return null;
      g.srsUsed = g.srsUsed || {};
      const cand = MGSrs.due(SRS_DECK).filter((x) => x.payload && x.payload.display !== g.lastDisplay && !g.srsUsed[x.id]);
      if (!cand.length) return null;
      const it = cand[0];
      g.srsUsed[it.id] = true;
      return it.payload;
    }
    dueCount() { return window.MGSrs ? MGSrs.dueCount(SRS_DECK) : 0; }
    startSrsReview() {
      const due = window.MGSrs ? MGSrs.due(SRS_DECK, 10).filter((x) => x.payload) : [];
      if (!due.length) return;
      this.startRetry(due.map((x) => ({ q: x.payload })));
    }

    nextQuestion() {
      const g = this.g;
      if (!g || this.screen !== "play") return;
      if (g.idx >= g.total) { this.finish("done"); return; }
      g.idx++;
      g.locked = false;
      g.qWrong = false;
      g.keypadVal = "";
      let q;
      if (g.queue) q = g.queue[g.idx - 1];
      else if (g.mode === "blitz") { g.tier = Math.min(3, Math.floor(g.correct / 6)); const pool = J.POOLS.blitz[g.tier]; q = g.seed != null ? QB.withSeed(g.seed * 977 + g.idx, () => QB.fromList(pool, this.lang, g.lastDisplay)) : QB.fromList(pool, this.lang, g.lastDisplay); }
      else q = this.srsPick(g) || QB.fromList(g.kinds, this.lang, g.lastDisplay);
      g.q = q;
      g.lastDisplay = q.display;
      g.qStart = g.elapsed;
      this.renderQuestion();
      this.renderMeters();
      if (g.autoSpeak) this.speakQuestion(false);
      if (g.mode === "versus") this.scheduleBot();
    }

    renderQuestion() {
      const g = this.g, q = g.q;
      const card = $("q-card");
      let main = q.display, sub = "";
      if (/ = \?$/.test(main) && !q.story) { main = main.replace(/ = \?$/, ""); sub = "= ?"; }
      $("q-text").innerHTML = esc(main).replace(/☐/g, '<span class="blank">?</span>');
      $("q-text").classList.toggle("is-story", Boolean(q.story));
      $("q-text").classList.toggle("is-long", !q.story && main.length > 12);
      $("q-sub").textContent = sub;
      card.classList.remove("q-in");
      void card.offsetWidth;
      card.classList.add("q-in");
      $("q-feedback").textContent = "";
      const vh = $("visual-hint");
      if (q.canVisual && (g.mode === "journey" || this.practiceCfg.visual)) {
        vh.classList.remove("hidden");
        vh.innerHTML = `<span>${q.visualIcon.repeat(q.a)}</span><b>${QB.SYM[q.op]}</b><span>${q.visualIcon.repeat(q.b)}</span>`;
      } else { vh.classList.add("hidden"); vh.innerHTML = ""; }

      const useKeypad = g.input === "keypad" && q.keypad;
      $("key-display").classList.remove("is-right", "is-wrong");
      $("keypad").classList.toggle("hidden", !useKeypad);
      $("choices").classList.toggle("hidden", useKeypad);
      $("key-display").classList.toggle("hidden", !useKeypad);
      if (useKeypad) { this.renderKeypad(); return; }
      const box = $("choices");
      box.className = `choices choices-${q.choices.length}`;
      box.innerHTML = "";
      q.choices.forEach((c, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `choice ${q.tf ? (i === 0 ? "c-mint" : "c-pink") : CHOICE_COLORS[i % 4]}`;
        b.dataset.val = c;
        b.textContent = c;
        if (c.length > 5) b.classList.add("is-long");
        box.appendChild(b);
      });
      this.renderPowerups();
    }

    renderKeypad() {
      const v = this.g.keypadVal;
      $("key-display").innerHTML = v ? `${esc(v)}<i class="caret"></i>` : `<span class="ph">?</span><i class="caret"></i>`;
    }

    keyInput(key) {
      const g = this.g;
      if (!g || g.locked || g.paused) return;
      this.click();
      if (key === "clear") g.keypadVal = g.keypadVal.slice(0, -1);
      else if (key === "ok") { if (/^\d+$/.test(g.keypadVal)) this.answer(g.keypadVal, $("key-display")); return; }
      else if (/^\d$/.test(key) && g.keypadVal.length < 6) g.keypadVal = g.keypadVal === "0" ? key : g.keypadVal + key;
      this.renderKeypad();
    }

    isRight(val, q) {
      if (q.keypad && /^\d+$/.test(String(val))) return parseInt(val, 10) === Number(q.answer);
      return String(val) === String(q.answer);
    }

    answer(val, el) {
      const g = this.g;
      if (!g || g.locked || g.paused || !g.q) return;
      const q = g.q, sid = g.sid;
      if (this.isRight(val, q)) {
        g.locked = true;
        window.mathBot.cancel();
        const first = !g.qWrong;
        if (first) this.srsPass(q);
        const dt = g.elapsed - g.qStart;
        let tag = "";
        if (g.mode === "retry") { if (first) g.correct++; }
        else if (first) {
          g.correct++;
          g.combo++;
          g.bestCombo = Math.max(g.bestCombo, g.combo);
          g.times.push(dt);
          if (g.mode === "versus") { g.me++; g.rope = Math.max(-ROPE_WIN, g.rope - 1); g.score += 10; }
          else {
            const speed = dt < 2000 ? 5 : dt < 4000 ? 3 : dt < 6000 ? 1 : 0;
            const comboB = Math.min(Math.max(0, g.combo - 1), 5);
            const mult = g.feverEnd ? 2 : 1;
            const pts = (10 + speed + comboB) * mult;
            g.score += pts;
            tag = `+${pts}${speed >= 5 ? this.tr(" Nhanh!", " Fast!") : ""}${mult > 1 ? " ×2" : ""}`;
            if (!g.feverEnd) { g.fever = Math.min(1, g.fever + 0.2); if (g.fever >= 1) { g.feverEnd = g.elapsed + FEVER_MS; tag = this.tr("CƠN SỐT ×2!", "FEVER ×2!"); try { if (window.Sfx) Sfx.play("level"); } catch (e) {} } }
          }
        } else if (g.mode === "versus") { g.me++; g.rope = Math.max(-ROPE_WIN, g.rope - 1); }
        g.answered++;
        if (g.boss) this.renderBoss();
        $("play-score").textContent = fmtNum(g.score);
        if (g.combo >= 2 && g.mode !== "versus" && g.mode !== "retry") { $("chip-combo").classList.remove("hidden"); $("play-combo").textContent = `×${g.combo}`; } else $("chip-combo").classList.add("hidden");
        if (el) { el.classList.add("is-right"); try { if (window.FX && FX.pop) FX.pop(el); } catch (e) {} }
        try { if (g.combo >= 3) audio().playCombo(); else audio().playCorrect(); } catch (e) {}
        if (tag) this.floatTag(tag);
        const praises = window.MATH_I18N[this.lang].praises;
        $("q-feedback").textContent = praises[Math.floor(Math.random() * praises.length)];
        if (g.mode === "versus") { this.renderRope(); if (g.rope <= -ROPE_WIN) { this.later(sid, 500, () => this.finish("rope")); return; } }
        this.renderMeters();
        this.advanceAfter(sid, q, true);
      } else {
        g.combo = 0;
        $("chip-combo").classList.add("hidden");
        if (!g.feverEnd) g.fever = Math.max(0, g.fever - 0.4);
        try { audio().playWrong(); } catch (e) {}
        if (el) {
          el.classList.remove("is-wrong"); void el.offsetWidth; el.classList.add("is-wrong");
          try { if (window.FX && FX.shake) FX.shake(el); } catch (e) {}
          if (el.classList.contains("choice")) el.disabled = true;
        }
        if (g.input === "keypad") { g.keypadVal = ""; setTimeout(() => { if (this.g === g) this.renderKeypad(); }, 250); }
        const enc = window.MATH_I18N[this.lang].encourages;
        $("q-feedback").textContent = enc[Math.floor(Math.random() * enc.length)];
        if (!g.qWrong) {
          g.qWrong = true;
          this.srsFail(q);
          if (g.mode !== "versus" && !g.mistakes.some((m) => m.q.display === q.display)) g.mistakes.push({ q });
          if (g.boss) {
            g.hearts--;
            this.renderBoss();
            if (g.hearts <= 0) { g.locked = true; this.revealAnswer(); this.later(sid, 900, () => this.finish("dead")); return; }
          }
        }
        // Còn một lựa chọn duy nhất (Đúng/Sai, so sánh): hiện đáp án rồi sang câu
        const left = Array.from($("choices").children).filter((b) => !b.disabled);
        if (!$("choices").classList.contains("hidden") && left.length <= 1) {
          g.locked = true;
          window.mathBot.cancel();
          g.answered++;
          this.revealAnswer();
          this.advanceAfter(sid, q, false);
        }
      }
    }

    revealAnswer() {
      const q = this.g.q;
      Array.from($("choices").children).forEach((b) => { if (b.dataset.val === q.answer) b.classList.add("is-right"); b.disabled = true; });
      if (!$("key-display").classList.contains("hidden")) $("key-display").innerHTML = `<span class="reveal">${esc(q.answer)}</span>`;
      $("q-feedback").textContent = `${this.tr("Đáp án", "Answer")}: ${q.answer}`;
    }

    advanceAfter(sid, q, right) {
      const g = this.g;
      const fast = g.mode === "blitz" || g.mode === "versus";
      const go = () => { if (this.g && this.g.sid === sid && !this.g.paused) this.nextQuestion(); else if (this.g && this.g.sid === sid) this.g.pendingNext = true; };
      if (right && g.autoSpeak && !fast && q.sayAnswer && q.sayAnswer[this.speechLang()]) {
        let done = false;
        const once = () => { if (done) return; done = true; go(); };
        try { audio().speak(q.sayAnswer[this.speechLang()], this.speechLang(), this.voice.slow, () => this.later(sid, 150, once)); } catch (e) { once(); }
        this.later(sid, 3500, once);
      } else this.later(sid, fast ? 420 : right ? 650 : 1100, go);
    }

    later(sid, ms, fn) {
      const id = setTimeout(() => { this.timeouts.delete(id); if (this.g && this.g.sid === sid) fn(); }, ms);
      (this.timeouts = this.timeouts || new Set()).add(id);
    }

    floatTag(text) {
      const el = $("float-tag");
      el.textContent = text;
      el.classList.remove("show"); void el.offsetWidth; el.classList.add("show");
    }

    speechLang() { try { return audio().getEffectiveSpeechLang(this.lang); } catch (e) { return this.lang; } }

    speakQuestion(manual) {
      const g = this.g;
      if (!g || !g.q || (g.locked && !manual)) return;
      const l = this.speechLang();
      const text = (g.q.say && g.q.say[l]) || g.q.display;
      try { audio().speak(text, l, this.voice.slow); } catch (e) {}
    }

    /* ---------- Boss ---------- */
    renderBoss() {
      const g = this.g;
      $("boss-hp").style.width = `${Math.max(0, 1 - g.answered / g.total) * 100}%`;
      $("boss-hearts").innerHTML = [0, 1, 2].map((i) => `<svg class="heart${i < g.hearts ? "" : " lost"}" aria-hidden="true"><use href="#i-heart"/></svg>`).join("");
      $("boss-hearts").setAttribute("aria-label", this.tr(`Còn ${g.hearts} tim`, `${g.hearts} hearts left`));
    }

    /* ---------- Đấu Bot ---------- */
    scheduleBot() {
      const g = this.g, sid = g.sid;
      const slow = g.q.story ? 1 : g.q.display.length > 14 ? 0.3 : 0;
      window.mathBot.scheduleAnswer(g.botLevel, (ok) => {
        if (!this.g || this.g.sid !== sid || this.g.locked || this.g.paused) return;
        if (!ok) { this.scheduleBot(); return; }
        g.locked = true;
        g.bot++;
        g.combo = 0;
        g.rope = Math.min(ROPE_WIN, g.rope + 1);
        this.renderRope();
        try { audio().playWrong(); } catch (e) {}
        this.revealAnswer();
        $("q-feedback").textContent = this.tr(`${g.botName} trả lời trước!`, `${g.botName} got it first!`);
        if (g.rope >= ROPE_WIN) { this.later(sid, 700, () => this.finish("rope")); return; }
        this.later(sid, 1000, () => this.nextQuestion());
      }, slow);
    }

    renderRope() {
      const g = this.g;
      $("vs-me").textContent = g.me;
      $("vs-bot").textContent = g.bot;
      $("rope-knot").style.left = `${50 + (g.rope / ROPE_WIN) * 46}%`;
    }

    /* ---------- Vật phẩm ---------- */
    renderPowerups() {
      ["freeze", "fifty", "skip"].forEach((k) => {
        $(`pu-${k}-n`).textContent = this.pu[k];
        const g = this.g;
        let ok = this.pu[k] > 0 && g && !g.locked;
        if (k === "fifty") ok = ok && g && g.q && !$("choices").classList.contains("hidden") && Array.from($("choices").children).filter((b) => !b.disabled && b.dataset.val !== g.q.answer).length >= 2 && g.q.choices.length >= 4;
        if (k === "freeze") ok = ok && g && now() >= g.freezeUntil;
        $(`pu-${k}`).disabled = !ok;
      });
    }

    usePowerup(k) {
      const g = this.g;
      if (!g || !g.powerups || g.paused || g.locked || this.pu[k] <= 0) return;
      if (k === "fifty") {
        const wrong = Array.from($("choices").children).filter((b) => !b.disabled && b.dataset.val !== g.q.answer);
        if (wrong.length < 2) return;
        QB.shuffle(wrong).slice(0, 2).forEach((b) => { b.disabled = true; b.classList.add("is-gone"); });
      } else if (k === "freeze") {
        g.freezeUntil = now() + FREEZE_MS;
        this.floatTag(this.tr("Đóng băng 5 giây", "Frozen 5s"));
      } else if (k === "skip") {
        g.idx--; // câu thay thế không tính thêm lượt
        window.mathBot.cancel();
        this.nextQuestion();
      }
      this.pu[k]--;
      g.usedPU = true;
      this.savePU();
      try { if (window.Sfx) Sfx.play("glass"); } catch (e) {}
      this.renderPowerups();
    }

    /* ---------- Tạm dừng ---------- */
    pause() {
      const g = this.g;
      if (!g || g.paused || this.screen === "result") return;
      g.paused = true;
      window.mathBot.cancel();
      try { audio().stopAll(); } catch (e) {}
      this.openSheet("sheet-pause");
    }

    resume() {
      const g = this.g;
      this.closeSheets();
      if (!g) return;
      g.paused = false;
      this.lastTick = now();
      if (g.pendingNext) { g.pendingNext = false; this.nextQuestion(); return; }
      if (g.mode === "versus" && !g.locked && this.screen === "play") this.scheduleBot();
    }

    clearTimers() {
      if (this.tickId) { clearInterval(this.tickId); this.tickId = null; }
      if (this.timeouts) { this.timeouts.forEach((id) => clearTimeout(id)); this.timeouts.clear(); }
      try { window.mathBot.cancel(); } catch (e) {}
      try { audio().stopAll(); } catch (e) {}
    }

    /* =========================================================
       GOM SỐ
       ========================================================= */
    startGomso(island, lvl, def, kicker) {
      const N = 25;
      this.g = this.baseSession({
        mode: "journey", gomso: true, island, lvl, def, kicker, diff: this.islandDef(island).diff,
        total: def.targets, target: def.t * 1000, grid: [], sel: [], op: def.ops.length === 1 ? def.ops[0] : null, done: 0, misses: 0, tStart: 0
      });
      const g = this.g;
      for (let i = 0; i < N; i++) g.grid.push(this.gsRand());
      this.rememberStart();
      this.show("gomso");
      $("screen-gomso").style.setProperty("--island", this.islandDef(island).color);
      $("gs-title").textContent = this.tr(`Gom số · màn ${lvl}`, `Number merge · level ${lvl}`);
      $("gs-ops").innerHTML = def.ops.map((o) => `<button type="button" class="gs-op${g.op === o ? " active" : ""}" data-op="${o}" aria-label="${esc(this.opName(o))}">${QB.SYM[o]}</button>`).join("");
      $("gs-ops").classList.toggle("hidden", def.ops.length === 1);
      this.gsNewTarget();
      this.renderGs();
      this.lastTick = now();
      this.tickId = setInterval(() => this.tick(), 100);
    }

    opName(o) { return { "+": this.tr("Phép cộng", "Add"), "-": this.tr("Phép trừ", "Subtract"), "*": this.tr("Phép nhân", "Multiply"), "/": this.tr("Phép chia", "Divide") }[o]; }
    gsRand() { return QB.int(1, this.g.def.tileMax || 9); }
    gsAdj(i, j) { const r1 = Math.floor(i / 5), c1 = i % 5, r2 = Math.floor(j / 5), c2 = j % 5; return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1; }
    gsCalc(a, b, op) { if (op === "+") return a + b; if (op === "-") return Math.abs(a - b); if (op === "*") return a * b; return null; }

    gsNewTarget() {
      const g = this.g;
      for (let t = 0; t < 60; t++) {
        const i = QB.int(0, 24);
        const nb = [i - 5, i + 5, i % 5 ? i - 1 : -1, i % 5 < 4 ? i + 1 : -1].filter((j) => j >= 0 && j < 25);
        const j = QB.pick(nb);
        const op = QB.pick(g.def.ops);
        const v = this.gsCalc(g.grid[i], g.grid[j], op);
        if (v && v > 0 && !(op === "-" && v === 0)) { g.goal = v; g.tStart = g.elapsed; return; }
      }
      g.goal = g.grid[0] + g.grid[1];
    }

    renderGs() {
      const g = this.g;
      $("gs-target").textContent = g.goal;
      $("gs-left").textContent = `${g.done}/${g.total}`;
      const [a, b] = g.sel.map((i) => g.grid[i]);
      if (g.sel.length === 2 && g.op) { const v = this.gsCalc(Math.max(a, b), Math.min(a, b), g.op); $("gs-expr").textContent = g.op === "-" ? `${Math.max(a, b)} − ${Math.min(a, b)}` : `${a} ${QB.SYM[g.op]} ${b}`; $("gs-eq").textContent = `= ${v}`; }
      else if (g.sel.length) { $("gs-expr").textContent = `${g.sel.map((i) => g.grid[i]).join(g.op ? ` ${QB.SYM[g.op]} ` : "  ·  ")}`; $("gs-eq").textContent = ""; }
      else { $("gs-expr").textContent = "–"; $("gs-eq").textContent = ""; }
      $("gs-grid").innerHTML = g.grid.map((v, i) => `<button type="button" class="gs-tile${g.sel.includes(i) ? " sel" : ""}" data-i="${i}" aria-label="${this.tr("Ô số", "Tile")} ${v}" aria-pressed="${g.sel.includes(i)}">${v}</button>`).join("");
      document.querySelectorAll("#gs-ops .gs-op").forEach((b) => { b.classList.toggle("active", b.dataset.op === g.op); b.setAttribute("aria-pressed", String(b.dataset.op === g.op)); });
      this.renderGsClock();
    }

    renderGsClock() { if (this.g && this.g.gomso) $("gs-clock").textContent = fmtTime(this.g.elapsed); }

    gsTap(i) {
      const g = this.g;
      if (!g || !g.gomso || g.paused || g.locked) return;
      this.click();
      const at = g.sel.indexOf(i);
      if (at >= 0) g.sel.splice(at, 1);
      else if (g.sel.length === 0) g.sel = [i];
      else if (g.sel.length === 1) g.sel = this.gsAdj(g.sel[0], i) ? [g.sel[0], i] : [i];
      else g.sel = [i];
      this.renderGs();
      this.gsCheck();
    }

    gsOp(op) {
      const g = this.g;
      if (!g || !g.gomso || g.paused || g.locked) return;
      this.click();
      g.op = op;
      this.renderGs();
      this.gsCheck();
    }

    gsCheck() {
      const g = this.g;
      if (g.sel.length !== 2 || !g.op) return;
      const [a, b] = g.sel.map((i) => g.grid[i]);
      const v = this.gsCalc(a, b, g.op);
      const sid = g.sid;
      if (v === g.goal) {
        g.locked = true;
        const dt = g.elapsed - g.tStart;
        const pts = 10 + (dt < 4000 ? 5 : dt < 8000 ? 3 : 0);
        g.score += pts;
        g.correct++;
        g.done++;
        try { audio().playCorrect(); } catch (e) {}
        document.querySelectorAll("#gs-grid .gs-tile.sel").forEach((t) => { t.classList.add("pop"); try { if (window.FX && FX.pop) FX.pop(t); } catch (e) {} });
        this.later(sid, 280, () => {
          // Rơi xuống: mỗi cột dồn ô còn lại xuống dưới, ô mới ở trên
          const removed = new Set(g.sel);
          for (let c = 0; c < 5; c++) {
            const keep = [];
            for (let r = 4; r >= 0; r--) { const k = r * 5 + c; if (!removed.has(k)) keep.push(g.grid[k]); }
            for (let r = 4, n = 0; r >= 0; r--, n++) g.grid[r * 5 + c] = n < keep.length ? keep[n] : this.gsRand();
          }
          g.sel = [];
          if (g.def.ops.length > 1) g.op = null;
          g.locked = false;
          if (g.done >= g.total) { this.finish("done"); return; }
          this.gsNewTarget();
          this.renderGs();
        });
      } else {
        g.misses++;
        try { audio().playWrong(); } catch (e) {}
        const tiles = document.querySelectorAll("#gs-grid .gs-tile.sel");
        tiles.forEach((t) => { t.classList.add("bad"); try { if (window.FX && FX.shake) FX.shake(t); } catch (e) {} });
        g.locked = true;
        this.later(sid, 380, () => { g.sel = []; if (g.def.ops.length > 1) g.op = null; g.locked = false; this.renderGs(); });
      }
    }

    /* =========================================================
       2 NGƯỜI 1 MÁY
       ========================================================= */
    startSplit() {
      const isl = this.islandDef(this.splitTopic);
      const kinds = [];
      isl.levels.slice(0, 5).forEach((l) => { if (l.kinds) l.kinds.forEach((k) => kinds.push(k)); });
      const n1 = ($("input-name1").value || "").trim().slice(0, 14) || this.tr("Người chơi 1", "Player 1");
      const n2 = ($("input-name2").value || "").trim().slice(0, 14) || this.tr("Người chơi 2", "Player 2");
      store.set("kidsMath_name2", n2 === this.tr("Người chơi 2", "Player 2") ? "" : n2);
      this.clearTimers();
      this.sid++;
      this.g = { mode: "split", sid: this.sid, kinds, total: 15, round: 0, p1: 0, p2: 0, n1, n2, q: null, locked: false, lastDisplay: "", paused: false, blocked: {} };
      this.lastConfig = { mode: "split" };
      this.show("split");
      $("split-name-p1").textContent = n1;
      $("split-name-p2").textContent = n2;
      $("split-score-p1").textContent = "0";
      $("split-score-p2").textContent = "0";
      this.splitNext();
    }

    splitNext() {
      const g = this.g;
      if (!g || g.mode !== "split") return;
      if (g.round >= g.total) { this.finishSplit(); return; }
      g.round++;
      g.locked = false;
      g.blocked = {};
      const q = QB.fromList(g.kinds, this.lang, g.lastDisplay);
      g.q = q;
      g.lastDisplay = q.display;
      $("split-round").textContent = `${g.round}/${g.total}`;
      $("split-fill").style.width = `${(g.round / g.total) * 100}%`;
      [1, 2].forEach((p) => {
        $(`split-q-p${p}`).innerHTML = esc(q.display).replace(/☐/g, '<span class="blank">?</span>');
        $(`split-q-p${p}`).classList.toggle("is-story", Boolean(q.story));
        const box = $(`split-choices-p${p}`);
        box.className = `split-choices choices-${q.choices.length}`;
        const order = q.tf ? q.choices.slice() : QB.shuffle(q.choices);
        box.innerHTML = order.map((c, i) => `<button type="button" class="choice ${q.tf ? (c === q.choices[0] ? "c-mint" : "c-pink") : CHOICE_COLORS[i % 4]}${c.length > 5 ? " is-long" : ""}" data-val="${esc(c)}">${esc(c)}</button>`).join("");
      });
    }

    splitAnswer(p, btn) {
      const g = this.g;
      if (!g || g.locked || g.blocked[p]) return;
      const sid = g.sid;
      if (btn.dataset.val === g.q.answer) {
        g.locked = true;
        g[`p${p}`] += 10;
        $(`split-score-p${p}`).textContent = g[`p${p}`];
        btn.classList.add("is-right");
        try { audio().playCorrect(); if (window.FX && FX.pop) FX.pop(btn); } catch (e) {}
        this.later(sid, 800, () => this.splitNext());
      } else {
        g.blocked[p] = true;
        btn.classList.add("is-wrong");
        try { audio().playWrong(); } catch (e) {}
        $(`split-choices-p${p}`).querySelectorAll(".choice").forEach((b) => { b.disabled = true; });
        if (g.blocked[1] && g.blocked[2]) {
          g.locked = true;
          [1, 2].forEach((x) => $(`split-choices-p${x}`).querySelectorAll(".choice").forEach((b) => { if (b.dataset.val === g.q.answer) b.classList.add("is-right"); }));
          this.later(sid, 1100, () => this.splitNext());
        }
      }
    }

    finishSplit() {
      const g = this.g;
      const title = g.p1 === g.p2 ? this.tr("Hòa nhau!", "It's a tie!") : this.tr(`${g.p1 > g.p2 ? g.n1 : g.n2} thắng!`, `${g.p1 > g.p2 ? g.n1 : g.n2} wins!`);
      try { if (window.Sfx) Sfx.play("win"); if (window.FX && FX.preset) FX.preset("win"); } catch (e) {}
      this.showResult({
        kicker: this.tr("2 NGƯỜI 1 MÁY", "2 PLAYERS"), title, stars: null, hint: "",
        score: `${g.p1} – ${g.p2}`, stats: [[g.n1, g.p1], [g.n2, g.p2], [this.tr("Số vòng", "Rounds"), g.total]],
        primary: { label: this.tr("Chơi lại", "Play again"), fn: () => this.startSplit() }, replay: false, retry: false
      });
    }

    /* =========================================================
       KẾT THÚC & KẾT QUẢ
       ========================================================= */
    finish(reason) {
      const g = this.g;
      if (!g || g.finished) return;
      g.finished = true;
      this.clearTimers();
      const total = g.gomso ? g.total : g.mode === "blitz" || g.mode === "versus" ? g.answered : g.total;
      const acc = total ? g.correct / total : 0;
      const avg = g.times.length ? g.times.reduce((a, b) => a + b, 0) / g.times.length / 1000 : 0;
      let stars = null, passed = true, hint = "", title = "", primary = null, isWin = true;
      const statsBase = [
        [this.tr("Đúng", "Correct"), g.gomso ? `${g.done}/${g.total}` : g.mode === "blitz" ? g.correct : `${g.correct}/${total}`],
        [this.tr("Combo dài nhất", "Best combo"), `×${g.bestCombo}`],
        [this.tr("TB mỗi câu", "Avg per answer"), avg ? `${avg.toFixed(1).replace(".", this.lang === "en" ? "." : ",")}s` : "–"]
      ];
      let stats = statsBase;
      let earned = 0;

      if (g.mode === "retry") {
        this.showResult({
          kicker: g.kicker, title: this.tr(`Đã sửa ${g.correct}/${g.total} câu`, `Fixed ${g.correct}/${g.total}`), stars: null,
          score: `${g.correct}/${g.total}`, stats: [], hint: this.tr("Lượt ôn không tính điểm.", "Practice rounds don't count for score."),
          primary: { label: this.tr("Về sảnh", "Lobby"), fn: () => this.quit() }, replay: false, retry: false, noHome: true
        });
        return;
      }

      if (g.mode === "journey") {
        const def = g.def;
        if (g.gomso) {
          stars = 1 + (g.misses <= 2 ? 1 : 0) + (g.misses <= 2 && g.elapsed <= g.target ? 1 : 0);
          if (stars === 2) hint = this.tr(`Nhanh hơn ${Math.ceil((g.elapsed - g.target) / 1000)} giây để có sao thứ 3`, `Be ${Math.ceil((g.elapsed - g.target) / 1000)}s faster for the 3rd star`);
          else if (stars === 1) hint = this.tr("Sai tối đa 2 lần để có sao thứ 2", "Miss at most twice for the 2nd star");
        } else if (g.boss) {
          passed = reason !== "dead";
          stars = !passed ? 0 : g.hearts >= 3 && g.elapsed <= g.target ? 3 : g.hearts >= 2 ? 2 : 1;
          if (!passed) hint = this.tr("Hết tim rồi. Ôn lại các màn trước rồi thử tiếp nhé!", "Out of hearts. Practise earlier levels and try again!");
          else if (stars < 3) hint = this.tr("Giữ đủ 3 tim và nhanh hơn để có 3 sao", "Keep all 3 hearts and be faster for 3 stars");
        } else {
          passed = acc >= 0.6;
          stars = !passed ? 0 : acc >= 0.9 ? (g.elapsed <= g.target ? 3 : 2) : 1;
          if (!passed) hint = this.tr(`Cần đúng ít nhất ${Math.ceil(total * 0.6)}/${total} câu để qua màn`, `Get at least ${Math.ceil(total * 0.6)}/${total} right to pass`);
          else if (stars === 1) hint = this.tr("Đúng từ 90% để có sao thứ 2", "Get 90% right for the 2nd star");
          else if (stars === 2) hint = this.tr(`Nhanh hơn ${Math.ceil((g.elapsed - g.target) / 1000)} giây để có sao thứ 3`, `Be ${Math.ceil((g.elapsed - g.target) / 1000)}s faster for the 3rd star`);
        }
        isWin = passed;
        const key = `${g.island}-${g.lvl}`, old = this.journey.stars[key] | 0;
        if (stars > old) { this.journey.stars[key] = stars; earned += 5 * (stars - old); }
        this.journey.best[key] = Math.max(this.journey.best[key] | 0, g.score);
        this.saveJourney();
        title = !passed ? (g.boss ? this.tr("Boss thắng rồi!", "The boss won!") : this.tr("Chưa qua màn", "Not passed yet"))
          : g.boss ? this.tr(`Đã hạ ${this.islandDef(g.island).boss.vi}!`, `${this.islandDef(g.island).boss.en} defeated!`)
            : stars === 3 ? this.tr("Xuất sắc!", "Brilliant!") : stars === 2 ? this.tr("Tốt lắm!", "Great job!") : this.tr("Qua màn!", "Level passed!");
        const hasNext = passed && (g.lvl < 12 || g.island < 5);
        primary = hasNext
          ? { label: g.lvl < 12 ? this.tr("Màn tiếp theo", "Next level") : this.tr("Sang đảo mới", "Next island"), fn: () => { if (g.lvl < 12) this.startLevel(g.island, g.lvl + 1); else this.openMap(g.island + 1); } }
          : { label: passed ? this.tr("Về bản đồ", "Back to map") : this.tr("Thử lại", "Try again"), fn: () => (passed ? this.openMap(g.island) : this.startLevel(g.island, g.lvl)) };
        earned += Math.floor(g.correct / 2);
        this.unlockJourneyAchievements(g, passed);
      } else if (g.mode === "blitz") {
        title = this.tr(`${g.correct} câu đúng!`, `${g.correct} correct!`);
        hint = this.tr(`Tốc độ: cấp ${g.tier + 1}/4`, `Speed tier ${g.tier + 1}/4`);
        isWin = g.correct >= 10;
        earned = Math.floor(g.correct / 3);
        primary = { label: this.tr("Chơi lại", "Play again"), fn: () => this.startBlitz() };
      } else if (g.mode === "daily") {
        passed = acc >= 0.6;
        stars = !passed ? 0 : acc >= 0.9 ? (g.elapsed <= g.target ? 3 : 2) : 1;
        isWin = passed;
        const t = todayKey();
        if (passed && this.daily.last !== t) {
          this.daily.streak = this.currentStreak() + 1;
          this.daily.last = t;
          earned += 10;
        }
        if (this.daily.bestDate !== t) { this.daily.bestDate = t; this.daily.best = 0; }
        this.daily.best = Math.max(this.daily.best | 0, g.score);
        store.setJSON("toan_daily", this.daily);
        title = passed ? this.tr(`Xong thử thách! Chuỗi ${this.currentStreak()} ngày`, `Challenge done! ${this.currentStreak()}-day streak`) : this.tr("Chưa đạt", "Not quite");
        hint = passed ? this.tr("Quay lại ngày mai để giữ chuỗi.", "Come back tomorrow to keep the streak.") : this.tr("Cần đúng từ 12/20 câu.", "Get at least 12/20 right.");
        earned += Math.floor(g.correct / 2);
        primary = { label: this.tr("Chơi lại", "Play again"), fn: () => this.startDaily() };
      } else if (g.mode === "practice") {
        passed = acc >= 0.6;
        stars = !passed ? 0 : acc >= 0.9 ? (g.elapsed <= g.target ? 3 : 2) : 1;
        isWin = passed;
        title = stars === 3 ? this.tr("Xuất sắc!", "Brilliant!") : passed ? this.tr("Tốt lắm!", "Well done!") : this.tr("Luyện thêm nhé!", "Keep practising!");
        earned = Math.floor(g.correct / 2);
        primary = { label: this.tr("Chơi lại", "Play again"), fn: () => this.startPractice() };
      } else if (g.mode === "versus") {
        const won = g.rope < 0, draw = g.rope === 0;
        isWin = won;
        if (window.MGSkill) MGSkill.record("math_versus", Math.max(0, BOT_LEVELS.indexOf(g.botLevel)), BOT_LEVELS, won ? 1 : draw ? 0.5 : 0);
        if (won) g.score += 100;
        title = won ? this.tr("Bạn thắng!", "You win!") : draw ? this.tr("Hòa!", "Draw!") : this.tr(`${g.botName} thắng rồi!`, `${g.botName} wins!`);
        hint = reason === "rope" ? this.tr("Kéo đủ 5 nấc!", "Pulled all 5 notches!") : this.tr("Hết 60 giây.", "Time's up.");
        stats = [[this.tr("Bạn", "You"), g.me], [g.botName, g.bot], [this.tr("TB mỗi câu", "Avg per answer"), statsBase[2][1]]];
        earned = won ? 10 : 2;
        const wins = this.records.versusWins || {};
        if (won) { wins[g.botLevel] = (wins[g.botLevel] | 0) + 1; this.records.versusWins = wins; }
        primary = { label: this.tr("Đấu lại", "Rematch"), fn: () => this.startVersus() };
      }

      // Kỷ lục cục bộ
      const recKey = g.mode === "journey" ? `j${g.island}-${g.lvl}` : g.mode === "practice" ? `p_${g.diff}` : g.mode;
      const prevBest = recKey === "blitz" ? this.records.blitz | 0 : (this.records[recKey] | 0);
      if (g.score > prevBest) this.records[recKey] = g.score;
      if (g.bestCombo > (this.records.combo | 0)) this.records.combo = g.bestCombo;
      store.setJSON("toan_records", this.records);

      // Ví sao
      this.stars += earned;
      this.saveWallet();

      // Gửi điểm cho Portal
      this.submit(g, isWin);

      if (isWin) { try { audio().playWin(); if (window.FX && FX.preset) FX.preset(g.score > prevBest && prevBest > 0 ? "record" : "win"); } catch (e) {} }
      else { try { if (window.Sfx) Sfx.play("lose"); } catch (e) {} }

      this.showResult({
        kicker: g.kicker, title, stars, hint, score: fmtNum(g.score),
        record: g.score > prevBest && prevBest > 0 ? this.tr(`Kỷ lục mới · +${fmtNum(g.score - prevBest)}`, `New best · +${fmtNum(g.score - prevBest)}`) : g.score > 0 && prevBest === 0 ? this.tr("Kỷ lục đầu tiên!", "First record!") : "",
        stats, earned, mistakes: g.gomso ? [] : g.mistakes, primary, replay: true, retry: !g.gomso && g.mistakes.length > 0,
        homeLabel: g.mode === "journey" ? this.tr("Bản đồ", "Map") : this.tr("Về sảnh", "Lobby"),
        // Chạy 60 giây có hạt giống: cho phép chia sẻ thẻ kết quả + link thách đấu đúng ván này (U.6.2)
        seed: g.mode === "blitz" ? g.seed : null, rawScore: Math.max(0, Math.round(g.score))
      });
    }

    unlockJourneyAchievements(g, passed) {
      const B = window.MiniGameBridge;
      if (!B) return;
      try {
        if (g.boss && passed) B.unlockAchievement({ achievementKey: "math_boss", value: 1 });
        B.unlockAchievement({ achievementKey: "math_stars_60", value: Math.min(180, this.totalStars()) });
      } catch (e) {}
    }

    submit(g, isWin) {
      const B = window.MiniGameBridge;
      if (!B) return;
      const mode = { journey: "journey", blitz: "speed", daily: "daily", practice: "zen", versus: "ai" }[g.mode];
      if (!mode) return;
      try {
        B.submitScore({ mode, score: Math.max(0, Math.round(g.score)), isWin, meta: { diff: g.diff, usedUndo: false, usedHint: Boolean(g.usedPU) } });
        if (g.diff !== "easy" && g.bestCombo > 0) B.unlockAchievement({ achievementKey: "math_genius", value: Math.min(90, g.bestCombo) });
        if (["journey", "daily", "practice"].includes(g.mode) && !g.gomso && g.total >= 10 && g.mistakes.length === 0 && isWin) B.unlockAchievement({ achievementKey: "math_perfect", value: 1 });
        if (g.mode === "versus" && isWin && (g.botLevel === "hard" || g.botLevel === "expert")) B.unlockAchievement({ achievementKey: "math_bot_hard", value: 1 });
      } catch (e) {}
    }

    showResult(o) {
      this.resultOpts = o;
      this.show("result");
      $("res-kicker").textContent = o.kicker || "";
      $("res-title").textContent = o.title || "";
      const st = $("res-stars");
      if (o.stars == null) { st.hidden = true; st.innerHTML = ""; }
      else {
        st.hidden = false;
        st.setAttribute("aria-label", this.tr(`${o.stars} trên 3 sao`, `${o.stars} of 3 stars`));
        st.innerHTML = [0, 1, 2].map((i) => `<svg class="res-star${i === 1 ? " mid" : ""}${i < o.stars ? " on" : ""}" style="--d:${i * 160}ms" aria-hidden="true"><use href="#i-star"/></svg>`).join("");
      }
      $("res-hint").textContent = o.hint || "";
      $("res-score").textContent = o.score;
      const rec = $("res-record");
      rec.textContent = o.record || "";
      rec.classList.toggle("hidden", !o.record);
      const ch = $("res-challenge"), verdict = o.seed != null && window.Challenge ? Challenge.verdict(o.rawScore) : "";
      ch.textContent = verdict;
      ch.classList.toggle("hidden", !verdict);
      $("res-share").classList.toggle("hidden", o.seed == null || !window.ShareCard);
      $("res-stats").innerHTML = (o.stats || []).map(([l, v]) => `<div class="res-stat"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("");
      $("res-stats").classList.toggle("hidden", !(o.stats && o.stats.length));
      $("res-xp").innerHTML = o.earned ? `<span id="res-xp-portal"></span><span>+${o.earned} ${this.tr("sao", "stars")}</span>` : `<span id="res-xp-portal"></span>`;
      const ml = o.mistakes || [];
      $("res-mistakes").classList.toggle("hidden", !ml.length);
      $("mistake-list").innerHTML = ml.map((m) => {
        const q = m.q;
        const filled = q.story ? `${q.display} → ${q.answer}` : q.display.includes("☐") ? q.display.replace("☐", q.answer) : q.tf ? `${q.display} → ${q.answer}` : q.display.replace(/\?/, q.answer);
        const ex = q.explain && q.explain[this.lang];
        return `<div class="mistake"><div class="m-q">${esc(filled)}</div>${ex ? `<div class="m-tip">${esc(this.tr("Mẹo: ", "Tip: ") + ex)}</div>` : ""}</div>`;
      }).join("");
      $("res-primary").textContent = o.primary ? o.primary.label : this.tr("Về sảnh", "Lobby");
      $("res-replay").classList.toggle("hidden", !o.replay || (o.primary && /Chơi lại|Play again|Đấu lại|Rematch|Thử lại|Try again/.test(o.primary.label)));
      $("res-retry").classList.toggle("hidden", !o.retry);
      $("res-home").classList.toggle("hidden", Boolean(o.noHome));
      $("res-home").textContent = o.homeLabel || this.tr("Về sảnh", "Lobby");
      this.renderHome();
      setTimeout(() => $("res-primary").focus(), 60);
    }

    onPortalResult(d) {
      if (this.screen !== "result") return;
      const el = $("res-xp-portal");
      if (el && d.xpGained != null) el.textContent = `+${Number(d.xpGained) || 0} XP`;
      if (d.isNewBest) { $("res-record").textContent = this.tr("Kỷ lục mới trên bảng xếp hạng!", "New leaderboard best!"); $("res-record").classList.remove("hidden"); }
    }

    resultAction(which) {
      const o = this.resultOpts || {};
      const g = this.g;
      this.click();
      if (which === "primary" && o.primary) { o.primary.fn(); return; }
      if (which === "replay") { this.restart(); return; }
      if (which === "retry" && g && g.mistakes && g.mistakes.length) { this.startRetry(g.mistakes.slice()); return; }
      this.quit();
    }

    /* =========================================================
       HỘP THOẠI: Đấu Bot, 2 người, Luyện tập, Cửa hàng, Kỷ lục
       ========================================================= */
    openVersusSheet() {
      this.click();
      const box = $("bot-levels");
      const autoOn = this.versusCfg.level === "auto";
      const autoBtn = `<button type="button" class="pill pill-wide${autoOn ? " active" : ""}" data-lv="auto" aria-pressed="${autoOn}"><b>${this.tr("Tự động", "Auto")}</b><small>${this.tr("Hợp trình bạn", "Fits your level")}</small></button>`;
      box.innerHTML = autoBtn + BOT_LEVELS.map((lv) => {
        const p = window.mathBot.getProfile(lv, this.lang);
        const wins = (this.records.versusWins || {})[lv] | 0;
        return `<button type="button" class="pill pill-wide${lv === this.versusCfg.level ? " active" : ""}" data-lv="${lv}" aria-pressed="${lv === this.versusCfg.level}"><b>${esc(p.name)}</b><small>${esc(p.label)}${wins ? ` · ${this.tr("thắng", "won")} ${wins}` : ""}</small></button>`;
      }).join("");
      box.querySelectorAll(".pill").forEach((b) => b.addEventListener("click", () => { this.click(); this.versusCfg.level = b.dataset.lv; store.setJSON("toan_versus", this.versusCfg); this.openVersusSheet(); }));
      document.querySelectorAll("#versus-input .pill").forEach((b) => {
        const on = b.dataset.input === this.versusCfg.input;
        b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on));
        b.onclick = () => { this.click(); this.versusCfg.input = b.dataset.input; store.setJSON("toan_versus", this.versusCfg); this.openVersusSheet(); };
      });
      if ($("sheet-versus").classList.contains("hidden")) this.openSheet("sheet-versus");
    }

    openSplitSheet() {
      this.click();
      const box = $("split-topics");
      box.innerHTML = J.ISLANDS.map((is) => `<button type="button" class="pill${is.id === this.splitTopic ? " active" : ""}" data-id="${is.id}" aria-pressed="${is.id === this.splitTopic}">${esc(is.short[this.lang])}</button>`).join("");
      box.querySelectorAll(".pill").forEach((b) => b.addEventListener("click", () => { this.click(); this.splitTopic = Number(b.dataset.id); this.openSplitSheet(); }));
      const i1 = $("input-name1");
      if (!i1.value) { try { i1.value = window.PlayerName ? PlayerName.get() : ""; } catch (e) {} }
      if (!$("input-name2").value) $("input-name2").value = store.get("kidsMath_name2", "");
      if ($("sheet-split").classList.contains("hidden")) this.openSheet("sheet-split");
    }

    bindPracticeSheet() {
      const c = () => this.practiceCfg;
      const save = () => { store.setJSON("toan_practice", this.practiceCfg); store.setJSON("toan_voice", this.voice); this.syncPracticeSheet(); };
      document.querySelectorAll("#pr-ops .pill").forEach((b) => b.addEventListener("click", () => {
        this.click();
        const ops = c().ops, op = b.dataset.op, has = ops.includes(op);
        if (has && ops.length === 1) return;
        c().ops = has ? ops.filter((o) => o !== op) : ops.concat(op);
        save();
      }));
      document.querySelectorAll("#pr-range .pill").forEach((b) => b.addEventListener("click", () => { this.click(); c().max = Number(b.dataset.max); save(); }));
      document.querySelectorAll("#pr-tables .pill").forEach((b) => b.addEventListener("click", () => { this.click(); c().table = b.dataset.t; save(); }));
      document.querySelectorAll("#pr-kind .pill").forEach((b) => b.addEventListener("click", () => { this.click(); c().kind = b.dataset.kind; save(); }));
      document.querySelectorAll("#pr-input .pill").forEach((b) => b.addEventListener("click", () => { this.click(); c().input = b.dataset.input; save(); }));
      document.querySelectorAll("#pr-count .pill").forEach((b) => b.addEventListener("click", () => { this.click(); c().n = Number(b.dataset.n); save(); }));
      $("opt-autospeak").addEventListener("change", (e) => { this.voice.auto = e.target.checked; save(); });
      $("opt-slowspeak").addEventListener("change", (e) => { this.voice.slow = e.target.checked; save(); });
      $("opt-visual").addEventListener("change", (e) => { c().visual = e.target.checked; save(); });
    }

    syncPracticeSheet() {
      const c = this.practiceCfg;
      const mark = (sel, fn) => document.querySelectorAll(sel).forEach((b) => { const on = fn(b); b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
      mark("#pr-ops .pill", (b) => c.ops.includes(b.dataset.op));
      mark("#pr-range .pill", (b) => Number(b.dataset.max) === c.max);
      mark("#pr-tables .pill", (b) => b.dataset.t === String(c.table));
      mark("#pr-kind .pill", (b) => b.dataset.kind === c.kind);
      mark("#pr-input .pill", (b) => b.dataset.input === c.input);
      mark("#pr-count .pill", (b) => Number(b.dataset.n) === c.n);
      $("opt-autospeak").checked = this.voice.auto;
      $("opt-slowspeak").checked = this.voice.slow;
      $("opt-visual").checked = c.visual;
    }

    openPracticeSheet() {
      this.click();
      this.syncPracticeSheet();
      this.openSheet("sheet-practice");
    }

    openShop() {
      this.click();
      $("shop-stars").textContent = fmtNum(this.stars);
      const items = [
        { k: "freeze", icon: "i-freeze", name: this.tr("Đóng băng", "Freeze"), desc: this.tr("Dừng đồng hồ 5 giây", "Stop the clock for 5s") },
        { k: "fifty", icon: "i-half", name: this.tr("Bỏ 2", "Drop 2"), desc: this.tr("Loại 2 đáp án sai", "Remove 2 wrong answers") },
        { k: "skip", icon: "i-swap", name: this.tr("Đổi câu", "Swap"), desc: this.tr("Đổi sang câu khác", "Get a different question") }
      ];
      $("shop-items").innerHTML = items.map((it) => `<div class="shop-item"><svg class="ico-lg"><use href="#${it.icon}"/></svg><div class="si-text"><b>${esc(it.name)}</b><small>${esc(it.desc)} · ${this.tr("đang có", "owned")} ${this.pu[it.k]}</small></div><button type="button" class="btn btn-yellow btn-sm" data-buy="${it.k}" ${this.stars < PU_PRICE[it.k] ? "disabled" : ""}><svg class="ico"><use href="#i-star"/></svg>${PU_PRICE[it.k]}</button></div>`).join("");
      $("shop-items").querySelectorAll("[data-buy]").forEach((b) => b.addEventListener("click", () => {
        const k = b.dataset.buy;
        if (this.stars < PU_PRICE[k]) return;
        this.stars -= PU_PRICE[k];
        this.pu[k]++;
        this.saveWallet(); this.savePU();
        try { if (window.Sfx) Sfx.play("coin"); } catch (e) {}
        this.renderHome(); this.openShop();
      }));
      $("avatar-grid").innerHTML = AVATARS.map((a) => {
        const own = this.unlocked.includes(a.emoji), sel = this.avatar === a.emoji;
        const label = own ? (sel ? this.tr("Đang dùng", "In use") : this.tr("Chọn", "Use")) : `${a.price} ${this.tr("sao", "stars")}`;
        return `<button type="button" class="avatar-item${sel ? " selected" : ""}" data-av="${a.emoji}" ${!own && this.stars < a.price ? "disabled" : ""}><span class="av-emoji" aria-hidden="true">${a.emoji}</span><b>${esc(a[this.lang])}</b><small>${esc(label)}</small></button>`;
      }).join("");
      $("avatar-grid").querySelectorAll(".avatar-item").forEach((b) => b.addEventListener("click", () => {
        const a = AVATARS.find((x) => x.emoji === b.dataset.av);
        if (!this.unlocked.includes(a.emoji)) {
          if (this.stars < a.price) return;
          this.stars -= a.price;
          this.unlocked.push(a.emoji);
          store.setJSON("kidsMath_unlocked", this.unlocked);
          this.saveWallet();
          try { audio().playWin(); } catch (e) {}
        }
        this.avatar = a.emoji;
        store.set("kidsMath_avatar", a.emoji);
        this.renderHome(); this.openShop();
      }));
      if ($("sheet-shop").classList.contains("hidden")) this.openSheet("sheet-shop");
    }

    openRecords() {
      this.click();
      const r = this.records, wins = r.versusWins || {};
      const rows = [
        [this.tr("Chạy 60 giây", "60s Rush"), fmtNum(r.blitz | 0)],
        [this.tr("Thử thách hôm nay", "Today's challenge"), this.daily.bestDate === todayKey() ? fmtNum(this.daily.best | 0) : "–"],
        [this.tr("Chuỗi ngày", "Day streak"), this.currentStreak()],
        [this.tr("Sao hành trình", "Journey stars"), `${this.totalStars()}/180`],
        [this.tr("Combo dài nhất", "Best combo"), `×${r.combo | 0}`],
        [this.tr("Thắng Bot", "Bot wins"), ["easy", "medium", "hard", "expert"].map((lv) => `${window.mathBot.getProfile(lv, this.lang).label} ${wins[lv] | 0}`).join(" · ")]
      ];
      $("records-list").innerHTML = rows.map(([l, v]) => `<div class="record-row"><span>${esc(l)}</span><b>${esc(v)}</b></div>`).join("") +
        `<p class="records-note">${esc(this.tr("Bảng xếp hạng chung xem ở tab Đua Top của Portal.", "See the shared leaderboard in the Portal's leaderboard tab."))}</p>`;
      this.openSheet("sheet-records");
    }
  }

  document.addEventListener("DOMContentLoaded", () => { window.mathRush = new MathRush(); });
})();
