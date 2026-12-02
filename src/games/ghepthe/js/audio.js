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
        if (this.playShared('win')) return;
        if (!this.enabled) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const melody = [523.25, 659.25, 783.99, 1046.5, 880.00, 1046.5];
        const times = [0, 0.1, 0.2, 0.32, 0.45, 0.58];

        melody.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'triangle';
            const startTime = now + times[idx];
            osc.frequency.setValueAtTime(freq, startTime);

            gain.gain.setValueAtTime(0.25, startTime);
            gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.28);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(startTime);
            osc.stop(startTime + 0.28);
        });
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
