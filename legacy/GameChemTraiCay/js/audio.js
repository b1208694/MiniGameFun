/**
 * audio.js – Âm thanh Web Audio API cho game Chém Trái Cây Vui (không dùng file MP3).
 */
class AudioManager {
    constructor() {
        this.ctx = null;
        try { this.isMuted = localStorage.getItem('fruit_muted') === 'true'; } catch (e) { this.isMuted = false; }
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        } catch (e) { /* không hỗ trợ */ }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    }

    toggleMute() {
        this.resume();
        this.isMuted = !this.isMuted;
        try { localStorage.setItem('fruit_muted', String(this.isMuted)); } catch (e) {}
        return this.isMuted;
    }

    _tone(type, f0, f1, dur, vol, delay = 0) {
        if (this.isMuted || !this.ctx) return;
        this.resume();
        const t = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f0, t);
        if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
    }

    _noise(dur, vol, delay = 0) {
        if (this.isMuted || !this.ctx) return;
        this.resume();
        const t = this.ctx.currentTime + delay;
        const len = Math.floor(this.ctx.sampleRate * dur);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.buffer = buf;
        src.connect(gain);
        gain.connect(this.ctx.destination);
        src.start(t);
    }

    playClick() { this._tone('sine', 620, 420, 0.05, 0.14); }
    playSlice(pitch = 0) { this._noise(0.09, 0.18); this._tone('triangle', 700 + pitch * 60, 1100 + pitch * 60, 0.08, 0.12); }
    playSwish() { this._noise(0.05, 0.05); }
    playBomb() { this._noise(0.45, 0.5); this._tone('sawtooth', 160, 40, 0.4, 0.3); }
    playMiss() { this._tone('square', 300, 140, 0.22, 0.13); }
    playCombo() { [523, 659, 784].forEach((f, i) => this._tone('sine', f, f, 0.12, 0.16, i * 0.07)); }
    playGameOver() { [440, 349, 262].forEach((f, i) => this._tone('triangle', f, f * 0.9, 0.25, 0.2, i * 0.18)); }
}
