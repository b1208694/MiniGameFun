/**
 * game.js – Lõi Gameplay Rắn Săn Mồi 360°, Thức Ăn, Va Chạm & Điều Khiển (Giai đoạn 2)
 */

const CONFIG = {
    WORLD_SIZE: 2400,
    BASE_SPEED: 215,
    BOOST_SPEED: 380,
    TURN_SPEED: 6.5,        // rad/s
    SEGMENT_SPACING: 14,
    BASE_RADIUS: 17,
    INITIAL_LENGTH: 14,
    FOOD_COUNT: 145,
    TIMED_DURATION: 120,    // giây (chế độ Đua Điểm 2 Phút)
    POWERUP_FIRST_AT: 8,    // giây: vật phẩm đầu tiên xuất hiện (chỉ đấu Bot)
    POWERUP_EVERY: 14,      // giây giữa hai lần sinh vật phẩm
    POWERUP_MAX: 2,         // số vật phẩm tối đa trên bản đồ
    MAGNET_TIME: 6,         // giây nam châm hút kẹo
    MAGNET_RANGE: 260,      // px bán kính hút
    SHIELD_TIME: 4          // giây khiên (va chạm rắn không tính)
};

const POWERUP_TYPES = {
    magnet: { icon: '🧲', label: 'Nam châm: hút kẹo xung quanh!', color: '#60A5FA' },
    shield: { icon: '🛡️', label: 'Khiên: an toàn một lúc!', color: '#FBBF24' }
};

const FOOD_TYPES = [
    { icon: '🍬', value: 1, radius: 11, color: '#F472B6' },
    { icon: '🍭', value: 2, radius: 13, color: '#FB7185' },
    { icon: '🍩', value: 3, radius: 14, color: '#FBBF24' },
    { icon: '🍓', value: 2, radius: 12, color: '#EF4444' },
    { icon: '🧁', value: 5, radius: 16, color: '#A78BFA' }
];

const SKINS = {
    whale: { emoji: '🐳', name: 'Cá Voi Xanh', color: '#38BDF8', body: '#0284C7' },
    candy: { emoji: '🐛', name: 'Sâu Kẹo Ngọt', color: '#4ADE80', body: '#16A34A' },
    panda: { emoji: '🐼', name: 'Gấu Trúc', color: '#F8FAFC', body: '#334155' },
    dragon: { emoji: '🐲', name: 'Rồng Lửa', color: '#FB923C', body: '#DC2626' }
};

/* Mã lý do kết thúc ván (gửi qua mạng theo góc nhìn host; mỗi bên tự dựng câu chữ) */
const REASON_CODES = ['wall', 'head_win', 'head_draw', 'body', 'timeout', 'left', 'net'];

/* Điểm gửi lên Portal: điểm rắn của người chơi (số nguyên) nhân hệ số độ khó, có TRẦN rõ ràng.
   Trần thô 600 điểm rắn → trần cuối: easy 600, medium 900, hard 1200, online 900. */
const PORTAL_RAW_CAP = 600;
const PORTAL_MULT = { easy: 1, medium: 1.5, hard: 2, online: 1.5 };

function computePortalScore(rawScore) {
    const key = State.mode === 'online_p2p' ? 'online' : (PORTAL_MULT[State.difficulty] ? State.difficulty : 'medium');
    const mult = PORTAL_MULT[key];
    const raw = Math.max(0, Math.min(PORTAL_RAW_CAP, Math.floor(Number(rawScore) || 0)));
    return Math.min(Math.round(PORTAL_RAW_CAP * mult), Math.round(raw * mult));
}

/* Ép số hữu hạn vào khoảng [lo, hi]; không phải số hữu hạn → trả def */
function safeNum(v, lo, hi, def) {
    if (typeof v !== 'number' || !Number.isFinite(v)) return def;
    return Math.min(hi, Math.max(lo, v));
}

function isValidSkinKey(k) {
    return typeof k === 'string' && Object.hasOwn(SKINS, k);
}

const State = {
    mode: 'vs_bot',        // 'vs_bot' | 'online_p2p'
    difficulty: 'medium',
    stormEnabled: (() => { try { const v = localStorage.getItem('snake_storm'); return v === 'true' ? true : v === 'false' ? false : false; } catch (e) { return false; } })(),
    rule: 'survival',      // 'survival' | 'timed'
    brawlCount: (() => { try { const n = parseInt(localStorage.getItem('snake_brawl_count'), 10); return n >= 3 && n <= 6 ? n : 4; } catch (e) { return 4; } })(),   // tổng số rắn Hỗn Chiến (gồm bạn)
    skin: (() => { try { const k = localStorage.getItem('snake_skin'); return k && Object.hasOwn(SKINS, k) ? k : 'whale'; } catch (e) { return 'whale'; } })(),
    roomCode: '',
    name: '',
    oppName: ''
};

function cleanName(v, fallback) {
    return String(v || '').trim().slice(0, 14) || fallback;
}

const GameLoop = {
    running: false,
    matchEnded: false,     // chặn endMatch chạy 2 lần trong cùng ván
    rafId: null,
    lastTime: 0,
    time: 0,
    timeLeft: CONFIG.TIMED_DURATION,
    countdown: 0,
    worldSize: CONFIG.WORLD_SIZE,
    snakes: [],
    foods: [],
    particles: [],
    floatingTexts: [],
    foodPulseUntil: 0,
    powerups: [],
    nextPowerupAt: CONFIG.POWERUP_FIRST_AT,
    stormActive: false,
    stormDrain: {},
    stormHalfSize: CONFIG.WORLD_SIZE / 2,
    camera: { x: CONFIG.WORLD_SIZE / 2, y: CONFIG.WORLD_SIZE / 2 },
    input: {
        targetAngle: 0,
        boosting: false,
        usePointer: false,
        keys: { up: false, down: false, left: false, right: false },
        joystickActive: false,
        joystickPointerId: null
    }
};

function showToast(message) {
    const toast = document.getElementById('toast-msg');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2400);
}

function switchScreen(screenId) {
    ['screen-menu', 'screen-room', 'screen-game'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('hidden', id !== screenId);
    });
    document.body.classList.toggle('in-arena', screenId === 'screen-game');
    if (screenId !== 'screen-game') {
        stopMatch();
    }
}

/* =========================================================
   KHỞI TẠO TRẬN ĐẤU & THỰC THỂ
   ========================================================= */

function createSnake({ id, name, skin, x, y, angle, isPlayer }) {
    const segments = [];
    for (let i = 0; i < CONFIG.INITIAL_LENGTH; i++) {
        segments.push({
            x: x - Math.cos(angle) * i * CONFIG.SEGMENT_SPACING,
            y: y - Math.sin(angle) * i * CONFIG.SEGMENT_SPACING
        });
    }
    return {
        id,
        name,
        skin,
        angle,
        targetAngle: angle,
        speed: CONFIG.BASE_SPEED,
        boosting: false,
        boostDrainAccum: 0,
        score: 0,
        targetLength: CONFIG.INITIAL_LENGTH,
        radius: CONFIG.BASE_RADIUS,
        segments,
        alive: true,
        invulnerable: 1.5,
        isPlayer
    };
}

function spawnFoodItem(x = null, y = null, custom = null) {
    const margin = 80;
    const fx = x !== null ? x : margin + Math.random() * (CONFIG.WORLD_SIZE - margin * 2);
    const fy = y !== null ? y : margin + Math.random() * (CONFIG.WORLD_SIZE - margin * 2);
    const template = custom || FOOD_TYPES[Math.floor(Math.random() * FOOD_TYPES.length)];
    return {
        x: fx,
        y: fy,
        icon: template.icon ?? null,
        value: template.value || 1,
        radius: template.radius || 10,
        color: template.color || '#FDE047',
        phase: Math.random() * Math.PI * 2
    };
}

function resizeCanvases() {
    const canvas = document.getElementById('game-canvas');
    if (!canvas || !canvas.parentElement) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(320, Math.floor(rect.width)) * dpr;
    canvas.height = Math.max(300, Math.floor(rect.height)) * dpr;
    canvas.dataset.dpr = String(dpr);
}

function getOpponentSkin(playerSkin) {
    const keys = Object.keys(SKINS).filter((k) => k !== playerSkin);
    return keys[Math.floor(Math.random() * keys.length)] || 'dragon';
}

/* Báo Portal bắt đầu ván (gọi mỗi lần vào ván ở mọi đường: bot / host / guest) */
function notifyRoundStart() {
    try { if (window.MiniGameBridge) MiniGameBridge.startRound(); } catch (e) {}
}

