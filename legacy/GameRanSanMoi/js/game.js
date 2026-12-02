/**
 * game.js – Lõi Gameplay Rắn Săn Mồi 360°, Thức Ăn, Va Chạm & Điều Khiển (Giai đoạn 2)
 */

const CONFIG = {
    WORLD_SIZE: 2400,
    BASE_SPEED: 215,
    BOOST_SPEED: 380,
    TURN_SPEED: 4.8,        // rad/s
    SEGMENT_SPACING: 14,
    BASE_RADIUS: 17,
    INITIAL_LENGTH: 14,
    FOOD_COUNT: 145,
    TIMED_DURATION: 120     // giây (chế độ Đua Điểm 2 Phút)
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

const State = {
    mode: 'vs_bot',        // 'vs_bot' | 'online_p2p'
    difficulty: 'medium',
    rule: 'survival',      // 'survival' | 'timed'
    skin: localStorage.getItem('snake_skin') || 'whale',
    roomCode: '',
    name: '',
    oppName: ''
};

function cleanName(v, fallback) {
    return String(v || '').trim().slice(0, 14) || fallback;
}

const GameLoop = {
    running: false,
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
    canvas.width = Math.max(320, Math.floor(rect.width));
    canvas.height = Math.max(300, Math.floor(rect.height));
}

function getOpponentSkin(playerSkin) {
    const keys = Object.keys(SKINS).filter((k) => k !== playerSkin);
    return keys[Math.floor(Math.random() * keys.length)] || 'dragon';
}

function startMatch() {
    stopMatch();
    resizeCanvases();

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
    GameLoop.timeLeft = CONFIG.TIMED_DURATION;
    GameLoop.countdown = 0;
    document.getElementById('countdown-overlay')?.classList.add('hidden');
    GameLoop.input.targetAngle = 0;
    GameLoop.input.boosting = false;
    GameLoop.running = true;
    GameLoop.lastTime = performance.now();

    updateHud();
    GameLoop.rafId = requestAnimationFrame(tick);
}

function startOnlineMatchAsHost(guestSkinKey) {
    switchScreen('screen-game');
    stopMatch();
    resizeCanvases();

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
    GameLoop.input.boosting = false;
    NetworkManager.guestInput = { angle: Math.PI, boosting: false };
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
        timeLeft: Number(GameLoop.timeLeft.toFixed(1)),
        countdown: Number(GameLoop.countdown.toFixed(2)),
        snakes,
        foods
    });
}

