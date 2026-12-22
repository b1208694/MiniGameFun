/**
 * game.js – Logic chính Game Cờ Caro Vui
 * - Bàn cờ 15x15, gomoku 5-in-a-row
 * - 3 chế độ: Đấu với Bot AI 3 cấp độ / 2 người 1 máy / Đấu Online P2P (PeerJS)
 * - Hệ thống Skin quân cờ (Cổ điển, Kẹo ngọt, Thú cưng, Ngọc bi)
 * - Tích hợp Rewarded Ads mở khóa skin & Âm thanh Web Audio
 */

/* ═══════════════════════════════════════════
   CẤU HÌNH SKIN QUÂN CỜ
═══════════════════════════════════════════ */
const SKINS = {
    classic:  { id: 'classic',  x: '⚫', o: '⚪', name: 'Gỗ Cổ Điển', isFree: true },
    notebook: { id: 'notebook', x: '❌', o: '⭕', name: 'Giấy Ô Ly',   isFree: true },
    candy:    { id: 'candy',    x: '🩷', o: '⭐', name: 'Kẹo Ngọt',    isFree: true },
    gems:     { id: 'gems',     x: '♦️', o: '🔷', name: 'Ngọc Pha Lê', isFree: true },
};
window.caroRuleProvider = () => State.gameMode === 'online_p2p' ? 'free' : State.rule;

/* ═══════════════════════════════════════════
   TRẠNG THÁI TOÀN CỤC (STATE)
═══════════════════════════════════════════ */
// TURN credentials are supplied by deployment; never commit real secrets.
// Example: { urls: 'turn:turn.example.com:3478', username: '', credential: '' }
const CARO_TURN_SERVERS = [];

const State = {
    board:         Array.from({ length: 15 }, () => Array(15).fill(0)),
    currentPlayer: 1,         // 1 = X, 2 = O
    gameMode:      'vs_bot',  // 'vs_bot' | 'local_1v1' | 'online_p2p'
    difficulty:    'medium',  // mức bot đang dùng: 'easy' | 'medium' | 'hard' (đã quy đổi nếu chọn Tự động)
    diffSetting:   'auto',    // lựa chọn của người chơi: 'auto' | 'easy' | 'medium' | 'hard'
    playerSide:    (() => { try { return localStorage.getItem('caro_player_side') === '2' ? 2 : 1; } catch (e) { return 1; } })(),
    humanRole:     1,
    botRole:       2,
    rule:          (() => { try { const value = localStorage.getItem('caro_rule'); return ['free', 'exact', 'blocked'].includes(value) ? value : 'free'; } catch (e) { return 'free'; } })(),
    turnDuration:  (() => { try { const v = Number(localStorage.getItem('caro_turn_timer')); return [0, 15, 30].includes(v) ? v : 0; } catch (e) { return 0; } })(),
    turnRemaining: 0,
    turnTimerId:   null,
    moveHistory:   [],        // [{row, col, player}]
    scoreX:        0,
    scoreO:        0,
    isGameOver:    false,
    isThinking:    false,     // Bot đang tính toán
    p1Name:        'Bạn',
    p2Name:        'Robot 🤖',
    selectedSkin:  (() => {
        try {
            const sk = localStorage.getItem('caro_selected_skin');
            return (sk && Object.hasOwn(SKINS, sk)) ? sk : 'classic';
        } catch (e) { return 'classic'; }
    })(),
    botToken:      0,
    botTimer:      null,
    gameOverTimer: null,
    usedUndo:      false,
    usedHint:      false,
    hintsLeft:     3,
    hintTimer:     null,
    replayTimer:   null,
    replay: {
        active: false,
        index: 0,
        playing: false,
        winner: null
    },
    zoom:          1,
    panX:          0,
    panY:          0,
    lastDragTime:  0,
    lastWinCells:  null,
    lastWinner:    null,
    roundSent:     false,
    previewMove:   null,
    lastReactAt:   0,
    touchConfirm:  (() => {
        try { const saved = localStorage.getItem('caro_touch_confirm'); return saved === null ? !!window.matchMedia?.('(pointer: coarse)').matches : saved === 'true'; }
        catch (e) { return !!window.matchMedia?.('(pointer: coarse)').matches; }
    })(),

    // Trạng thái Đấu Online P2P
    online: {
        peer:     null,
        conn:     null,
        roomCode: '',
        isHost:   false,
        myRole:   1, // 1 = X (Host), 2 = O (Guest)
        isConnected: false,
        oppName: '',
        rematchSent: false,
        lastRecv: 0,
        pingTimer: null
    }
};

/* ═══════════════════════════════════════════
   TIỆN ÍCH HIỂN THỊ
═══════════════════════════════════════════ */

/** Hiện 1 màn hình, ẩn các màn còn lại bằng class hidden */
function showScreen(id) {
    document.querySelectorAll('.game-screen').forEach(s => {
        s.classList.add('hidden');
    });
    const target = document.getElementById(id);
    if (target) {
        target.classList.remove('hidden');
    }
    const isPlaying = id === 'screen-game';
    document.body.classList.toggle('is-playing', isPlaying);
    document.getElementById('mobile-popover')?.classList.add('hidden');
    document.getElementById('btn-more-menu')?.setAttribute('aria-expanded', 'false');
    if (!isPlaying) {
        stopTurnTimer();
        closeReplay(false);
    }
}

/** Toast thông báo nhanh */
function showToast(msg, duration = 2200) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.remove('hidden');
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(() => {
        t.classList.remove('show');
        setTimeout(() => t.classList.add('hidden'), 300);
    }, duration);
}

/* ═══════════════════════════════════════════
   KHỞI TẠO BÀN CỜ
═══════════════════════════════════════════ */

/** Sinh 225 ô .cell vào #game-board + tọa độ A-O / 1-15 */
function buildBoardDOM() {
    const boardEl = document.getElementById('game-board');
    if (!boardEl) return;
    boardEl.innerHTML = '';
    const hoshiSet = new Set(['3,3', '3,11', '7,7', '11,3', '11,11']);
    for (let r = 0; r < 15; r++) {
        for (let c = 0; c < 15; c++) {
            const cell = document.createElement('div');
            cell.className = hoshiSet.has(`${r},${c}`) ? 'cell hoshi' : 'cell';
            cell.dataset.row = r;
            cell.dataset.col = c;
            cell.addEventListener('click', onCellClick);
            boardEl.appendChild(cell);
        }
    }

    const topCoord = document.querySelector('.coord-top');
    const leftCoord = document.querySelector('.coord-left');
    if (topCoord && !topCoord.childElementCount) {
        for (let c = 0; c < 15; c++) {
            const sp = document.createElement('span');
            sp.textContent = String.fromCharCode(65 + c);
            topCoord.appendChild(sp);
        }
    }
    if (leftCoord && !leftCoord.childElementCount) {
        for (let r = 0; r < 15; r++) {
            const sp = document.createElement('span');
            sp.textContent = String(r + 1);
            leftCoord.appendChild(sp);
        }
    }
}

/** Hủy timer Bot, timer lượt và timer mở màn Game Over */
function cancelPendingTimers() {
    if (State.botTimer) { clearTimeout(State.botTimer); State.botTimer = null; }
    State.botToken++;
    CaroWorker.cancel();
    if (State.gameOverTimer) { clearTimeout(State.gameOverTimer); State.gameOverTimer = null; }
    if (State.replayTimer) { clearTimeout(State.replayTimer); State.replayTimer = null; }
    stopTurnTimer();
    clearHint();
    State.isThinking = false;
}

/** Reset trạng thái ván đấu */
function resetBoard() {
    if (State.gameMode === 'vs_bot' && State.diffSetting === 'auto' && typeof applyDifficultySetting === 'function') {
        applyDifficultySetting('auto'); // chọn lại mức theo điểm kỹ năng sau ván trước
        const p2 = document.getElementById('p2-name');
        if (p2) p2.textContent = State.p2Name;
    }
    State.board         = Array.from({ length: 15 }, () => Array(15).fill(0));
    State.moveHistory   = [];
    State.currentPlayer = 1;
    State.isGameOver    = false;
    State.isThinking    = false;
    State.usedUndo      = false;
    State.usedHint      = false;
    State.hintsLeft     = 3;
    State.lastWinCells  = null;
    State.lastWinner    = null;
    State.roundSent     = false;
    if (State.gameMode === 'vs_bot') {
        State.humanRole = State.playerSide;
        State.botRole = 3 - State.humanRole;
    } else {
        State.humanRole = 1;
        State.botRole = 2;
    }
    cancelPendingTimers();
    closeReplay(false);
    clearWinLineSVG();
    updateHintButton();
    updateMoveFeed();
    resetZoom();

    document.getElementById('reaction-bar')?.classList.toggle('hidden', State.gameMode !== 'online_p2p');

    // Bắt đầu ván mới: báo Portal để tính đúng thời lượng ván
    try { if (window.MiniGameBridge && MiniGameBridge.startRound) MiniGameBridge.startRound(); } catch (e) {}

    clearConfetti();
    renderBoard();
    updateTurnUI();
    applySkinToBoard();
    startTurnTimer();

    if (State.gameMode === 'vs_bot' && State.botRole === 1) {
        scheduleBotMove();
    }
}

/** Vẽ lại toàn bộ bàn cờ từ State.board */
function renderBoard() {
    const hoshiSet = new Set(['3,3', '3,11', '7,7', '11,3', '11,11']);
    const cells = document.querySelectorAll('.cell');
    cells.forEach(cell => {
        const r = +cell.dataset.row;
        const c = +cell.dataset.col;
        cell.className = hoshiSet.has(`${r},${c}`) ? 'cell hoshi' : 'cell';
        cell.querySelector('.juice-dot')?.remove();

        const val = State.board[r][c];
        if (val === 1) cell.classList.add('stone-x');
        if (val === 2) cell.classList.add('stone-o');
    });

    if (State.moveHistory.length > 0) {
        const last = State.moveHistory[State.moveHistory.length - 1];
        const lastCell = document.querySelector(`.cell[data-row="${last.row}"][data-col="${last.col}"]`);
        if (lastCell) {
            lastCell.classList.add('last-move');
            const dot = document.createElement('i');
            dot.className = 'juice-dot';
            lastCell.appendChild(dot);
        }
    }
}

/** Áp dụng Skin cờ hiện tại vào giao diện */
function applySkinToBoard() {
    const skin = SKINS[State.selectedSkin] || SKINS.classic;
    const boardEl = document.getElementById('game-board');
    const stageEl = document.getElementById('board-stage');
    if (boardEl) boardEl.dataset.skin = skin.id;
    if (stageEl) stageEl.dataset.skin = skin.id;

    // Cập nhật icon trên thanh topbar
    const p1StoneEl = document.querySelector('#p1-panel .player-stone');
    const p2StoneEl = document.querySelector('#p2-panel .player-stone');
    if (p1StoneEl) p1StoneEl.textContent = skin.x;
    if (p2StoneEl) p2StoneEl.textContent = skin.o;

    updateTurnUI();
}