function startMatch() {
    if (State.mode === 'vs_bot') {
        try {
            localStorage.setItem('snake_last_match', JSON.stringify({ mode: 'vs_bot', difficulty: State.difficulty, rule: State.rule, skin: State.skin, storm: State.stormEnabled === true }));
        } catch (e) {}
    }
    stopMatch();
    resizeCanvases();
    GameLoop.matchEnded = false;
    resetInputState();
    notifyRoundStart();

    const playerSkin = SKINS[State.skin] || SKINS.whale;
    const player = createSnake({
        id: 'p1',
        name: `${playerSkin.emoji} ${cleanName(State.name, 'Bạn')}`,
        skin: State.skin,
        x: CONFIG.WORLD_SIZE * 0.35,
        y: CONFIG.WORLD_SIZE * 0.5,
        angle: 0,
        isPlayer: true
    });

    GameLoop.snakes = [player];
    if (isBrawl()) buildBrawlSnakes(player);

    if (State.mode === 'vs_bot') {
        const botSkinKey = getOpponentSkin(State.skin);
        const botSkin = SKINS[botSkinKey] || SKINS.dragon;
        const diffLabel = State.difficulty === 'easy' ? 'Ốc Sên' : State.difficulty === 'hard' ? 'Rồng Lửa' : 'Cáo Ranh';
        const bot = createSnake({
            id: 'bot',
            name: `${botSkin.emoji} Bot (${diffLabel})`,
            skin: botSkinKey,
            x: CONFIG.WORLD_SIZE * 0.65,
            y: CONFIG.WORLD_SIZE * 0.5,
            angle: Math.PI,
            isPlayer: false
        });
        bot.isBot = true;
        bot.respawnTimer = 0;
        GameLoop.snakes.push(bot);
    }

    player.respawnTimer = 0;

    GameLoop.foods = [];
    for (let i = 0; i < CONFIG.FOOD_COUNT; i++) {
        GameLoop.foods.push(spawnFoodItem());
    }
    GameLoop.particles = [];
    GameLoop.floatingTexts = [];
    GameLoop.camera.x = player.segments[0].x;
    GameLoop.camera.y = player.segments[0].y;
    GameLoop.time = 0;
    GameLoop.stormActive = State.mode === 'vs_bot' && State.stormEnabled === true;
    GameLoop.powerups = [];
    GameLoop.nextPowerupAt = CONFIG.POWERUP_FIRST_AT;
    GameLoop.stormDrain = {};
    GameLoop.timeLeft = CONFIG.TIMED_DURATION;
    GameLoop.countdown = 0;
    document.getElementById('countdown-overlay')?.classList.add('hidden');
    GameLoop.input.targetAngle = 0;
    GameLoop.input.pointer = null; GameLoop.input.usePointer = false;
    GameLoop.input.boosting = false;
    GameLoop.running = true;
    GameLoop.lastTime = performance.now();

    updateHud();
    GameLoop.rafId = requestAnimationFrame(tick);
}

/* =========================================================
   HỖN CHIẾN 3–6 RẮN (offline: bạn + 2–5 Bot, chết là hết, ai sống sót cuối cùng thắng)
   ========================================================= */
function isBrawl() { return State.mode === 'brawl'; }

function layoutSnake(snake, x, y, angle) {
    snake.angle = angle;
    snake.targetAngle = angle;
    snake.segments = [];
    for (let i = 0; i < CONFIG.INITIAL_LENGTH; i++) {
        snake.segments.push({ x: x - Math.cos(angle) * i * CONFIG.SEGMENT_SPACING, y: y - Math.sin(angle) * i * CONFIG.SEGMENT_SPACING });
    }
}

/** Xếp bạn và các Bot thành vòng tròn quanh tâm, đầu hướng vào giữa. Gọi sau khi đã có rắn người chơi. */
function buildBrawlSnakes(player) {
    const total = Math.max(3, Math.min(6, State.brawlCount || 4));
    const cx = CONFIG.WORLD_SIZE / 2, cy = CONFIG.WORLD_SIZE / 2, ringR = CONFIG.WORLD_SIZE * 0.32;
    const others = Object.keys(SKINS).filter((k) => k !== State.skin);
    for (let i = 0; i < total; i++) {
        const ang = -Math.PI / 2 + (i * Math.PI * 2) / total;
        const x = cx + Math.cos(ang) * ringR;
        const y = cy + Math.sin(ang) * ringR;
        const heading = ang + Math.PI;
        if (i === 0) { layoutSnake(player, x, y, heading); continue; }
        const skinKey = others[(i - 1) % others.length];
        const skin = SKINS[skinKey];
        const bot = createSnake({ id: 'bot' + i, name: skin.emoji + ' Bot ' + i, skin: skinKey, x, y, angle: heading, isPlayer: false });
        bot.isBot = true;
        bot.respawnTimer = 0;
        GameLoop.snakes.push(bot);
    }
}

function nearestRival(snake) {
    const h = snake.segments[0];
    let best = null, bestD = Infinity;
    for (const s of GameLoop.snakes) {
        if (s === snake || !s.alive || !s.segments.length) continue;
        const d = Math.hypot(s.segments[0].x - h.x, s.segments[0].y - h.y);
        if (d < bestD) { bestD = d; best = s; }
    }
    return best;
}

function checkBrawlCollisions() {
    const live = GameLoop.snakes.filter((s) => s.alive && s.invulnerable <= 0);
    const dead = new Map();
    for (let i = 0; i < live.length; i++) {
        const a = live[i];
        const ha = a.segments[0];
        for (let j = 0; j < live.length; j++) {
            if (i === j) continue;
            const b = live[j];
            if (j > i) {
                const hb = b.segments[0];
                if (Math.hypot(ha.x - hb.x, ha.y - hb.y) < a.radius + b.radius - 4) {
                    if (a.score > b.score) dead.set(b, 'head_win');
                    else if (b.score > a.score) dead.set(a, 'head_win');
                    else { dead.set(a, 'head_draw'); dead.set(b, 'head_draw'); }
                    continue;
                }
            }
            const hit = a.radius + b.radius * 0.82;
            for (let k = 1; k < b.segments.length; k++) {
                const dx = ha.x - b.segments[k].x, dy = ha.y - b.segments[k].y;
                if (dx * dx + dy * dy < hit * hit) { if (!dead.has(a)) dead.set(a, 'body'); break; }
            }
        }
    }
    dead.forEach((code, snake) => handleSnakeEliminated(snake, { code, who: whoOf(snake) }));
}

function brawlReasonText(code) {
    if (code === 'wall') return 'đụng tường';
    if (code === 'body') return 'đâm vào thân rắn khác';
    if (code === 'head_win') return 'va đầu với rắn dài hơn';
    return 'đụng đầu ngang điểm';
}

function onBrawlElimination(snake, reason) {
    const aliveNow = GameLoop.snakes.filter((s) => s.alive);
    snake.place = aliveNow.length + 1;
    snake.eliminatedAt = GameLoop.time;
    // Rắn bị loại rơi kẹo đúng bằng điểm đang có để những rắn còn lại tranh nhau
    dropSnakeAsFood(snake, snake.score);
    if (snake.isPlayer) {
        endBrawl(false, snake.place, reason);
        return;
    }
    showToast('🎯 ' + snake.name + ' ' + brawlReasonText(reason && reason.code) + '! Còn ' + aliveNow.length + ' rắn');
    if (aliveNow.length === 1 && aliveNow[0].isPlayer) endBrawl(true, 1, reason);
    else if (aliveNow.length === 0) endBrawl(false, snake.place, reason);
}

function endBrawl(won, place, reason) {
    if (GameLoop.matchEnded) return;
    GameLoop.matchEnded = true;
    stopMatch();
    document.getElementById('countdown-overlay')?.classList.add('hidden');
    AdsManager.onGameEnd();
    const playAgainBtn = document.getElementById('btn-play-again');
    if (playAgainBtn) { playAgainBtn.disabled = false; playAgainBtn.style.opacity = ''; playAgainBtn.style.pointerEvents = ''; }
    const total = GameLoop.snakes.length;
    const me = GameLoop.snakes[0];
    const champ = GameLoop.snakes.find((s) => s.alive) || null;
    const title = won ? 'Sống sót cuối cùng!' : 'Hạng ' + place + '/' + total;
    const why = won ? 'Bạn đã hạ cả đấu trường!' : 'Bạn ' + brawlReasonText(reason && reason.code) + '.';
    const t = GameLoop.time;
    const timeText = Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
    if (typeof ResultScreen !== 'undefined') {
        document.getElementById('modal-result')?.classList.add('hidden');
        ResultScreen.show({
            title,
            isWin: won,
            score: me ? me.score : 0,
            scoreLabel: 'Điểm của bạn',
            stats: [
                { label: 'Hạng của bạn', value: place + '/' + total },
                { label: 'Lý do', value: why },
                { label: 'Rắn thắng', value: champ ? champ.name : '—' },
                { label: 'Thời gian', value: timeText }
            ],
            replayLabel: 'Đấu lại',
            onReplay: () => document.getElementById('btn-play-again')?.click(),
            onLobby: () => document.getElementById('btn-back-menu')?.click()
        });
    } else {
        if (won) audio.playWin(); else audio.playLose();
        document.getElementById('result-emoji').textContent = won ? '🏆' : '💥';
        document.getElementById('result-title').textContent = title;
        document.getElementById('result-subtitle').textContent = why;
        document.getElementById('res-p1-label').textContent = me ? me.name : 'Bạn';
        document.getElementById('res-p1-score').textContent = me ? me.score : 0;
        document.getElementById('res-p2-label').textContent = champ ? champ.name : 'Rắn thắng';
        document.getElementById('res-p2-score').textContent = champ ? champ.score : 0;
        document.getElementById('modal-result')?.classList.remove('hidden');
    }
}

function startOnlineMatchAsHost(guestSkinKey) {
    switchScreen('screen-game');
    stopMatch();
    resizeCanvases();
    GameLoop.stormActive = false;
    GameLoop.stormDrain = {};
    GameLoop.matchEnded = false;
    resetInputState();
    document.getElementById('modal-result')?.classList.add('hidden');
    notifyRoundStart();

    const hostSkin = SKINS[State.skin] || SKINS.whale;
    const guestSkin = SKINS[guestSkinKey] || SKINS.dragon;

    const p1 = createSnake({
        id: 'p1',
        name: `${hostSkin.emoji} ${cleanName(State.name, 'Chủ phòng')}`,
        skin: State.skin,
        x: CONFIG.WORLD_SIZE * 0.35,
        y: CONFIG.WORLD_SIZE * 0.5,
        angle: 0,
        isPlayer: true
    });
    const p2 = createSnake({
        id: 'p2',
        name: `${guestSkin.emoji} ${cleanName(State.oppName, 'Bạn Bè')}`,
        skin: guestSkinKey,
        x: CONFIG.WORLD_SIZE * 0.65,
        y: CONFIG.WORLD_SIZE * 0.5,
        angle: Math.PI,
        isPlayer: false
    });
    p1.respawnTimer = 0;
    p2.respawnTimer = 0;

    GameLoop.snakes = [p1, p2];
    GameLoop.foods = [];
    for (let i = 0; i < CONFIG.FOOD_COUNT; i++) {
        GameLoop.foods.push(spawnFoodItem());
    }
    GameLoop.particles = [];
    GameLoop.floatingTexts = [];
    GameLoop.camera.x = p1.segments[0].x;
    GameLoop.camera.y = p1.segments[0].y;
    GameLoop.time = 0;
    GameLoop.timeLeft = CONFIG.TIMED_DURATION;
    GameLoop.countdown = 2.4;
    GameLoop.input.targetAngle = 0;
    GameLoop.input.pointer = null; GameLoop.input.usePointer = false;
    GameLoop.input.boosting = false;
    NetworkManager.guestInput = { angle: Math.PI, boosting: false };
    NetworkManager.lastInputSeq = -1;
    NetworkManager.stateSyncAccum = 0;
    GameLoop.running = true;
    GameLoop.lastTime = performance.now();

    broadcastHostState();
    updateHud();
    GameLoop.rafId = requestAnimationFrame(tick);
}

