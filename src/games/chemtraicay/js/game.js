/**
 * game.js – Lõi game Chém Trái Cây Vui (canvas 2D, vuốt để chém).
 * Chế độ: Cổ Điển (3 mạng) và Đua 60 Giây. Độ khó: Dễ / Vừa / Khó.
 */

const CONFIG = {
    LIVES: 3,
    TIMED_SECONDS: 60,
    ZEN_SECONDS: 90,
    BOMB_TIME_PENALTY_SCORE: 10,
    COMBO_WINDOW: 0.28,       // giây: các nhát chém cách nhau ít hơn mức này tính là 1 combo
    GOLDEN_CHANCE: 0.07,
    GOLDEN_SCORE: 5,
    POWER_CHANCE: 0.06,       // xác suất một quả (không phải bom) là vật phẩm đặc biệt
    POWER_COOLDOWN: 12,       // giây tối thiểu giữa hai vật phẩm đặc biệt
    FREEZE_TIME: 4,           // giây làm chậm
    FREEZE_SLOW: 0.4,         // hệ số tốc độ vật phẩm khi đóng băng
    DOUBLE_TIME: 6,           // giây nhân đôi điểm
    TRAIL_LIFE: 0.16,
    LEVEL_EVERY: 30,          // Cổ Điển: cứ mỗi 30 giây độ khó tăng một bậc
    LEVEL_MAX: 6,
    BOSS_FIRST: 40,           // Cổ Điển: giây xuất hiện boss đầu tiên
    BOSS_EVERY: 45,
    BOSS_HP: 5,
    BOSS_BONUS: 15,
    MAX_PARTICLES: 250,       // trần tổng số hạt nước ép (máy yếu)
    // Hệ số điểm gửi Portal theo độ khó và TRẦN điểm gửi Portal theo chế độ (sau khi nhân hệ số)
    SCORE_MULT: { easy: 1, medium: 1.5, hard: 2 },
    SCORE_CAP: { timed: 600, classic: 1500 },
    DIFFS: {
        easy:   { interval: 1.35, bomb: 0.08, wave: 3, gravity: 1.35 },
        medium: { interval: 1.05, bomb: 0.15, wave: 4, gravity: 1.55 },
        hard:   { interval: 0.80, bomb: 0.22, wave: 5, gravity: 1.80 }
    }
};

const FRUITS = [
    { emoji: '🍉', color: '#EF4444' },
    { emoji: '🍊', color: '#F97316' },
    { emoji: '🍎', color: '#DC2626' },
    { emoji: '🍓', color: '#F43F5E' },
    { emoji: '🍇', color: '#8B5CF6' },
    { emoji: '🍍', color: '#FACC15' },
    { emoji: '🥝', color: '#84CC16' },
    { emoji: '🍋', color: '#FDE047' },
    { emoji: '🍑', color: '#FB923C' },
    { emoji: '🍐', color: '#A3E635' }
];
const BOMB = { emoji: '💣', color: '#475569' };
/* Lưỡi kiếm: mở theo cấp người chơi. c = [màu thường, màu khi combo] (rgb), rainbow đổi màu liên tục */
const BLADES = {
    ice:     { level: 1, c: ['224,242,254', '255,201,60'] },
    fire:    { level: 3, c: ['255,140,60', '255,230,80'] },
    neon:    { level: 5, c: ['94,234,212', '236,72,153'] },
    rainbow: { level: 8, rainbow: true, c: ['255,255,255', '255,255,255'] }
};
const POWERS = {
    freeze: { emoji: '❄️', color: '#38BDF8', label: 'Đóng băng! Mọi thứ chậm lại' },
    double: { emoji: '✨', color: '#C084FC', label: 'Nhân đôi điểm!' }
};
const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
// Bộ sinh theo hạt giống của ván hiện tại (thách đấu cùng ván, U.6.2): dùng cho thứ tự/vị trí/loại vật phẩm
const srand = (a, b) => a + G.rng() * (b - a);

function loadSetting(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
}
function saveSetting(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
}

const State = {
    mode: loadSetting('fruit_mode', 'classic'),   // 'classic' | 'timed' | 'zen'
    diff: loadSetting('fruit_diff', 'medium'),
    blade: loadSetting('fruit_blade', 'ice'),
    name: ''
};
if (!CONFIG.DIFFS[State.diff]) State.diff = 'medium';
if (!Object.hasOwn(BLADES, State.blade)) State.blade = 'ice';
/** Lưỡi kiếm đang dùng (bị khóa theo cấp thì dùng Băng) */
function activeBlade() { const b = BLADES[State.blade]; return b && Unlocks.isUnlocked(b.level) ? b : BLADES.ice; }
if (!['classic', 'timed', 'zen'].includes(State.mode)) State.mode = 'classic';

const audio = new AudioManager();

/* =========================================================
   ĐIỀU HƯỚNG MÀN HÌNH
   ========================================================= */
function showScreen(id) {
    ['screen-menu', 'screen-game', 'screen-over'].forEach((s) => $(s).classList.toggle('hidden', s !== id));
    document.body.classList.toggle('in-game', id === 'screen-game');
    if (id !== 'screen-game') stopLoop();
}

/* =========================================================
   TRẠNG THÁI VÁN CHƠI
   ========================================================= */
let G = null;               // ván hiện tại
let W = 0, H = 0, DPR = 1;  // kích thước sân (CSS px)
let canvas, ctx;
let rafId = 0, lastTs = 0;

