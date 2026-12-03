/**
 * audio.js – Hệ thống âm thanh tổng hợp Web Audio API cho Game Cờ Caro Vui
 * 100% bằng code tổng hợp tần số âm thanh, 0 KB file MP3, miễn phí trọn đời
 * Tối ưu âm thanh vui nhộn, sinh động, an toàn cho thính giác của trẻ nhỏ
 */

class AudioManager {
    constructor() {
        this.ctx = null;
        this.isMuted = localStorage.getItem('caro_muted') === 'true';
        if (typeof Sfx === "undefined") this.initAudioContext();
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

    resume() {
        if (this.ctx && this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }

    /** Phát âm dùng chung (Sfx) nếu có tên âm đó; trả về true nếu đã xử lý. */
    playShared(name) {
        if (typeof Sfx === "undefined" || !Sfx || typeof Sfx.play !== "function" || !Array.isArray(Sfx.names) || !Sfx.names.includes(name)) return false;
        if (!this.isMuted) Sfx.play(name);
        return true;
    }

    toggleMute() {
        this.isMuted = typeof Sfx !== "undefined" && typeof Sfx.isEnabled === "function" ? Sfx.isEnabled() : !this.isMuted;
        this.isMuted = !this.isMuted;
        if (typeof Sfx !== "undefined" && typeof Sfx.setEnabled === "function") Sfx.setEnabled(!this.isMuted);
        localStorage.setItem('caro_muted', this.isMuted.toString());
        return this.isMuted;
    }

    /**
     * SFX: Tiếng đặt quân cờ ("Tok" gõ gỗ giòn tan + pop bong bóng vui tai)
     */
    playPlace() {
        if (this.playShared("click")) return;
        if (this.isMuted || !this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        
        // 1. Tiếng gõ gỗ 'wood knock' (triangle wave)
        const osc1 = this.ctx.createOscillator();
        const gain1 = this.ctx.createGain();
        osc1.type = "triangle";
        osc1.frequency.setValueAtTime(320, now);
        osc1.frequency.exponentialRampToValueAtTime(120, now + 0.08);

        gain1.gain.setValueAtTime(0.3, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        osc1.connect(gain1);
        gain1.connect(this.ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.09);

        // 2. Tiếng pop bong bóng tươi vui nhẹ đi kèm (sine wave)
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(540, now);
        osc2.frequency.exponentialRampToValueAtTime(860, now + 0.06);

        gain2.gain.setValueAtTime(0.18, now);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

        osc2.connect(gain2);
        gain2.connect(this.ctx.destination);
        osc2.start(now);
        osc2.stop(now + 0.08);
    }

    /**
     * SFX: Khúc ca chiến thắng rộn rã dành cho người chơi (Fanfare Đô - Mi - Sol - Đô cao)
     */
    playWin() {
        if (this.playShared("win")) return;
        if (this.isMuted || !this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const notes = [
            { f: 523.25, d: 0.12 }, // C5
            { f: 659.25, d: 0.12 }, // E5
            { f: 783.99, d: 0.14 }, // G5
            { f: 1046.50, d: 0.40 } // C6 (ngân vang chúc mừng)
        ];

        let offset = 0;
        notes.forEach((note, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = idx === notes.length - 1 ? "sine" : "triangle";
            osc.frequency.setValueAtTime(note.f, now + offset);

            gain.gain.setValueAtTime(0, now + offset);
            gain.gain.linearRampToValueAtTime(0.28, now + offset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + note.d);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + offset);
            osc.stop(now + offset + note.d + 0.05);

            offset += note.d * 0.85;
        });
    }

    /**
     * SFX: Âm báo thua hoặc đối thủ thắng (âm hạ nhẹ nhàng, động viên người chơi cố gắng lần sau)
     */
    playLose() {
        if (this.playShared("lose")) return;
        if (this.isMuted || !this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const notes = [
            { f: 440.00, d: 0.16 }, // A4
            { f: 392.00, d: 0.18 }, // G4
            { f: 329.63, d: 0.35 }  // E4 (trầm dịu)
        ];

        let offset = 0;
        notes.forEach(note => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(note.f, now + offset);

            gain.gain.setValueAtTime(0.2, now + offset);
            gain.gain.linearRampToValueAtTime(0.2, now + offset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + note.d);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + offset);
            osc.stop(now + offset + note.d + 0.05);

            offset += note.d * 0.9;
        });
    }

    /**
     * SFX: Âm hòa ván đấu (2 nốt chuông trung tính)
     */
    playDraw() {
        if (this.playShared("success")) return;
        if (this.isMuted || !this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const notes = [493.88, 523.25]; // B4, C5
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + idx * 0.15);

            gain.gain.setValueAtTime(0.2, now + idx * 0.15);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 0.25);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now + idx * 0.15);
            osc.stop(now + idx * 0.15 + 0.3);
        });
    }

    /**
     * SFX: Tiếng hoàn tác (Swoosh nhẹ quay lại)
     */
    playUndo() {
        if (this.playShared("back")) return;
        if (this.isMuted || !this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(260, now + 0.12);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.13);
    }

    /**
     * SFX: Tiếng kết nối phòng online thành công (Ping vui mừng)
     */
    playConnect() {
        if (this.playShared("confirm")) return;
        if (this.isMuted || !this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = "triangle";
        osc.frequency.setValueAtTime(659.25, now); // E5
        osc.frequency.setValueAtTime(880.00, now + 0.08); // A5

        gain.gain.setValueAtTime(0.22, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.28);
    }
}

// Khởi tạo đối tượng toàn cục
window.audioMgr = new AudioManager();