function startOnlineMatchAsGuest(hostSkinKey, guestSkinKey) {
    switchScreen('screen-game');
    stopMatch();
    resizeCanvases();
    GameLoop.stormActive = false;
    GameLoop.stormDrain = {};
    GameLoop.matchEnded = false;
    resetInputState();
    // Host bấm "Đấu lại" → guest phải ẩn modal kết quả của ván trước
    document.getElementById('modal-result')?.classList.add('hidden');
    notifyRoundStart();

    const hostSkin = SKINS[hostSkinKey] || SKINS.whale;
    const guestSkin = SKINS[guestSkinKey] || SKINS.dragon;

    const p1 = createSnake({
        id: 'p1',
        name: `${hostSkin.emoji} ${cleanName(State.oppName, 'Chủ Phòng')}`,
        skin: hostSkinKey,
        x: CONFIG.WORLD_SIZE * 0.35,
        y: CONFIG.WORLD_SIZE * 0.5,
        angle: 0,
        isPlayer: false
    });
    const p2 = createSnake({
        id: 'p2',
        name: `${guestSkin.emoji} ${cleanName(State.name, 'Bạn')}`,
        skin: guestSkinKey,
        x: CONFIG.WORLD_SIZE * 0.65,
        y: CONFIG.WORLD_SIZE * 0.5,
        angle: Math.PI,
        isPlayer: true
    });
    p1.netTarget = { x: p1.segments[0].x, y: p1.segments[0].y, angle: 0 };
    p2.netTarget = { x: p2.segments[0].x, y: p2.segments[0].y, angle: Math.PI };

    GameLoop.snakes = [p1, p2];
    GameLoop.foods = [];
    GameLoop.particles = [];
    GameLoop.floatingTexts = [];
    GameLoop.camera.x = p2.segments[0].x;
    GameLoop.camera.y = p2.segments[0].y;
    GameLoop.time = 0;
    GameLoop.timeLeft = CONFIG.TIMED_DURATION;
    GameLoop.countdown = 2.4;
    GameLoop.input.targetAngle = Math.PI;
    GameLoop.input.pointer = null; GameLoop.input.usePointer = false;
    GameLoop.input.boosting = false;
    NetworkManager.inputSyncAccum = 0;
    GameLoop.running = true;
    GameLoop.lastTime = performance.now();

    updateHud();
    GameLoop.rafId = requestAnimationFrame(tick);
}

function broadcastHostState() {
    if (State.mode !== 'online_p2p' || !NetworkManager.isHost || !NetworkManager.isConnected) return;
    const snakes = GameLoop.snakes.map((s) => [
        Math.round(s.segments[0].x),
        Math.round(s.segments[0].y),
        Number(s.angle.toFixed(3)),
        s.score,
        s.targetLength,
        s.radius,
        s.boosting ? 1 : 0,
        s.alive ? 1 : 0,
        Number(s.invulnerable.toFixed(2))
    ]);
    const foods = GameLoop.foods.map((f) => [
        Math.round(f.x),
        Math.round(f.y),
        f.icon || '',
        f.value,
        f.radius,
        f.color || '#FDE047'
    ]);
    NetworkManager.send({
        type: 'state',
        seq: ++NetworkManager.stateSeq,
        timeLeft: Number(GameLoop.timeLeft.toFixed(1)),
        countdown: Number(GameLoop.countdown.toFixed(2)),
        snakes,
        foods
    });
}

function applyHostStateSnapshot(data) {
    // Mọi trường từ host đều được kiểm tra kiểu/phạm vi; gói sai thì bỏ qua phần đó
    const W = CONFIG.WORLD_SIZE;
    GameLoop.timeLeft = safeNum(data.timeLeft, 0, CONFIG.TIMED_DURATION, GameLoop.timeLeft);
    GameLoop.countdown = safeNum(data.countdown, 0, 5, GameLoop.countdown);

    if (Array.isArray(data.snakes) && data.snakes.length <= 2) {
        data.snakes.forEach((arr, idx) => {
            const s = GameLoop.snakes[idx];
            if (!s || !Array.isArray(arr) || arr.length < 9) return;
            const x = arr[0], y = arr[1], ang = arr[2];
            if (![x, y, ang].every((v) => typeof v === 'number' && Number.isFinite(v))) return;
            s.netTarget = { x: Math.min(W + 100, Math.max(-100, x)), y: Math.min(W + 100, Math.max(-100, y)), angle: normalizeAngle(ang) };
            s.score = Math.floor(safeNum(arr[3], 0, 100000, s.score));
            s.targetLength = Math.floor(safeNum(arr[4], CONFIG.INITIAL_LENGTH, 180, s.targetLength));
            s.radius = safeNum(arr[5], 5, 30, s.radius);
            s.boosting = arr[6] === 1 || arr[6] === true;
            s.alive = arr[7] === 1 || arr[7] === true;
            s.invulnerable = safeNum(arr[8], 0, 5, 0);
        });
    }

    if (Array.isArray(data.foods) && data.foods.length <= 400) {
        const foods = [];
        data.foods.forEach((f, idx) => {
            if (!Array.isArray(f) || f.length < 6) return;
            const fx = f[0], fy = f[1];
            if (typeof fx !== 'number' || typeof fy !== 'number' || !Number.isFinite(fx) || !Number.isFinite(fy)) return;
            foods.push({
                x: Math.min(W + 100, Math.max(-100, fx)),
                y: Math.min(W + 100, Math.max(-100, fy)),
                icon: typeof f[2] === 'string' && f[2].length > 0 && f[2].length <= 8 ? f[2] : null,
                value: Math.floor(safeNum(f[3], 0, 20, 1)),
                radius: safeNum(f[4], 3, 30, 10),
                color: typeof f[5] === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(f[5]) ? f[5] : '#FDE047',
                phase: idx * 0.4
            });
        });
        GameLoop.foods = foods;
    }
}

function stopMatch() {
    GameLoop.running = false;
    if (GameLoop.rafId) {
        cancelAnimationFrame(GameLoop.rafId);
        GameLoop.rafId = null;
    }
}

/* =========================================================
   VÒNG LẶP VẬT LÝ 60FPS
   ========================================================= */

function normalizeAngle(angle) {
    // Dùng modulo (không lặp vô hạn); NaN/Infinity → 0
    if (typeof angle !== 'number' || !Number.isFinite(angle)) return 0;
    const t = Math.PI * 2;
    return ((((angle + Math.PI) % t) + t) % t) - Math.PI;
}

/* Dựng câu lý do kết thúc đúng chủ ngữ cho phía đang xem.
   r = { code, who } (who: 'p1' | 'p2' theo góc nhìn host); meIsP1 = người xem là p1 (host/solo). */
function reasonText(r, meIsP1 = true) {
    const code = r && r.code;
    const who = r && r.who;
    const mine = (who === 'p1' || who === 'p2') ? ((who === 'p1') === meIsP1) : false;
    const me = GameLoop.snakes[meIsP1 ? 0 : 1];
    const opp = GameLoop.snakes[meIsP1 ? 1 : 0];
    const oppName = opp ? opp.name : 'Đối thủ';
    switch (code) {
        case 'wall':
            return mine ? 'Bạn đã đụng vào tường biên đấu trường!' : `${oppName} đã đụng vào tường biên đấu trường!`;
        case 'head_win':
            return mine ? 'Va chạm trực diện! Bạn dài hơn nên đã hạ đối thủ!' : 'Va chạm trực diện! Đối thủ dài hơn bạn!';
        case 'head_draw':
            return 'Hai rắn đụng đầu trực diện với điểm số ngang nhau!';
        case 'body':
            return mine ? `Bạn đã đâm trúng thân của ${oppName}!` : `Tuyệt vời! ${oppName} đã đâm vào thân của bạn!`;
        case 'timeout': {
            const a = me ? me.score : 0;
            const b = opp ? opp.score : 0;
            if (who !== 'p1' && who !== 'p2') return `Hết giờ! Hai bên hòa nhau với ${a} điểm.`;
            return mine ? `Hết giờ! Bạn dẫn điểm ${a} - ${b}.` : `Hết giờ! Đối thủ dẫn điểm ${b} - ${a}.`;
        }
        case 'net':
            return 'Mất kết nối với đối thủ (quá thời gian chờ)!';
        case 'left':
        default:
            return 'Đối thủ đã rời phòng hoặc mất kết nối mạng!';
    }
}

function whoOf(snake) {
    return GameLoop.snakes[0] === snake ? 'p1' : 'p2';
}

/* Xóa trạng thái phím/tăng tốc (khi mất focus, ẩn tab) để rắn không bị kẹt hướng/boost */
function resetInputState() {
    const inp = GameLoop.input;
    inp.keys.up = inp.keys.down = inp.keys.left = inp.keys.right = false;
    inp.boosting = false;
    document.getElementById('btn-boost')?.classList.remove('active');
}