/* ═══════════════════════════════════════════
   LOGIC ĐẶT QUÂN & THẮNG THUA
═══════════════════════════════════════════ */

function clearMovePreview() {
    State.previewMove = null;
    document.querySelectorAll('.cell.preview-move').forEach(cell => cell.classList.remove('preview-move', 'preview-x', 'preview-o'));
    const hint = document.getElementById('touch-hint');
    if (hint) hint.textContent = '';
}

function canPlaceForCurrentPlayer() {
    if (State.isGameOver || State.isThinking) return false;
    if (State.gameMode !== 'online_p2p') return true;
    if (!State.online.isConnected) { showToast('\u26a0\ufe0f \u0110ang ch\u1edd \u0111\u1ed1i th\u1ee7 v\u00e0o ph\u00f2ng...'); return false; }
    if (State.currentPlayer !== State.online.myRole) { showToast('\u23f3 \u0110ang \u0111\u1ee3i \u0111\u1ed1i th\u1ee7 \u0111\u00e1nh...'); return false; }
    return true;
}

function onCellClick(e) {
    if (Date.now() - State.lastDragTime < 180) return;
    if (!canPlaceForCurrentPlayer()) return;
    const r = +e.currentTarget.dataset.row;
    const c = +e.currentTarget.dataset.col;
    if (State.board[r][c] !== 0) return;

    const touchMode = !!window.matchMedia?.('(pointer: coarse)').matches;
    if (touchMode && State.touchConfirm) {
        if (State.previewMove?.row === r && State.previewMove?.col === c) {
            clearMovePreview();
            placeStone(r, c, State.currentPlayer, true);
            return;
        }
        clearMovePreview();
        State.previewMove = { row: r, col: c };
        e.currentTarget.classList.add('preview-move', State.currentPlayer === 1 ? 'preview-x' : 'preview-o');
        const hint = document.getElementById('touch-hint');
        if (hint) hint.textContent = `Ch\u1ea1m l\u1ea7n n\u1eefa \u0111\u1ec3 \u0111\u1eb7t qu\u00e2n t\u1ea1i h\u00e0ng ${r + 1} c\u1ed9t ${c + 1}`;
        return;
    }
    clearMovePreview();
    placeStone(r, c, State.currentPlayer, true);
}

/**
 * Đặt quân cờ vào ô (row, col)
 * @param {boolean} isLocal - True nếu do người chơi trên máy bấm (để gửi qua P2P nếu cần)
 */
function placeStone(row, col, player, isLocal = true) {
    clearMovePreview();
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row > 14 || col < 0 || col > 14) return;
    if (State.board[row][col] !== 0 || State.isGameOver) return;

    // Online: gửi nước đi TRƯỚC khi cập nhật bàn; gửi thất bại thì không đổi bàn/lượt
    if (State.gameMode === 'online_p2p' && isLocal) {
        const c = State.online.conn;
        if (!c || !State.online.isConnected) { showToast('⚠️ Chưa kết nối với đối thủ!'); return; }
        const payload = { type: 'move', row: row, col: col, player: player };
        if (State.online.isHost) payload.skin = State.selectedSkin;
        try {
            c.send(payload);
        } catch (e) {
            showToast('⚠️ Gửi nước đi thất bại, hãy thử lại!');
            return;
        }
    }

    State.board[row][col] = player;
    State.moveHistory.push({ row, col, player });
    updateMoveFeed();

    audioMgr.playPlace();

    // Cập nhật DOM ô cờ
    const cell = document.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
    if (cell) {
        document.querySelectorAll('.cell.last-move').forEach(c => {
            c.classList.remove('last-move');
            c.querySelector('.juice-dot')?.remove();
        });
        cell.classList.add(player === 1 ? 'stone-x' : 'stone-o');
        cell.classList.add('last-move');
        cell.querySelector('.juice-dot')?.remove();
        const dot = document.createElement('i');
        dot.className = 'juice-dot';
        cell.appendChild(dot);
        cell.classList.remove('juice-drop');
        void cell.offsetWidth;
        cell.classList.add('juice-drop');
        setTimeout(() => cell.classList.remove('juice-drop'), 520);
    }

    // 1. Kiểm tra Thắng
    const winCells = checkWin(row, col, player);
    if (winCells) {
        stopTurnTimer();
        highlightWinLine(winCells);
        endGame(player, winCells);
        return;
    }

    // 2. Kiểm tra Hòa
    if (checkDraw()) {
        stopTurnTimer();
        endGame(0);
        return;
    }

    // 3. Đổi lượt chơi
    State.currentPlayer = State.currentPlayer === 1 ? 2 : 1;
    updateTurnUI();
    startTurnTimer();

    // 4. Nếu đấu với Bot và đến lượt Bot
    if (State.gameMode === 'vs_bot' && State.currentPlayer === State.botRole && !State.isGameOver) {
        scheduleBotMove();
    }
}

/** Kiểm tra 5 quân liên tiếp */
function checkWin(row, col, player) {
    const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
    const rule = State.gameMode === 'online_p2p' ? 'free' : State.rule;
    for (const [dr, dc] of directions) {
        const line = [{ row, col }];
        let r = row + dr, c = col + dc;
        while (r >= 0 && r < 15 && c >= 0 && c < 15 && State.board[r][c] === player) { line.push({ row: r, col: c }); r += dr; c += dc; }
        const endA = { row: r, col: c };
        r = row - dr; c = col - dc;
        while (r >= 0 && r < 15 && c >= 0 && c < 15 && State.board[r][c] === player) { line.unshift({ row: r, col: c }); r -= dr; c -= dc; }
        const endB = { row: r, col: c };
        if (line.length < 5) continue;
        if (rule === 'exact' && line.length !== 5) continue;
        if (rule === 'blocked' && State.board[endA.row]?.[endA.col] === (player === 1 ? 2 : 1) && State.board[endB.row]?.[endB.col] === (player === 1 ? 2 : 1)) continue;
        return line;
    }
    return null;
}

function ruleName(rule) { return ({ free: 'T\u1ef1 do', exact: '\u0110\u00fang 5', blocked: 'Ch\u1eb7n 2 \u0111\u1ea7u' })[rule] || 'T\u1ef1 do'; }

function checkDraw() {
    return State.moveHistory.length >= 225;
}

function clearWinLineSVG() {
    const lineEl = document.getElementById('win-line-stroke');
    if (!lineEl) return;
    lineEl.classList.remove('draw');
    lineEl.setAttribute('x1', '0');
    lineEl.setAttribute('y1', '0');
    lineEl.setAttribute('x2', '0');
    lineEl.setAttribute('y2', '0');
}

function highlightWinLine(winningCells) {
    if (!winningCells || !winningCells.length) return;
    winningCells.forEach((pos, index) => {
        const cell = document.querySelector(`.cell[data-row="${pos.row}"][data-col="${pos.col}"]`);
        if (cell) {
            cell.style.setProperty('--win-delay', `${index * 90}ms`);
            cell.classList.add('win-cell', 'juice-win');
        }
    });
    const first = winningCells[0];
    const last = winningCells[winningCells.length - 1];
    const lineEl = document.getElementById('win-line-stroke');
    if (lineEl) {
        lineEl.classList.remove('draw');
        lineEl.setAttribute('x1', String(first.col * 100 + 50));
        lineEl.setAttribute('y1', String(first.row * 100 + 50));
        lineEl.setAttribute('x2', String(last.col * 100 + 50));
        lineEl.setAttribute('y2', String(last.row * 100 + 50));
        void lineEl.getBoundingClientRect();
        lineEl.classList.add('draw');
    }
}

/** Rồng Lửa tính nước đi bằng alpha-beta trong Web Worker; lỗi/thiếu Worker → null để dùng bản nhanh. */
const CaroWorker = {
    w: null, id: 0, pending: null, broken: false,
    ensure() {
        if (this.broken) return null;
        if (this.w) return this.w;
        try {
            this.w = new Worker('js/ai-worker.js');
            this.w.onmessage = (e) => {
                const p = this.pending;
                if (p && e.data && e.data.id === p.id) { this.pending = null; p.resolve(e.data.move || null); }
            };
            this.w.onerror = () => {
                this.broken = true;
                const p = this.pending; this.pending = null;
                try { this.w.terminate(); } catch (err) {}
                this.w = null;
                if (p) p.resolve(null);
            };
        } catch (err) { this.broken = true; this.w = null; }
        return this.w;
    },
    search(board, aiPlayer, rule, timeMs) {
        const w = this.ensure();
        if (!w) return Promise.resolve(null);
        this.cancel();
        const id = ++this.id;
        return new Promise((resolve) => {
            this.pending = { id, resolve };
            try { w.postMessage({ id, board, aiPlayer: aiPlayer || 2, rule, timeMs }); } catch (err) { this.pending = null; resolve(null); return; }
            setTimeout(() => { if (this.pending && this.pending.id === id) { this.pending = null; resolve(null); } }, timeMs + 3000);
        });
    },
    cancel() { if (this.pending) { this.pending.resolve(null); this.pending = null; } }
};

const CARO_LEVELS = ['easy', 'medium', 'hard'];
/** Áp lựa chọn độ khó; 'auto' → chọn mức theo điểm kỹ năng (MGSkill) để tỉ lệ thắng ~55–65%. */
function applyDifficultySetting(setting) {
    State.diffSetting = setting === 'auto' || CARO_LEVELS.includes(setting) ? setting : 'auto';
    State.difficulty = State.diffSetting === 'auto'
        ? CARO_LEVELS[window.MGSkill ? MGSkill.pickLevel('caro_vs_bot', CARO_LEVELS) : 1]
        : State.diffSetting;
    if (window.caroAI) {
        window.caroAI.setDifficulty(State.difficulty);
        State.p2Name = `${window.caroAI.getInfo().name}`;
    }
}

function scheduleBotMove() {
    State.isThinking = true;
    const cfg = window.caroAI ? window.caroAI.getInfo() : { delay: [400, 700] };
    const delay = Math.floor(Math.random() * (cfg.delay[1] - cfg.delay[0])) + cfg.delay[0];

    if (State.botTimer) clearTimeout(State.botTimer);
    State.botTimer = setTimeout(() => {
        State.botTimer = null;
        if (State.isGameOver || State.gameMode !== 'vs_bot') {
            State.isThinking = false;
            return;
        }
        const aiRole = State.botRole;
        if (State.difficulty === 'hard' && window.caroAI) {
            const token = State.botToken;
            const rule = window.caroRuleProvider();
            CaroWorker.search(State.board, aiRole, rule, 1200).then((found) => {
                if (token !== State.botToken || State.isGameOver || State.gameMode !== 'vs_bot') return;
                const move = found || window.caroAI.getMove(State.board, aiRole);
                if (move) placeStone(move.row, move.col, aiRole, false);
                State.isThinking = false;
            });
            return;
        }
        const move = window.caroAI ? window.caroAI.getMove(State.board, aiRole) : null;
        if (move) {
            placeStone(move.row, move.col, aiRole, false);
        }
        State.isThinking = false;
    }, delay);
}