// Kỷ lục lưu riêng theo chế độ + độ khó
function bestKey(mode, diff) { return 'fruit_best_' + (mode || State.mode) + '_' + (diff || State.diff); }
function readBest(mode, diff) { return parseInt(loadSetting(bestKey(mode, diff), '0'), 10) || 0; }
// Di cư kỷ lục cũ (chung mọi độ khó) thành kỷ lục của độ khó 'medium'
function migrateBest() {
    ['classic', 'timed', 'zen'].forEach((m) => {
        const oldV = parseInt(loadSetting('fruit_best_' + m, '0'), 10) || 0;
        if (oldV > 0 && readBest(m, 'medium') < oldV) saveSetting(bestKey(m, 'medium'), String(oldV));
    });
}

function newMatch() {
    const d = CONFIG.DIFFS[State.diff];
    const round = typeof Challenge !== 'undefined' ? Challenge.round() : { seed: null, rng: () => Math.random };
    G = {
        d,
        seed: round.seed,
        rng: round.rng('spawn'),
        score: 0, sliced: 0, maxCombo: 0,
        lives: CONFIG.LIVES,
        timeLeft: State.mode === 'zen' ? CONFIG.ZEN_SECONDS : CONFIG.TIMED_SECONDS,
        elapsed: 0,
        over: false, paused: false,
        spawnIn: 0.6,
        queue: [],            // vật phẩm chờ phóng: { t, item }
        items: [], halves: [], particles: [], floaters: [],
        trail: [],            // { x, y, t, pid }
        comboCount: 0, comboLast: -10,
        slowUntil: 0, doubleUntil: 0, lastPowerAt: -99,
        level: 1, nextBossAt: CONFIG.BOSS_FIRST, bosses: 0,
        flash: 0, flashColor: '#EF4444',
        hitStop: 0, shake: 0, ring: null,
        pointers: new Map()   // pointerId -> { last: {x,y} } (đa chạm)
    };
    if (typeof Challenge !== 'undefined') Challenge.showBanner();
    syncHud();
}

function fruitRadius() { return Math.max(26, Math.min(46, Math.min(W, H) * 0.085)); }

/* =========================================================
   SINH VẬT PHẨM
   ========================================================= */
function makeItem(delay) {
    const d = G.d;
    const isBomb = State.mode !== 'zen' && G.rng() < d.bomb * (State.mode === 'timed' ? 0.8 : 1) * (1 + 0.08 * (G.level - 1));
    const power = !isBomb && G.elapsed - G.lastPowerAt >= CONFIG.POWER_COOLDOWN && G.rng() < CONFIG.POWER_CHANCE
        ? (G.rng() < 0.5 ? 'freeze' : 'double') : null;
    if (power) G.lastPowerAt = G.elapsed;
    const r = fruitRadius();
    const g = H * d.gravity;
    const peak = H * srand(0.55, 0.88);
    const vy = -Math.sqrt(2 * g * peak);
    const x = srand(W * 0.12, W * 0.88);
    let vx = (W / 2 - x) * srand(0.05, 0.55) + srand(-W * 0.06, W * 0.06);
    // Kẹp vx để điểm rơi (sau thời gian bay T) vẫn nằm trong màn hình → không mất mạng oan
    const T = 2 * (-vy) / g;
    if (T > 0) {
        const vxMin = (r - x) / T, vxMax = (W - r - x) / T;
        vx = Math.max(vxMin, Math.min(vxMax, vx));
    }
    const type = isBomb ? BOMB : power ? POWERS[power] : FRUITS[Math.floor(G.rng() * FRUITS.length)];
    G.queue.push({
        t: delay,
        item: {
            x, y: H + r, vx, vy, g, r,
            rot: srand(0, Math.PI * 2), vr: srand(-4, 4),
            bomb: isBomb, type, power,
            golden: !isBomb && !power && G.rng() < CONFIG.GOLDEN_CHANCE,
            sliced: false, seen: false
        }
    });
}

function spawnWave() {
    const d = G.d;
    const ramp = Math.max(0.7, 1 - G.elapsed / 180);
    const n = 1 + Math.floor(G.rng() * (d.wave + Math.floor((G.level - 1) / 2)));
    for (let i = 0; i < n; i++) makeItem(i * srand(0.05, 0.22));
    G.spawnIn = d.interval * (State.mode === 'zen' ? 1 / 0.7 : 1) * ramp * srand(0.85, 1.2) + n * 0.12;
}

/* =========================================================
   CẬP NHẬT
   ========================================================= */