function updatePlayerInputAngle(snake) {
    const { keys, joystickActive, usePointer } = GameLoop.input;
    if (joystickActive) return;

    let kx = 0;
    let ky = 0;
    if (keys.left) kx -= 1;
    if (keys.right) kx += 1;
    if (keys.up) ky -= 1;
    if (keys.down) ky += 1;

    if (kx !== 0 || ky !== 0) {
        GameLoop.input.targetAngle = Math.atan2(ky, kx);
        return;
    }

    if (usePointer && snake && snake.segments.length && GameLoop.input.pointer) {
        // Góc từ ĐẦU rắn (vị trí thật trên màn hình) tới con trỏ chuột, tính lại mỗi khung hình:
        // rắn luôn quay theo chuột kể cả khi chuột đứng yên hoặc camera chưa kịp bám đầu.
        const pt = GameLoop.input.pointer;
        const head = snake.segments[0];
        const hx = pt.cx + (head.x - GameLoop.camera.x);
        const hy = pt.cy + (head.y - GameLoop.camera.y);
        const dx = pt.x - hx, dy = pt.y - hy;
        if (dx * dx + dy * dy > 14 * 14) GameLoop.input.targetAngle = Math.atan2(dy, dx);
    }
}

function updateSnake(snake, dt) {
    if (!snake.alive) return;

    if (snake.invulnerable > 0) {
        snake.invulnerable = Math.max(0, snake.invulnerable - dt);
    }

    if (snake.isPlayer) {
        updatePlayerInputAngle(snake);
        snake.targetAngle = GameLoop.input.targetAngle;
        snake.boosting = GameLoop.input.boosting && snake.segments.length > CONFIG.INITIAL_LENGTH;
    }

    // Xoay góc mượt
    const diff = normalizeAngle(snake.targetAngle - snake.angle);
    const maxStep = CONFIG.TURN_SPEED * dt;
    if (Math.abs(diff) <= maxStep) {
        snake.angle = snake.targetAngle;
    } else {
        snake.angle = normalizeAngle(snake.angle + Math.sign(diff) * maxStep);
    }

    // Tốc độ & tiêu hao khi Boost
    snake.speed = snake.boosting ? CONFIG.BOOST_SPEED : CONFIG.BASE_SPEED;
    if (snake.boosting) {
        snake.boostDrainAccum += dt * 4.5;
        if (snake.boostDrainAccum >= 1) {
            snake.boostDrainAccum -= 1;
            if (snake.targetLength > CONFIG.INITIAL_LENGTH) {
                snake.targetLength -= 1;
            }
            // Chỉ rơi kẹo khi thật sự bị trừ điểm (tổng kẹo rơi ≤ điểm mất, không tạo điểm "miễn phí")
            if (snake.score > 0) {
                snake.score -= 1;
                const tail = snake.segments[snake.segments.length - 1];
                GameLoop.foods.push(
                    spawnFoodItem(tail.x, tail.y, { icon: null, value: 1, radius: 6, color: '#FDE047' })
                );
            }
        }
    }

    // Di chuyển đầu rắn
    const head = snake.segments[0];
    const newHead = {
        x: head.x + Math.cos(snake.angle) * snake.speed * dt,
        y: head.y + Math.sin(snake.angle) * snake.speed * dt
    };
    snake.segments[0] = newHead;

    // Kéo các đốt thân giữ khoảng cách đều
    for (let i = 1; i < snake.segments.length; i++) {
        const prev = snake.segments[i - 1];
        const curr = snake.segments[i];
        const dx = prev.x - curr.x;
        const dy = prev.y - curr.y;
        const dist = Math.hypot(dx, dy);
        if (dist > CONFIG.SEGMENT_SPACING) {
            const angle = Math.atan2(dy, dx);
            curr.x = prev.x - Math.cos(angle) * CONFIG.SEGMENT_SPACING;
            curr.y = prev.y - Math.sin(angle) * CONFIG.SEGMENT_SPACING;
        }
    }

    // Thêm/bớt đốt theo targetLength
    while (snake.segments.length < snake.targetLength) {
        const tail = snake.segments[snake.segments.length - 1];
        snake.segments.push({ x: tail.x, y: tail.y });
    }
    while (snake.segments.length > snake.targetLength && snake.segments.length > CONFIG.INITIAL_LENGTH) {
        snake.segments.pop();
    }

    // Giới hạn bán kính rắn tăng nhẹ theo điểm
    snake.radius = Math.min(26, CONFIG.BASE_RADIUS + Math.floor(snake.score / 25));

    // Kiểm tra đụng tường biên
    if (
        newHead.x - snake.radius < 0 ||
        newHead.x + snake.radius > CONFIG.WORLD_SIZE ||
        newHead.y - snake.radius < 0 ||
        newHead.y + snake.radius > CONFIG.WORLD_SIZE
    ) {
        handleSnakeEliminated(snake, { code: 'wall', who: whoOf(snake) });
    }
}

/* Rắn chết rơi kẹo: TỔNG giá trị kẹo = budget (đúng bằng số điểm bị trừ), không bao giờ lớn hơn.
   Kẹo gắn owner = id rắn chết → chính rắn đó không ăn lại được (chống tự sát để nhân đôi điểm). */
function dropSnakeAsFood(snake, budget) {
    if (!(budget > 0) || !snake.segments.length) return;
    const n = Math.min(Math.ceil(snake.segments.length / 2), budget);
    const base = Math.floor(budget / n);
    const rem = budget - base * n;
    for (let k = 0; k < n; k++) {
        const seg = snake.segments[Math.min(k * 2, snake.segments.length - 1)];
        const value = base + (k < rem ? 1 : 0);
        const food = spawnFoodItem(
            seg.x + (Math.random() - 0.5) * 14,
            seg.y + (Math.random() - 0.5) * 14,
            { icon: '🍬', value, radius: Math.min(16, 9 + value), color: '#FDE047' }
        );
        food.owner = snake.id;
        GameLoop.foods.push(food);
    }
}

function handleSnakeEliminated(snake, reason) {
    if (!snake.alive || GameLoop.matchEnded) return;
    snake.alive = false;
    if (fxAllowed()) {
        const wrap = document.getElementById('arena-container');
        wrap.classList.remove('fx-death-shake'); void wrap.offsetWidth; wrap.classList.add('fx-death-shake');
        setTimeout(() => wrap.classList.remove('fx-death-shake'), 220);
    }
    audio.playCrash();
    if (typeof Sfx !== 'undefined' && Sfx.vibrate) Sfx.vibrate(50);

    const head = snake.segments[0];
    if (head && fxAllowed()) {
        snake.segments.slice(0, 40).forEach((seg, i) => spawnBurst(seg.x, seg.y, i % 2 ? (SKINS[snake.skin] || SKINS.whale).body : (SKINS[snake.skin] || SKINS.whale).color, 1));
    }

    if (isBrawl()) { onBrawlElimination(snake, reason); return; }

    if (State.rule === 'survival') {
        // Sinh Tồn: chết là hết ván, không còn điểm để thu → không rơi kẹo có giá trị
        endMatch(!snake.isPlayer, reason);
        return;
    }

    // Chế độ Đua Điểm 2 Phút: trừ 20% điểm; số điểm bị trừ chính là tổng kẹo rơi; hồi sinh sau 2 giây
    const before = snake.score;
    snake.score = Math.max(0, Math.floor(before * 0.8));
    dropSnakeAsFood(snake, before - snake.score);
    snake.respawnTimer = 2.0;
    if (snake.isPlayer) {
        showToast('💥 Bạn vừa bị hạ! Hồi sinh sau 2 giây...');
    } else {
        showToast(`🎯 Đã hạ ${snake.name}! Hãy ăn kẹo thưởng!`);
    }
}

function respawnSnake(snake) {
    const margin = 320;
    const x = margin + Math.random() * (CONFIG.WORLD_SIZE - margin * 2);
    const y = margin + Math.random() * (CONFIG.WORLD_SIZE - margin * 2);
    const angle = Math.random() * Math.PI * 2;

    snake.angle = angle;
    snake.targetAngle = angle;
    snake.targetLength = CONFIG.INITIAL_LENGTH;
    snake.radius = CONFIG.BASE_RADIUS;
    snake.boosting = false;
    snake.invulnerable = 2.0;
    snake.alive = true;
    snake.segments = [];
    for (let i = 0; i < CONFIG.INITIAL_LENGTH; i++) {
        snake.segments.push({
            x: x - Math.cos(angle) * i * CONFIG.SEGMENT_SPACING,
            y: y - Math.sin(angle) * i * CONFIG.SEGMENT_SPACING
        });
    }
}

function checkSnakeToSnakeCollisions() {
    if (isBrawl()) { checkBrawlCollisions(); return; }
    if (GameLoop.snakes.length < 2) return;
    const s1 = GameLoop.snakes[0];
    const s2 = GameLoop.snakes[1];
    if (!s1.alive || !s2.alive) return;
    if (s1.invulnerable > 0 || s2.invulnerable > 0) return;

    const h1 = s1.segments[0];
    const h2 = s2.segments[0];

    // Va chạm đầu-đối-đầu
    const headDist = Math.hypot(h1.x - h2.x, h1.y - h2.y);
    if (headDist < s1.radius + s2.radius - 4) {
        if (s1.score > s2.score) {
            handleSnakeEliminated(s2, { code: 'head_win', who: 'p1' });
        } else if (s2.score > s1.score) {
            handleSnakeEliminated(s1, { code: 'head_win', who: 'p2' });
        } else if (State.rule === 'survival') {
            s1.alive = false;
            s2.alive = false;
            audio.playCrash();
            endMatch('draw', { code: 'head_draw' });
        } else {
            handleSnakeEliminated(s1, { code: 'head_draw' });
            handleSnakeEliminated(s2, { code: 'head_draw' });
        }
        return;
    }

    // Đầu s1 đâm vào thân s2
    for (let i = 1; i < s2.segments.length; i++) {
        const seg = s2.segments[i];
        const hitDist = s1.radius + s2.radius * 0.82;
        const dx = h1.x - seg.x;
        const dy = h1.y - seg.y;
        if (dx * dx + dy * dy < hitDist * hitDist) {
            handleSnakeEliminated(s1, { code: 'body', who: 'p1' });
            return;
        }
    }

    // Đầu s2 đâm vào thân s1
    for (let i = 1; i < s1.segments.length; i++) {
        const seg = s1.segments[i];
        const hitDist = s2.radius + s1.radius * 0.82;
        const dx = h2.x - seg.x;
        const dy = h2.y - seg.y;
        if (dx * dx + dy * dy < hitDist * hitDist) {
            handleSnakeEliminated(s2, { code: 'body', who: 'p2' });
            return;
        }
    }
}