/* ═══════════════════════════════════════════
   KẾT THÚC VÁN & PHÁO HOA
═══════════════════════════════════════════ */

/**
 * Điểm gửi Portal (số nguyên, TRẦN 100):
 *  - vs_bot : thắng easy 20 / medium 50 / hard 100; hòa 10; thua 0. Đã dùng Hoàn tác -> điểm 0, isWin=false.
 *  - online_p2p: thắng 100, hòa 30, thua 10.
 * Mỗi ván chỉ gửi 1 lần; thắng do đối thủ rời/mất kết nối thì KHÔNG gọi hàm này.
 */
function reportMatchToPortal(winner) {
    try {
        if (State.roundSent) return;
        const mode = State.gameMode;
        // Chỉ tính điểm khi đấu Bot hoặc Online; 2 người chung 1 máy không tính để tránh farm điểm
        if (mode !== 'vs_bot' && mode !== 'online_p2p') return;
        State.roundSent = true;
        if (!window.MiniGameBridge) return;
        let isWin = mode === 'online_p2p' ? winner === State.online.myRole : winner === State.humanRole;
        let score;
        const diff = State.difficulty;
        if (mode === 'vs_bot') {
            const winPts = { easy: 20, medium: 50, hard: 100 };
            score = isWin ? (winPts[diff] || 50) : (winner === 0 ? 10 : 0);
            if (State.usedUndo || State.usedHint) { score = 0; isWin = false; }
            else if (window.MGSkill) MGSkill.record('caro_vs_bot', Math.max(0, CARO_LEVELS.indexOf(diff)), CARO_LEVELS, isWin ? 1 : (winner === 0 ? 0.5 : 0));
        } else {
            score = isWin ? 100 : (winner === 0 ? 30 : 10);
            // U.3.3: hai phía cùng gửi tóm tắt đã băm; server chỉ ghi trận khi khớp nhau (X = chủ phòng)
            if (window.MiniNet && State.online.conn) {
                MiniNet.reportResult({ conn: State.online.conn, isHost: State.online.isHost, game: 'caro1v1', winner: winner === 1 ? 'host' : winner === 2 ? 'guest' : 'draw' });
            }
        }
        MiniGameBridge.submitScore({
            mode, score, isWin,
            meta: { diff: mode === 'vs_bot' ? diff : 'online', usedUndo: !!State.usedUndo, usedHint: !!State.usedHint, byForfeit: false }
        });
        if (isWin && mode === 'vs_bot' && diff === 'hard') MiniGameBridge.unlockAchievement({ achievementKey: 'caro_hard', value: 1 });
    } catch (e) {}
}

function endGame(winner, winningCells = null) {
    State.isGameOver = true;
    State.lastWinner = winner;
    State.lastWinCells = winningCells;
    reportMatchToPortal(winner);

    const emojiEl   = document.getElementById('gameover-emoji');
    const titleEl   = document.getElementById('gameover-title');
    const subEl     = document.getElementById('gameover-subtitle');
    const starsEl   = document.getElementById('gameover-stars');
    const p1ScoreEl = document.getElementById('final-score-x');
    const p2ScoreEl = document.getElementById('final-score-o');

    // Cập nhật điểm số bàn cờ
    if (winner === 1) {
        State.scoreX++;
    } else if (winner === 2) {
        State.scoreO++;
    }

    if (winner === 0) {
        // Ván cờ hòa
        if (typeof ResultScreen === 'undefined') audioMgr.playDraw();
        if (emojiEl) emojiEl.textContent = '🤝';
        if (titleEl) titleEl.textContent = 'VÁN CỜ HÒA!';
        if (subEl)   subEl.textContent   = 'Cả hai bên đều bất phân thắng bại!';
        if (starsEl) starsEl.textContent = '⭐⭐';
    } else if (State.gameMode === 'local_1v1') {
        // 2 bạn cùng chơi trên 1 máy
        if (typeof ResultScreen === 'undefined') audioMgr.playWin();
        if (typeof ResultScreen === 'undefined') triggerConfetti();
        if (emojiEl) emojiEl.textContent = '🏆';
        if (starsEl) starsEl.textContent = '⭐⭐⭐';
        if (winner === 1) {
            if (titleEl) titleEl.textContent = `${State.p1Name.toUpperCase()} (X) THẮNG!`;
            if (subEl)   subEl.textContent   = 'Nối 5 quân liên tiếp thật siêu phàm! ⭐';
        } else {
            if (titleEl) titleEl.textContent = `${State.p2Name.toUpperCase()} (O) THẮNG!`;
            if (subEl)   subEl.textContent   = 'Nối 5 quân liên tiếp thật siêu phàm! ⭐';
        }
    } else if (State.gameMode === 'online_p2p') {
        // Đấu Online qua mạng P2P: phân biệt máy người dùng thắng hay thua dựa theo State.online.myRole
        const isMyWin = (winner === State.online.myRole);

        if (isMyWin) {
            if (typeof ResultScreen === 'undefined') audioMgr.playWin();
            if (typeof ResultScreen === 'undefined') triggerConfetti();
            if (emojiEl) emojiEl.textContent = '🏆';
            if (titleEl) titleEl.textContent = 'BẠN ĐÃ CHIẾN THẮNG!';
            if (subEl)   subEl.textContent   = 'Nước cờ quá xuất sắc, bạn đã nối 5 quân trước! 🌟';
            if (starsEl) starsEl.textContent = '⭐⭐⭐';
        } else {
            if (typeof ResultScreen === 'undefined') audioMgr.playLose();
            if (emojiEl) emojiEl.textContent = '😢';
            if (titleEl) titleEl.textContent = 'BẠN ĐÃ THUA CUỘC!';
            if (subEl)   subEl.textContent   = `${State.online.myRole === 1 ? State.p2Name : State.p1Name} đã nối được 5 quân. Hãy phục thù ở ván sau nhé! 💪`;
            if (starsEl) starsEl.textContent = '⭐';
        }
    } else {
        // vs_bot (theo vai người chơi State.humanRole)
        const isHumanWin = winner === State.humanRole;
        const humanName = State.humanRole === 1 ? State.p1Name : State.p2Name;
        const botName = State.botRole === 1 ? State.p1Name : State.p2Name;
        if (isHumanWin) {
            if (typeof ResultScreen === 'undefined') audioMgr.playWin();
            if (typeof ResultScreen === 'undefined') triggerConfetti();
            if (emojiEl) emojiEl.textContent = '🏆';
            if (titleEl) titleEl.textContent = `${humanName.toUpperCase()} THẮNG RỒI!`;
            if (subEl)   subEl.textContent   = 'Nối 5 quân liên tiếp thật siêu phàm! ⭐';
            if (starsEl) starsEl.textContent = '⭐⭐⭐';
        } else {
            if (typeof ResultScreen === 'undefined') audioMgr.playLose();
            if (emojiEl) emojiEl.textContent = '🤖';
            if (titleEl) titleEl.textContent = `${botName.toUpperCase()} CHIẾN THẮNG!`;
            if (subEl)   subEl.textContent   = 'Không sao cả, hãy thử sức lại ván mới nhé! 💪';
            if (starsEl) starsEl.textContent = '⭐';
        }
    }

    updateScoreUI();
    if (p1ScoreEl) p1ScoreEl.textContent = State.scoreX;
    if (p2ScoreEl) p2ScoreEl.textContent = State.scoreO;

    // Hook cũ (stub, không còn quảng cáo)
    if (window.adsMgr && typeof window.adsMgr.onGameEnd === 'function') {
        window.adsMgr.onGameEnd();
    }

    // Delay 1.2s rồi mở popup Game Over
    if (State.gameOverTimer) clearTimeout(State.gameOverTimer);
    State.gameOverTimer = setTimeout(() => {
        State.gameOverTimer = null;
        // Chỉ mở popup nếu người chơi vẫn đang ở màn bàn cờ và ván vẫn là ván vừa kết thúc
        const gs = document.getElementById('screen-game');
        if (State.isGameOver && gs && !gs.classList.contains('hidden')) showEndResult(winner);
    }, 1200);
}

/** Mở màn kết quả của ván vừa xong (cũng dùng lại sau khi xem lại ván) */
function showEndResult(winner) {
    if (typeof ResultScreen === 'undefined') { showScreen('screen-gameover'); return; }
    const isDraw = winner === 0;
    const isWin = isDraw ? null : (State.gameMode === 'online_p2p' ? winner === State.online.myRole : winner === State.humanRole);
    const title = isDraw ? 'Ván cờ hòa!' : isWin ? 'Bạn đã chiến thắng!' : 'Bạn đã thua cuộc!';
    ResultScreen.show({
        title, isWin, score: State.moveHistory.length, scoreLabel: 'Nước cờ',
        stars: isDraw ? 1 : isWin ? 3 : 0,
        stats: [{ label: 'S\u1ED1 n\u01B0\u1EDBc \u0111\u00E3 \u0111i', value: State.moveHistory.length }, ...(State.gameMode !== 'online_p2p' ? [{ label: 'Lu\u1EADt', value: ruleName(State.rule) }] : [])],
        extraAction: State.moveHistory.length > 0 ? { label: '🎞️ Xem lại ván', onClick: () => startReplay(winner) } : undefined,
        onLobby: () => document.getElementById('btn-back-menu')?.click(),
        replayLabel: State.gameMode === 'online_p2p' ? 'Xin đấu lại' : 'Chơi lại',
        onReplay: () => {
            if (State.gameMode === 'online_p2p') requestRematch();
            else startGame();
        }
    });
}

function triggerConfetti() {
    if (typeof FX !== 'undefined' && typeof FX.preset === 'function') FX.preset('win');
}

function clearConfetti() {
    // FX owns its shared canvas and clears it when particles finish.
}

/* ═══════════════════════════════════════════
   CẬP NHẬT UI
═══════════════════════════════════════════ */

function updateTurnUI() {
    const skin   = SKINS[State.selectedSkin] || SKINS.classic;
    const stone  = State.currentPlayer === 1 ? skin.x : skin.o;
    const name   = State.currentPlayer === 1 ? State.p1Name : State.p2Name;
    const el     = document.getElementById('turn-stone');
    const nameEl = document.getElementById('turn-name');
    if (el) el.textContent = stone;
    if (nameEl) nameEl.textContent = name;

    document.getElementById('p1-panel')?.classList.toggle('active-player', State.currentPlayer === 1);
    document.getElementById('p2-panel')?.classList.toggle('active-player', State.currentPlayer === 2);
}

function updateScoreUI() {
    const sx = document.getElementById('score-x');
    const so = document.getElementById('score-o');
    if (sx) sx.textContent = State.scoreX;
    if (so) so.textContent = State.scoreO;
}