function applyHostStateSnapshot(data) {
    if (typeof data.timeLeft === 'number') GameLoop.timeLeft = data.timeLeft;
    if (typeof data.countdown === 'number') GameLoop.countdown = data.countdown;

    if (Array.isArray(data.snakes)) {
        data.snakes.forEach((arr, idx) => {
            const s = GameLoop.snakes[idx];
            if (!s) return;
            s.netTarget = { x: arr[0], y: arr[1], angle: arr[2] };
            s.score = arr[3];
            s.targetLength = arr[4];
            s.radius = arr[5];
            s.boosting = !!arr[6];
            s.alive = !!arr[7];
            s.invulnerable = arr[8];
        });
    }

    if (Array.isArray(data.foods)) {
        GameLoop.foods = data.foods.map((f, idx) => ({
            x: f[0],
            y: f[1],
            icon: f[2] || null,
            value: f[3],
            radius: f[4],
            color: f[5],
            phase: idx * 0.4
        }));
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
    while (angle > Math.PI) angle -= Math.PI * 2;
    while (angle < -Math.PI) angle += Math.PI * 2;
    return angle;
}

function updatePlayerInputAngle() {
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

    if (usePointer) {
        // targetAngle đã cập nhật từ mousemove
    }
}

function updateSnake(snake, dt) {
    if (!snake.alive) return;

    if (snake.invulnerable > 0) {
        snake.invulnerable = Math.max(0, snake.invulnerable - dt);
    }

    if (snake.isPlayer) {
        updatePlayerInputAngle();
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
            if (snake.score > 0) snake.score -= 1;
            if (snake.targetLength > CONFIG.INITIAL_LENGTH) {
                snake.targetLength -= 1;
            }
            const tail = snake.segments[snake.segments.length - 1];
            GameLoop.foods.push(
                spawnFoodItem(tail.x, tail.y, { icon: null, value: 1, radius: 6, color: '#FDE047' })
            );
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
        const reason = snake.isPlayer
            ? 'Bạn đã đụng vào tường biên đấu trường!'
            : `${snake.name} đã đụng vào tường biên đấu trường!`;
        handleSnakeEliminated(snake, reason);
    }
}

function dropSnakeAsFood(snake) {
    for (let i = 0; i < snake.segments.length; i += 2) {
        const seg = snake.segments[i];
        GameLoop.foods.push(
            spawnFoodItem(
                seg.x + (Math.random() - 0.5) * 14,
                seg.y + (Math.random() - 0.5) * 14,
                { icon: '🍬', value: 5, radius: 14, color: '#FDE047' }
            )
        );
    }
}

function handleSnakeEliminated(snake, reason) {
    if (!snake.alive) return;
    snake.alive = false;
    audio.playCrash();

    const head = snake.segments[0];
    if (head) {
        spawnBurst(head.x, head.y, '#EF4444', 20);
    }
    dropSnakeAsFood(snake);

    if (State.rule === 'survival') {
        endMatch(!snake.isPlayer, reason);
        return;
    }

    // Chế độ Đua Điểm 2 Phút: trừ 20% điểm và hồi sinh sau 2 giây
    snake.score = Math.max(0, Math.floor(snake.score * 0.8));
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
            handleSnakeEliminated(s2, 'Va chạm trực diện! Bạn dài hơn nên đã hạ đối thủ!');
        } else if (s2.score > s1.score) {
            handleSnakeEliminated(s1, 'Va chạm trực diện! Đối thủ dài hơn bạn!');
        } else if (State.rule === 'survival') {
            s1.alive = false;
            s2.alive = false;
            audio.playCrash();
            endMatch('draw', 'Hai rắn đụng đầu trực diện với điểm số ngang nhau!');
        } else {
            handleSnakeEliminated(s1, 'Va chạm trực diện!');
            handleSnakeEliminated(s2, 'Va chạm trực diện!');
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
            handleSnakeEliminated(s1, `Bạn đã đâm trúng thân của ${s2.name}!`);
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
            handleSnakeEliminated(s2, `Tuyệt vời! ${s2.name} đã đâm vào thân của bạn!`);
            return;
        }
    }
}