let lastFoodFxAt = 0;

/* Vật phẩm đặc biệt (chỉ đấu Bot; online P2P không đồng bộ vật phẩm nên tắt) */
function updatePowerups(dt) {
    if (State.mode !== 'vs_bot' && !isBrawl()) return;
    const me = GameLoop.snakes[0];
    if (!me || !me.alive) return;
    const t = GameLoop.time;

    if (t >= GameLoop.nextPowerupAt && GameLoop.powerups.length < CONFIG.POWERUP_MAX) {
        GameLoop.nextPowerupAt = t + CONFIG.POWERUP_EVERY;
        const kinds = Object.keys(POWERUP_TYPES);
        const margin = 160;
        GameLoop.powerups.push({
            kind: kinds[Math.floor(Math.random() * kinds.length)],
            x: margin + Math.random() * (CONFIG.WORLD_SIZE - margin * 2),
            y: margin + Math.random() * (CONFIG.WORLD_SIZE - margin * 2),
            phase: Math.random() * Math.PI * 2
        });
    }

    const head = me.segments[0];
    for (let i = GameLoop.powerups.length - 1; i >= 0; i--) {
        const pu = GameLoop.powerups[i];
        const dx = head.x - pu.x;
        const dy = head.y - pu.y;
        const r = me.radius + 24;
        if (dx * dx + dy * dy > r * r) continue;
        GameLoop.powerups.splice(i, 1);
        const def = POWERUP_TYPES[pu.kind];
        if (pu.kind === 'magnet') me.magnetUntil = t + CONFIG.MAGNET_TIME;
        else me.invulnerable = Math.max(me.invulnerable, CONFIG.SHIELD_TIME);
        showToast(def.icon + ' ' + def.label);
        audio.playEat(0);
        spawnBurst(pu.x, pu.y, def.color, 14);
        GameLoop.floatingTexts.push({ x: pu.x, y: pu.y - 12, text: def.icon, color: '#FFFFFF', life: 0.9, maxLife: 0.9 });
    }

    if (me.magnetUntil && t < me.magnetUntil) {
        const range2 = CONFIG.MAGNET_RANGE * CONFIG.MAGNET_RANGE;
        const pull = 320 * dt;
        for (const f of GameLoop.foods) {
            if (f.owner === me.id) continue;
            const dx = head.x - f.x;
            const dy = head.y - f.y;
            const d2 = dx * dx + dy * dy;
            if (d2 > range2 || d2 < 1) continue;
            const d = Math.sqrt(d2);
            const step = Math.min(pull, d);
            f.x += (dx / d) * step;
            f.y += (dy / d) * step;
        }
    }
}

function checkFoodCollisions(snake) {
    if (!snake.alive) return;
    const head = snake.segments[0];
    const eatRadius = snake.radius + 14;

    for (let i = GameLoop.foods.length - 1; i >= 0; i--) {
        const f = GameLoop.foods[i];
        if (f.owner === snake.id) continue; // kẹo do chính rắn này rơi ra → không tự ăn lại
        const dx = head.x - f.x;
        const dy = head.y - f.y;
        if (dx * dx + dy * dy <= (eatRadius + f.radius) * (eatRadius + f.radius)) {
            snake.score += f.value;
            snake.targetLength = Math.min(180, CONFIG.INITIAL_LENGTH + Math.floor(snake.score / 2));

            if (snake.isPlayer) {
                if (fxAllowed()) {
                    GameLoop.foodPulseUntil = GameLoop.time + 0.22;
                    const head = snake.segments[0];
                    for (let n = 0; n < 5; n++) GameLoop.particles.push({ x: f.x, y: f.y, vx: (head.x - f.x) * 3, vy: (head.y - f.y) * 3, size: 2.5, color: f.color || '#FDE047', life: 0.22, maxLife: 0.22 });
                }
                audio.playEat(typeof Sfx !== 'undefined' && Sfx.panFor ? Sfx.panFor(f.x, CONFIG.WORLD_SIZE) : 0);
                const now = performance.now();
                if (fxAllowed() && typeof FX !== 'undefined' && now - lastFoodFxAt >= 110) {
                    lastFoodFxAt = now;
                    FX.pop(document.getElementById('hud-p1-score'));
                    const rect = document.getElementById('game-canvas')?.getBoundingClientRect();
                    if (rect) FX.sparkle(rect.left + rect.width / 2, rect.top + rect.height / 2);
                }
            }
            spawnBurst(f.x, f.y, f.color || '#FDE047', 6);
            GameLoop.floatingTexts.push({
                x: f.x,
                y: f.y - 10,
                text: `+${f.value}`,
                color: '#FEF08A',
                life: 0.65,
                maxLife: 0.65
            });

            GameLoop.foods.splice(i, 1);
        }
    }

    while (GameLoop.foods.length < CONFIG.FOOD_COUNT) {
        GameLoop.foods.push(spawnFoodItem());
    }
}

function fxAllowed() { return document.documentElement.getAttribute('data-fx-level') !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches; }

function spawnBurst(x, y, color, count) {
    if (!fxAllowed()) return;
    count = Math.min(count, 40, Math.max(0, 40 - GameLoop.particles.length));
    for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 140;
        GameLoop.particles.push({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            size: 3 + Math.random() * 3.5,
            color,
            life: 0.45,
            maxLife: 0.45
        });
    }
}

function updateEffects(dt) {
    for (let i = GameLoop.particles.length - 1; i >= 0; i--) {
        const p = GameLoop.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) GameLoop.particles.splice(i, 1);
    }

    for (let i = GameLoop.floatingTexts.length - 1; i >= 0; i--) {
        const t = GameLoop.floatingTexts[i];
        t.y -= 34 * dt;
        t.life -= dt;
        if (t.life <= 0) GameLoop.floatingTexts.splice(i, 1);
    }
}

function updateHud() {
    const p1 = GameLoop.snakes[0];
    const p2 = GameLoop.snakes[1];
    const p1NameEl = document.getElementById('hud-p1-name');
    const p1ScoreEl = document.getElementById('hud-p1-score');
    const p2NameEl = document.getElementById('hud-p2-name');
    const p2ScoreEl = document.getElementById('hud-p2-score');
    const timerEl = document.getElementById('hud-timer');

    if (p1 && p1NameEl && p1ScoreEl) {
        p1NameEl.textContent = p1.name;
        p1ScoreEl.textContent = p1.score;
    }
    if (p2NameEl && p2ScoreEl) {
        if (isBrawl()) {
            p2NameEl.textContent = '👥 Còn lại';
            p2ScoreEl.textContent = GameLoop.snakes.filter((s) => s.alive).length;
        } else {
            p2NameEl.textContent = p2 ? p2.name : (State.mode === 'vs_bot' ? '🤖 Bot AI (GĐ3)' : '👤 Bạn Bè (GĐ4)');
            p2ScoreEl.textContent = p2 ? p2.score : '—';
        }
    }
    if (timerEl) {
        timerEl.classList.toggle('hidden', State.rule !== 'timed' || isBrawl());
        const sec = Math.max(0, Math.ceil(GameLoop.timeLeft));
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        timerEl.textContent = `${mm}:${ss}`;
    }
}

/* outcome: true = phía mình thắng | 'draw' | false. reason = { code, who } (who theo góc nhìn host).
   opts.noScore: thắng do đối thủ rời/ngắt mạng → KHÔNG gửi điểm lên Portal. */