/** Tên người chơi (lưu localStorage, tối đa 14 ký tự) */
function cleanName(v, fallback) {
    return String(v || '').trim().slice(0, 14) || fallback;
}
function getMyName() {
    const el = document.getElementById('input-name');
    const v = cleanName(el ? el.value : '', '');
    try { if (el) localStorage.setItem('caro_player_name', v); } catch (e) {}
    return v;
}
function getName2() {
    const el = document.getElementById('input-name2');
    const v = cleanName(el ? el.value : '', '');
    try { if (el) localStorage.setItem('caro_player_name2', v); } catch (e) {}
    return v;
}
/** Cập nhật tên theo chế độ offline trước khi vào ván */
function applyOfflineNames() {
    const me = getMyName();
    if (State.gameMode === 'vs_bot') {
        const myName = me || 'Bạn';
        const botName = window.caroAI ? `${window.caroAI.getInfo().name}` : 'Robot 🤖';
        if (State.playerSide === 2) {
            State.p1Name = botName;
            State.p2Name = myName;
        } else {
            State.p1Name = myName;
            State.p2Name = botName;
        }
    } else if (State.gameMode === 'local_1v1') {
        State.p1Name = me || 'Bạn 1';
        State.p2Name = getName2() || 'Bạn 2 👫';
    }
}

function updatePlayerNames() {
    ['p1-name', 'p2-name', 'final-p1-name', 'final-p2-name'].forEach((id, i) => {
        const el = document.getElementById(id);
        if (el) el.textContent = i % 2 === 0 ? State.p1Name : State.p2Name;
    });
}


/* ═══════════════════════════════════════════
   GỢI Ý & XEM LẠI VÁN (6G.3)
═══════════════════════════════════════════ */

function clearHint() {
    if (State.hintTimer) { clearTimeout(State.hintTimer); State.hintTimer = null; }
    document.querySelectorAll('.cell.hint-move').forEach(c => c.classList.remove('hint-move'));
}

function updateHintButton() {
    const btn = document.getElementById('btn-hint');
    if (!btn) return;
    btn.classList.toggle('hidden', State.gameMode !== 'vs_bot');
    const lbl = btn.querySelector('.ctrl-lbl') || btn.querySelector('span');
    if (lbl) lbl.textContent = 'Gợi ý (' + State.hintsLeft + ')';
    btn.disabled = State.hintsLeft <= 0;
}

/** Gợi ý một nước đi tốt cho người chơi; tối đa 3 lần/ván, dùng rồi thì ván không tính điểm Portal */
function onHint() {
    if (State.gameMode !== 'vs_bot' || State.isGameOver || State.isThinking || State.currentPlayer !== State.humanRole) return;
    if (State.hintsLeft <= 0) { showToast('Hết lượt gợi ý trong ván này.'); return; }
    if (typeof CaroAI === 'undefined') return;
    const move = new CaroAI('hard').getMove(State.board, State.humanRole);
    if (!move) return;
    State.hintsLeft--;
    State.usedHint = true;
    clearHint();
    const cell = document.querySelector('.cell[data-row="' + move.row + '"][data-col="' + move.col + '"]');
    if (cell) cell.classList.add('hint-move');
    State.hintTimer = setTimeout(clearHint, 3500);
    updateHintButton();
    showToast('💡 Ô nhấp nháy là gợi ý. Dùng gợi ý thì ván không tính điểm Portal.');
}

/* ═══════════════════════════════════════════
   XEM LẠI VÁN ĐẤU (INTERACTIVE REPLAY BAR)
═══════════════════════════════════════════ */
function stopReplayLoop() {
    if (State.replayTimer) { clearTimeout(State.replayTimer); State.replayTimer = null; }
    State.replay.playing = false;
    const playBtn = document.getElementById('btn-replay-play');
    if (playBtn) playBtn.textContent = '▶';
}

function renderReplayStep(stepIdx) {
    const moves = State.moveHistory;
    const total = moves.length;
    const clamped = Math.max(0, Math.min(total, stepIdx));
    State.replay.index = clamped;

    const hoshiSet = new Set(['3,3', '3,11', '7,7', '11,3', '11,11']);
    document.querySelectorAll('.cell').forEach(cell => {
        const r = +cell.dataset.row, c = +cell.dataset.col;
        cell.className = hoshiSet.has(`${r},${c}`) ? 'cell hoshi' : 'cell';
        cell.querySelector('.juice-dot')?.remove();
    });
    clearWinLineSVG();

    for (let i = 0; i < clamped; i++) {
        const mv = moves[i];
        const cell = document.querySelector(`.cell[data-row="${mv.row}"][data-col="${mv.col}"]`);
        if (cell) {
            cell.classList.add(mv.player === 1 ? 'stone-x' : 'stone-o');
            if (i === clamped - 1) {
                cell.classList.add('last-move');
                const dot = document.createElement('i');
                dot.className = 'juice-dot';
                cell.appendChild(dot);
            }
        }
    }

    if (clamped === total && State.lastWinCells) {
        highlightWinLine(State.lastWinCells);
    }

    const rangeEl = document.getElementById('replay-range');
    const lblEl = document.getElementById('replay-step-label');
    if (rangeEl) { rangeEl.max = String(total); rangeEl.value = String(clamped); }
    if (lblEl) lblEl.textContent = `${clamped} / ${total}`;
}

function scheduleReplayNext() {
    if (!State.replay.active || !State.replay.playing) return;
    if (State.replay.index >= State.moveHistory.length) {
        stopReplayLoop();
        return;
    }
    State.replayTimer = setTimeout(() => {
        State.replayTimer = null;
        if (!State.replay.active || !State.replay.playing) return;
        renderReplayStep(State.replay.index + 1);
        audioMgr.playPlace();
        scheduleReplayNext();
    }, 440);
}

function startReplay(winner) {
    const moves = State.moveHistory.slice();
    if (!moves.length) return;
    stopReplayLoop();
    State.replay.active = true;
    State.replay.winner = winner;
    State.replay.playing = true;

    const bar = document.getElementById('replay-bar');
    if (bar) bar.classList.remove('hidden');
    const playBtn = document.getElementById('btn-replay-play');
    if (playBtn) playBtn.textContent = '⏸';

    applySkinToBoard();
    renderReplayStep(0);
    scheduleReplayNext();
}

function closeReplay(reopenResult = false) {
    stopReplayLoop();
    const wasActive = State.replay.active;
    const winner = State.replay.winner;
    State.replay.active = false;
    document.getElementById('replay-bar')?.classList.add('hidden');
    if (wasActive && reopenResult && State.isGameOver) {
        renderBoard();
        if (State.lastWinCells) highlightWinLine(State.lastWinCells);
        showEndResult(winner);
    }
}

function onUndo() {
    if (State.isGameOver || State.moveHistory.length === 0 || State.isThinking || State.gameMode === 'online_p2p') return;
    if (State.gameMode === 'vs_bot' && State.currentPlayer !== State.humanRole) return;
    if (State.gameMode === 'vs_bot' && State.botRole === 1 && State.moveHistory.length < 2) return;

    State.usedUndo = true; // Đã hoàn tác -> ván này không được tính điểm
    const toUndo = (State.gameMode === 'vs_bot' && State.moveHistory.length >= 2) ? 2 : 1;

    for (let i = 0; i < toUndo && State.moveHistory.length > 0; i++) {
        const last = State.moveHistory.pop();
        State.board[last.row][last.col] = 0;
        State.currentPlayer = last.player;
    }

    clearWinLineSVG();
    renderBoard();
    updateMoveFeed();
    updateTurnUI();
    startTurnTimer();
    audioMgr.playUndo();
    showToast('↩️ Đã hoàn tác nước đi!');
}

/* ═══════════════════════════════════════════
   LỊCH SỬ NƯỚC ĐI, ĐỒNG HỒ LƯỢT & ZOOM/PAN
═══════════════════════════════════════════ */
function updateMoveFeed() {
    const listEl = document.getElementById('move-feed-list');
    const badgeEl = document.getElementById('move-count-badge');
    const total = State.moveHistory.length;
    if (badgeEl) badgeEl.textContent = `${total} nước`;
    if (!listEl) return;
    if (total === 0) {
        listEl.textContent = 'Chưa có nước đi nào';
        return;
    }
    listEl.innerHTML = '';
    const recent = State.moveHistory.slice(-10);
    const startIdx = total - recent.length + 1;
    recent.forEach((mv, idx) => {
        const pill = document.createElement('span');
        pill.className = 'move-pill';
        const colChar = String.fromCharCode(65 + mv.col);
        pill.textContent = `#${startIdx + idx} ${mv.player === 1 ? 'X' : 'O'}:${colChar}${mv.row + 1}`;
        listEl.appendChild(pill);
    });
}

function stopTurnTimer() {
    if (State.turnTimerId) {
        clearInterval(State.turnTimerId);
        State.turnTimerId = null;
    }
}

function updateTimerUI() {
    const wrap = document.getElementById('turn-timer-wrap');
    const textEl = document.getElementById('turn-timer-text');
    const barEl = document.getElementById('turn-timer-bar');
    if (!wrap || !textEl || !barEl) return;

    if (!State.turnDuration || State.gameMode === 'online_p2p') {
        wrap.classList.remove('warn', 'urgent');
        textEl.textContent = '∞';
        barEl.style.width = '100%';
        return;
    }

    const pct = Math.max(0, Math.min(100, (State.turnRemaining / State.turnDuration) * 100));
    textEl.textContent = `${State.turnRemaining}s`;
    barEl.style.width = `${pct}%`;
    wrap.classList.toggle('warn', State.turnRemaining <= 10 && State.turnRemaining > 5);
    wrap.classList.toggle('urgent', State.turnRemaining <= 5);
}

function onTurnTimeout() {
    stopTurnTimer();
    if (State.isGameOver || State.gameMode === 'online_p2p') return;
    if (State.gameMode === 'vs_bot' && State.currentPlayer === State.botRole) return;

    // Chọn một nước hợp lệ tự động để không làm đơ ván
    let mv = null;
    if (typeof CaroAI !== 'undefined') {
        mv = new CaroAI('easy').getMove(State.board, State.currentPlayer);
    }
    if (!mv) {
        for (let r = 0; r < 15 && !mv; r++) {
            for (let c = 0; c < 15 && !mv; c++) {
                if (State.board[r][c] === 0) mv = { row: r, col: c };
            }
        }
    }
    if (mv) {
        showToast('⏰ Hết giờ! Tự động đánh nước đi.', 1800);
        placeStone(mv.row, mv.col, State.currentPlayer, true);
    }
}

function startTurnTimer() {
    stopTurnTimer();
    if (!State.turnDuration || State.isGameOver || State.gameMode === 'online_p2p') {
        updateTimerUI();
        return;
    }
    State.turnRemaining = State.turnDuration;
    updateTimerUI();
    State.turnTimerId = setInterval(() => {
        if (State.isGameOver) { stopTurnTimer(); return; }
        State.turnRemaining--;
        updateTimerUI();
        if (State.turnRemaining <= 0) {
            onTurnTimeout();
        }
    }, 1000);
}

function applyZoomTransform() {
    const frame = document.getElementById('board-coord-frame');
    const lbl = document.getElementById('btn-zoom-reset');
    if (frame) {
        frame.style.transform = `translate(${State.panX}px, ${State.panY}px) scale(${State.zoom})`;
    }
    if (lbl) lbl.textContent = `${State.zoom}x`;
}

