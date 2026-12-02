/**
 * audio.js - Hệ thống âm thanh tổng hợp Web Audio & Web Speech API cho bé
 * Không cần bất kỳ file MP3 nào, tải tức thì, miễn phí trọn đời
 */

class AudioManager {
    constructor() {
        this.ctx = null;
        this.isMuted = false;
        try { this.isMuted = localStorage.getItem("kids_game_muted") === "true"; } catch (e) {}
        if (typeof Sfx !== "undefined" && Sfx.isEnabled) this.isMuted = !Sfx.isEnabled();
        this.synth = window.speechSynthesis || null;
        this.selectedVoice = null;
        this.speechRate = 0.85; // Tốc độ đọc chậm vừa phải cho bé nghe rõ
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
        if (!this.synth) return;

        const updateVoices = () => {
            const voices = this.synth.getVoices();
            // Ưu tiên tìm giọng nữ hoặc chuẩn en-US / en-GB
            this.selectedVoice = voices.find(v => (v.lang === "en-US" || v.lang === "en_US") && (v.name.includes("Natural") || v.name.includes("Google") || v.name.includes("Samantha"))) 
                || voices.find(v => v.lang.startsWith("en-US"))
                || voices.find(v => v.lang.startsWith("en"))
                || voices[0];
        };

        updateVoices();
        if (this.synth.onvoiceschanged !== undefined) {
            this.synth.onvoiceschanged = updateVoices;
        }
    }

    toggleMute() {
        this.isMuted = typeof Sfx !== "undefined" && Sfx.isEnabled ? Sfx.isEnabled() : this.isMuted;
        this.isMuted = !this.isMuted;
        if (typeof Sfx !== "undefined" && Sfx.setEnabled) Sfx.setEnabled(!this.isMuted);
        try { localStorage.setItem("kids_game_muted", this.isMuted.toString()); } catch (e) {}
        if (this.isMuted && this.synth) {
            this.synth.cancel();
        }
        return this.isMuted;
    }

    /**
     * Phát âm từ vựng tiếng Anh bằng giọng đọc bản xứ
     */
    speakWord(word, onEnd = null) {
        if (this.isMuted || !this.synth || (typeof Sfx !== "undefined" && Sfx.isVoiceEnabled && !Sfx.isVoiceEnabled())) {
            if (onEnd) setTimeout(onEnd, 600);
            return;
        }

        this.resumeAudio();
        // Hủy các câu đọc dở trước đó
        this.synth.cancel();

        const utterance = new SpeechSynthesisUtterance(word);
        if (this.selectedVoice) {
            utterance.voice = this.selectedVoice;
        }
        utterance.lang = "en-US";
        utterance.rate = this.speechRate;
        utterance.pitch = this.speechPitch;

        if (onEnd) {
            utterance.onend = () => onEnd();
            utterance.onerror = () => onEnd();
        }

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
     * SFX: Tiếng chọn sai (Boing nhẹ nhàng, không dọa bé)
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
     * SFX: Khúc ca chiến thắng rộn rã (Victory Fanfare)
     */
    playVictory() {
        if (this.isMuted) return;
        if (this.playShared("win")) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resumeAudio();

        const now = this.ctx.currentTime;
        const notes = [
            { f: 523.25, d: 0.12 }, // C5
            { f: 659.25, d: 0.12 }, // E5
            { f: 783.99, d: 0.12 }, // G5
            { f: 1046.50, d: 0.35 } // C6 (ngân dài)
        ];

        let offset = 0;
        notes.forEach(note => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = "triangle";
            osc.frequency.setValueAtTime(note.f, now + offset);

            gain.gain.setValueAtTime(0, now + offset);
            gain.gain.linearRampToValueAtTime(0.3, now + offset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + note.d);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + offset);
            osc.stop(now + offset + note.d + 0.05);

            offset += note.d * 0.9;
        });
    }
}

// Khởi tạo đối tượng Audio toàn cục
window.audioMgr = new AudioManager();
