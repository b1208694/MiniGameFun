/**
 * audio.js - Hệ thống âm thanh tổng hợp Web Audio & Web Speech API
 * Không cần bất kỳ file MP3 nào, tải tức thì, miễn phí trọn đời
 */

const VOICE_BACKUP_MAP = {
    dog: "dog", cat: "cat", lion: "lion", elephant: "elephant", monkey: "monkey",
    apple: "apple", banana: "banana", orange: "orange", grape: "grape", pizza: "pizza",
    zero: "zero", one: "one", two: "two", three: "three", four: "four",
    vietnam: "vietnam", japan: "japan", france: "france", germany: "germany", canada: "canada",
    car: "car", bus: "bus", airplane: "airplane", train: "train", bicycle: "bicycle",
    red: "red", blue: "blue", yellow: "yellow", green: "green", pink: "pink",
    pen: "pen", book: "book", ruler: "ruler", backpack: "backpack", ball: "ball",
    father: "father", mother: "mother", baby: "baby", brother: "brother", sister: "sister",
    sun: "sun_nature", moon: "moon_nature", star: "star_nature", cloud: "cloud_nature", rain: "rain",
    doctor: "doctor", nurse: "nurse", teacher: "teacher", pilot: "pilot", chef: "chef",
    shirt: "shirt", "t-shirt": "t_shirt", dress: "dress", pants: "pants", shorts: "shorts"
};

class AudioManager {
    constructor() {
        this.ctx = null;
        this.isMuted = false;
        try { this.isMuted = localStorage.getItem("kids_game_muted") === "true"; } catch (e) {}
        if (typeof Sfx !== "undefined" && Sfx.isEnabled) this.isMuted = !Sfx.isEnabled();
        this.synth = window.speechSynthesis || null;
        this.selectedVoice = null;
        this.speechRate = 0.85; // Tốc độ đọc chậm vừa phải để nghe rõ
        this.speechPitch = 1.05; // Giọng hơi cao nhẹ, vui tươi, ấm áp

        if (typeof Sfx === "undefined") this.initAudioContext();
        this.initSpeechVoice();
        window.addEventListener("sfx-change", (event) => {
            this.isMuted = !event.detail.enabled;
            if (this.isMuted && this.synth) this.synth.cancel();
        });
    }