function resetZoom() {
    State.zoom = 1;
    State.panX = 0;
    State.panY = 0;
    applyZoomTransform();
}

function initZoomAndPan() {
    const steps = [1, 1.4, 1.8];
    document.getElementById('btn-zoom-in')?.addEventListener('click', () => {
        const idx = steps.indexOf(State.zoom);
        if (idx < steps.length - 1) { State.zoom = steps[idx + 1]; applyZoomTransform(); }
    });
    document.getElementById('btn-zoom-out')?.addEventListener('click', () => {
        const idx = steps.indexOf(State.zoom);
        if (idx > 0) {
            State.zoom = steps[idx - 1];
            if (State.zoom === 1) { State.panX = 0; State.panY = 0; }
            applyZoomTransform();
        }
    });
    document.getElementById('btn-zoom-reset')?.addEventListener('click', resetZoom);

    const viewport = document.getElementById('board-viewport');
    if (!viewport) return;
    let dragging = false, startX = 0, startY = 0, baseX = 0, baseY = 0, moved = false;

    viewport.addEventListener('pointerdown', (e) => {
        if (State.zoom <= 1) return;
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        baseX = State.panX;
        baseY = State.panY;
    });
    viewport.addEventListener('pointermove', (e) => {
        if (!dragging || State.zoom <= 1) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
        if (!moved) return;
        const maxPan = (viewport.clientWidth * (State.zoom - 1)) / 2;
        State.panX = Math.max(-maxPan, Math.min(maxPan, baseX + dx));
        State.panY = Math.max(-maxPan, Math.min(maxPan, baseY + dy));
        applyZoomTransform();
    });
    const endDrag = () => {
        if (dragging && moved) State.lastDragTime = Date.now();
        dragging = false;
    };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
}

/* ═══════════════════════════════════════════
   REACTION NHANH ONLINE P2P
═══════════════════════════════════════════ */
const ALLOWED_REACTIONS = ['👍', '👏', '😄', '😮', '🔥'];

function showReactionBubble(emoji, senderName) {
    const wrap = document.getElementById('reaction-float');
    if (!wrap || !ALLOWED_REACTIONS.includes(emoji)) return;
    const el = document.createElement('div');
    el.className = 'react-bubble';
    el.textContent = senderName ? `${senderName}: ${emoji}` : emoji;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 1550);
}

function sendReaction(emoji) {
    if (State.gameMode !== 'online_p2p' || !State.online.isConnected) return;
    if (!ALLOWED_REACTIONS.includes(emoji)) return;
    const now = Date.now();
    if (now - State.lastReactAt < 1200) return;
    State.lastReactAt = now;
    if (safeSend({ type: 'reaction', emoji })) {
        showReactionBubble(emoji, 'Bạn');
        audioMgr.playPlace();
    }
}

/* ═══════════════════════════════════════════
   HỆ THỐNG ĐẤU ONLINE P2P (PEERJS)
═══════════════════════════════════════════ */

/** Khởi tạo đối tượng PeerJS khi cần kết nối */
function initPeerConnection(onReady) {
    if (State.online.peer && !State.online.peer.destroyed) {
        if (onReady) onReady();
        return;
    }

    if (typeof MiniNet === 'undefined' || !MiniNet.isAvailable()) {
        showToast('⚠️ Đang tải thư viện P2P, thử lại sau 2 giây...');
        return;
    }

    showToast('🌐 Đang kết nối máy chủ ghép phòng...', 2000);

    // Tiền tố cố định để phân biệt phòng game Caro
    const peerPrefix = 'caro-vui-';
    // Mã phòng 8 chữ số (an toàn hơn 6 số)
    let rnd = Math.floor(Math.random() * 90000000);
    try {
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        rnd = arr[0] % 90000000;
    } catch (e) {}
    const randomId = peerPrefix + (10000000 + rnd);

    // U.3.3: lớp truyền tin chung (mặc định qua Supabase Realtime, lỗi thì lùi về PeerJS; tắt bằng cờ rooms_via_server)
    State.online.peer = MiniNet.createPeer(randomId, {
        flag: 'rooms_via_server', flagDefault: true,
        peerjs: {
            debug: 1,
            config: {
                iceServers: [
                    { urls: 'stun:stun.l.google.com:19302' },
                    { urls: 'stun:stun1.l.google.com:19302' },
                    { urls: 'stun:stun2.l.google.com:19302' },
                    { urls: 'stun:global.stun.twilio.com:3478' },
                    ...CARO_TURN_SERVERS
                ]
            }
        }
    });

    State.online.peer.on('open', (id) => {
        console.log('[P2P] Peer ID đã sẵn sàng:', id);
        if (onReady) onReady();
    });

    // Lắng nghe khi có người chơi khác kết nối vào phòng mình tạo
    State.online.peer.on('connection', (conn) => {
        // Chỉ nhận 1 đối thủ: nếu đã có kết nối thì đóng người thứ 3, không đụng tới ván đang chơi
        if (State.online.conn) {
            try { conn.close(); } catch (e) {}
            return;
        }
        console.log('[P2P] Có đối thủ kết nối vào!');
        State.online.conn = conn;
        State.online.isHost = true;
        State.online.myRole = 1; // Host là X
        State.online.isConnected = false; // Chưa connected thực sự, chờ conn.open
        State.gameMode = 'online_p2p';

        // Gắn listener data/close/error ngay lập tức để không bỏ lỡ gói tin đến sớm
        setupDataConnection(conn);

        let hostStarted = false;
        const onHostOpen = () => {
            if (hostStarted) return;
            hostStarted = true;
            console.log('[P2P] Host: DataChannel đã mở thực sự!');
            State.online.isConnected = true;

            audioMgr.playConnect();
            showToast('🎉 Đối thủ đã vào phòng! Trận đấu bắt đầu!', 2500);

            State.p1Name = getMyName() || 'Chủ Phòng';
            State.p2Name = State.online.oppName || 'Bạn Online';
            startGame();

            try {
                conn.send({ type: 'hello', name: State.p1Name });
                conn.send({ type: 'skin_sync', skin: State.selectedSkin });
            } catch (e) {}
        };

        if (conn.open) {
            onHostOpen();
        } else {
            conn.on('open', onHostOpen);
        }
    });

    State.online.peer.on('error', (err) => {
        console.error('[P2P] Lỗi Peer:', err);
        if (err.type === 'unavailable-id') {
            State.online.peer = null;
            setTimeout(() => initPeerConnection(onReady), 500);
            return;
        }
        if (err.type === 'peer-unavailable') {
            State.online.conn = null;
            State.online.isConnected = false;
            showToast('⚠️ Không tìm thấy phòng này, hãy kiểm tra lại mã!');
            return;
        }
        showToast(`⚠️ Lỗi kết nối P2P: ${err.type || 'Thử lại'}`);
    });
}

/** Thiết lập kênh truyền dữ liệu (data/close/error listeners) */
function setupDataConnection(connArg) {
    const conn = connArg || State.online.conn;
    if (!conn || conn._setupDone) return;
    conn._setupDone = true;

    State.online.lastRecv = Date.now();
    startHeartbeat(conn);

    conn.on('data', (data) => {
        // Chỉ xử lý dữ liệu của kết nối hiện tại, trong chế độ online, và đúng kiểu object
        if (State.gameMode !== 'online_p2p' || conn !== State.online.conn) return;
        if (!data || typeof data !== 'object') return;
        State.online.lastRecv = Date.now();

        if (data.type === 'ping') {
            return;
        } else if (data.type === 'away') {
            State.online.peerAway = data.away === true;
            showToast(State.online.peerAway ? '\u23f8\ufe0f đ\u1ed1i th\u1ee7 t\u1ea1m v\u1eafng (đang chuy\u1ec3n tab)...' : '\u25b6\ufe0f đ\u1ed1i th\u1ee7 đ\u00e3 quay l\u1ea1i!');
            return;
        } else if (data.type === 'move') {
            // Kiểm tra chặt nước đi của đối thủ; KHÔNG tin data.player (suy ra từ vai của mình)
            if (!State.online.isConnected || State.isGameOver) return;
            const oppRole = 3 - State.online.myRole;
            if (State.currentPlayer !== oppRole) return;
            const r = data.row, c = data.col;
            if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r > 14 || c < 0 || c > 14) return;
            if (State.board[r][c] !== 0) return;
            if (!State.online.isHost && typeof data.skin === 'string' && Object.hasOwn(SKINS, data.skin) && State.selectedSkin !== data.skin) {
                State.selectedSkin = data.skin;
                applySkinToBoard();
            }
            placeStone(r, c, oppRole, false);
        } else if (data.type === 'hello') {
            const nm = cleanName(data.name, '');
            if (nm) {
                State.online.oppName = nm;
                if (State.online.isHost) State.p2Name = nm; else State.p1Name = nm;
                updatePlayerNames();
                updateTurnUI();
            }
        } else if (data.type === 'skin_sync') {
            // Đồng bộ skin từ Host: Guest áp dụng cùng skin để 2 bên nhìn giống nhau
            if (!State.online.isHost && typeof data.skin === 'string' && Object.hasOwn(SKINS, data.skin)) {
                State.selectedSkin = data.skin;
                applySkinToBoard();
            }
        } else if (data.type === 'request_skin') {
            // Guest yêu cầu skin → Host gửi lại skin hiện tại
            if (State.online.isHost) safeSend({ type: 'skin_sync', skin: State.selectedSkin });
        } else if (data.type === 'rematch_req') {
            onRematchRequest();
        } else if (data.type === 'rematch_ack') {
            // Chỉ hợp lệ khi mình đã gửi lời mời
            if (State.online.rematchSent) doRematch();
        } else if (data.type === 'rematch_decline') {
            if (State.online.rematchSent) {
                State.online.rematchSent = false;
                showToast('🙅 Đối thủ chưa muốn chơi ván mới.');
            }
        } else if (data.type === 'reaction') {
            if (typeof data.emoji === 'string' && ALLOWED_REACTIONS.includes(data.emoji)) {
                showReactionBubble(data.emoji, State.online.oppName || 'Đối thủ');
            }
        } else if (data.type === 'leave') {
            onOpponentLeave(conn);
        }
    });

    conn.on('close', () => {
        if (conn !== State.online.conn) return;
        onOpponentLeave(conn);
    });

    conn.on('error', (err) => {
        console.error('[P2P] Lỗi DataConnection:', err);
        if (conn !== State.online.conn) return;
        showToast('⚠️ Mất kết nối với đối thủ!');
    });
}

/** Gửi gói tin an toàn; trả về true nếu gửi được */
function safeSend(obj) {
    try {
        if (!State.online.conn) return false;
        State.online.conn.send(obj);
        return true;
    } catch (e) { return false; }
}

