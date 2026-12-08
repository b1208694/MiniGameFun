// @ts-check
/**
 * sfx.js - Âm thanh dùng chung (Portal + 7 game). Mã tự viết, không thư viện.
 *  - MỘT AudioContext cho cả trang; bus: master -> (sfx | music).
 *  - Phát mẫu âm thanh CC0 trong assets/sfx và assets/jingles (tải lười, giải mã một lần, nhớ lại).
 *    Nếu mẫu chưa tải được thì phát âm tổng hợp (oscillator) để vẫn có phản hồi.
 *  - Bật/tắt + âm lượng lưu trong localStorage (cùng origin => Portal và game dùng chung một cài đặt).
 *  - Tự mở khóa AudioContext ở lần chạm đầu tiên (chính sách autoplay), tạm dừng khi tab ẩn.
 * API: Sfx.play(name, {volume, rate, pan}), Sfx.combo(n), Sfx.playMusic(url, opts), Sfx.stopMusic(),
 *      Sfx.duck(ms), Sfx.setEnabled(b), Sfx.isEnabled(), Sfx.setMusicEnabled(b), Sfx.setVolume(v),
 *      Sfx.vibrate(pattern), Sfx.isHapticsEnabled()/setHapticsEnabled(b), Sfx.panFor(x, width), Sfx.preload([names]).
 */