function update(dt) {
    if (G.over || G.paused) return;
    if (G.hitStop > 0) dt = 0;
    G.elapsed += dt;

    if (State.mode === 'timed' || State.mode === 'zen') {
        G.timeLeft -= dt;
        if (G.timeLeft <= 0) { G.timeLeft = 0; syncHud(); endMatch('time'); return; }
        $('hud-time').textContent = Math.ceil(G.timeLeft);
    }

    if (State.mode === 'classic') {
        const lvl = Math.min(CONFIG.LEVEL_MAX, 1 + Math.floor(G.elapsed / CONFIG.LEVEL_EVERY));
        if (lvl > G.level) { G.level = lvl; showCombo('\u26a1 T\u0103ng t\u1ed1c! C\u1ea5p ' + lvl); }
        if (G.elapsed >= G.nextBossAt && !G.items.some((i) => i.boss) && !G.queue.some((q) => q.item.boss)) {
            G.nextBossAt = G.elapsed + CONFIG.BOSS_EVERY;
            spawnBoss();
        }
    }
    G.spawnIn -= dt;
    if (G.spawnIn <= 0) spawnWave();

    for (let i = G.queue.length - 1; i >= 0; i--) {
        G.queue[i].t -= dt;
        if (G.queue[i].t <= 0) { G.items.push(G.queue[i].item); G.queue.splice(i, 1); }
    }

    // Vật phẩm bay (chậm lại khi đóng băng)
    const idt = G.elapsed < G.slowUntil ? dt * CONFIG.FREEZE_SLOW : dt;
    for (let i = G.items.length - 1; i >= 0; i--) {
        const it = G.items[i];
        it.vy += it.g * idt;
        it.x += it.vx * idt;
        it.y += it.vy * idt;
        it.rot += it.vr * idt;
        // Chỉ khi quả từng nằm trong vùng nhìn thấy mới tính miss
        if (!it.seen && it.x > 0 && it.x < W && it.y < H - it.r * 0.5) it.seen = true;
        if (it.y - it.r > H && it.vy > 0) {
            G.items.splice(i, 1);
            if (State.mode !== 'zen' && !it.bomb && !it.power && !it.boss && !it.sliced && it.seen) onMiss(it);
            if (G.over) return;
        }
    }

    // Nửa quả, hạt nước, chữ bay
    for (let i = G.halves.length - 1; i >= 0; i--) {
        const h = G.halves[i];
        h.vy += h.g * dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += h.vr * dt; h.life -= dt;
        if (h.life <= 0 || h.y - h.r > H + 40) G.halves.splice(i, 1);
    }
    for (let i = G.particles.length - 1; i >= 0; i--) {
        const p = G.particles[i];
        p.vy += H * 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.life <= 0) G.particles.splice(i, 1);
    }
    for (let i = G.floaters.length - 1; i >= 0; i--) {
        const f = G.floaters[i];
        f.y -= 46 * dt; f.life -= dt;
        if (f.life <= 0) G.floaters.splice(i, 1);
    }

    // Vệt chém mờ dần
    const now = G.elapsed;
    while (G.trail.length && now - G.trail[0].t > CONFIG.TRAIL_LIFE) G.trail.shift();

    // Trả thưởng combo khi chuỗi chém kết thúc
    if (G.comboCount > 0 && now - G.comboLast > CONFIG.COMBO_WINDOW) flushCombo(true);

    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 2.2);
    if (G.ring) { G.ring.life -= dt; if (G.ring.life <= 0) G.ring = null; }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
}

// Chốt combo đang chạy: cập nhật maxCombo, thưởng điểm (chuỗi >= 3, thưởng = độ dài chuỗi nên không tăng vọt)
function flushCombo(announce) {
    if (!G || G.comboCount <= 0) return;
    G.maxCombo = Math.max(G.maxCombo, G.comboCount);
    if (G.comboCount >= 3) {
        const bonus = G.comboCount;
        G.score += bonus;
        if (announce) {
            showCombo('Combo x' + G.comboCount + '  +' + bonus + ' 🔥');
            audio.playCombo();
        }
    }
    G.comboCount = 0;
    syncHud();
}

/* =========================================================
   CHÉM
   ========================================================= */