/** Ping 5s/lần; quá 15s không nhận gì thì coi là đối thủ mất kết nối */
function startHeartbeat(conn) {
    stopHeartbeat();
    State.online.pingTimer = setInterval(() => {
        if (conn !== State.online.conn) { stopHeartbeat(); return; }
        if (!State.online.isConnected) { State.online.lastRecv = Date.now(); return; } // Chưa vào phòng xong: đã có timeout riêng khi join
        if (Date.now() - State.online.lastRecv > 15000) {
            onOpponentLeave(conn, true);
            return;
        }
        safeSend({ type: 'ping' });
    }, 5000);
}
function stopHeartbeat() {
    if (State.online.pingTimer) { clearInterval(State.online.pingTimer); State.online.pingTimer = null; }
}

/* ── Ván mới Online: cần cả hai bên đồng ý ── */
function hideRematchPrompt() {
    document.getElementById('rematch-prompt')?.remove();
}
function requestRematch() {
    if (!State.online.isConnected || !State.online.conn) { showToast('⚠️ Chưa kết nối với đối thủ!'); return; }
    if (!safeSend({ type: 'rematch_req' })) { showToast('⚠️ Gửi lời mời thất bại!'); return; }
    State.online.rematchSent = true;
    showToast('📨 Đã gửi lời mời ván mới, đang chờ đối thủ đồng ý...', 3000);
}
function onRematchRequest() {
    // Hai bên cùng bấm một lúc -> coi như đồng ý
    if (State.online.rematchSent) {
        safeSend({ type: 'rematch_ack' });
        doRematch();
        return;
    }
    hideRematchPrompt();
    const box = document.createElement('div');
    box.id = 'rematch-prompt';
    box.style.cssText = 'position:fixed;left:50%;top:max(16px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9999;background:#fff;color:#333;padding:12px 16px;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.35);font-weight:700;text-align:center;max-width:92vw';
    const msg = document.createElement('div');
    msg.textContent = '🔄 Đối thủ muốn chơi ván mới. Đồng ý không?';
    msg.style.marginBottom = '8px';
    const yes = document.createElement('button');
    yes.textContent = '✅ Đồng ý';
    const no = document.createElement('button');
    no.textContent = '❌ Từ chối';
    [yes, no].forEach(b => { b.style.cssText = 'margin:0 6px;padding:8px 14px;min-height:44px;border:0;border-radius:10px;font-weight:700;cursor:pointer'; });
    yes.addEventListener('click', () => {
        if (safeSend({ type: 'rematch_ack' })) doRematch(); else hideRematchPrompt();
    });
    no.addEventListener('click', () => { safeSend({ type: 'rematch_decline' }); hideRematchPrompt(); });
    box.append(msg, yes, no);
    document.body.appendChild(box);
}
function doRematch() {
    State.online.rematchSent = false;
    hideRematchPrompt();
    resetBoard();
    showScreen('screen-game');
    audioMgr.playPlace();
    showToast('🔄 Ván mới bắt đầu!');
}

/** Xử lý khi đối thủ rời phòng */
function onOpponentLeave(fromConn, timedOut = false) {
    if (!State.online.isConnected && !State.online.conn) return;
    if (fromConn && fromConn !== State.online.conn) return;

    const oldConn = State.online.conn;
    stopHeartbeat();
    hideRematchPrompt();
    State.online.rematchSent = false;
    State.online.isConnected = false;
    State.online.conn = null;
    if (timedOut) { try { oldConn && oldConn.close(); } catch (e) {} }

    // Thắng do đối thủ bỏ cuộc/mất kết nối: KHÔNG gửi điểm lên Portal
    State.roundSent = true;
    State.isGameOver = true;
    cancelPendingTimers();

    showToast(timedOut ? '❌ Đối thủ mất kết nối! Ván đấu kết thúc.' : '❌ Đối thủ đã rời phòng! Ván đấu kết thúc.', 3500);
    updateResumeButtonUI();

    // Nếu đang ở màn hình bàn cờ hoặc gameover, tự động đưa về menu sau 1.5 giây
    const gameScreen = document.getElementById('screen-game');
    const gameOverScreen = document.getElementById('screen-gameover');
    const isPlaying = (gameScreen && !gameScreen.classList.contains('hidden')) ||
                      (gameOverScreen && !gameOverScreen.classList.contains('hidden'));
    if (isPlaying) {
        setTimeout(() => {
            showScreen('screen-menu');
        }, 1500);
    }
}

/** Cập nhật nút Tiếp Tục Ván Đấu trên Menu */
function updateResumeButtonUI() {
    const resumeBtn = document.getElementById('btn-resume-game');
    if (!resumeBtn) return;
    if (State.gameMode === 'online_p2p' && State.online.isConnected && State.online.conn) {
        resumeBtn.classList.remove('hidden');
    } else {
        resumeBtn.classList.add('hidden');
    }
}

/** Tạo phòng P2P mới. isPrivate: phòng mời riêng (?host=1) thì không hiện ở "Phòng đang chờ". */
function createOnlineRoom(isPrivate) {
    State.gameMode = 'online_p2p';
    State.online.oppName = '';
    State.online.conn = null;
    State.online.isConnected = false;

    initPeerConnection(() => {
        const fullId = State.online.peer.id;
        // Lấy các số cuối làm mã phòng ngắn gọn cho người chơi
        const shortCode = fullId.replace('caro-vui-', '').toUpperCase();
        State.online.roomCode = shortCode;

        const display = document.getElementById('room-display');
        const codeEl  = document.getElementById('room-code');
        if (display) display.classList.remove('hidden');
        if (codeEl) {
            codeEl.textContent = shortCode;
            codeEl.title = 'Bấm để sao chép mã phòng';
            codeEl.style.cursor = 'pointer';
        }

        // Phòng công khai: đăng lên "Phòng đang chờ" (tự gỡ khi có người vào / hủy phòng)
        if (isPrivate !== true && State.online.peer.advertise) {
            State.online.peer.advertise({ game: 'caro1v1', code: shortCode, name: getMyName() || (window.PlayerName ? PlayerName.get() : '') });
        }

        audioMgr.playConnect();
        showToast(`📋 Đã tạo phòng: ${shortCode}`);
    });
}

/** Vào phòng P2P đã có mã */
function joinOnlineRoom(code) {
    code = String(code || '').trim();
    // Mã phòng là chuỗi số (6–9 chữ số, hỗ trợ cả mã 8 số mới và 9 số cũ)
    if (!/^\d{6,9}$/.test(code)) {
        showToast('⚠️ Vui lòng nhập mã phòng hợp lệ (6–9 chữ số)!');
        return;
    }

    State.gameMode = 'online_p2p';
    State.online.oppName = '';
    // Đi vào phòng người khác: gỡ phòng mình (nếu có) khỏi danh sách
    if (State.online.peer && State.online.peer.unadvertise) State.online.peer.unadvertise();

    initPeerConnection(() => {
        const targetId = `caro-vui-${code.toLowerCase().trim()}`;
        showToast(`🔄 Đang kết nối tới phòng ${code}...`, 3000);

        // Đang có kết nối khác thì đóng trước khi vào phòng mới
        if (State.online.conn) { try { State.online.conn.close(); } catch (e) {} }
        stopHeartbeat();
        const conn = State.online.peer.connect(targetId, { reliable: true });
        State.online.conn = conn;
        State.online.isHost = false;
        State.online.myRole = 2; // Khách vào là O
        State.online.isConnected = false;

        // Gắn listener ngay lập tức để không bỏ lỡ skin_sync nếu Host gửi sớm
        setupDataConnection(conn);

        let guestStarted = false;
        const onGuestOpen = () => {
            if (guestStarted) return;
            guestStarted = true;
            State.online.isConnected = true;
            audioMgr.playConnect();
            showToast('🎉 Kết nối phòng thành công!', 2000);

            State.p1Name = State.online.oppName || 'Chủ Phòng';
            State.p2Name = getMyName() || 'Bạn Online';
            const skinBeforeStart = State.selectedSkin;
            startGame();

            // Nếu đã nhận được skin_sync từ Host trước/trong lúc mở, giữ nguyên; đồng thời gửi request_skin dự phòng
            if (State.selectedSkin !== skinBeforeStart) {
                applySkinToBoard();
            }
            try {
                conn.send({ type: 'hello', name: State.p2Name });
                conn.send({ type: 'request_skin' });
            } catch (e) {}
            setTimeout(() => {
                if (State.online.isConnected && State.online.conn === conn) {
                    try {
                        conn.send({ type: 'request_skin' });
                    } catch (e) {}
                }
            }, 300);
        };

        if (conn.open) {
            onGuestOpen();
        } else {
            conn.on('open', onGuestOpen);
            // Timeout 15s nếu không vào được phòng
            setTimeout(() => {
                if (!guestStarted && State.online.conn === conn) {
                    try { conn.close(); } catch (e) {}
                    State.online.conn = null;
                    State.online.isConnected = false;
                    stopHeartbeat();
                    showToast('⚠️ Không kết nối được phòng (quá 15 giây). Kiểm tra mã hoặc mạng!', 3500);
                }
            }, 15000);
        }
    });
}

/* ═══════════════════════════════════════════
   HỆ THỐNG SKIN QUÂN CỜ
═══════════════════════════════════════════ */

function initSkinSelector() {
    updateSkinLocksUI();

    document.querySelectorAll('.skin-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const skinId = chip.dataset.skin;
            const isUnlocked = window.adsMgr ? window.adsMgr.isSkinUnlocked(skinId) : true;

            if (!isUnlocked) {
                // Nhắc người dùng xem video ngắn để mở khóa
                const skin = SKINS[skinId];
                if (confirm(`Bộ quân cờ "${skin.name}" đang bị khóa. Bạn có muốn xem video ngắn để mở khóa vĩnh viễn không?`)) {
                    if (window.adsMgr) {
                        window.adsMgr.showRewarded(skinId, () => {
                            audioMgr.playWin();
                            showToast(`🎉 Chúc mừng bạn đã mở khóa Skin ${skin.name}!`);
                            selectSkin(skinId);
                            updateSkinLocksUI();
                        });
                    }
                }
                return;
            }

            selectSkin(skinId);
        });
    });
}

function selectSkin(skinId) {
    if (!Object.hasOwn(SKINS, skinId)) return;
    State.selectedSkin = skinId;
    try { localStorage.setItem('caro_selected_skin', skinId); } catch (e) {}

    document.querySelectorAll('.skin-chip').forEach(c => {
        c.classList.toggle('active', c.dataset.skin === skinId);
    });

    audioMgr.playPlace();
    applySkinToBoard();
}

function updateSkinLocksUI() {
    document.querySelectorAll('.skin-chip').forEach(chip => {
        const skinId = chip.dataset.skin;
        const isUnlocked = window.adsMgr ? window.adsMgr.isSkinUnlocked(skinId) : true;
        const lockBadge = chip.querySelector('.skin-lock-badge');

        if (lockBadge) {
            lockBadge.classList.toggle('hidden', isUnlocked);
        }
        chip.classList.toggle('active', skinId === State.selectedSkin);
    });
}

/* ═══════════════════════════════════════════
   EVENT LISTENERS
═══════════════════════════════════════════ */