function checkFoodCollisions(snake) {
    if (!snake.alive) return;
    const head = snake.segments[0];
    const eatRadius = snake.radius + 14;

    for (let i = GameLoop.foods.length - 1; i >= 0; i--) {
        const f = GameLoop.foods[i];
        const dx = head.x - f.x;
        const dy = head.y - f.y;
        if (dx * dx + dy * dy <= (eatRadius + f.radius) * (eatRadius + f.radius)) {
            snake.score += f.value;
            snake.targetLength = Math.min(180, CONFIG.INITIAL_LENGTH + Math.floor(snake.score / 2));

            if (snake.isPlayer) {
                audio.playEat();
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

function spawnBurst(x, y, color, count) {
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
        p2NameEl.textContent = p2 ? p2.name : (State.mode === 'vs_bot' ? '🤖 Bot AI (GĐ3)' : '👤 Bạn Bè (GĐ4)');
        p2ScoreEl.textContent = p2 ? p2.score : '—';
    }
    if (timerEl) {
        timerEl.classList.toggle('hidden', State.rule !== 'timed');
        const sec = Math.max(0, Math.ceil(GameLoop.timeLeft));
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        timerEl.textContent = `${mm}:${ss}`;
    }
}

function endMatch(outcome, reason, fromNetwork = false) {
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

    if (!fromNetwork && State.mode === 'online_p2p' && NetworkManager.isHost && NetworkManager.isConnected) {
        const p1 = GameLoop.snakes[0];
        const p2 = GameLoop.snakes[1];
        NetworkManager.send({
            type: 'game_over',
            winner: isDraw ? 'draw' : isWin ? 'host' : 'guest',
            reason,
            s1: p1 ? p1.score : 0,
            s2: p2 ? p2.score : 0
        });
    }

    if (isWin) audio.playWin();
    else if (isDraw) audio.playClick();
    else audio.playLose();

    const p1 = GameLoop.snakes[0];
    const p2 = GameLoop.snakes[1];
    document.getElementById('result-emoji').textContent = isDraw ? '🤝' : isWin ? '🏆' : '💥';
    document.getElementById('result-title').textContent = isDraw
        ? 'Trận Đấu Hòa!'
        : isWin
            ? 'Chiến Thắng Tuyệt Đối!'
            : 'Thua Cuộc Rồi!';
    document.getElementById('result-subtitle').textContent = reason;
    document.getElementById('res-p1-label').textContent = p1 ? p1.name : 'Bạn';
    document.getElementById('res-p1-score').textContent = p1 ? p1.score : 0;
    document.getElementById('res-p2-label').textContent = p2 ? p2.name : 'Đối Thủ';
    document.getElementById('res-p2-score').textContent = p2 ? p2.score : 0;
    document.getElementById('modal-result')?.classList.remove('hidden');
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
    const dt = Math.min(0.05, (now - GameLoop.lastTime) / 1000);
    GameLoop.lastTime = now;
    GameLoop.time += dt;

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
                    angle: Number(GameLoop.input.targetAngle.toFixed(3)),
                    boosting: canBoost
                });
            }
            interpolateGuestSnakes(dt);
        } else {
            // Solo / Bot / Host
            if (State.rule === 'timed') {
                GameLoop.timeLeft -= dt;
                if (GameLoop.timeLeft <= 0) {
                    const p1 = GameLoop.snakes[0];
                    const p2 = GameLoop.snakes[1];
                    const s1 = p1 ? p1.score : 0;
                    const s2 = p2 ? p2.score : 0;
                    if (!p2 || s1 > s2) {
                        endMatch(true, `Hết giờ! Bạn dẫn điểm ${s1} - ${s2}.`);
                    } else if (s1 < s2) {
                        endMatch(false, `Hết giờ! Đối thủ dẫn điểm ${s2} - ${s1}.`);
                    } else {
                        endMatch('draw', `Hết giờ! Hai bên hòa nhau với ${s1} điểm.`);
                    }
                    return;
                }
            }

            const p1 = GameLoop.snakes[0];
            GameLoop.snakes.forEach((snake) => {
                if (!snake.alive && State.rule === 'timed' && snake.respawnTimer > 0) {
                    snake.respawnTimer -= dt;
                    if (snake.respawnTimer <= 0) {
                        respawnSnake(snake);
                    }
                    return;
                }
                if (snake.isBot && typeof BotAI !== 'undefined') {
                    BotAI.update(snake, p1, GameLoop.foods, CONFIG.WORLD_SIZE, State.difficulty, dt);
                } else if (isOnlineHost && snake.id === 'p2') {
                    snake.targetAngle = NetworkManager.guestInput.angle;
                    snake.boosting = NetworkManager.guestInput.boosting && snake.segments.length > CONFIG.INITIAL_LENGTH;
                }
                updateSnake(snake, dt);
                checkFoodCollisions(snake);
            });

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
        Renderer.drawArena(ctx, canvas.width, canvas.height, GameLoop);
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
    canvas?.addEventListener('pointermove', (e) => {
        if (!GameLoop.running || GameLoop.input.joystickActive || e.pointerType === 'touch') return;
        const rect = canvas.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        GameLoop.input.targetAngle = Math.atan2(e.clientY - cy, e.clientX - cx);
        GameLoop.input.usePointer = true;
    });

    canvas?.addEventListener('pointerdown', (e) => {
        if (!GameLoop.running || e.pointerType === 'touch') return;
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
        e.preventDefault();
        joystickZone.setPointerCapture(e.pointerId);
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
            window.parent.postMessage({ type: 'PORTAL_BACK' }, '*');
        } else {
            window.location.href = '../GamePortal/index.html';
        }
    });

    document.querySelectorAll('.mode-card').forEach((card) => {
        card.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('active'));
            card.classList.add('active');
            State.mode = card.dataset.mode;
            document.getElementById('difficulty-section')?.classList.toggle('hidden', State.mode !== 'vs_bot');
        });
    });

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

    document.querySelectorAll('.skin-chip').forEach((chip) => {
        chip.classList.toggle('active', chip.dataset.skin === State.skin);
        chip.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.skin-chip').forEach((c) => c.classList.remove('active'));
            chip.classList.add('active');
            State.skin = chip.dataset.skin;
            localStorage.setItem('snake_skin', State.skin);
        });
    });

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