function endMatch(outcome, reason, fromNetwork = false, opts = {}) {
    if (GameLoop.matchEnded) return; // đã kết thúc ván này (vd: 2 rắn cùng đâm tường trong 1 frame)
    GameLoop.matchEnded = true;
    stopMatch();
    document.getElementById('countdown-overlay')?.classList.add('hidden');
    AdsManager.onGameEnd();
    const playAgainBtn = document.getElementById('btn-play-again');
    if (playAgainBtn) {
        playAgainBtn.disabled = false;
        playAgainBtn.style.opacity = '';
        playAgainBtn.style.pointerEvents = '';
    }
    const isDraw = outcome === 'draw';
    const isWin = outcome === true;
    const isGuestSide = State.mode === 'online_p2p' && !NetworkManager.isHost;
    const meIsP1 = !isGuestSide;
    const reasonObj = reason && typeof reason === 'object' ? reason : { code: 'left' };

    if (!opts.noScore) {
        try {
            if (window.MiniGameBridge) {
                const me = GameLoop.snakes[isGuestSide ? 1 : 0];
                MiniGameBridge.submitScore({
                    mode: State.mode,
                    score: computePortalScore(me ? me.score : 0),
                    isWin,
                    meta: { diff: State.mode === 'online_p2p' ? 'medium' : State.difficulty, byForfeit: false }
                });
                if (isWin && State.mode === 'vs_bot' && State.difficulty === 'hard') MiniGameBridge.unlockAchievement({ achievementKey: 'snake_hard', value: 1 });
            }
            // U.3.3: hai phía cùng gửi tóm tắt đã băm; server chỉ ghi trận khi khớp
            if (State.mode === 'online_p2p' && window.MiniNet && NetworkManager.conn) {
                MiniNet.reportResult({ conn: NetworkManager.conn, isHost: !isGuestSide, game: 'ransanmoi', winner: isDraw ? 'draw' : (isWin === meIsP1 ? 'host' : 'guest') });
            }
        } catch (e) {}
    }

    if (!fromNetwork && State.mode === 'online_p2p' && NetworkManager.isHost && NetworkManager.isConnected) {
        const p1 = GameLoop.snakes[0];
        const p2 = GameLoop.snakes[1];
        // Gửi MÃ lý do theo góc nhìn host; guest tự dựng câu chữ đúng chủ ngữ
        NetworkManager.send({
            type: 'game_over',
            winner: isDraw ? 'draw' : isWin ? 'host' : 'guest',
            code: reasonObj.code,
            who: reasonObj.who || null,
            s1: p1 ? p1.score : 0,
            s2: p2 ? p2.score : 0
        });
    }

    const hasResultScreen = typeof ResultScreen !== 'undefined';
    if (!hasResultScreen) {
        if (isWin) {
            audio.playWin();
            if (typeof FX !== 'undefined') FX.preset('win');
        }
        else if (isDraw) audio.playClick();
        else audio.playLose();
    }

    const p1 = GameLoop.snakes[0];
    const p2 = GameLoop.snakes[1];
    document.getElementById('result-emoji').textContent = isDraw ? '🤝' : isWin ? '🏆' : '💥';
    document.getElementById('result-title').textContent = isDraw
        ? 'Trận Đấu Hòa!'
        : isWin
            ? 'Chiến Thắng Tuyệt Đối!'
            : 'Thua Cuộc Rồi!';
    document.getElementById('result-subtitle').textContent = reasonText(reasonObj, meIsP1);
    document.getElementById('res-p1-label').textContent = p1 ? p1.name : 'Bạn';
    document.getElementById('res-p1-score').textContent = p1 ? p1.score : 0;
    document.getElementById('res-p2-label').textContent = p2 ? p2.name : 'Đối Thủ';
    document.getElementById('res-p2-score').textContent = p2 ? p2.score : 0;
    if (hasResultScreen) {
        document.getElementById('modal-result')?.classList.add('hidden');
        const player = GameLoop.snakes[isGuestSide ? 1 : 0];
        const opponent = GameLoop.snakes[isGuestSide ? 0 : 1];
        ResultScreen.show({
            title: isDraw ? 'Tr\u1eadn \u0110\u1ea5u H\u00f2a!' : isWin ? 'Chi\u1ebfn Th\u1eafng Tuy\u1ec7t \u0110\u1ed1i!' : 'Thua Cu\u1ed9c R\u1ed3i!',
            isWin,
            score: computePortalScore(player ? player.score : 0),
            scoreLabel: '\u0110i\u1ec3m c\u1ee7a b\u1ea1n',
            stats: [
                { label: player ? player.name : 'B\u1ea1n', value: player ? player.score : 0 },
                { label: opponent ? opponent.name : '\u0110\u1ed1i Th\u1ee7', value: opponent ? opponent.score : 0 },
                { label: 'L\u00fd do', value: reasonText(reasonObj, meIsP1) },
                { label: 'Th\u1eddi gian', value: `${Math.floor(GameLoop.time / 60)}:${String(Math.floor(GameLoop.time % 60)).padStart(2, '0')}` }
            ],
            replayLabel: State.mode === 'online_p2p' && !NetworkManager.isConnected ? '\u0110\u1ed1i th\u1ee7 \u0111\u00e3 r\u1eddi' : '\u0110\u1ea5u l\u1ea1i',
            onReplay: () => {
                if (State.mode === 'online_p2p' && !NetworkManager.isConnected) return;
                document.getElementById('btn-play-again')?.click();
            },
            onLobby: () => document.getElementById('btn-back-menu')?.click()
        });
    } else {
        document.getElementById('modal-result')?.classList.remove('hidden');
    }
}

function interpolateGuestSnakes(dt) {
    const lerpFactor = Math.min(1, dt * 16);
    GameLoop.snakes.forEach((s) => {
        if (!s.alive || !s.netTarget) return;
        const head = s.segments[0];
        head.x += (s.netTarget.x - head.x) * lerpFactor;
        head.y += (s.netTarget.y - head.y) * lerpFactor;
        const diff = normalizeAngle(s.netTarget.angle - s.angle);
        s.angle = normalizeAngle(s.angle + diff * lerpFactor);

        for (let i = 1; i < s.segments.length; i++) {
            const prev = s.segments[i - 1];
            const curr = s.segments[i];
            const dx = prev.x - curr.x;
            const dy = prev.y - curr.y;
            const dist = Math.hypot(dx, dy);
            if (dist > CONFIG.SEGMENT_SPACING) {
                const a = Math.atan2(dy, dx);
                curr.x = prev.x - Math.cos(a) * CONFIG.SEGMENT_SPACING;
                curr.y = prev.y - Math.sin(a) * CONFIG.SEGMENT_SPACING;
            }
        }
        while (s.segments.length < s.targetLength) {
            const tail = s.segments[s.segments.length - 1];
            s.segments.push({ x: tail.x, y: tail.y });
        }
        while (s.segments.length > s.targetLength && s.segments.length > CONFIG.INITIAL_LENGTH) {
            s.segments.pop();
        }
    });
}

function tick(now) {
    if (!GameLoop.running) return;
    // Tab bị ẩn: tạm dừng mô phỏng (không cộng dồn thời gian), giữ vòng lặp để tiếp tục khi quay lại
    if (document.hidden) {
        GameLoop.lastTime = now;
        GameLoop.rafId = requestAnimationFrame(tick);
        return;
    }
    // Kẹp dt ≥ 0 (now của rAF có thể nhỏ hơn performance.now() lúc khởi tạo ở frame đầu)
    const dt = Math.max(0, Math.min(0.05, (now - GameLoop.lastTime) / 1000));
    GameLoop.lastTime = now;
    GameLoop.time += dt;
    if (fxAllowed()) {
        const player = GameLoop.snakes.find((s) => s.isPlayer && s.alive);
        if (player && player.boosting && Math.random() < 0.3 && GameLoop.particles.length < 36) {
            const h = player.segments[0]; const a = player.angle + Math.PI + (Math.random() - 0.5);
            if (GameLoop.particles.length < 36) GameLoop.particles.push({ x: h.x + Math.cos(a) * 22, y: h.y + Math.sin(a) * 22, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, size: 2, color: '#FDE047', life: 0.18, maxLife: 0.18, speedLine: true });
        }
    }

    const isOnlineGuest = State.mode === 'online_p2p' && !NetworkManager.isHost;
    const isOnlineHost = State.mode === 'online_p2p' && NetworkManager.isHost;
    const mySnake = isOnlineGuest ? GameLoop.snakes[1] : GameLoop.snakes[0];

    // Xử lý đếm ngược 3 - 2 - 1 đồng bộ trước khi bắt đầu chạy
    const cdEl = document.getElementById('countdown-overlay');
    if (GameLoop.countdown > 0) {
        GameLoop.countdown = Math.max(0, GameLoop.countdown - dt);
        if (cdEl) {
            cdEl.classList.remove('hidden');
            const num = Math.ceil(GameLoop.countdown / 0.8);
            cdEl.textContent = num > 0 ? String(num) : 'BẮT ĐẦU!';
        }
        if (isOnlineHost) {
            NetworkManager.stateSyncAccum += dt;
            if (NetworkManager.stateSyncAccum >= 0.04) {
                NetworkManager.stateSyncAccum = 0;
                broadcastHostState();
            }
        }
    } else {
        if (cdEl) cdEl.classList.add('hidden');

        if (isOnlineGuest) {
            // Guest chỉ gửi input lên Host & nội suy khung hình
            updatePlayerInputAngle();
            NetworkManager.inputSyncAccum += dt;
            if (NetworkManager.inputSyncAccum >= 0.033) {
                NetworkManager.inputSyncAccum = 0;
                const canBoost = GameLoop.input.boosting && mySnake && mySnake.segments.length > CONFIG.INITIAL_LENGTH;
                NetworkManager.send({
                    type: 'input',
                    seq: ++NetworkManager.inputSeq,
                    angle: Number(GameLoop.input.targetAngle.toFixed(3)),
                    boosting: canBoost
                });
            }
            interpolateGuestSnakes(dt);
        } else {
            // Solo / Bot / Host
            if (State.rule === 'timed' && !isBrawl()) {
                GameLoop.timeLeft -= dt;
                if (GameLoop.timeLeft <= 0) {
                    const p1 = GameLoop.snakes[0];
                    const p2 = GameLoop.snakes[1];
                    const s1 = p1 ? p1.score : 0;
                    const s2 = p2 ? p2.score : 0;
                    if (!p2 || s1 > s2) {
                        endMatch(true, { code: 'timeout', who: 'p1' });
                    } else if (s1 < s2) {
                        endMatch(false, { code: 'timeout', who: 'p2' });
                    } else {
                        endMatch('draw', { code: 'timeout', who: null });
                    }
                    return;
                }
            }

            const p1 = GameLoop.snakes[0];
            GameLoop.stormHalfSize = GameLoop.stormActive && GameLoop.time >= 20 ? CONFIG.WORLD_SIZE * 0.5 * Math.max(0.35, 1 - 0.006 * (GameLoop.time - 20)) : CONFIG.WORLD_SIZE * 0.5;
            GameLoop.snakes.forEach((snake) => {
                if (!GameLoop.running) return; // ván đã kết thúc giữa vòng lặp (vd: rắn kia đã đâm tường)
                if (!snake.alive && State.rule === 'timed' && snake.respawnTimer > 0) {
                    snake.respawnTimer -= dt;
                    if (snake.respawnTimer <= 0) {
                        respawnSnake(snake);
                    }
                    return;
                }
                if (snake.isBot && typeof BotAI !== 'undefined') {
                    BotAI.update(snake, isBrawl() ? nearestRival(snake) : p1, GameLoop.foods, CONFIG.WORLD_SIZE, State.difficulty, dt);
                    if (GameLoop.stormActive && GameLoop.time >= 20) {
                        const head = snake.segments[0];
                        const edgeGap = GameLoop.stormHalfSize - Math.max(Math.abs(head.x - CONFIG.WORLD_SIZE / 2), Math.abs(head.y - CONFIG.WORLD_SIZE / 2));
                        if (edgeGap < 130) snake.targetAngle = Math.atan2(CONFIG.WORLD_SIZE / 2 - head.y, CONFIG.WORLD_SIZE / 2 - head.x);
                    }
                } else if (isOnlineHost && snake.id === 'p2') {
                    snake.targetAngle = NetworkManager.guestInput.angle;
                    snake.boosting = NetworkManager.guestInput.boosting && snake.segments.length > CONFIG.INITIAL_LENGTH;
                }
                if (GameLoop.stormActive && GameLoop.time >= 20 && snake.alive) {
                    const head = snake.segments[0];
                    const outside = Math.abs(head.x - CONFIG.WORLD_SIZE / 2) > GameLoop.stormHalfSize || Math.abs(head.y - CONFIG.WORLD_SIZE / 2) > GameLoop.stormHalfSize;
                    if (outside) {
                        GameLoop.stormDrain[snake.id] = (GameLoop.stormDrain[snake.id] || 0) + dt;
                        while (GameLoop.stormDrain[snake.id] >= 1 && snake.alive) {
                            GameLoop.stormDrain[snake.id] -= 1;
                            if (snake.targetLength <= CONFIG.INITIAL_LENGTH) handleSnakeEliminated(snake, { code: 'wall', who: whoOf(snake) });
                            else { snake.targetLength -= 1; if (snake.segments.length > snake.targetLength) snake.segments.pop(); }
                        }
                    } else GameLoop.stormDrain[snake.id] = 0;
                }
                if (!GameLoop.running) return;
                updateSnake(snake, dt);
                checkFoodCollisions(snake);
            });

            if (GameLoop.running) updatePowerups(dt);

            if (GameLoop.running) {
                checkSnakeToSnakeCollisions();
            }
            if (!GameLoop.running) return;

            if (isOnlineHost) {
                NetworkManager.stateSyncAccum += dt;
                if (NetworkManager.stateSyncAccum >= 0.04) {
                    NetworkManager.stateSyncAccum = 0;
                    broadcastHostState();
                }
            }
        }
    }

    updateEffects(dt);

    // Camera bám mượt theo đầu rắn của mình
    if (mySnake && mySnake.segments.length) {
        const head = mySnake.segments[0];
        const lerp = Math.min(1, dt * 10);
        GameLoop.camera.x += (head.x - GameLoop.camera.x) * lerp;
        GameLoop.camera.y += (head.y - GameLoop.camera.y) * lerp;
    }

    // Vẽ Canvas chính & Minimap
    const canvas = document.getElementById('game-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        const dpr = Number(canvas.dataset.dpr) || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        Renderer.drawArena(ctx, canvas.width / dpr, canvas.height / dpr, GameLoop);
    }

    const mini = document.getElementById('minimap-canvas');
    if (mini) {
        const mctx = mini.getContext('2d');
        Renderer.drawMinimap(mctx, mini.width, mini.height, GameLoop);
    }

    updateHud();
    if (GameLoop.running) {
        GameLoop.rafId = requestAnimationFrame(tick);
    }
}