// ── Các hàm tiện ích chia sẻ link & P2P ──
function copyToClipboard(text, onSuccess, onError) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
            .then(() => { if (onSuccess) onSuccess(); })
            .catch(() => { fallbackCopy(text, onSuccess, onError); });
    } else {
        fallbackCopy(text, onSuccess, onError);
    }
}

function fallbackCopy(text, onSuccess, onError) {
    try {
        const textArea = document.createElement("textarea");
        textArea.value = text;
        textArea.style.position = "fixed";
        textArea.style.left = "-999999px";
        textArea.style.top = "-999999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        const successful = document.execCommand('copy');
        document.body.removeChild(textArea);
        if (successful) {
            if (onSuccess) onSuccess();
        } else {
            if (onError) onError();
        }
    } catch (err) {
        if (onError) onError();
    }
}

function getShareUrl(code) {
    try {
        if (window.parent && window.parent !== window && window.parent.location) {
            const pLoc = window.parent.location;
            if (pLoc.origin && pLoc.origin !== 'null' && !pLoc.origin.startsWith('file:')) {
                const pathname = pLoc.pathname || '';
                if (pathname.includes('/p/')) {
                    return `${pLoc.origin}${pathname}?room=${code}`;
                }
                return `${pLoc.origin}${pathname}?game=caro1v1&room=${code}#caro1v1`;
            }
        }
    } catch (e) {}

    try {
        if (window.location.origin && window.location.origin !== 'null' && !window.location.origin.startsWith('file:') && window.location.pathname !== 'srcdoc') {
            const pathname = window.location.pathname || '';
            if (pathname.includes('caro')) {
                return `${window.location.origin}${pathname}?room=${code}`;
            }
            return `${window.location.origin}${pathname}?game=caro1v1&room=${code}#caro1v1`;
        }
    } catch (e) {}

    return `${window.location.href.split(/[?#]/)[0]}?room=${code}`;
}

function getRoomFromUrl() {
    try {
        const localParams = new URLSearchParams(window.location.search);
        const r = localParams.get('room');
        if (r) return r.trim();
    } catch (e) {}

    try {
        if (window.parent && window.parent !== window && window.parent.location) {
            const parentParams = new URLSearchParams(window.parent.location.search);
            const r = parentParams.get('room');
            if (r) return r.trim();

            const hash = window.parent.location.hash || '';
            const match = hash.match(/room=([a-zA-Z0-9]+)/i);
            if (match) return match[1];
        }
    } catch (e) {}

    try {
        const hash = window.location.hash || '';
        const match = hash.match(/room=([a-zA-Z0-9]+)/i);
        if (match) return match[1];
    } catch (e) {}

    return null;
}

function initMenuListeners() {
    const syncModeUI = (mode) => {
        State.gameMode = mode;
        document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('selected', c.dataset.mode === mode));

        const diffSection = document.getElementById('difficulty-section');
        const sideSection = document.getElementById('side-section');
        const ruleSection = document.getElementById('rule-section');
        const onlinePanel = document.getElementById('online-panel');
        const startBtn    = document.getElementById('btn-start-game');
        const name2Wrap   = document.getElementById('name2-wrap');

        diffSection?.classList.toggle('hidden', mode !== 'vs_bot');
        sideSection?.classList.toggle('hidden', mode !== 'vs_bot');
        ruleSection?.classList.toggle('hidden', mode === 'online_p2p');
        onlinePanel?.classList.toggle('hidden', mode !== 'online_p2p');
        startBtn?.classList.toggle('hidden', mode === 'online_p2p');
        name2Wrap?.classList.toggle('hidden', mode !== 'local_1v1');

        if (mode === 'vs_bot') {
            State.p2Name = window.caroAI ? `${window.caroAI.getInfo().name}` : 'Robot 🤖';
        } else if (mode === 'local_1v1') {
            State.p2Name = 'Bạn 2 👫';
        } else if (mode === 'online_p2p') {
            State.p2Name = 'Bạn Online 🌐';
        }
    };

    // 1. Chọn chế độ chơi (mặc định vs_bot)
    document.querySelectorAll('.mode-card').forEach(card => {
        card.addEventListener('click', () => {
            syncModeUI(card.dataset.mode);
            audioMgr.resume();
            audioMgr.playPlace();
        });
    });
    syncModeUI(State.gameMode);

    // 2. Luật thắng & Thời gian/lượt
    const ruleSelect = document.getElementById('rule-select');
    if (ruleSelect) {
        ruleSelect.value = State.rule;
        ruleSelect.addEventListener('change', () => {
            if (['free', 'exact', 'blocked'].includes(ruleSelect.value)) {
                State.rule = ruleSelect.value;
                try { localStorage.setItem('caro_rule', State.rule); } catch (e) {}
            }
        });
    }

    const timerSelect = document.getElementById('timer-select');
    if (timerSelect) {
        timerSelect.value = String(State.turnDuration);
        timerSelect.addEventListener('change', () => {
            const v = Number(timerSelect.value);
            if ([0, 15, 30].includes(v)) {
                State.turnDuration = v;
                try { localStorage.setItem('caro_turn_timer', String(v)); } catch (e) {}
            }
        });
    }

    // Chọn phe đi trước (X) / đi sau (O)
    const sideBtns = document.querySelectorAll('#side-selector .seg-btn');
    sideBtns.forEach(btn => {
        btn.classList.toggle('active', Number(btn.dataset.side) === State.playerSide);
        btn.addEventListener('click', () => {
            State.playerSide = Number(btn.dataset.side) === 2 ? 2 : 1;
            try { localStorage.setItem('caro_player_side', String(State.playerSide)); } catch (e) {}
            sideBtns.forEach(b => b.classList.toggle('active', Number(b.dataset.side) === State.playerSide));
            audioMgr.resume();
            audioMgr.playPlace();
        });
    });

    document.querySelectorAll('.diff-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            applyDifficultySetting(btn.dataset.diff);
            audioMgr.resume();
            audioMgr.playPlace();
        });
    });

    // Nút Chơi tiếp: ván Bot gần nhất (độ khó đã lưu)
    const continueBtn = document.getElementById('btn-continue-saved');
    try {
        const saved = JSON.parse(localStorage.getItem('caro_last_match'));
        if (continueBtn && saved && saved.mode === 'vs_bot' && ['auto', 'easy', 'medium', 'hard'].includes(saved.diff)) {
            const savedRule = ['free', 'exact', 'blocked'].includes(saved.rule) ? saved.rule : 'free';
            const diffName = { auto: 'Tự động', easy: 'Dễ', medium: 'Vừa', hard: 'Khó' }[saved.diff];
            continueBtn.textContent = `\u25B6 Ch\u01A1i ti\u1EBFp: \u0110\u1EA5u Bot \u00B7 ${diffName} \u00B7 ${ruleName(savedRule)}`;
            continueBtn.hidden = false;
            continueBtn.addEventListener('click', () => {
                State.gameMode = 'vs_bot';
                State.rule = savedRule;
                if (ruleSelect) ruleSelect.value = savedRule;
                document.querySelectorAll('.mode-card').forEach(c => c.classList.toggle('selected', c.dataset.mode === 'vs_bot'));
                document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b.dataset.diff === saved.diff));
                applyDifficultySetting(saved.diff);
                audioMgr.resume();
                audioMgr.playPlace();
                applyOfflineNames();
                startGame();
            });
        }
    } catch (e) {}

    // 3. Nút Bắt đầu chơi Offline
    document.getElementById('btn-start-game')?.addEventListener('click', () => { applyOfflineNames(); startGame(); });

    // Khôi phục tên đã lưu
    try {
        const n1 = document.getElementById('input-name');
        const n2 = document.getElementById('input-name2');
        if (n1) n1.value = localStorage.getItem('caro_player_name') || '';
        if (n2) n2.value = localStorage.getItem('caro_player_name2') || '';
    } catch (e) {}

    // Nút Tiếp tục ván đấu Online đang chơi dở
    document.getElementById('btn-resume-game')?.addEventListener('click', () => {
        audioMgr.playPlace();
        showScreen('screen-game');
        showToast('🎮 Đã quay lại bàn cờ cùng đối thủ!');
    });

    // 4. Online tabs
    document.querySelectorAll('.online-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.online-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            document.querySelectorAll('.online-tab-content').forEach(c => {
                c.classList.remove('active');
                c.classList.add('hidden');
            });
            const target = document.getElementById(`tab-${tab.dataset.tab}`);
            if (target) {
                target.classList.remove('hidden');
                target.classList.add('active');
            }
            audioMgr.playPlace();
        });
    });

    // 5. Nút Tạo phòng Online
    document.getElementById('btn-create-room')?.addEventListener('click', createOnlineRoom);

    // Chạm vào mã phòng để sao chép mã
    document.getElementById('room-code')?.addEventListener('click', () => {
        const code = State.online.roomCode;
        if (!code) return;
        copyToClipboard(code, () => {
            showToast(`✅ Đã sao chép mã phòng: ${code}`);
        });
    });

    // 6. Nút Sao chép link mời
    document.getElementById('btn-copy-link')?.addEventListener('click', () => {
        const code = State.online.roomCode;
        if (!code) return;
        const shareUrl = getShareUrl(code);
        copyToClipboard(shareUrl, () => {
            showToast(`✅ Đã sao chép link mời bạn bè! (Mã: ${code})`);
        }, () => {
            showToast(`Mã phòng của bạn: ${code}`);
        });
    });

    // 6b. Danh sách "Phòng đang chờ": bấm Vào = điền mã + vào phòng
    if (window.RoomLobby) {
        RoomLobby.mount(document.getElementById('room-lobby'), {
            game: 'caro1v1',
            valid: (c) => /^\d{6,9}$/.test(c),
            exclude: () => State.online.roomCode,
            onJoin: (code) => {
                const inp = document.getElementById('room-input');
                if (inp) inp.value = code;
                joinOnlineRoom(code);
            }
        });
    }

    // 7. Nút Vào phòng Online
    const joinBtn = document.getElementById('btn-join-room');
    const joinInput = document.getElementById('room-input');
    joinBtn?.addEventListener('click', () => {
        const input = joinInput?.value.trim();
        joinOnlineRoom(input);
    });
    joinInput?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const input = joinInput?.value.trim();
            joinOnlineRoom(input);
        }
    });

    // 8. Tự động nhận diện URL param ?room=CODE
    document.addEventListener('visibilitychange', () => {
        if (State.gameMode === 'online_p2p' && State.online.isConnected) safeSend({ type: 'away', away: document.hidden });
    });

    const roomParam = getRoomFromUrl();
    if (roomParam) {
        State.gameMode = 'online_p2p';
        const onlineCard = document.querySelector('.mode-card[data-mode="online_p2p"]');
        if (onlineCard) {
            document.querySelectorAll('.mode-card').forEach(c => c.classList.remove('selected'));
            onlineCard.classList.add('selected');
        }

        const diffSection = document.getElementById('difficulty-section');
        const sideSection = document.getElementById('side-section');
        const ruleSection = document.getElementById('rule-section');
        const onlinePanel = document.getElementById('online-panel');
        const startBtn    = document.getElementById('btn-start-game');
        const name2Wrap   = document.getElementById('name2-wrap');
        if (diffSection) diffSection.classList.add('hidden');
        if (sideSection) sideSection.classList.add('hidden');
        if (ruleSection) ruleSection.classList.add('hidden');
        if (name2Wrap) name2Wrap.classList.add('hidden');
        if (startBtn) startBtn.classList.add('hidden');
        if (onlinePanel) onlinePanel.classList.remove('hidden');

        const joinTab = document.querySelector('.online-tab[data-tab="join"]');
        if (joinTab) {
            document.querySelectorAll('.online-tab').forEach(t => t.classList.remove('active'));
            joinTab.classList.add('active');
            document.querySelectorAll('.online-tab-content').forEach(c => {
                c.classList.remove('active');
                c.classList.add('hidden');
            });
            const tabJoin = document.getElementById('tab-join');
            if (tabJoin) {
                tabJoin.classList.remove('hidden');
                tabJoin.classList.add('active');
            }
        }

        const input = document.getElementById('room-input');
        if (input) input.value = roomParam.toUpperCase();

        // Không tự vào phòng: để khách nhập tên rồi tự bấm "Vào Phòng"
        showToast(`🔑 Đã nhận mã phòng ${roomParam.toUpperCase()} – hãy nhập tên rồi bấm Vào Phòng!`, 4000);
        document.getElementById('input-name')?.focus();
    } else if (window.MiniNet && MiniNet.takeHostIntent()) {
        // U.6.5 "Mời bạn" từ Portal (?host=1): mở sẵn phòng riêng, người chơi gửi link mời có sẵn
        syncModeUI('online_p2p');
        createOnlineRoom(true);
    }
}

