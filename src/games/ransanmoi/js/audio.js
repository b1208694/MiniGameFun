/**
 * audio.js – Hệ thống âm thanh Web Audio API cho Game Rắn Săn Mồi 1v1
 * 0 KB file MP3, tổng hợp âm thanh trực tiếp bằng code.
 */

class AudioManager {
    constructor() {
        this.ctx = null;
        try { this._fallbackMuted = localStorage.getItem('snake_muted') === 'true'; } catch (e) { this._fallbackMuted = false; }
        if (typeof Sfx === 'undefined') this.initAudioContext();
    }

    get isMuted() { return typeof Sfx !== 'undefined' && Sfx.isEnabled ? !Sfx.isEnabled() : this._fallbackMuted; }

    _shared(name, options) {
        if (typeof Sfx === 'undefined' || typeof Sfx.play !== 'function') return false;
        const names = Array.isArray(Sfx.names) ? Sfx.names : [];
        if (!names.includes(name)) return false;
        Sfx.play(name, options);
        return true;
    }

    initAudioContext() {
        if (this.ctx) return;
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
            }
        } catch (e) {
            console.warn('Web Audio API không được hỗ trợ:', e);
        }
    }

    resume() {
        if (!this.ctx && typeof Sfx === 'undefined') this.initAudioContext();
        if (typeof Sfx !== 'undefined' && Sfx.unlock) Sfx.unlock();
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        if (typeof Sfx !== 'undefined' && Sfx.setEnabled) {
            Sfx.setEnabled(!Sfx.isEnabled());
            return !Sfx.isEnabled();
        }
        this._fallbackMuted = !this._fallbackMuted;
        try { localStorage.setItem('snake_muted', this._fallbackMuted.toString()); } catch (e) {}
        return this._fallbackMuted;
    }

    /** Tiếng click nút bấm UI */
    playClick() {
        if (this._shared('click')) return;
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(620, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);

        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.06);
    }

    /** Tiếng ăn kẹo/mồi ("pop" vui tai) */
    playEat(pan) {
        if (this._shared('pop', { pan: pan || 0, rate: 1 + (Math.random() - 0.5) * 0.12 })) return;
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(980, now + 0.07);

        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.09);
    }

    /** Tiếng kích hoạt tăng tốc (Boost) */
    playBoost() {
        if (this._shared('whoosh', { volume: 0.7 })) return;
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.14);

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.16);
    }

    /** Tiếng va chạm / bị hạ */
    playCrash(pan) {
        if (this._shared('error', { pan: pan || 0 })) return;
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(55, now + 0.28);

        gain.gain.setValueAtTime(0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
    }

    /** Khúc nhạc chiến thắng */
    playWin() {
        if (this._shared('win')) return;
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const notes = [
            { f: 523.25, d: 0.12 },
            { f: 659.25, d: 0.12 },
            { f: 783.99, d: 0.14 },
            { f: 1046.5, d: 0.38 }
        ];

        let offset = 0;
        notes.forEach((note, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = idx === notes.length - 1 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(note.f, now + offset);

            gain.gain.setValueAtTime(0, now + offset);
            gain.gain.linearRampToValueAtTime(0.24, now + offset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + note.d);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + note.d + 0.04);

            offset += note.d * 0.85;
        });
    }

    /** Nhạc báo thua nhẹ nhàng */
    playLose() {
        if (this._shared('lose')) return;
        if (this.isMuted) return;
        if (!this.ctx) this.initAudioContext();
        if (!this.ctx) return;
        this.resume();

        const now = this.ctx.currentTime;
        const notes = [
            { f: 392.0, d: 0.16 },
            { f: 349.23, d: 0.16 },
            { f: 293.66, d: 0.32 }
        ];

        let offset = 0;
        notes.forEach((note) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(note.f, now + offset);

            gain.gain.setValueAtTime(0.18, now + offset);
            gain.gain.exponentialRampToValueAtTime(0.001, now + offset + note.d);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now + offset);
            osc.stop(now + offset + note.d + 0.04);

            offset += note.d * 0.9;
        });
    }
}

const audio = new AudioManager();