    initAudioContext() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
            }
        } catch (e) {
            console.warn("Web Audio API không được hỗ trợ trên trình duyệt này", e);
        }
    }

    playShared(name) {
        if (this.isMuted || typeof Sfx === "undefined" || !Sfx.play || !Array.isArray(Sfx.names) || !Sfx.names.includes(name)) return false;
        Sfx.play(name);
        return true;
    }

    resumeAudio() {
        if (this.ctx && this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }

    initSpeechVoice() {
        this.hasEnglishVoice = false;
        this.currentVoiceAudio = null;
        if (!this.synth) return;

        const updateVoices = () => {
            const voices = this.synth.getVoices();
            const enVoice = voices.find(v => (v.lang === "en-US" || v.lang === "en_US") && (v.name.includes("Natural") || v.name.includes("Google") || v.name.includes("Samantha")))
                || voices.find(v => v.lang && v.lang.startsWith("en-US"))
                || voices.find(v => v.lang && v.lang.toLowerCase().startsWith("en"));
            this.hasEnglishVoice = Boolean(enVoice);
            this.selectedVoice = enVoice || voices[0] || null;
        };

        updateVoices();
        if (this.synth.onvoiceschanged !== undefined) {
            this.synth.onvoiceschanged = updateVoices;
        }
    }

    stopVoiceBackup() {
        if (this.currentVoiceAudio) {
            try { this.currentVoiceAudio.pause(); this.currentVoiceAudio.currentTime = 0; } catch (e) {}
            this.currentVoiceAudio = null;
        }
    }

    playVoiceBackup(word, onEnd = null, rate = null) {
        const key = String(word || "").trim().toLowerCase();
        const fileId = VOICE_BACKUP_MAP[key];
        if (!fileId) return false;

        this.stopVoiceBackup();
        const audio = new Audio(`assets/voice/${fileId}.mp3`);
        const vol = (typeof Sfx !== "undefined" && Sfx.getVolume) ? Sfx.getVolume() : 0.85;
        audio.volume = Math.max(0.1, Math.min(1, vol));
        if (typeof rate === "number") {
            audio.playbackRate = Math.max(0.5, Math.min(1.5, rate));
        }
        this.currentVoiceAudio = audio;
        const done = () => {
            if (this.currentVoiceAudio === audio) this.currentVoiceAudio = null;
            if (onEnd) onEnd();
        };
        audio.onended = done;
        audio.onerror = done;
        audio.play().catch(done);
        return true;
    }

    toggleMute() {
        this.isMuted = typeof Sfx !== "undefined" && Sfx.isEnabled ? Sfx.isEnabled() : this.isMuted;
        this.isMuted = !this.isMuted;
        if (typeof Sfx !== "undefined" && Sfx.setEnabled) Sfx.setEnabled(!this.isMuted);
        try { localStorage.setItem("kids_game_muted", this.isMuted.toString()); } catch (e) {}
        if (this.isMuted) {
            if (this.synth) this.synth.cancel();
            this.stopVoiceBackup();
        }
        return this.isMuted;
    }

    /**
     * Phát âm từ vựng tiếng Anh (ưu tiên Web Speech en-US, tự fallback sang MP3 dự phòng khi thiếu giọng)
     */
    speakWord(word, onEnd = null, rate = null) {
        if (this.isMuted || (typeof Sfx !== "undefined" && Sfx.isVoiceEnabled && !Sfx.isVoiceEnabled())) {
            if (onEnd) setTimeout(onEnd, 600);
            return;
        }

        this.resumeAudio();
        this.stopVoiceBackup();
        if (this.synth) this.synth.cancel();

        // Nếu thiết bị chưa có giọng tiếng Anh hoặc không hỗ trợ Web Speech -> phát MP3 dự phòng
        if (!this.synth || !this.hasEnglishVoice) {
            if (this.playVoiceBackup(word, onEnd, rate)) return;
            if (!this.synth) {
                if (onEnd) setTimeout(onEnd, 600);
                return;
            }
        }

        const utterance = new SpeechSynthesisUtterance(word);
        if (this.selectedVoice) {
            utterance.voice = this.selectedVoice;
        }
        utterance.lang = "en-US";
        utterance.rate = typeof rate === "number" ? rate : this.speechRate;
        utterance.pitch = this.speechPitch;

        utterance.onend = () => { if (onEnd) onEnd(); };
        utterance.onerror = () => {
            if (!this.playVoiceBackup(word, onEnd, rate) && onEnd) onEnd();
        };

        this.synth.speak(utterance);
    }

    /**
     * SFX: Tiếng chúc mừng chọn đúng (Giai điệu vui tươi Đô - Mi - Sol)
     */
    playCorrect() {
        if (this.isMuted) return;
        if (this.playShared("success")) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resumeAudio();

        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);

            gain.gain.setValueAtTime(0, now + idx * 0.08);
            gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.08 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.25);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.3);
        });
    }

    /**
     * SFX: Tiếng chọn sai (Boing nhẹ nhàng, không gây giật mình)
     */
    playWrong() {
        if (this.isMuted) return;
        if (this.playShared("error")) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resumeAudio();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.25);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.3);
    }

    /**
     * SFX: Tiếng chạm nút bấm (Bubble Pop)
     */
    playClick() {
        if (this.isMuted) return;
        if (this.playShared("click")) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resumeAudio();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(900, now + 0.05);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.07);
    }

    /**
     * SFX: Khúc ca chiến thắng rộn rã (Victory Fanfare đa âm sắc, ấm và sáng)
     */
    playVictory(isRecord = false) {
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resumeAudio();

        const now = this.ctx.currentTime;
        const vol = (typeof Sfx !== "undefined" && Sfx.getVolume) ? Sfx.getVolume() : 0.8;
        const masterScale = Math.max(0.15, Math.min(1, vol));

        const playTone = (freq, start, dur, peakGain, type = "triangle") => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(freq, start);

            gain.gain.setValueAtTime(0.0001, start);
            gain.gain.linearRampToValueAtTime(peakGain * masterScale, start + 0.018);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(start);
            osc.stop(start + dur + 0.03);
        };

        // Giai điệu Fanfare tươi sáng: C5 - E5 - G5 - C6 - (G5 - C6/E6)
        const melody = [
            { f: 523.25, t: 0.00, d: 0.13 }, // C5
            { f: 659.25, t: 0.10, d: 0.13 }, // E5
            { f: 783.99, t: 0.20, d: 0.13 }, // G5
            { f: 1046.50, t: 0.31, d: 0.22 }, // C6
            { f: 783.99, t: 0.48, d: 0.12 }, // G5
            { f: 1046.50, t: 0.59, d: 0.55 }  // C6 ngân
        ];

        melody.forEach(n => {
            playTone(n.f, now + n.t, n.d, 0.22, "triangle");
            playTone(n.f * 2, now + n.t, n.d * 0.7, 0.05, "sine"); // ánh chuông nhẹ
        });

        // Hợp âm đệm C Major ấm ở nốt kết (0.59s)
        [261.63, 329.63, 392.00].forEach(f => {
            playTone(f, now + 0.59, 0.58, 0.09, "sine");
        });

        // Nếu phá kỷ lục: thêm 2 nốt lấp lánh E6 - G6 nhẹ ở cuối
        if (isRecord) {
            playTone(1318.51, now + 0.76, 0.25, 0.09, "sine");
            playTone(1567.98, now + 0.88, 0.38, 0.10, "sine");
        }
    }

    /**
     * SFX: Âm kết thúc khi chưa thắng (nhẹ nhàng, khích lệ)
     */
    playLose() {
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resumeAudio();

        const now = this.ctx.currentTime;
        const notes = [
            { f: 392.00, t: 0.00, d: 0.18 }, // G4
            { f: 349.23, t: 0.16, d: 0.18 }, // F4
            { f: 329.63, t: 0.32, d: 0.35 }  // E4
        ];
        notes.forEach(n => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(n.f, now + n.t);
            gain.gain.setValueAtTime(0.0001, now + n.t);
            gain.gain.linearRampToValueAtTime(0.18, now + n.t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + n.t + n.d);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + n.t);
            osc.stop(now + n.t + n.d + 0.03);
        });
    }
}

// Khởi tạo đối tượng Audio toàn cục
window.audioMgr = new AudioManager();