function handleMenuClick() {
    if (State.gameMode === 'online_p2p' && State.online.isConnected && State.online.conn) {
        const confirmLeave = confirm('Bạn đang trong phòng đấu Online cùng bạn bè.\n\nBạn có chắc muốn rời phòng và kết thúc ván đấu không?');
        if (!confirmLeave) {
            return; // Ở lại ván đấu
        }

        // Người chơi xác nhận rời phòng
        try {
            State.online.conn.send({ type: 'leave' });
        } catch (e) {}

        setTimeout(() => {
            try {
                if (State.online.conn) State.online.conn.close();
            } catch (e) {}
            State.online.isConnected = false;
            State.online.conn = null;
            updateResumeButtonUI();
        }, 100);

        showToast('🚪 Bạn đã rời phòng đấu Online.');
    }

    audioMgr.playPlace();
    cancelPendingTimers();
    showScreen('screen-menu');
    updateResumeButtonUI();
}

function initGameListeners() {
    document.getElementById('btn-undo')?.addEventListener('click', onUndo);
    document.getElementById('btn-hint')?.addEventListener('click', onHint);
    const toggle = document.getElementById('btn-touch-confirm');
    if (toggle) {
        const sync = () => {
            toggle.setAttribute('aria-pressed', String(State.touchConfirm));
            const lbl = toggle.querySelector('.ctrl-lbl');
            if (lbl) lbl.textContent = State.touchConfirm ? '2-Chạm: Bật' : '2-Chạm: Tắt';
        };
        sync();
        toggle.addEventListener('click', () => {
            State.touchConfirm = !State.touchConfirm;
            try { localStorage.setItem('caro_touch_confirm', String(State.touchConfirm)); } catch (e) {}
            clearMovePreview();
            sync();
            showToast(State.touchConfirm ? 'Đã bật chạm 2 lần để đặt quân.' : 'Đã tắt chạm 2 lần.');
        });
    }

    const triggerNewGame = () => {
        audioMgr.playPlace();
        if (State.gameMode === 'online_p2p') {
            requestRematch();
            return;
        }
        resetBoard();
        showToast('🔄 Ván mới bắt đầu!');
    };
    document.getElementById('btn-new-game')?.addEventListener('click', triggerNewGame);
    document.getElementById('btn-menu')?.addEventListener('click', handleMenuClick);

    // Popover Menu trên Mobile
    const moreBtn = document.getElementById('btn-more-menu');
    const popover = document.getElementById('mobile-popover');
    const closePop = () => {
        popover?.classList.add('hidden');
        moreBtn?.setAttribute('aria-expanded', 'false');
    };
    moreBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = popover?.classList.toggle('hidden') === false;
        moreBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', (e) => {
        if (popover && !popover.classList.contains('hidden') && !popover.contains(e.target) && e.target !== moreBtn) {
            closePop();
        }
    });
    document.getElementById('pop-new-game')?.addEventListener('click', () => { closePop(); triggerNewGame(); });
    document.getElementById('pop-menu')?.addEventListener('click', () => { closePop(); handleMenuClick(); });
    document.getElementById('pop-portal')?.addEventListener('click', () => { closePop(); document.getElementById('btn-portal-back')?.click(); });
    document.getElementById('pop-help')?.addEventListener('click', () => { closePop(); window.HowToPlay?.open?.(); });
    document.getElementById('pop-sound')?.addEventListener('click', () => {
        document.getElementById('btn-sound')?.click();
        closePop();
    });

    // Side Rail Header buttons (Desktop / Landscape)
    document.getElementById('btn-rail-portal')?.addEventListener('click', () => document.getElementById('btn-portal-back')?.click());
    document.getElementById('btn-rail-help')?.addEventListener('click', () => window.HowToPlay?.open?.());
    document.getElementById('btn-rail-sound')?.addEventListener('click', () => document.getElementById('btn-sound')?.click());

    // Thanh Reaction Online
    document.querySelectorAll('#reaction-bar .react-btn').forEach(btn => {
        btn.addEventListener('click', () => sendReaction(btn.dataset.emoji));
    });

    // Thanh Tua lại ván đấu (Replay Bar)
    document.getElementById('btn-replay-start')?.addEventListener('click', () => { stopReplayLoop(); renderReplayStep(0); });
    document.getElementById('btn-replay-prev')?.addEventListener('click', () => { stopReplayLoop(); renderReplayStep(State.replay.index - 1); });
    document.getElementById('btn-replay-next')?.addEventListener('click', () => { stopReplayLoop(); renderReplayStep(State.replay.index + 1); });
    document.getElementById('btn-replay-end')?.addEventListener('click', () => { stopReplayLoop(); renderReplayStep(State.moveHistory.length); });
    document.getElementById('btn-replay-play')?.addEventListener('click', () => {
        if (!State.replay.active) return;
        if (State.replay.playing) {
            stopReplayLoop();
        } else {
            if (State.replay.index >= State.moveHistory.length) renderReplayStep(0);
            State.replay.playing = true;
            const playBtn = document.getElementById('btn-replay-play');
            if (playBtn) playBtn.textContent = '⏸';
            scheduleReplayNext();
        }
    });
    document.getElementById('replay-range')?.addEventListener('input', (e) => {
        stopReplayLoop();
        renderReplayStep(Number(e.target.value));
    });
    document.getElementById('btn-replay-close')?.addEventListener('click', () => closeReplay(true));

    initZoomAndPan();
}

function initGameOverListeners() {
    document.getElementById('btn-play-again')?.addEventListener('click', () => {
        if (State.gameMode === 'online_p2p') {
            requestRematch();
            return;
        }
        resetBoard();
        showScreen('screen-game');
    });
    document.getElementById('btn-back-menu')?.addEventListener('click', () => {
        if (State.gameMode === 'online_p2p' && State.online.conn) {
            try {
                State.online.conn.send({ type: 'leave' });
                State.online.conn.close();
            } catch (e) {}
            State.online.isConnected = false;
            State.online.conn = null;
            stopHeartbeat();
        }
        cancelPendingTimers();
        showScreen('screen-menu');
        updateResumeButtonUI();
    });
    document.getElementById('btn-rewarded-ad')?.addEventListener('click', () => {
        if (window.adsMgr) {
            window.adsMgr.showRewarded('pets', () => {
                showToast('🎉 Đã mở khóa Skin Thú Cưng!');
                updateSkinLocksUI();
            });
        }
    });
}

function initSoundToggle() {
    const btn = document.getElementById('btn-sound');
    const railBtn = document.getElementById('btn-rail-sound');
    const popBtn = document.getElementById('pop-sound');
    if (!btn) return;
    btn.addEventListener('click', () => {
        const muted = audioMgr.toggleMute();
        const icon = muted ? '🔇' : '🔊';
        btn.textContent = icon;
        if (railBtn) railBtn.textContent = icon;
        if (popBtn) popBtn.textContent = muted ? '🔇 Âm thanh: Tắt' : '🔊 Âm thanh: Bật';
        showToast(muted ? '🔇 Tắt âm thanh' : '🔊 Bật âm thanh');
    });
}

function initPortalBack() {
    document.getElementById('btn-portal-back')?.addEventListener('click', () => {
        if (State.gameMode === 'online_p2p' && State.online.isConnected && State.online.conn) {
            const confirmLeave = confirm('Bạn đang trong ván đấu Online. Bạn có muốn thoát về Sảnh Game không?');
            if (!confirmLeave) return;
            try {
                State.online.conn.send({ type: 'leave' });
                State.online.conn.close();
            } catch (e) {}
            State.online.isConnected = false;
            State.online.conn = null;
        }

        if (window.top && window.top.portalApp && typeof window.top.portalApp.returnToLobby === 'function') {
            window.top.portalApp.returnToLobby();
        } else if (window.parent && window.parent !== window && window.parent.portalApp && typeof window.parent.portalApp.returnToLobby === 'function') {
            window.parent.portalApp.returnToLobby();
        } else {
            window.location.href = '/';
        }
    });
}

/* ═══════════════════════════════════════════
   BẮT ĐẦU VÁN CHƠI
═══════════════════════════════════════════ */

function startGame() {
    if (State.gameMode === 'vs_bot') {
        applyDifficultySetting(State.diffSetting); // 'auto' chọn lại mức theo điểm kỹ năng mới nhất
        try { localStorage.setItem('caro_last_match', JSON.stringify({ mode: 'vs_bot', diff: State.diffSetting, rule: State.rule })); } catch (e) {}
    }
    updatePlayerNames();
    updateScoreUI();
    resetBoard();
    showScreen('screen-game');

    const p1El = document.getElementById('p1-name');
    const p2El = document.getElementById('p2-name');
    if (p1El) p1El.textContent = State.p1Name;
    if (p2El) p2El.textContent = State.p2Name;

    audioMgr.resume();
    audioMgr.playPlace();
    showToast('🎮 Trận đấu bắt đầu! Chúc bạn chơi vui!', 1500);
}

/* ═══════════════════════════════════════════
   MAIN INITIALIZATION
═══════════════════════════════════════════ */

function initApp() {
    buildBoardDOM();
    initSkinSelector();
    initMenuListeners();
    initGameListeners();
    initGameOverListeners();
    initSoundToggle();
    initPortalBack();

    applySkinToBoard();
    showScreen('screen-menu');

    console.log('🎮 Cờ Caro Vui – Khởi tạo thành công đầy đủ tính năng!');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
