/**
 * audio.js - Hệ thống âm thanh 0 KB: Web Audio API (SFX) + Web Speech API (VI / EN)
 * Áp dụng fix Chrome TTS cutoff bug: dùng keepAlive interval + tách utterance theo câu ngắn.
 */

class MathAudioManager {
  constructor() {
    this.ctx = null;
    this.muted = typeof Sfx !== "undefined" && Sfx.isEnabled ? !Sfx.isEnabled() : false;
    this.voices = [];
    this._keepAliveTimer = null;
    this._speakToken = 0; // token giọng đọc: tăng khi hủy/đọc mới để bỏ callback cũ
    this.initVoices();
    window.addEventListener("sfx-change", (event) => {
      this.muted = !event.detail.enabled;
      if (this.muted && "speechSynthesis" in window) this.stopAll();
    });
  }

  initVoices() {
    if (!("speechSynthesis" in window)) return;
    const load = () => {
      this.voices = window.speechSynthesis.getVoices() || [];
    };
    load();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = load;
    }
  }

  /**
   * Kiểm tra xem thiết bị có giọng Tiếng Việt thực sự không.
   * Chỉ trả về true khi tìm thấy voice có lang bắt đầu bằng "vi"
   * (Edge: HoaiMy, NamMinh Online; Chrome Android có thể có Google vi-VN).
   */
  hasViVoice() {
    if (!("speechSynthesis" in window)) return false;
    if (!this.voices || this.voices.length === 0) {
      this.voices = window.speechSynthesis.getVoices() || [];
    }
    return this.voices.some((v) => v.lang.toLowerCase().startsWith("vi"));
  }

  /**
   * Trả về ngôn ngữ thực sự dùng để đọc:
   * - Nếu yêu cầu "vi" nhưng không có giọng vi-VN → tự động dùng "en"
   * - Trả về "vi" / "en" tương ứng
   */
  getEffectiveSpeechLang(lang) {
    if (lang === "vi" && !this.hasViVoice()) return "en";
    return lang;
  }

  pickBestVoice(lang) {
    if (!("speechSynthesis" in window)) return null;
    if (!this.voices || this.voices.length === 0) {
      this.voices = window.speechSynthesis.getVoices() || [];
    }
    const voices = this.voices;
    if (!voices.length) return null;

    if (lang === "en") {
      return (
        voices.find(
          (v) =>
            (v.lang === "en-US" || v.lang === "en_US") &&
            /(Natural|Google|Jenny|Aria|Samantha|Online)/i.test(v.name)
        ) ||
        voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith("en") &&
            /(Natural|Google|Online)/i.test(v.name)
        ) ||
        voices.find((v) => v.lang.toLowerCase().startsWith("en-us")) ||
        voices.find((v) => v.lang.toLowerCase().startsWith("en")) ||
        null
      );
    }

    // Tiếng Việt — chỉ trả về voice nếu có lang vi thực sự
    return (
      voices.find(
        (v) =>
          v.lang.toLowerCase().startsWith("vi") &&
          /(Natural|Google|HoaiMy|NamMinh|Online|Linh|An)/i.test(v.name)
      ) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("vi")) ||
      null
    );
  }

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  /** Hủy toàn bộ giọng đọc đang chạy/đang chờ (callback onEnd cũ sẽ không bao giờ gọi) */
  stopAll() {
    this._speakToken++;
    this._stopKeepAlive();
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch (e) {}
  }

  toggleMute() {
    this.muted = typeof Sfx !== "undefined" && Sfx.isEnabled ? Sfx.isEnabled() : this.muted;
    this.muted = !this.muted;
    if (typeof Sfx !== "undefined" && Sfx.setEnabled) Sfx.setEnabled(!this.muted);
    if (this.muted && "speechSynthesis" in window) {
      this._stopKeepAlive();
      window.speechSynthesis.cancel();
    }
    return this.muted;
  }

  playShared(name) {
    if (this.muted || typeof Sfx === "undefined" || !Sfx.play || !Array.isArray(Sfx.names) || !Sfx.names.includes(name)) return false;
    Sfx.play(name);
    return true;
  }

  playTone(freq, duration = 0.12, type = "sine", volume = 0.14, delay = 0) {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playPop() {
    if (!this.playShared("pop")) this.playTone(540, 0.07, "sine", 0.1);
  }
  playCorrect() {
    if (this.playShared("success")) return;
    this.playTone(523.25, 0.11, "triangle", 0.16, 0);
    this.playTone(659.25, 0.11, "triangle", 0.16, 0.08);
    this.playTone(783.99, 0.18, "triangle", 0.18, 0.16);
  }
  playCombo() {
    if (typeof Sfx !== "undefined" && Sfx.combo && Sfx.isEnabled && Sfx.isEnabled() && !this.muted) { Sfx.combo(this._combo = (this._combo || 1) + 1); return; }
    if (this.playShared("coin")) return;
    this.playTone(587.33, 0.1, "sine", 0.15, 0);
    this.playTone(783.99, 0.1, "sine", 0.15, 0.07);
    this.playTone(1046.5, 0.22, "triangle", 0.18, 0.14);
  }
  playWrong() {
    if (this.playShared("error")) return;
    this.playTone(280, 0.14, "sine", 0.12, 0);
    this.playTone(220, 0.18, "sine", 0.12, 0.1);
  }
  playWin() {
    if (this.playShared("win")) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
      this.playTone(n, 0.2, "triangle", 0.17, i * 0.1)
    );
  }

  /* -------------------------------------------------------
   * Chrome TTS keepAlive: giữ speech engine không bị idle
   * giữa các utterance liên tiếp để tránh bị cắt
   * ------------------------------------------------------ */
  _startKeepAlive() {
    this._stopKeepAlive();
    this._keepAliveTimer = setInterval(() => {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }, 10000);
  }

  _stopKeepAlive() {
    if (this._keepAliveTimer) {
      clearInterval(this._keepAliveTimer);
      this._keepAliveTimer = null;
    }
  }

  /* -------------------------------------------------------
   * _makeUtterance: tạo utterance có voice và rate chuẩn
   * ------------------------------------------------------ */
  _makeUtterance(text, lang, slow) {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang === "en" ? "en-US" : "vi-VN";
    utter.rate = slow ? 0.72 : (lang === "en" ? 0.86 : 0.9);
    utter.pitch = 1.03;
    const voice = this.pickBestVoice(lang);
    if (voice) utter.voice = voice;
    return utter;
  }

  /* -------------------------------------------------------
   * _speakQueue: đọc tuần tự một mảng chuỗi ngắn,
   * tránh bug Chrome cắt câu dài — gọi onEnd khi tất cả xong.
   * ------------------------------------------------------ */
  _speakQueue(phrases, lang, slow, onEnd, token = this._speakToken) {
    if (token !== this._speakToken) return;
    if (!phrases.length) {
      this._stopKeepAlive();
      if (onEnd) onEnd();
      return;
    }

    this._startKeepAlive();
    const remaining = [...phrases];

    const speakNext = () => {
      // Bị hủy/bị đọc chen bởi lượt mới → dừng, không gọi onEnd
      if (token !== this._speakToken) return;
      if (!remaining.length) {
        this._stopKeepAlive();
        if (onEnd) onEnd();
        return;
      }
      const phrase = remaining.shift();
      const utter = this._makeUtterance(phrase, lang, slow);

      let done = false;
      const guardMs = Math.max(1800, phrase.length * 120);
      const guard = setTimeout(() => {
        if (!done) { done = true; speakNext(); }
      }, guardMs);

      utter.onend = () => {
        if (!done) { done = true; clearTimeout(guard); speakNext(); }
      };
      utter.onerror = () => {
        if (!done) { done = true; clearTimeout(guard); speakNext(); }
      };

      window.speechSynthesis.speak(utter);
    };

    speakNext();
  }

  /* -------------------------------------------------------
   * speak: API chính — đọc 1 đoạn text, gọi onEnd khi xong
   * ------------------------------------------------------ */
  speak(text, lang = "vi", slow = false, onEnd = null) {
    if (this.muted || !("speechSynthesis" in window) || !text || (window.Sfx && Sfx.isVoiceEnabled && !Sfx.isVoiceEnabled())) {
      if (onEnd) setTimeout(onEnd, 500);
      return;
    }
    const token = ++this._speakToken;
    window.speechSynthesis.cancel();

    // Tách thành câu ngắn theo dấu phẩy hoặc "bằng" / "equals"
    // Mỗi phần đọc xong mới đọc tiếp → tránh Chrome cắt giữa chừng
    const phrases = text
      .split(/,\s*/)
      .map((s) => s.trim())
      .filter(Boolean);

    // Nhỏ delay để cancel() hoàn tất trước khi speak() tiếp theo
    setTimeout(() => {
      if (token !== this._speakToken) return;
      try {
        if (typeof Sfx !== "undefined" && Sfx.duck) Sfx.duck(Math.max(800, text.length * 130));
        this._speakQueue(phrases, lang, slow, onEnd, token);
      } catch (e) {
        if (onEnd) onEnd();
      }
    }, 60);
  }

  /* -------------------------------------------------------
   * speakAnswer: đọc kết quả ngắn gọn sau khi trả lời đúng
   * Tách riêng thành 2 utterance: "phương trình" và "kết quả"
   * ------------------------------------------------------ */
  speakAnswer(q, lang, slow, onEnd) {
    if (this.muted || !("speechSynthesis" in window)) {
      if (onEnd) setTimeout(onEnd, 500);
      return;
    }

    // Tự động dùng Tiếng Anh nếu không có giọng vi-VN trên thiết bị này
    const effectiveLang = this.getEffectiveSpeechLang(lang);

    const token = ++this._speakToken;
    window.speechSynthesis.cancel();

    let phrases = [];
    if (effectiveLang === "en") {
      const opWord = window.MATH_I18N.en.opsSpeech[q.op] || q.op;
      if (q.type === "standard") {
        phrases = [`${q.a} ${opWord} ${q.b}`, `equals ${q.answer}`];
      } else if (q.type === "missing") {
        phrases = [`${q.a} ${opWord} ${q.answer}`, `equals ${q.result}`];
      } else {
        phrases = [window.buildMathSpeech(q, "en", true)];
      }
    } else {
      const opWord = window.MATH_I18N.vi.opsSpeech[q.op] || q.op;
      if (q.type === "standard") {
        phrases = [`${q.a} ${opWord} ${q.b}`, `bằng ${q.answer}`];
      } else if (q.type === "missing") {
        phrases = [`${q.a} ${opWord} ${q.answer}`, `bằng ${q.result}`];
      } else {
        phrases = [window.buildMathSpeech(q, "vi", true)];
      }
    }

    setTimeout(() => {
      if (token !== this._speakToken) return;
      try {
        if (typeof Sfx !== "undefined" && Sfx.duck) Sfx.duck(Math.max(800, phrases.join(" ").length * 130));
        this._speakQueue(phrases, effectiveLang, slow, onEnd, token);
      } catch (e) {
        if (onEnd) onEnd();
      }
    }, 60);
  }
}

window.mathAudio = new MathAudioManager();
