/**
 * Web Audio API Sound Synthesizer
 * Tự động tạo hiệu ứng âm thanh sống động mà không cần tải file MP3 bên ngoài
 */
class SoundManager {
    constructor() {
        this.ctx = null;
        this.enabled = typeof Sfx !== 'undefined' && Sfx.isEnabled ? Sfx.isEnabled() : true;
    }

    init() {
        if (this.sharedAvailable()) return;
        if (!this.ctx) {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            if (AudioContext) {
                this.ctx = new AudioContext();
            }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    sharedAvailable(name) {
        return typeof Sfx !== 'undefined' && Sfx && Array.isArray(Sfx.names) && Sfx.names.includes(name) && typeof Sfx.play === 'function';
    }

    playShared(name) {
        if (!this.sharedAvailable(name)) return false;
        Sfx.play(name);
        return true;
    }

    toggle() {
        this.enabled = typeof Sfx !== 'undefined' && Sfx.setEnabled
            ? !Sfx.isEnabled()
            : !this.enabled;
        if (typeof Sfx !== 'undefined' && Sfx.setEnabled) Sfx.setEnabled(this.enabled);
        return this.enabled;
    }

    // Tiếng click chọn thẻ
    playClick() {
        if (this.playShared('click')) return;
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        const now = this.ctx.currentTime;
        osc.frequency.setValueAtTime(480, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.08);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.08);
    }

    // Tiếng thẻ rơi vào khay
    playDrop() {
        if (this.playShared('tap')) return;
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'triangle';
        const now = this.ctx.currentTime;
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(180, now + 0.06);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.06);
    }

    // Tiếng nổ Combo 3 thẻ (Thanh âm vui tươi, rực rỡ)
    playMatch() {
        if (this.playShared('success')) return;
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6 (Hợp âm Đô trưởng)

        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            const startTime = now + idx * 0.04;
            osc.frequency.setValueAtTime(freq, startTime);

            gain.gain.setValueAtTime(0.2, startTime);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.18);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(startTime);
            osc.stop(startTime + 0.18);
        });
    }

    // Tiếng dùng quyền trợ giúp (Undo, Xáo trộn, Bốc thẻ)
    playPowerup() {
        if (this.playShared('coin')) return;
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        const now = this.ctx.currentTime;
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.linearRampToValueAtTime(900, now + 0.18);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.2);
    }

    // Tiếng Game Over
    playGameOver() {
        if (this.playShared('lose')) return;
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const notes = [392.00, 369.99, 349.23, 311.13]; // G4, F#4, F4, D#4

        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sawtooth';
            const startTime = now + idx * 0.12;
            osc.frequency.setValueAtTime(freq, startTime);

            gain.gain.setValueAtTime(0.18, startTime);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(startTime);
            osc.stop(startTime + 0.2);
        });
    }

    // Tiếng Chiến Thắng Vang Dội
    playWin() {
        // Fanfare tổng hợp: arpeggio Đô trưởng đi lên rồi dừng ở hợp âm sáng, có chút ngân (reverb nhẹ)
        if (!this.enabled) return;
        if (typeof Sfx !== 'undefined' && Sfx.isEnabled && !Sfx.isEnabled()) return;
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime + 0.02;
        const out = ctx.createGain();
        out.gain.value = 0.9;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass'; lp.frequency.value = 3800;
        out.connect(lp); lp.connect(ctx.destination);
        // Vang giả lập: 2 lần lặp suy giảm
        const echo = ctx.createDelay(); echo.delayTime.value = 0.16;
        const fb = ctx.createGain(); fb.gain.value = 0.28;
        echo.connect(fb); fb.connect(echo); lp.connect(echo); echo.connect(ctx.destination);

        const note = (freq, t, dur, vol) => {
            [['sine', 1, vol], ['triangle', 2, vol * 0.25]].forEach(([type, mul, v]) => {
                const o = ctx.createOscillator();
                const g = ctx.createGain();
                o.type = type;
                o.frequency.setValueAtTime(freq * mul, now + t);
                g.gain.setValueAtTime(0.0001, now + t);
                g.gain.linearRampToValueAtTime(v, now + t + 0.015);
                g.gain.exponentialRampToValueAtTime(0.0001, now + t + dur);
                o.connect(g); g.connect(out);
                o.start(now + t); o.stop(now + t + dur + 0.05);
            });
        };
        // C5 E5 G5 C6 nhanh, rồi hợp âm C-E-G-C ngân
        [[523.25, 0], [659.25, 0.11], [783.99, 0.22], [1046.5, 0.33]].forEach(([f, t]) => note(f, t, 0.3, 0.22));
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f) => note(f, 0.5, 1.1, 0.14));
    }

    // Tiếng tích tắc cảnh báo đếm ngược giây cuối (khẩn cấp & kịch tính)
    playTick() {
        if (this.playShared('tick')) return;
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        const now = this.ctx.currentTime;
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.exponentialRampToValueAtTime(440, now + 0.04);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.04);
    }
}

window.soundManager = new SoundManager();
window.addEventListener('sfx-change', event => {
    if (event.detail) window.soundManager.enabled = !!event.detail.enabled;
});