/* =========================================================
   ĐIỀU KHIỂN PC (CHUỘT + PHÍM) & MOBILE (JOYSTICK + BOOST)
   ========================================================= */

function initArenaControls() {
    const canvas = document.getElementById('game-canvas');
    const joystickZone = document.getElementById('joystick-zone');
    const joystickKnob = document.getElementById('joystick-knob');
    const btnBoost = document.getElementById('btn-boost');

    // PC: Chuột điều hướng theo tâm màn hình / đầu rắn
    // Nghe ở cấp window: vùng cần điều khiển (#joystick-zone) phủ nửa trái canvas nên canvas không nhận được chuột ở đó
    window.addEventListener('pointermove', (e) => {
        if (!GameLoop.running || GameLoop.input.joystickActive || e.pointerType !== 'mouse' || !canvas) return;
        const rect = canvas.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        GameLoop.input.targetAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
        GameLoop.input.pointer = { x: e.clientX, y: e.clientY, cx, cy };
        GameLoop.input.usePointer = true;
    });

    window.addEventListener('pointerdown', (e) => {
        if (!GameLoop.running || e.pointerType !== 'mouse') return;
        if (e.target !== canvas && e.target !== joystickZone) return;   // không tăng tốc khi bấm nút/HUD
        if (e.button === 0) {
            GameLoop.input.boosting = true;
            audio.playBoost();
        }
    });

    window.addEventListener('pointerup', (e) => {
        if (e.pointerType !== 'touch' && e.button === 0) {
            GameLoop.input.boosting = false;
        }
    });

    // PC: Bàn phím WASD / Mũi tên + Space
    window.addEventListener('keydown', (e) => {
        if (!GameLoop.running) return;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') GameLoop.input.keys.up = true;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') GameLoop.input.keys.down = true;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') GameLoop.input.keys.left = true;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') GameLoop.input.keys.right = true;
        if (e.code === 'Space') {
            e.preventDefault();
            if (!GameLoop.input.boosting) audio.playBoost();
            GameLoop.input.boosting = true;
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') GameLoop.input.keys.up = false;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') GameLoop.input.keys.down = false;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') GameLoop.input.keys.left = false;
        if (e.code === 'ArrowRight' || e.code === 'KeyD') GameLoop.input.keys.right = false;
        if (e.code === 'Space') GameLoop.input.boosting = false;
    });

    // Mobile: Virtual Joystick đa chạm (Pointer Events)
    const updateJoystick = (clientX, clientY) => {
        const rect = joystickZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = clientX - cx;
        const dy = clientY - cy;
        const maxDist = 36;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, maxDist);
        const angle = Math.atan2(dy, dx);

        if (dist > 6) {
            GameLoop.input.targetAngle = angle;
        }
        if (joystickKnob) {
            joystickKnob.style.transform = `translate(${Math.cos(angle) * clamped}px, ${Math.sin(angle) * clamped}px)`;
        }
    };

    joystickZone?.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;   // chuột điều hướng bằng con trỏ, không dùng cần điều khiển
        if (e.pointerType === 'touch' && e.clientX > window.innerWidth / 2) return;
        e.preventDefault();
        try { joystickZone.setPointerCapture(e.pointerId); } catch (_) {}
        if (e.pointerType === 'touch') {
            joystickZone.classList.add('joystick-visible');
            joystickZone.style.left = `${e.clientX}px`;
            joystickZone.style.top = `${e.clientY}px`;
            joystickZone.style.width = '0px';
            joystickZone.style.height = '0px';
        }
        GameLoop.input.joystickActive = true;
        GameLoop.input.joystickPointerId = e.pointerId;
        updateJoystick(e.clientX, e.clientY);
    });

    joystickZone?.addEventListener('pointermove', (e) => {
        if (GameLoop.input.joystickActive && e.pointerId === GameLoop.input.joystickPointerId) {
            updateJoystick(e.clientX, e.clientY);
        }
    });

    const resetJoystick = (e) => {
        if (e.pointerId === GameLoop.input.joystickPointerId) {
            GameLoop.input.joystickActive = false;
            GameLoop.input.joystickPointerId = null;
            if (joystickKnob) joystickKnob.style.transform = 'translate(0px, 0px)';
            joystickZone.classList.remove('joystick-visible');
            joystickZone.style.left = '';
            joystickZone.style.top = '';
            joystickZone.style.width = '';
            joystickZone.style.height = '';
        }
    };
    joystickZone?.addEventListener('pointerup', resetJoystick);
    joystickZone?.addEventListener('pointercancel', resetJoystick);

    // Mobile: Nút Tăng tốc
    btnBoost?.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        GameLoop.input.boosting = true;
        btnBoost.classList.add('active');
        audio.playBoost();
    });
    const stopBoost = () => {
        GameLoop.input.boosting = false;
        btnBoost?.classList.remove('active');
    };
    btnBoost?.addEventListener('pointerup', stopBoost);
    btnBoost?.addEventListener('pointercancel', stopBoost);
    btnBoost?.addEventListener('pointerleave', stopBoost);
}

/* =========================================================
   SỰ KIỆN MENU & PHÒNG CHỜ
   ========================================================= */