(function (global) {
    "use strict";

    const KEY_ON = "mg_sfx_on";        // "1" | "0"
    const KEY_MUSIC = "mg_music_on";   // "1" | "0"
    const KEY_VOICE = "mg_voice_on";   // "1" | "0" (giọng đọc Web Speech của game)
    const KEY_VOL = "mg_sfx_vol";      // 0..1
    const KEY_HAPTIC = "mg_haptic_on"; // "1" | "0" (rung)
    const MAX_VOICES = 8;              // gioi han am chong nhau (tranh vo tieng)
    let voices = 0;

    // Thư mục assets: suy ra từ vị trí file này (…/games/shared/sfx.js -> …/assets/)
    const script = document.currentScript;
    const ASSETS = (function () {
        try { return new URL("../../assets/", /** @type {HTMLScriptElement} */ (script).src).href; } catch (_) { return "/assets/"; }
    })();

    // Tên sự kiện -> file (nhiều file = chọn ngẫu nhiên cho đỡ nhàm) + âm lượng gốc
    const SOUNDS = {
        click:   { files: ["sfx/click_001"], vol: 0.55 },
        tap:     { files: ["sfx/click_003"], vol: 0.6 },
        select:  { files: ["sfx/select_001"], vol: 0.6 },
        select2: { files: ["sfx/select_006"], vol: 0.6 },
        confirm: { files: ["sfx/confirmation_001"], vol: 0.7 },
        confirm2:{ files: ["sfx/confirmation_002"], vol: 0.7 },
        success: { files: ["sfx/confirmation_004"], vol: 0.75 },
        error:   { files: ["sfx/error_003"], vol: 0.6 },
        question:{ files: ["sfx/question_001"], vol: 0.6 },
        back:    { files: ["sfx/back_001"], vol: 0.6 },
        open:    { files: ["sfx/open_001"], vol: 0.6 },
        close:   { files: ["sfx/close_001"], vol: 0.6 },
        pop:     { files: ["sfx/drop_002"], vol: 0.7 },
        glass:   { files: ["sfx/glass_003"], vol: 0.6 },
        coin:    { files: ["sfx/pluck_001", "sfx/pluck_002"], vol: 0.7 },
        toggle:  { files: ["sfx/toggle_001"], vol: 0.6 },
        switch:  { files: ["sfx/switch_002"], vol: 0.6 },
        tick:    { files: ["sfx/tick_001"], vol: 0.5 },
        whoosh:  { files: ["sfx/maximize_006"], vol: 0.55 },
        swoosh:  { files: ["sfx/minimize_006"], vol: 0.55 },
        bong:    { files: ["sfx/bong_001"], vol: 0.7 },
        // Jingle (đã phân loại theo hướng cao độ, xem public/ASSETS.md)
        win:     { files: ["jingles/win_1", "jingles/win_2", "jingles/win_3", "jingles/win_4"], vol: 0.8 },
        level:   { files: ["jingles/up_1", "jingles/up_2"], vol: 0.8 },
        record:  { files: ["jingles/win_1", "jingles/up_1"], vol: 0.85 },
        lose:    { files: ["jingles/lose_1", "jingles/lose_2", "jingles/lose_3"], vol: 0.7 }
    };

    // Âm tổng hợp dự phòng: [tần số bắt đầu, tần số kết thúc, thời lượng giây, kiểu sóng]
    const SYNTH = {
        click: [880, 660, 0.05, "square"], tap: [900, 700, 0.04, "square"], select: [660, 880, 0.08, "triangle"],
        select2: [740, 980, 0.08, "triangle"], confirm: [523, 784, 0.16, "triangle"], confirm2: [587, 880, 0.16, "triangle"],
        success: [523, 1047, 0.25, "triangle"], error: [220, 140, 0.2, "sawtooth"], question: [440, 587, 0.12, "triangle"],
        back: [520, 360, 0.08, "triangle"], open: [400, 700, 0.1, "triangle"], close: [700, 400, 0.1, "triangle"],
        pop: [300, 700, 0.08, "sine"], glass: [1200, 1600, 0.12, "sine"], coin: [988, 1319, 0.14, "square"],
        toggle: [600, 800, 0.06, "square"], switch: [500, 750, 0.06, "square"], tick: [1000, 1000, 0.03, "square"],
        whoosh: [200, 900, 0.14, "sine"], swoosh: [900, 200, 0.14, "sine"], bong: [330, 300, 0.25, "sine"],
        win: [523, 1047, 0.5, "triangle"], level: [440, 880, 0.4, "triangle"], record: [660, 1320, 0.5, "triangle"],
        lose: [330, 165, 0.45, "sawtooth"]
    };

    let ctx = null, master = null, sfxBus = null, musicBus = null;
    const buffers = new Map();     // file -> AudioBuffer
    const loading = new Map();     // file -> Promise<AudioBuffer|null>
    let musicSrc = null, musicUrl = "";
    let unlocked = false;

    function read(key, fallback) {
        try { const v = global.localStorage.getItem(key); return v === null ? fallback : v; } catch (_) { return fallback; }
    }
    function write(key, value) { try { global.localStorage.setItem(key, String(value)); } catch (_) {} }

    function ensureCtx() {
        if (ctx) return ctx;
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        try {
            ctx = new AC();
            master = ctx.createGain();
            sfxBus = ctx.createGain();
            musicBus = ctx.createGain();
            master.gain.value = volume();
            musicBus.gain.value = 0.5;
            sfxBus.connect(master);
            musicBus.connect(master);
            master.connect(ctx.destination);
        } catch (_) { ctx = null; }
        return ctx;
    }

    function volume() {
        const v = parseFloat(read(KEY_VOL, "0.8"));
        return isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.8;
    }

    function isEnabled() { return read(KEY_ON, "1") !== "0"; }
    function isMusicEnabled() { return read(KEY_MUSIC, "1") !== "0"; }
    function isVoiceEnabled() { return read(KEY_VOICE, "1") !== "0"; }

    function unlock() {
        const c = ensureCtx();
        if (!c) return;
        if (c.state === "suspended") c.resume().catch(() => {});
        unlocked = true;
    }
    // Trình duyệt chỉ cho phát tiếng sau tương tác của người dùng
    ["pointerdown", "touchend", "keydown", "click"].forEach((evt) => {
        global.addEventListener(evt, function once() {
            unlock();
            if (unlocked) global.removeEventListener(evt, once, true);
        }, { capture: true, passive: true });
    });

    // Tạm dừng khi tab ẩn để tiết kiệm pin, tiếp tục khi quay lại
    document.addEventListener("visibilitychange", () => {
        if (!ctx) return;
        if (document.hidden) ctx.suspend().catch(() => {});
        else if (isEnabled()) ctx.resume().catch(() => {});
    });

    function loadBuffer(file) {
        if (buffers.has(file)) return Promise.resolve(buffers.get(file));
        if (loading.has(file)) return loading.get(file);
        const c = ensureCtx();
        if (!c) return Promise.resolve(null);
        const p = fetch(ASSETS + file + ".mp3")
            .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
            .then((data) => new Promise((res, rej) => c.decodeAudioData(data, res, rej)))
            .then((buf) => { buffers.set(file, buf); return buf; })
            .catch(() => null);
        loading.set(file, p);
        return p;
    }

    function synth(name, o) {
        const c = ensureCtx(); const s = SYNTH[name];
        if (!c || !s) return;
        const t = c.currentTime;
        const osc = c.createOscillator(); const g = c.createGain();
        osc.type = s[3];
        osc.frequency.setValueAtTime(s[0] * (o.rate || 1), t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, s[1] * (o.rate || 1)), t + s[2]);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.25 * (o.volume == null ? 1 : o.volume), t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + s[2]);
        osc.connect(g); g.connect(sfxBus);
        osc.start(t); osc.stop(t + s[2] + 0.02);
    }

    function playBuffer(buf, def, o) {
        const c = ctx;
        const src = c.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = o.rate || 1;
        const g = c.createGain();
        g.gain.value = def.vol * (o.volume == null ? 1 : o.volume);
        let node = g;
        if (o.pan && c.createStereoPanner) {
            const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan));
            g.connect(p); node = p;
        }
        src.connect(g); node.connect(sfxBus);
        voices++;
        src.onended = () => { voices = Math.max(0, voices - 1); };
        src.start();
    }

    /** Phát một hiệu ứng theo tên. Bỏ qua im lặng nếu tắt tiếng. */
    function play(name, o) {
        o = o || {};
        if (!isEnabled()) return;
        const def = SOUNDS[name];
        if (!def) return;
        const c = ensureCtx();
        if (!c || c.state === "closed") return;
        if (voices >= MAX_VOICES && name !== "win" && name !== "lose" && name !== "record" && name !== "level") return;
        if (c.state === "suspended") c.resume().catch(() => {});
        const file = def.files[Math.floor(Math.random() * def.files.length)];
        const have = buffers.get(file);
        if (have) { playBuffer(have, def, o); return; }
        // Chưa có mẫu: phát âm tổng hợp ngay để không trễ, đồng thời tải mẫu cho lần sau
        synth(name, o);
        loadBuffer(file);
    }

    /** Âm thanh tăng cao độ theo chuỗi combo (n = 1,2,3...), tối đa 2 quãng tám. */
    function combo(n) {
        const steps = Math.min(Math.max(n - 1, 0), 12);
        play("coin", { rate: Math.pow(2, steps / 12) });
    }

    function preload(names) {
        if (!isEnabled() || !ensureCtx()) return;
        (names || Object.keys(SOUNDS)).forEach((n) => {
            const def = SOUNDS[n]; if (def) def.files.forEach(loadBuffer);
        });
    }

    /** Nhạc nền lặp (file mp3 tuyệt đối hoặc tương đối với assets/). */
    function playMusic(url, opts) {
        opts = opts || {};
        stopMusic();
        if (!isEnabled() || !isMusicEnabled()) return;
        const c = ensureCtx(); if (!c) return;
        const full = /^(https?:)?\/\//.test(url) || url.startsWith("/") ? url : ASSETS + url;
        musicUrl = full;
        fetch(full).then((r) => r.arrayBuffer()).then((d) => new Promise((res, rej) => c.decodeAudioData(d, res, rej)))
            .then((buf) => {
                if (musicUrl !== full) return;   // đã đổi bài/dừng trong lúc tải
                const src = c.createBufferSource(); src.buffer = buf; src.loop = opts.loop !== false;
                musicBus.gain.setTargetAtTime(opts.volume == null ? 0.5 : opts.volume, c.currentTime, 0.2);
                src.connect(musicBus); src.start(); musicSrc = src;
            }).catch(() => {});
    }
    function stopMusic() {
        musicUrl = "";
        if (musicSrc) { try { musicSrc.stop(); } catch (_) {} musicSrc = null; }
    }
    /** Giảm nhỏ nhạc nền trong lúc phát giọng đọc / jingle. */
    function duck(ms) {
        if (!ctx || !musicSrc) return;
        const t = ctx.currentTime, base = musicBus.gain.value;
        musicBus.gain.cancelScheduledValues(t);
        musicBus.gain.setTargetAtTime(base * 0.25, t, 0.05);
        musicBus.gain.setTargetAtTime(base, t + (ms || 800) / 1000, 0.25);
    }

    function setEnabled(on) {
        write(KEY_ON, on ? "1" : "0");
        if (!on) stopMusic();
        if (on) unlock();
        try { global.dispatchEvent(new CustomEvent("sfx-change", { detail: { enabled: !!on } })); } catch (_) {}
    }
    function setMusicEnabled(on) {
        write(KEY_MUSIC, on ? "1" : "0");
        if (!on) stopMusic();
    }
    function setVoiceEnabled(on) {
        write(KEY_VOICE, on ? "1" : "0");
        if (!on) { try { if (global.speechSynthesis) global.speechSynthesis.cancel(); } catch (_) {} }
        try { global.dispatchEvent(new CustomEvent("sfx-change", { detail: { enabled: isEnabled(), voice: !!on } })); } catch (_) {}
    }
    function setVolume(v) {
        write(KEY_VOL, Math.min(1, Math.max(0, v)));
        if (master) master.gain.value = volume();
    }

    function isHapticsEnabled() { return read(KEY_HAPTIC, "1") !== "0"; }
    function setHapticsEnabled(on) { write(KEY_HAPTIC, on ? "1" : "0"); }

    /** Pan -1..1 theo vi tri ngang (x trong [0,width]); dung cho am thanh khong gian. */
    function panFor(x, width) {
        if (!width) return 0;
        return Math.max(-1, Math.min(1, ((x / width) - 0.5) * 1.6));
    }

    /** Rung nhẹ (web navigator.vibrate hoac Capacitor Haptics). Ton trong cong tac rung va giam chuyen dong. */
    function vibrate(pattern) {
        try {
            if (!isHapticsEnabled()) return;
            if (global.Motion ? global.Motion.level() !== "full" : (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
            const cap = global.Capacitor && global.Capacitor.Plugins && global.Capacitor.Plugins.Haptics;
            if (cap) {
                const total = Array.isArray(pattern) ? pattern.reduce((a, b) => a + b, 0) : (pattern || 15);
                if (cap.vibrate) cap.vibrate({ duration: Math.min(total, 400) });
                else if (cap.impact) cap.impact({ style: total > 40 ? "HEAVY" : "LIGHT" });
                return;
            }
            if (navigator.vibrate) navigator.vibrate(pattern || 15);
        } catch (_) {}
    }

    global.Sfx = { play, combo, preload, playMusic, stopMusic, duck, setEnabled, isEnabled, setMusicEnabled, isMusicEnabled, setVoiceEnabled, isVoiceEnabled, setVolume, getVolume: volume, vibrate, isHapticsEnabled, setHapticsEnabled, panFor, unlock, names: Object.keys(SOUNDS) };
})(window);