function segHitsCircle(ax, ay, bx, by, cx, cy, r) {
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((cx - ax) * dx + (cy - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx, py = ay + t * dy;
    const ddx = cx - px, ddy = cy - py;
    return ddx * ddx + ddy * ddy <= r * r;
}

function handleSwipe(a, b) {
    if (!G || G.over || G.paused) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (dx * dx + dy * dy < 9) return;   // di chuyển quá ngắn thì bỏ qua
    let any = false;
    for (const it of G.items) {
        if (it.sliced) continue;
        if (segHitsCircle(a.x, a.y, b.x, b.y, it.x, it.y, it.r * 0.9)) {
            if (it.boss) { any = true; hitBoss(it, dx, dy); continue; }
            it.sliced = true;
            any = true;
            if (it.bomb) hitBomb(it);
            else if (it.power) slicePower(it, dx, dy);
            else sliceFruit(it, dx, dy);
            if (G.over) return;
        }
    }
    G.items = G.items.filter((it) => !it.sliced);
    if (!any && (dx * dx + dy * dy) > 900) audio.playSwish();
}

/** Boss: quả khổng lồ bay chậm, cần nhiều nhát chém; rơi mất không bị trừ mạng */
function spawnBoss() {
    const r = Math.min(fruitRadius() * 2.1, W * 0.2);
    const g = H * G.d.gravity * 0.5;
    const peak = H * 0.7;
    const vy = -Math.sqrt(2 * g * peak);
    const x = srand(W * 0.3, W * 0.7);
    let vx = (W / 2 - x) * 0.15;
    const T = 2 * (-vy) / g;
    if (T > 0) vx = Math.max((r - x) / T, Math.min((W - r - x) / T, vx));
    G.queue.push({
        t: 0,
        item: {
            x, y: H + r, vx, vy, g, r, rot: 0, vr: 0.5,
            bomb: false, power: null, golden: false, boss: true,
            hp: CONFIG.BOSS_HP, hpMax: CONFIG.BOSS_HP, lastHit: -9,
            type: { emoji: '\ud83c\udf49', color: '#EF4444' },
            sliced: false, seen: false
        }
    });
    G.bosses++;
    showCombo('\ud83d\udc51 Boss qu\u1ea3 kh\u1ed5ng l\u1ed3! Ch\u00e9m ' + CONFIG.BOSS_HP + ' nh\u00e1t');
}

function hitBoss(it, dx, dy) {
    if (G.elapsed - it.lastHit < 0.12) return;   // một đường chém kéo dài chỉ tính một nhát
    it.lastHit = G.elapsed;
    it.hp--;
    addJuice(it.x, it.y, '#FDE047', 12);
    audio.playSlice(Math.min(8, 3 + (it.hpMax - it.hp)), typeof Sfx !== 'undefined' && Sfx.panFor ? Sfx.panFor(it.x, W) : 0);
    if (fxAllowed()) G.shake = Math.max(G.shake, 0.1);
    if (it.hp > 0) {
        G.floaters.push({ x: it.x, y: it.y - it.r * 0.7, text: '\ud83d\udca5 ' + it.hp, life: 0.6, golden: false });
        return;
    }
    it.sliced = true;
    sliceFruit(it, dx, dy);
    const bonus = CONFIG.BOSS_BONUS * (G.elapsed < G.doubleUntil ? 2 : 1);
    G.score += bonus;
    G.floaters.push({ x: it.x, y: it.y - it.r, text: '\ud83d\udc51 +' + bonus, life: 1.4, golden: true });
    if (fxAllowed() && typeof FX !== 'undefined') {
        const rect = canvas.getBoundingClientRect();
        FX.floatText('H\u1ea1 boss! +' + bonus, rect.left + rect.width / 2, rect.top + rect.height * 0.3, { color: '#FDE047', size: 28 });
        FX.confetti && FX.confetti({ count: 40 });
    }
    syncHud();
}

function slicePower(it, dx, dy) {
    const def = POWERS[it.power];
    if (it.power === 'freeze') G.slowUntil = G.elapsed + CONFIG.FREEZE_TIME;
    else G.doubleUntil = G.elapsed + CONFIG.DOUBLE_TIME;
    const ang = Math.atan2(dy, dx);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    [-1, 1].forEach((side) => {
        G.halves.push({
            x: it.x, y: it.y, vx: it.vx * 0.5 + nx * side * 120, vy: it.vy * 0.3 + ny * side * 120 - 40,
            g: it.g, r: it.r, rot: it.rot, vr: it.vr + side * 3, side, clipOff: ang - it.rot, emoji: def.emoji, life: 1
        });
    });
    addJuice(it.x, it.y, def.color, 20);
    G.floaters.push({ x: it.x, y: it.y - it.r * 0.6, text: def.emoji, life: 1.1, golden: true });
    audio.playSlice(6, typeof Sfx !== 'undefined' && Sfx.panFor ? Sfx.panFor(it.x, W) : 0);
    if (fxAllowed() && typeof FX !== 'undefined') {
        const rect = canvas.getBoundingClientRect();
        FX.floatText(def.label, rect.left + rect.width / 2, rect.top + rect.height * 0.3, { color: def.color, size: 24 });
        FX.sparkle(rect.left + (it.x / W) * rect.width, rect.top + (it.y / H) * rect.height);
    }
    syncHud();
}

function sliceFruit(it, dx, dy) {
    const ang = Math.atan2(dy, dx);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const clipOff = ang - it.rot;
    [-1, 1].forEach((side) => {
        G.halves.push({
            x: it.x, y: it.y,
            vx: it.vx * 0.6 + nx * side * 140, vy: it.vy * 0.4 + ny * side * 140 - 60,
            g: it.g, r: it.r, rot: it.rot, vr: it.vr + side * 3,
            side, clipOff, emoji: it.type.emoji, life: 1.4
        });
    });
    const pts = (it.golden ? CONFIG.GOLDEN_SCORE : 1) * (G.elapsed < G.doubleUntil ? 2 : 1);
    G.score += pts;
    G.sliced++;
    addJuice(it.x, it.y, it.golden ? '#FDE047' : it.type.color, it.golden ? 22 : 14);
    G.floaters.push({ x: it.x, y: it.y - it.r * 0.6, text: '+' + pts, life: 0.8, golden: it.golden });
    if (fxAllowed() && typeof FX !== 'undefined') {
        const rect = canvas.getBoundingClientRect();
        const fx = rect.left + (it.x / W) * rect.width;
        const fy = rect.top + (it.y / H) * rect.height;
        FX.floatText('+' + pts, fx, fy, { color: it.golden ? '#FDE047' : '#FFFFFF', size: 22 });
        FX.sparkle(fx, fy);
        FX.pop($('hud-score'));
    }

    // Combo
    G.comboCount = (G.elapsed - G.comboLast <= CONFIG.COMBO_WINDOW) ? G.comboCount + 1 : 1;
    if (fxAllowed() && (it.golden || G.comboCount >= 3)) G.hitStop = Math.max(G.hitStop, 0.07);
    G.comboLast = G.elapsed;
    G.maxCombo = Math.max(G.maxCombo, G.comboCount);
    audio.playSlice(Math.min(G.comboCount, 8), typeof Sfx !== 'undefined' && Sfx.panFor ? Sfx.panFor(it.x, W) : 0);
    if (fxAllowed() && G.comboCount >= 3 && (G.comboCount === 3 || G.comboCount % 5 === 0) && typeof FX !== 'undefined') {
        const rect = canvas.getBoundingClientRect();
        FX.floatText('COMBO x' + G.comboCount, rect.left + rect.width / 2, rect.top + rect.height * 0.35, { color: '#FFC93C', size: 28 });
    }
    syncHud();
}

function hitBomb(it) {
    if (typeof Sfx !== 'undefined' && Sfx.vibrate) Sfx.vibrate([60, 30, 60]);
    audio.playBomb(typeof Sfx !== 'undefined' && Sfx.panFor ? Sfx.panFor(it.x, W) : 0);
    if (fxAllowed()) { G.shake = 0.18; }
    if (fxAllowed() && typeof FX !== 'undefined') {
        const rect = canvas.getBoundingClientRect();
        if (fxAllowed()) FX.preset('hit', rect.left + (it.x / W) * rect.width, rect.top + (it.y / H) * rect.height);
    }
    addJuice(it.x, it.y, '#FDBA74', 26);
    addJuice(it.x, it.y, '#475569', 14);
    if (fxAllowed()) { G.ring = { x: it.x, y: it.y, life: 0.24 }; G.shake = 0.18; }
    G.flash = 1; G.flashColor = '#EF4444';
    flushCombo(false);   // combo đang chạy bị bom cắt: vẫn tính thưởng và maxCombo
    if (State.mode === 'classic') {
        G.lives--;
        G.floaters.push({ x: it.x, y: it.y, text: '-1 ❤️', life: 1, golden: false });
        syncHud();
        if (G.lives <= 0) endMatch('bomb');
    } else {
        const lost = Math.min(G.score, CONFIG.BOMB_TIME_PENALTY_SCORE);
        G.score -= lost;
        G.floaters.push({ x: it.x, y: it.y, text: '-' + lost, life: 1, golden: false });
        syncHud();
    }
}

function onMiss(it) {
    if (State.mode !== 'classic') return;
    G.lives--;
    audio.playMiss(typeof Sfx !== 'undefined' && Sfx.panFor ? Sfx.panFor(it.x, W) : 0);
    if (fxAllowed()) G.shake = 0.14;
    G.flash = 0.6; G.flashColor = '#F59E0B';
    G.floaters.push({ x: Math.max(30, Math.min(W - 30, it.x)), y: H - 40, text: '-1 ❤️', life: 1, golden: false });
    syncHud();
    if (G.lives <= 0) endMatch('miss');
}

function fxAllowed() { return document.documentElement.getAttribute('data-fx-level') !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

function addJuice(x, y, color, n) {
    if (!fxAllowed()) return;
    n = Math.min(n, 40, CONFIG.MAX_PARTICLES - G.particles.length);
    for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), s = rand(60, 260);
        G.particles.push({
            x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80,
            r: rand(2, 5), color, life: rand(0.35, 0.8), max: 0.8
        });
    }
}

/* =========================================================
   HUD & KẾT THÚC
   ========================================================= */
function syncHud() {
    if (!G) return;
    $('hud-score').textContent = G.score;
    $('hud-lives').textContent = G.lives > 0 ? '❤️'.repeat(G.lives) + '🖤'.repeat(CONFIG.LIVES - G.lives) : '🖤🖤🖤';
    $('hud-lives').setAttribute('aria-label', 'Còn ' + G.lives + ' mạng');
    const best = readBest();
    $('hud-best').textContent = Math.max(best, G.score);
}

function showCombo(text) {
    const el = $('combo-pop');
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetHeight;
    el.style.animation = '';
}

function endMatch() {
    if (!G || G.over) return;
    flushCombo(false);   // chốt combo cuối TRƯỚC khi tính điểm kết thúc
    G.over = true;
    G.pointers.clear();
    const hasResultScreen = typeof ResultScreen !== 'undefined';
    if (!hasResultScreen) audio.playGameOver();
    const best = readBest();
    const isNew = G.score > best;
    if (isNew) saveSetting(bestKey(), String(G.score));
    if (!hasResultScreen && typeof FX !== 'undefined') {
        if (isNew) FX.preset('record');
        else if (G.score >= 30) FX.preset('win');
    }
    try {
        if (window.MiniGameBridge) {
            // Điểm gửi Portal = điểm × hệ số độ khó, có trần theo chế độ; mỗi ván gửi đúng một lần
            const scoreMode = State.mode === 'zen' ? 'timed' : State.mode;
            const portalScore = Math.max(0, Math.min(CONFIG.SCORE_CAP[scoreMode],
                Math.floor(G.score * (CONFIG.SCORE_MULT[State.diff] || 1))));
            MiniGameBridge.submitScore({ mode: scoreMode, score: portalScore, isWin: false, meta: { diff: State.diff, sourceMode: State.mode } });
            MiniGameBridge.unlockAchievement({ achievementKey: 'fruit_combo', value: G.maxCombo });
            MiniGameBridge.unlockAchievement({ achievementKey: 'fruit_score', value: G.score });
        }
    } catch (e) {}

    $('over-score').textContent = G.score;
    $('over-sliced').textContent = G.sliced;
    $('over-combo').textContent = G.maxCombo;
    $('over-best').textContent = Math.max(best, G.score);
    $('over-new-best').classList.toggle('hidden', !isNew);
    $('over-emoji').textContent = isNew ? '🏆' : (G.score >= 30 ? '🎉' : '🍉');
    $('over-title').textContent = State.mode !== 'classic' ? 'H\u1ebft Gi\u1edd!' : 'H\u1ebft M\u1ea1ng R\u1ed3i!';

    // Cho người chơi nhìn thấy khoảnh khắc cuối một chút rồi mới chuyển màn
    const match = G;
    setTimeout(() => {
        if (G !== match) return;   // người chơi đã thoát về menu trong lúc chờ
        refreshMenuBest();
        if (hasResultScreen) {
            showScreen('screen-game');
            document.getElementById('screen-over')?.classList.add('hidden');
            ResultScreen.show({
                title: State.mode !== 'classic' ? 'H\u1ebft Gi\u1edd!' : 'H\u1ebft M\u1ea1ng R\u1ed3i!',
                isWin: false,
                score: Math.max(0, Math.min(CONFIG.SCORE_CAP[State.mode === 'zen' ? 'timed' : State.mode], Math.floor(G.score * (CONFIG.SCORE_MULT[State.diff] || 1)))),
                scoreLabel: '\u0110i\u1ec3m',
                gameId: 'chemtraicay', seed: G.seed,
                best: Math.max(0, Math.min(CONFIG.SCORE_CAP[State.mode === 'zen' ? 'timed' : State.mode], Math.floor(best * (CONFIG.SCORE_MULT[State.diff] || 1)))),
                stats: [
                    { label: '\u0110\u00e3 ch\u00e9m', value: G.sliced },
                    { label: 'Combo cao nh\u1ea5t', value: G.maxCombo },
                    { label: '\u0110i\u1ec3m tr\u01b0\u1edbc h\u1ec7 s\u1ed1', value: G.score },
                    { label: 'Ch\u1ebf \u0111\u1ed9', value: State.mode === 'zen' ? 'Zen 90 gi\u00e2y' : State.mode === 'timed' ? '60 gi\u00e2y' : 'C\u1ed5 \u0110i\u1ec3n' }
                ],
                onReplay: () => document.getElementById('btn-again')?.click(),
                onLobby: () => document.getElementById('btn-menu')?.click()
            });
        } else {
            showScreen('screen-over');
        }
        if (typeof AdsManager !== 'undefined') AdsManager.onGameEnd();
    }, 700);
}

function refreshMenuBest() {
    $('menu-best-classic').textContent = readBest('classic', State.diff);
    $('menu-best-timed').textContent = readBest('timed', State.diff);
}

/* =========================================================
   VẼ
   ========================================================= */
function resize() {
    if (!canvas) return;
    const stage = $('stage');
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const oldW = W, oldH = H;
    W = w; H = h;
    if (G && !G.over && oldW && oldH && (oldW !== w || oldH !== h)) rescaleMatch(w / oldW, h / oldH);
    canvas.width = Math.round(w * DPR);
    canvas.height = Math.round(h * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

// Xoay màn hình / đổi kích thước giữa ván: co giãn vị trí và vận tốc để vật không kẹt ngoài màn hình
function rescaleMatch(sx, sy) {
    const sp = (o) => { o.x *= sx; o.y *= sy; };
    const sv = (o) => { o.vx *= sx; o.vy *= sy; if (o.g) o.g *= sy; };
    G.items.forEach((o) => { sp(o); sv(o); });
    G.queue.forEach((q) => { q.item.x *= sx; q.item.vx *= sx; q.item.vy *= sy; q.item.g *= sy; q.item.y = H + q.item.r; });
    G.halves.forEach((o) => { sp(o); sv(o); });
    G.particles.forEach((o) => { sp(o); o.vx *= sx; o.vy *= sy; });
    G.floaters.forEach(sp);
    G.trail.length = 0;
    G.pointers.clear();
}

function drawEmoji(emoji, size) {
    ctx.font = size + 'px ' + EMOJI_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 0, size * 0.06);
}

function render() {
    ctx.clearRect(0, 0, W, H);
    if (G) $('stage').style.transform = G.shake > 0 && fxAllowed() ? 'translate(' + ((Math.random() - 0.5) * 8) + 'px,' + ((Math.random() - 0.5) * 8) + 'px)' : '';
    if (!G) return;

    // Vật phẩm
    for (const it of G.items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        if (it.golden || it.bomb || it.power || it.boss) {
            const pulse = 0.5 + 0.5 * Math.sin(G.elapsed * 8);
            const grad = ctx.createRadialGradient(0, 0, it.r * 0.3, 0, 0, it.r * 1.7);
            const c = it.power === 'freeze' ? '56,189,248' : it.power === 'double' ? '192,132,252' : it.golden || it.boss ? '253,224,71' : '239,68,68';
            grad.addColorStop(0, 'rgba(' + c + ',' + (0.55 + 0.25 * pulse) + ')');
            grad.addColorStop(1, 'rgba(' + c + ',0)');
            ctx.fillStyle = grad;
            ctx.beginPath(); ctx.arc(0, 0, it.r * 1.7, 0, Math.PI * 2); ctx.fill();
        }
        if (it.boss) {
            const bw = it.r * 1.6, by = -it.r * 1.35;
            ctx.fillStyle = 'rgba(15,23,42,0.7)';
            ctx.beginPath(); ctx.roundRect(-bw / 2 - 2, by - 2, bw + 4, 12, 6); ctx.fill();
            ctx.fillStyle = '#EF4444';
            ctx.beginPath(); ctx.roundRect(-bw / 2, by, Math.max(0, bw * it.hp / it.hpMax), 8, 4); ctx.fill();
        }
        ctx.rotate(it.rot);
        drawEmoji(it.type.emoji, it.r * 2);
        ctx.restore();
    }

    // Trạng thái vật phẩm đặc biệt đang có hiệu lực
    {
        const tags = [];
        if (State.mode === 'classic' && G.level > 1) tags.push('\u26a1 C\u1ea5p ' + G.level);
        if (G.elapsed < G.slowUntil) tags.push('❄️ ' + (G.slowUntil - G.elapsed).toFixed(1) + 's');
        if (G.elapsed < G.doubleUntil) tags.push('✨ x2 ' + (G.doubleUntil - G.elapsed).toFixed(1) + 's');
        if (tags.length) {
            ctx.save();
            ctx.font = '800 16px Nunito, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const txt = tags.join('   ');
            const w = ctx.measureText(txt).width + 24;
            ctx.fillStyle = 'rgba(15,23,42,0.55)';
            ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, 96, w, 28, 14); ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(txt, W / 2, 110);
            ctx.restore();
        }
    }

    // Nửa quả đã chém
    for (const h of G.halves) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, h.life * 2);
        ctx.translate(h.x, h.y);
        ctx.rotate(h.rot + h.clipOff);
        ctx.beginPath();
        if (h.side < 0) ctx.rect(-h.r * 2, -h.r * 2, h.r * 4, h.r * 2);
        else ctx.rect(-h.r * 2, 0, h.r * 4, h.r * 2);
        ctx.clip();
        ctx.rotate(-h.clipOff);
        drawEmoji(h.emoji, h.r * 2);
        ctx.restore();
    }

    // Hạt nước ép
    for (const p of G.particles) {
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.max));
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Chữ điểm bay
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of G.floaters) {
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.6));
        ctx.font = '900 ' + (f.golden ? 26 : 20) + 'px Nunito, sans-serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,.55)';
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.golden ? '#FDE047' : '#FFFFFF';
        ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;

    // Vệt chém (mỗi con trỏ một vệt riêng; không dùng shadowBlur cho từng đoạn để nhẹ máy)
    if (G.trail.length > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 1; i < G.trail.length; i++) {
            const a = G.trail[i - 1], b = G.trail[i];
            if (a.pid !== b.pid) continue;   // không nối vệt của hai ngón khác nhau
            const age = 1 - (G.elapsed - b.t) / CONFIG.TRAIL_LIFE;
            if (age <= 0) continue;
            const level = Math.min(1, Math.max(0, (G.comboCount - 1) / 7));
            const blade = activeBlade();
            ctx.strokeStyle = blade.rainbow
                ? 'hsla(' + Math.round((G.elapsed * 360 + i * 14) % 360) + ',95%,65%,' + age.toFixed(2) + ')'
                : 'rgba(' + (level > 0 ? blade.c[1] : blade.c[0]) + ',' + age.toFixed(2) + ')';
            ctx.lineWidth = 2 + 9 * age + level * 5;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
    }

    // Nháy màn hình khi chém bom / rơi mất quả
    if (G.ring) { ctx.save(); ctx.globalAlpha = G.ring.life / 0.24; ctx.strokeStyle = '#FDBA74'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(G.ring.x, G.ring.y, 24 + (1 - G.ring.life / 0.24) * 90, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
    if (G.flash > 0) {
        ctx.globalAlpha = G.flash * 0.45;
        ctx.fillStyle = G.flashColor;
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
    }
}

/* =========================================================
   VÒNG LẶP
   ========================================================= */
function loop(ts) {
    rafId = requestAnimationFrame(loop);
    let dt = Math.min(0.033, (ts - lastTs) / 1000 || 0);
    if (G && G.hitStop > 0) { G.hitStop = Math.max(0, G.hitStop - dt); dt = 0; }
    lastTs = ts;
    if (G) { update(dt); render(); }
}
function startLoop() {
    stopLoop();
    lastTs = performance.now();
    rafId = requestAnimationFrame(loop);
}
function stopLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
}