function initUIEvents() {
    const btnSound = document.getElementById('btn-sound');
    const syncSoundIcon = () => {
        if (btnSound) btnSound.textContent = audio.isMuted ? '🔇' : '🔊';
    };
    syncSoundIcon();
    btnSound?.addEventListener('click', () => {
        audio.toggleMute();
        syncSoundIcon();
        audio.playClick();
    });

    document.getElementById('btn-portal-back')?.addEventListener('click', () => {
        audio.playClick();
        if (window.parent && window.parent !== window) {
            if (window.MiniGameBridge) MiniGameBridge.backToPortal(); else window.parent.postMessage({ type: 'PORTAL_BACK' }, window.location.origin);
        } else {
            window.location.href = '../../index.html';
        }
    });

    document.querySelectorAll('.mode-card').forEach((card) => {
        card.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('active'));
            card.classList.add('active');
            State.mode = card.dataset.mode;
            syncModeSections();
        });
    });

    /* Hỗn Chiến dùng luật riêng nên ẩn phần luật 1v1/bão; hiện chọn số rắn */
    function syncModeSections() {
        const brawl = State.mode === 'brawl';
        document.getElementById('difficulty-section')?.classList.toggle('hidden', State.mode !== 'vs_bot' && !brawl);
        document.getElementById('brawl-section')?.classList.toggle('hidden', !brawl);
        const stormOption = document.getElementById('storm-option');
        if (stormOption) stormOption.hidden = State.mode !== 'vs_bot';
        document.getElementById('rule-label')?.classList.toggle('hidden', brawl);
        document.querySelector('.rule-row')?.classList.toggle('hidden', brawl);
        document.querySelectorAll('.count-btn').forEach((b) => b.classList.toggle('active', Number(b.dataset.count) === State.brawlCount));
    }
    document.querySelectorAll('.count-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            audio.playClick();
            State.brawlCount = Number(btn.dataset.count);
            try { localStorage.setItem('snake_brawl_count', String(State.brawlCount)); } catch (e) {}
            syncModeSections();
        });
    });
    syncModeSections();

    const stormToggle = document.getElementById('toggle-storm');
    if (stormToggle) {
        stormToggle.checked = State.stormEnabled;
        stormToggle.addEventListener('change', () => {
            State.stormEnabled = stormToggle.checked === true;
            try { localStorage.setItem('snake_storm', State.stormEnabled ? 'true' : 'false'); } catch (e) {}
        });
    }

    document.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            State.difficulty = btn.dataset.diff;
        });
    });

    document.querySelectorAll('.rule-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.rule-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            State.rule = btn.dataset.rule;
        });
    });

    /* Skin mở theo cấp người chơi (Portal gửi cấp qua PORTAL_USER_CONTEXT) */
    const skinLevel = (chip) => Number(chip.dataset.level) || 1;
    function applySkinLocks() {
        document.querySelectorAll('.skin-chip').forEach((chip) => {
            const need = skinLevel(chip);
            const locked = !Unlocks.isUnlocked(need);
            chip.classList.toggle('locked', locked);
            chip.setAttribute('aria-disabled', locked ? 'true' : 'false');
            let tag = chip.querySelector('.skin-lock');
            if (locked && !tag) { tag = document.createElement('span'); tag.className = 'skin-lock'; chip.appendChild(tag); }
            if (tag) { if (locked) tag.textContent = '\ud83d\udd12 ' + Unlocks.lockText(need); else tag.remove(); }
        });
        const cur = document.querySelector('.skin-chip[data-skin="' + State.skin + '"]');
        if (cur && cur.classList.contains('locked')) {
            State.skin = 'whale';
            document.querySelectorAll('.skin-chip').forEach((c) => c.classList.toggle('active', c.dataset.skin === 'whale'));
        }
    }
    applySkinLocks();
    Unlocks.onChange(applySkinLocks);

    document.querySelectorAll('.skin-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.skin === State.skin);
        chip.addEventListener('click', () => {
            if (!Unlocks.isUnlocked(skinLevel(chip))) {
                audio.playWrong && audio.playWrong();
                showToast('\ud83d\udd12 Skin n\u00e0y ' + Unlocks.lockText(skinLevel(chip)).toLowerCase() + ' \u2014 ch\u01a1i th\u00eam \u0111\u1ec3 l\u00ean c\u1ea5p nh\u00e9!');
                return;
            }
            audio.playClick();
            document.querySelectorAll('.skin-chip').forEach((c) => c.classList.remove('active'));
            chip.classList.add('active');
            State.skin = chip.dataset.skin;
            localStorage.setItem('snake_skin', State.skin);
        });
    });

    const continueButton = document.getElementById('btn-continue-saved');
    if (continueButton) {
        try {
            const saved = JSON.parse(localStorage.getItem('snake_last_match'));
            if (saved && saved.mode === 'vs_bot' && ['easy', 'medium', 'hard'].includes(saved.difficulty) && ['survival', 'timed'].includes(saved.rule) && isValidSkinKey(saved.skin) && (saved.storm === undefined || typeof saved.storm === 'boolean')) {
                const difficultyNames = { easy: '\u1ed0c S\u00ean', medium: 'C\u00e1o Ranh', hard: 'R\u1ed3ng L\u1eeda' };
                continueButton.textContent = `\u25b6 Ch\u01a1i ti\u1ebfp: ${difficultyNames[saved.difficulty]} \u00b7 ${SKINS[saved.skin].name}`;
                continueButton.hidden = false;
                continueButton.addEventListener('click', () => {
                    State.mode = 'vs_bot';
                    State.difficulty = saved.difficulty;
                    State.rule = saved.rule;
                    State.skin = saved.skin;
                    applySkinLocks();   // skin đã lưu bị khóa (cấp thấp hơn) → về mặc định
                    State.stormEnabled = saved.storm === true;
                    if (stormToggle) stormToggle.checked = State.stormEnabled;
                    document.querySelectorAll('.mode-card').forEach((card) => card.classList.toggle('active', card.dataset.mode === 'vs_bot'));
                    document.getElementById('difficulty-section')?.classList.remove('hidden');
                    document.querySelectorAll('.diff-btn').forEach((button) => button.classList.toggle('active', button.dataset.diff === saved.difficulty));
                    document.querySelectorAll('.rule-btn').forEach((button) => button.classList.toggle('active', button.dataset.rule === saved.rule));
                    document.querySelectorAll('.skin-chip').forEach((chip) => chip.classList.toggle('active', chip.dataset.skin === saved.skin));
                    audio.playClick();
                    document.getElementById('modal-result')?.classList.add('hidden');
                    switchScreen('screen-game');
                    startMatch();
                });
            } else {
                continueButton.hidden = true;
            }
        } catch (e) {
            continueButton.hidden = true;
        }
    }

    document.getElementById('btn-start-game')?.addEventListener('click', () => {
        audio.playClick();
        if (State.mode === 'online_p2p') {
            switchScreen('screen-room');
        } else {
            switchScreen('screen-game');
            startMatch();
        }
    });

    // Phòng chờ Online
    document.getElementById('btn-room-back')?.addEventListener('click', () => {
        audio.playClick();
        NetworkManager.disconnect();
        switchScreen('screen-menu');
    });

    document.getElementById('input-room-code')?.addEventListener('input', (event) => { event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); });
    document.querySelectorAll('.room-tab').forEach((tab) => {
        tab.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.room-tab').forEach((t) => t.classList.remove('active'));
            tab.classList.add('active');
            const target = tab.dataset.tab;
            document.getElementById('tab-create')?.classList.toggle('hidden', target !== 'create');
            document.getElementById('tab-join')?.classList.toggle('hidden', target !== 'join');
        });
    });

    document.getElementById('btn-create-room')?.addEventListener('click', () => {
        audio.playClick();
        NetworkManager.createRoom();
    });

    document.getElementById('btn-copy-link')?.addEventListener('click', () => {
        audio.playClick();
        const url = NetworkManager.getShareUrl();
        navigator.clipboard?.writeText(url).then(
            () => showToast('📋 Đã copy link mời bạn!'),
            () => showToast(`Mã phòng của bạn: ${NetworkManager.roomCode}`)
        );
    });

    document.getElementById('btn-join-room')?.addEventListener('click', () => {
        audio.playClick();
        const code = document.getElementById('input-room-code')?.value.trim();
        NetworkManager.joinRoom(code);
    });
    // Danh sách "Phòng đang chờ": bấm Vào = điền mã + vào phòng
    if (window.RoomLobby) {
        RoomLobby.mount(document.getElementById('room-lobby'), {
            game: 'ransanmoi',
            valid: (c) => /^[A-HJ-NP-Z2-9]{8}$/.test(c),
            exclude: () => NetworkManager.roomCode,
            onJoin: (code) => {
                audio.playClick();
                const inp = document.getElementById('input-room-code');
                if (inp) inp.value = code;
                NetworkManager.joinRoom(code);
            }
        });
    }

    document.getElementById('btn-exit-arena')?.addEventListener('click', () => {
        audio.playClick();
        NetworkManager.disconnect();
        switchScreen('screen-menu');
    });

    document.getElementById('btn-play-again')?.addEventListener('click', () => {
        audio.playClick();
        document.getElementById('modal-result')?.classList.add('hidden');
        if (State.mode === 'online_p2p' && NetworkManager.isConnected) {
            if (NetworkManager.isHost) {
                NetworkManager.send({
                    type: 'match_start',
                    rule: State.rule,
                    hostSkin: State.skin,
                    guestSkin: NetworkManager.guestSkin,
                    hostName: State.name
                });
                startOnlineMatchAsHost(NetworkManager.guestSkin);
            } else {
                NetworkManager.send({ type: 'rematch_request' });
                showToast('📨 Đã gửi lời mời đấu lại tới chủ phòng...');
            }
        } else {
            startMatch();
        }
    });

    document.getElementById('btn-back-menu')?.addEventListener('click', () => {
        audio.playClick();
        document.getElementById('modal-result')?.classList.add('hidden');
        NetworkManager.disconnect();
        switchScreen('screen-menu');
    });

    // Báo cho đối thủ biết ngay khi đóng tab / thoát trang
    window.addEventListener('pagehide', () => {
        if (State.mode === 'online_p2p') NetworkManager.disconnect();
    });

    // Mất focus / ẩn tab: xóa phím & tăng tốc; online thì báo "tạm vắng" cho đối thủ
    window.addEventListener('blur', resetInputState);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) resetInputState();
        if (State.mode === 'online_p2p') NetworkManager.notifyAway(document.hidden);
        if (!document.hidden) GameLoop.lastTime = performance.now();
    });

    window.addEventListener('resize', () => {
        if (!document.getElementById('screen-game')?.classList.contains('hidden')) {
            resizeCanvases();
        }
    });

    // Tên người chơi: khôi phục, đồng bộ giữa ô ở menu và ở phòng chờ
    try { State.name = cleanName(localStorage.getItem('snake_name'), ''); } catch (e) {}
    document.querySelectorAll('[data-name-input]').forEach((inp) => {
        inp.value = State.name;
        inp.addEventListener('input', () => {
            State.name = cleanName(inp.value, '');
            try { localStorage.setItem('snake_name', State.name); } catch (e) {}
            document.querySelectorAll('[data-name-input]').forEach((o) => { if (o !== inp) o.value = inp.value; });
        });
    });

    initArenaControls();
    NetworkManager.checkRoomFromUrl();
}

document.addEventListener('DOMContentLoaded', initUIEvents);
