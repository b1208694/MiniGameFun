/**
 * audio.js – Âm thanh Web Audio API cho game Nối Từ Vui.
 * Không dùng file MP3, tổng hợp trực tiếp bằng code.
 */
class AudioManager {
    constructor() {
        this.ctx = null;
        try { this.isMuted = localStorage.getItem('noitu_muted') === 'true'; } catch (e) { this.isMuted = false; }
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC && typeof Sfx === "undefined") this.ctx = new AC();
        } catch (e) { /* trình duyệt không hỗ trợ */ }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    }

    toggleMute() {
        this.isMuted = typeof Sfx !== "undefined" && typeof Sfx.isEnabled === "function" ? Sfx.isEnabled() : !this.isMuted;
        this.isMuted = !this.isMuted;
        if (typeof Sfx !== "undefined" && typeof Sfx.setEnabled === "function") Sfx.setEnabled(!this.isMuted);
        try { localStorage.setItem('noitu_muted', String(this.isMuted)); } catch (e) {}
        return this.isMuted;
    }

    /** Phát một nốt: tần số đầu → cuối, độ dài, kiểu sóng, âm lượng, độ trễ */
    _tone(f0, f1, dur, type = 'sine', vol = 0.18, delay = 0) {
        if (this.isMuted || !this.ctx) return;
        this.resume();
        const t = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f0, t);
        if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(vol, t + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.03);
    }

    _shared(name) {
        if (typeof Sfx === "undefined" || typeof Sfx.play !== "function" || !Array.isArray(Sfx.names) || !Sfx.names.includes(name)) {
            if (!this.ctx) {
                try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); } catch (e) {}
            }
            return false;
        }
        if (typeof Sfx.isEnabled === "function") this.isMuted = !Sfx.isEnabled();
        if (!this.isMuted) Sfx.play(name);
        return true;
    }

    playClick() { this._tone(620, 420, 0.05, 'sine', 0.13); }
    /** Nối từ đúng: hai nốt "ting-ting" đi lên */
    playCorrect() {
        if (this._shared("success")) return;
        this._tone(660, 660, 0.10, 'triangle', 0.2);
        this._tone(990, 990, 0.16, 'sine', 0.2, 0.09);
    }
    /** Gõ sai / từ không có */
    playWrong() { this._tone(210, 140, 0.18, 'sawtooth', 0.16); }
    /** Tiếng tích tắc 5 giây cuối */
    playTick() { this._tone(880, 880, 0.04, 'square', 0.07); }
    /** Mất một mạng */
    playLifeLost() {
        if (this._shared("error")) return;
        this._tone(330, 180, 0.2, 'sawtooth', 0.2);
        this._tone(220, 110, 0.3, 'sawtooth', 0.2, 0.18);
    }
    playWin() {
        if (this._shared("win")) return;
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
            this._tone(f, f, i === 3 ? 0.4 : 0.13, i === 3 ? 'sine' : 'triangle', 0.22, i * 0.11));
    }
    playLose() {
        if (this._shared("lose")) return;
        [392, 349.23, 293.66].forEach((f, i) => this._tone(f, f, 0.2, 'triangle', 0.18, i * 0.17));
    }
}

const audio = new AudioManager();