/* =========================================================
   ĐIỀU KHIỂN (chuột / cảm ứng)
   ========================================================= */
function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function bindPointer() {
    canvas.addEventListener('pointerdown', (e) => {
        if (!G || G.over) return;
        e.preventDefault();
        audio.resume();
        if (G.paused) return;   // đang tạm dừng: không bắt đầu vệt chém
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
        const p = pointerPos(e);
        G.pointers.set(e.pointerId, { last: p });
        G.trail.push({ x: p.x, y: p.y, t: G.elapsed, pid: e.pointerId });
    });
    canvas.addEventListener('pointermove', (e) => {
        if (!G || G.paused) return;
        const st = G.pointers.get(e.pointerId);
        if (!st) return;
        e.preventDefault();
        // Gom cả các điểm trung gian của cảm ứng nhanh để không bỏ lọt quả
        const evs = (e.getCoalescedEvents && e.getCoalescedEvents().length) ? e.getCoalescedEvents() : [e];
        for (const ev of evs) {
            const p = pointerPos(ev);
            handleSwipe(st.last, p);
            G.trail.push({ x: p.x, y: p.y, t: G.elapsed, pid: e.pointerId });
            st.last = p;
            if (!G || G.over) return;
        }
    });
    // Nhả/hủy một con trỏ chỉ xóa đúng con trỏ đó
    const up = (e) => { if (G) G.pointers.delete(e.pointerId); };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

/* =========================================================
   LUỒNG GAME
   ========================================================= */
function startMatch() {
    try { localStorage.setItem('fruit_last_match', JSON.stringify({ mode: State.mode, diff: State.diff })); } catch (e) {}

    audio.resume();
    State.name = ($('input-name').value || '').trim().slice(0, 14);
    saveSetting('fruit_name', State.name);
    saveSetting('fruit_mode', State.mode);
    saveSetting('fruit_diff', State.diff);

    $('hud-name').textContent = State.name ? '🙂 ' + State.name : '🙂 Bạn';
    $('hud-lives').classList.toggle('hidden', State.mode !== 'classic');
    $('hud-time').classList.toggle('hidden', State.mode === 'classic');
    $('hud-time').textContent = State.mode === 'zen' ? CONFIG.ZEN_SECONDS : CONFIG.TIMED_SECONDS;
    $('overlay-pause').classList.add('hidden');
    $('combo-pop').classList.add('hidden');

    showScreen('screen-game');
    resize();
    newMatch();
    try { if (window.MiniGameBridge) MiniGameBridge.startRound(); } catch (e) {}
    startLoop();
}

function setPaused(p) {
    if (!G || G.over) return;
    G.paused = p;
    $('overlay-pause').classList.toggle('hidden', !p);
    if (p) { G.pointers.clear(); G.trail.length = 0; }
}

function goMenu() {
    G = null;
    showScreen('screen-menu');
    refreshMenuBest();
}

// Lưu ý: thoát về Portal giữa ván KHÔNG gửi điểm (giữ như cũ).
function leaveToPortal() {
    G = null;
    stopLoop();
    let portal = null;
    try {
        if (window.top && window.top.portalApp) portal = window.top.portalApp;
        else if (window.parent && window.parent.portalApp) portal = window.parent.portalApp;
    } catch (e) { /* khác origin */ }

    if (portal && typeof portal.returnToLobby === 'function') {
        portal.returnToLobby();
    } else if (window.parent && window.parent !== window) {
        if (window.MiniGameBridge) MiniGameBridge.backToPortal(); else window.parent.postMessage({ type: 'PORTAL_BACK' }, window.location.origin);
    } else {
        window.location.href = '../GamePortal/index.html';
    }
}

function bindUI() {
    const soundButtons = [$('btn-sound'), $('btn-sound-hud')];
    const syncSound = () => {
        const enabled = !audio.isMuted;
        soundButtons.forEach((button) => {
            button.textContent = enabled ? '🔊' : '🔇';
            button.setAttribute('aria-label', enabled ? 'Tắt âm thanh' : 'Bật âm thanh');
            button.title = enabled ? 'Tắt âm thanh' : 'Bật âm thanh';
        });
    };
    syncSound();
    soundButtons.forEach((button) => button.addEventListener('click', () => {
        audio.toggleMute(); syncSound(); audio.playClick();
    }));
    window.addEventListener('sfx-change', syncSound);

    // Trong Cổng Game đã có nút "Về Sảnh" ở thanh trên → ẩn nút này để khỏi trùng lặp
    if (window.parent && window.parent !== window) $('btn-portal-back').classList.add('hidden');
    $('btn-portal-back').addEventListener('click', () => { audio.playClick(); leaveToPortal(); });

    document.querySelectorAll('.mode-card').forEach((card) => {
        card.classList.toggle('active', card.dataset.mode === State.mode);
        card.setAttribute('aria-pressed', String(card.dataset.mode === State.mode));
        card.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('active'));
            card.classList.add('active');
            document.querySelectorAll('.mode-card').forEach((c) => c.setAttribute('aria-pressed', String(c === card)));
            State.mode = card.dataset.mode;
        });
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); }
        });
    });
    document.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.diff === State.diff);
        btn.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            State.diff = btn.dataset.diff;
            refreshMenuBest();   // kỷ lục hiển thị theo độ khó đang chọn
        });
    });

    /* Lưỡi kiếm mở theo cấp (Portal gửi cấp qua PORTAL_USER_CONTEXT) */
    function syncBladeButtons() {
        document.querySelectorAll('#blade-selector .blade-btn').forEach((btn) => {
            const need = Number(btn.dataset.level) || 1;
            const locked = !Unlocks.isUnlocked(need);
            btn.classList.toggle('locked', locked);
            btn.setAttribute('aria-disabled', locked ? 'true' : 'false');
            let tag = btn.querySelector('.diff-desc');
            if (locked && !tag) { tag = document.createElement('span'); tag.className = 'diff-desc'; btn.appendChild(tag); }
            if (tag) { if (locked) tag.textContent = '\ud83d\udd12 C\u1ea5p ' + need; else tag.remove(); }
            btn.classList.toggle('active', btn.dataset.blade === (BLADES[State.blade] && Unlocks.isUnlocked(BLADES[State.blade].level) ? State.blade : 'ice'));
        });
    }
    document.querySelectorAll('#blade-selector .blade-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            const need = Number(btn.dataset.level) || 1;
            if (!Unlocks.isUnlocked(need)) {
                audio.playMiss && audio.playMiss(0);
                const hint = $('blade-hint');
                if (hint) hint.textContent = '\ud83d\udd12 Lưỡi kiếm này mở ở cấp ' + need + ' \u2014 chơi thêm để lên cấp nhé!';
                return;
            }
            audio.playClick();
            const hint2 = $('blade-hint'); if (hint2) hint2.textContent = '';
            State.blade = btn.dataset.blade;
            saveSetting('fruit_blade', State.blade);
            syncBladeButtons();
        });
    });
    syncBladeButtons();
    Unlocks.onChange(syncBladeButtons);

    $('btn-start').addEventListener('click', () => { audio.playClick(); startMatch(); });
    const continueButton = $('btn-continue-saved');
    try {
        const saved = JSON.parse(localStorage.getItem('fruit_last_match'));
        if (saved && ['classic', 'timed', 'zen'].includes(saved.mode) && Object.hasOwn(CONFIG.DIFFS, saved.diff)) {
            continueButton.textContent = `▶ Chơi tiếp: ${saved.diff === 'easy' ? 'Dễ' : saved.diff === 'hard' ? 'Khó' : 'Vừa'} · ${saved.mode === 'zen' ? 'Zen 90 giây' : saved.mode === 'timed' ? '60 giây' : 'Cổ điển'}`;
            continueButton.hidden = false;
            continueButton.addEventListener('click', () => {
                State.mode = saved.mode; State.diff = saved.diff;
                document.querySelectorAll('.mode-card').forEach(card => {
                    card.classList.toggle('active', card.dataset.mode === saved.mode);
                    card.setAttribute('aria-pressed', String(card.dataset.mode === saved.mode));
                });
                document.querySelectorAll('.diff-btn').forEach(button => button.classList.toggle('active', button.dataset.diff === saved.diff));
                startMatch();
            });
        }
    } catch (e) {}
    $('btn-again').addEventListener('click', () => { audio.playClick(); startMatch(); });
    $('btn-menu').addEventListener('click', () => { audio.playClick(); goMenu(); });
    $('btn-pause').addEventListener('click', () => { audio.playClick(); setPaused(true); });
    $('btn-pause').setAttribute('aria-label', 'Tạm dừng ván chơi');
    $('btn-resume').addEventListener('click', () => { audio.playClick(); setPaused(false); });
    $('btn-quit').addEventListener('click', () => { audio.playClick(); goMenu(); });

    $('input-name').value = loadSetting('fruit_name', '');
    $('input-name').addEventListener('input', () => {
        saveSetting('fruit_name', ($('input-name').value || '').trim().slice(0, 14));
    });

    // Tự tạm dừng khi chuyển tab / ẩn trang
    document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
    window.addEventListener('pagehide', () => setPaused(true));
    window.addEventListener('blur', () => setPaused(true));
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
            if (G && !G.over && !$('screen-game').classList.contains('hidden')) setPaused(!G.paused);
        }
    });
}

function init() {
    canvas = $('game-canvas');
    ctx = canvas.getContext('2d');
    migrateBest();
    bindUI();
    bindPointer();
    refreshMenuBest();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe($('stage'));
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => requestAnimationFrame(resize));
    showScreen('screen-menu');
}

document.addEventListener('DOMContentLoaded', init);
