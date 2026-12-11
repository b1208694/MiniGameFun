/**
 * game.js – Vòng lặp ván chơi Nối Từ Vui.
 *
 * Luật: mỗi người 3 mạng ❤️. Đến lượt phải nối từ trước thời gian quy định.
 * Hết giờ = mất 1 mạng, mở vòng mới bằng từ khởi đầu khác. Hết mạng = thua.
 * Từ làm đối thủ "bí đường" (không còn từ nối) bị cấm.
 */

const State = {
    mode: 'vs_bot',   // vs_bot | local | online
    diff: 'auto',     // auto | easy | medium | hard (lựa chọn bot; 'auto' quy đổi theo điểm kỹ năng khi vào ván)
    rule: 'easy',     // easy = bỏ qua dấu thanh | hard = khớp cả dấu thanh
    name: 'Bạn',
    vocab: (() => { try { return localStorage.getItem('noitu_vocab') === 'common' ? 'common' : 'full'; } catch (e) { return 'full'; } })(),   // vốn từ: full | common
    theme: (() => { try { const v = localStorage.getItem('noitu_theme'); return (typeof NOITU_THEMES !== 'undefined' && Object.hasOwn(NOITU_THEMES, v)) ? v : 'none'; } catch (e) { return 'none'; } })()   // chủ đề thưởng Solo
};

let M = null; // ván đang chơi
const NET_GRACE_MS = 3000; // ân hạn chờ tin `timeout` của đối thủ online

const $ = (id) => document.getElementById(id);

/* =========================================================
   TIỆN ÍCH GIAO DIỆN
   ========================================================= */
function showToast(message) {
    const toast = $('toast-msg');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2600);
}

function switchScreen(screenId) {
    ['screen-loading', 'screen-menu', 'screen-room', 'screen-game'].forEach((id) => {
        $(id)?.classList.toggle('hidden', id !== screenId);
    });
    document.body.classList.toggle('in-game', screenId === 'screen-game');
    if (screenId !== 'screen-game') stopMatch();
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function loadSetting(key, fallback) {
    try { return localStorage.getItem(key) || fallback; } catch (e) { return fallback; }
}
function saveSetting(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
}

/* =========================================================
   KHỞI TẠO VÁN
   ========================================================= */
function createMatch({ mode, diff, rule, names, emojis, me, theme }) {
    return {
        mode, diff, rule, me,
        theme: mode === 'solo60' && theme && theme !== 'none' ? theme : null,
        themeHits: 0,
        players: [0, 1].map((i) => ({
            name: names[i], emoji: emojis[i],
            lives: NOITU_CONFIG.LIVES, score: 0, hints: NOITU_CONFIG.HINTS_PER_MATCH,
            words: 0 // số từ do CHÍNH người này nối (dùng để tính điểm gửi Portal)
        })),
        turn: 0,
        used: new Set(),
        chain: [],
        required: '',
        round: 1,
        roundWords: 0,
        totalWords: 0,
        longestRound: 0,
        timeLimit: NOITU_CONFIG.BASE_TIME,
        deadline: 0,
        tickTimer: null,
        botTimer: null,
        lastTickSec: -1,
        suspect: false, // đã phải dùng deadline dự phòng (đối thủ không phản hồi) → không gửi điểm thắng
        over: false,
        soloSkips: mode === 'solo60' ? 3 : 0,
        soloWords: []
    };
}

function stopTimers() {
    if (!M) return;
    clearInterval(M.tickTimer); M.tickTimer = null;
    clearTimeout(M.botTimer); M.botTimer = null;
}

function stopMatch() {
    if (M) {
        stopTimers();
        M.over = true;
    }
}

function startMatch(opts) {
    stopMatch();
    Dict.level = (opts.mode !== 'online' && State.vocab === 'common') ? 'common' : 'full';
    M = createMatch(opts);
    document.body.classList.toggle('solo60', M.mode === 'solo60');
    if (M.mode === 'solo60') {
        M.timeLimit = 60;
        M.deadline = Date.now() + 60000;
    }
    // Báo Portal bắt đầu ván (để tính durationSec) – mọi đường vào ván đều đi qua đây
    try { if (window.MiniGameBridge) MiniGameBridge.startRound(); } catch (e) {}
    $('modal-result')?.classList.add('hidden');
    $('chain-log').innerHTML = '';
    switchScreen('screen-game');
    renderPlayers();
    $('hud-rule').textContent = M.rule === 'hard' ? '🎯 Khớp cả dấu' : '🌈 Bỏ qua dấu thanh';
}

/** Bắt đầu một vòng mới với từ khởi đầu `start`; `firstTurn` là người đi trước. */
function startRound(start, firstTurn, banner) {
    M.turn = firstTurn;
    M.roundWords = 0;
    M.used.add(start);
    M.required = Dict.lastSyl(start);
    M.chain.push({ word: start, by: -1 });
    addChainChip(start, -1, banner || `Vòng ${M.round}`);
    renderWord(start);
    startTurn();
}

/* =========================================================
   LƯỢT CHƠI
   ========================================================= */
function isHumanTurn() {
    if (!M || M.over) return false;
    if (M.mode === 'vs_bot') return M.turn === 0;
    if (M.mode === 'local') return true;
    return M.turn === M.me;
}

/** Bên được quyền quyết định lượt hiện tại (gõ từ, tính hết giờ). */
function isAuthority() {
    if (M.mode === 'online') return M.turn === M.me;
    return true;
}

function currentTimeLimit() {
    const shrink = Math.floor(M.totalWords / NOITU_CONFIG.SHRINK_EVERY);
    return Math.max(NOITU_CONFIG.MIN_TIME, NOITU_CONFIG.BASE_TIME - shrink);
}

function startTurn() {
    stopTimers();
    if (M.mode === 'solo60') {
        renderTurn();
        clearFeedback();
        M.tickTimer = setInterval(onTick, 100);
        onTick();
        return;
    }
    M.timeLimit = currentTimeLimit();
    M.deadline = Date.now() + M.timeLimit * 1000;
    M.lastTickSec = -1;
    renderTurn();
    clearFeedback();

    M.tickTimer = setInterval(onTick, 100);
    onTick();

    if (M.mode === 'vs_bot' && M.turn === 1) scheduleBot();
}

function onTick() {
    if (!M || M.over) return;
    const remainMs = Math.max(0, M.deadline - Date.now());
    if (M.mode === 'solo60' && remainMs <= 0) {
        $('timer-text').textContent = '0';
        endMatch(0, '60 gi\u00e2y \u0111\u00e3 k\u1ebft th\u00fac.');
        return;
    }
    const sec = Math.ceil(remainMs / 1000);
    const pct = (remainMs / (M.timeLimit * 1000)) * 100;
    const bar = $('timer-bar');
    bar.style.transform = 'scaleX(' + (pct / 100).toFixed(4) + ')';
    bar.classList.toggle('warning', pct <= 50 && pct >= 25);
    bar.classList.toggle('danger', pct < 25);
    $('timer-text').textContent = sec;
    $('timer-text').classList.toggle('juice-urgent', sec <= 5 && sec > 0);

    if (sec <= 5 && sec > 0 && sec !== M.lastTickSec && isHumanTurn()) {
        M.lastTickSec = sec;
        audio.playTick();
    }

    if (remainMs <= 0) {
        if (isAuthority()) {
            clearInterval(M.tickTimer);
            M.tickTimer = null;
            loseLife();
        } else {
            $('turn-label').textContent = '⏳ Đang chờ đối thủ...';
            // Deadline dự phòng: đối thủ không gửi `timeout` sau thời gian lượt + 3 giây → tự xử lý, chống treo ván
            if (Date.now() > M.deadline + NET_GRACE_MS) {
                clearInterval(M.tickTimer);
                M.tickTimer = null;
                fallbackOpponentTimeout();
            }
        }
    }
}

function scheduleBot() {
    const mySeq = M.round + ':' + M.totalWords;
    if (BotAI.willFreeze(M.diff)) return; // bot "đơ", để hết giờ
    const delay = BotAI.thinkTime(M.diff, M.timeLimit);
    M.botTimer = setTimeout(() => {
        if (!M || M.over || M.turn !== 1 || mySeq !== M.round + ':' + M.totalWords) return;
        const word = BotAI.chooseWord(M.required, M.rule, M.used, M.diff);
        if (!word) return; // hết từ → bot để hết giờ
        applyMove(word, calcPoints(word), false);
    }, delay);
}

function calcPoints(word) {
    const remain = Math.max(0, Math.ceil((M.deadline - Date.now()) / 1000));
    return word.split(' ').length * 10 + Math.ceil(remain / 2);
}

/** Áp dụng một từ hợp lệ cho người đang đến lượt. */
function applyMove(word, pts, fromNet) {
    stopTimers();
    const idx = M.turn;
    M.players[idx].score += pts;
    M.players[idx].words++;
    M.used.add(word);
    M.chain.push({ word, by: idx });
    M.totalWords++;
    M.roundWords++;
    M.longestRound = Math.max(M.longestRound, M.roundWords);
    M.required = Dict.lastSyl(word);

    if (M.mode === 'online' && !fromNet) NetworkManager.send({ type: 'move', word });

    audio.playCorrect();
    addChainChip(word, idx);
    renderWord(word);
    renderPlayers();
    M.turn = 1 - idx;
    startTurn();
}

/** Người chơi bấm Gửi. */
function submitWord(raw) {
    if (!isHumanTurn()) return;
    const res = Dict.resolve(raw, M.required, M.rule, M.used);
    if (!res.ok) return rejectInput(res);

    if (M.mode === 'solo60') {
        let points = res.word.split(' ').length >= 3 ? 2 : 1;
        const themed = !!(M.theme && typeof NOITU_THEMES !== 'undefined' && NOITU_THEMES[M.theme] && NOITU_THEMES[M.theme].set.has(res.word));
        if (themed) { points += 2; M.themeHits++; }
        M.players[0].score += points;
        M.players[0].words++;
        M.used.add(res.word);
        M.chain.push({ word: res.word, by: 0 });
        M.soloWords.push(res.word);
        M.totalWords++;
        M.roundWords++;
        M.longestRound = M.totalWords;
        M.required = Dict.lastSyl(res.word);
        audio.playCorrect();
        addChainChip(res.word, 0);
        renderWord(res.word);
        renderPlayers();
        const themeMsg = themed ? '🎯 Đúng chủ đề ' + NOITU_THEMES[M.theme].name + '! +2 điểm thưởng' : '';
        const meaning = meaningLine(res.word);
        if (themeMsg || meaning) setFeedback([themeMsg, meaning].filter(Boolean).join('\n'), 'hint');
        else clearFeedback();
        $('word-input').value = M.required + ' ';
        return;
    }

    if (Dict.isDeadEnd(res.word, M.rule, M.used)) {
        return rejectInput({ ok: false, reason: 'deadend', word: res.word });
    }
    const typed = Dict.norm(raw);
    applyMove(res.word, calcPoints(res.word), false);
    // Gõ không dấu / thiếu tiếng đầu: cho người chơi biết từ nào đã được chọn
    const meaning = meaningLine(res.word);
    if (res.word !== typed) setFeedback(`✔ Đã hiểu là “${res.word}”` + (meaning ? '\n' + meaning : ''), 'hint');
    else if (meaning) setFeedback(meaning, 'hint');
}

/** Giải nghĩa ngắn (6G.6): chỉ từ có trong NOITU_MEANINGS, không có thì trả chuỗi rỗng. */
function meaningOf(word) {
    return (typeof NOITU_MEANINGS !== 'undefined' && Object.hasOwn(NOITU_MEANINGS, word)) ? NOITU_MEANINGS[word] : '';
}
function meaningLine(word) {
    const m = meaningOf(word);
    return m ? `📖 ${word}: ${m}` : '';
}

/** Danh sách từ ở màn kết quả: chạm vào từ có giải nghĩa để xem nghĩa. */
function enhanceResultWords() {
    const row = document.querySelector('.rs-stats .rs-stat strong');
    if (!row || !M || M.mode !== 'solo60') return;
    const words = M.chain.map((item) => item.word);
    row.textContent = '';
    const note = document.createElement('span');
    note.className = 'rs-meaning';
    note.setAttribute('aria-live', 'polite');
    words.forEach((w, i) => {
        const hasMeaning = !!meaningOf(w);
        const el = document.createElement(hasMeaning ? 'button' : 'span');
        el.textContent = w;
        if (hasMeaning) {
            el.type = 'button';
            el.className = 'rs-word has-meaning';
            el.title = 'Chạm để xem nghĩa';
            el.addEventListener('click', () => { note.textContent = `📖 ${w}: ${meaningOf(w)}`; });
        } else el.className = 'rs-word';
        row.appendChild(el);
        if (i < words.length - 1) row.appendChild(document.createTextNode(', '));
    });
    if (words.some((w) => meaningOf(w))) {
        note.textContent = 'Chạm vào từ gạch chân để xem nghĩa.';
        row.appendChild(note);
    }
}

function rejectInput(res) {
    audio.playWrong();
    const w = res.word ? `“${res.word}”` : '';
    const msgs = {
        empty: 'Hãy gõ một từ để nối nhé!',
        short: 'Từ phải có ít nhất 2 tiếng.',
        long: 'Từ dài tối đa 4 tiếng.',
        notfound: `Không tìm thấy ${w || 'từ này'} trong từ điển.` +
            (Dict.usingFallback ? ' (Đang dùng từ điển rút gọn)' : ''),
        nochain: `${w} phải bắt đầu bằng tiếng “${M.required}”.`,
        used: `${w} đã được dùng rồi!`,
        deadend: `${w} khiến đối thủ bí đường. Chọn từ khác nhé!`,
        rare: `${w} là từ ít gặp. Đang chơi vốn từ Thông dụng, hãy chọn từ quen hơn nhé!`
    };
    setFeedback('❌ ' + (msgs[res.reason] || 'Từ không hợp lệ.'), 'error');
    const form = $('word-form');
    form.classList.remove('shake');
    form.classList.remove('juice-shake');
    void form.offsetWidth; // chạy lại animation
    form.classList.add('shake');
    form.classList.add('juice-shake');
    setTimeout(() => form.classList.remove('juice-shake'), 360);
}

/* =========================================================
   HẾT GIỜ / MẤT MẠNG / KẾT THÚC
   ========================================================= */
function loseLife() {
    stopTimers();
    const loser = M.turn;
    const p = M.players[loser];
    p.lives--;
    audio.playLifeLost();
    renderPlayers();

    if (p.lives <= 0) {
        if (M.mode === 'online') NetworkManager.send({ type: 'timeout', start: null });
        endMatch(1 - loser, `${p.name} đã hết mạng!`);
        return;
    }

    const start = Dict.pickStart(M.rule, M.used);
    if (M.mode === 'online') NetworkManager.send({ type: 'timeout', start });
    M.round++;
    startRound(start, 1 - loser, `⏰ ${p.name} hết giờ (−1 ❤️) · Vòng ${M.round}`);
}

/**
 * Điểm gửi Portal = số từ CỦA NGƯỜI CHƠI × hệ số, trần theo mode (tối đa 60 từ tính điểm).
 *   easy ×1 (trần 60) · medium ×1.5 (trần 90) · hard ×2 (trần 120) · online ×1.5 (trần 90)
 */
const SCORE_WORD_CAP = 60;
function calcSubmitScore(words) {
    const mult = M.mode === 'online' ? 1.5 : ({ easy: 1, medium: 1.5, hard: 2 }[M.diff] || 1);
    const w = Math.min(SCORE_WORD_CAP, Math.max(0, Math.floor(words) || 0));
    return Math.floor(w * mult);
}

/** opts.noSubmit = true: không gửi điểm (thắng do đối thủ rời/mất kết nối/không phản hồi). */
function endMatch(winner, reason, opts) {
    if (!M || M.over) return;
    M.over = true;
    stopTimers();
    renderPlayers();

    const best = parseInt(loadSetting('noitu_best', '0'), 10) || 0;
    const newBest = M.totalWords > best;
    if (newBest) saveSetting('noitu_best', String(M.totalWords));

    // Xác định thắng/thua theo góc nhìn người dùng
    let youWin;
    if (M.mode === 'local') youWin = null;
    else youWin = winner === (M.mode === 'online' ? M.me : 0);

    try {
        // Chế độ 2 người chung máy (local) không tính điểm; thắng do đối thủ rời/không phản hồi cũng không tính
        const forfeitWin = (opts && opts.noSubmit) || (youWin && M.suspect);
        if (window.MiniGameBridge && youWin !== null && !forfeitWin) {
            const myWords = M.players[M.mode === 'online' ? M.me : 0].words;
            const meta = { rule: M.rule, byForfeit: false };
            if (M.mode === 'vs_bot') {
                meta.diff = M.diff;
                if (window.MGSkill) MGSkill.record('noitu_vs_bot', Math.max(0, NOITU_LEVELS.indexOf(M.diff)), NOITU_LEVELS, youWin ? 1 : 0);
            }
            if (M.mode !== 'solo60') MiniGameBridge.submitScore({ mode: M.mode, score: calcSubmitScore(myWords), isWin: youWin, meta });
            MiniGameBridge.unlockAchievement({ achievementKey: 'word_chain', value: myWords });
            if (youWin && M.rule === 'hard' && (M.mode === 'vs_bot' || M.mode === 'online')) {
                MiniGameBridge.unlockAchievement({ achievementKey: 'noitu_hard_win', value: 1 });
            }
            MiniGameBridge.unlockAchievement({ achievementKey: 'noitu_streak_40', value: myWords });
        }
        // U.3.3: hai phía cùng gửi tóm tắt đã băm (chủ phòng là người chơi 0); server chỉ ghi khi khớp
        if (M.mode === 'online' && !(opts && opts.noSubmit) && window.MiniNet && NetworkManager.conn) {
            MiniNet.reportResult({ conn: NetworkManager.conn, isHost: NetworkManager.isHost, game: 'noitu', winner: winner === 0 ? 'host' : 'guest' });
        }
    } catch (e) {}

    const wp = M.players[winner];
    $('result-emoji').textContent = youWin === null ? '🏆' : youWin ? '🏆' : '😅';
    $('result-title').textContent = youWin === null ? `${wp.name} chiến thắng!` : youWin ? 'Chiến thắng tuyệt đối!' : 'Tiếc quá, thua rồi!';
    $('result-subtitle').textContent = M.mode === 'solo60'
        ? `${reason || ''} ${'T\u1eeb \u0111\u00e3 d\u00f9ng: '}${M.chain.map((item) => item.word).join(', ') || 'ch\u01b0a c\u00f3 t\u1eeb n\u00e0o'}`
        : (reason || '');
    $('res-p1-label').textContent = `${M.players[0].emoji} ${M.players[0].name}`;
    $('res-p2-label').textContent = `${M.players[1].emoji} ${M.players[1].name}`;
    $('res-p1-score').textContent = M.players[0].score;
    $('res-p2-score').textContent = M.players[1].score;
    $('res-words').textContent = M.totalWords;
    $('res-longest').textContent = M.longestRound;
    $('res-best').textContent = Math.max(best, M.totalWords) + (newBest ? ' 🎉' : '');

    const again = $('btn-play-again');
    again.disabled = false;
    again.style.opacity = '';
    again.style.pointerEvents = '';

    if (typeof ResultScreen === 'undefined') { if (youWin === false) audio.playLose(); else audio.playWin(); }
    if (typeof ResultScreen === 'undefined' && youWin !== false && typeof FX !== 'undefined' && typeof FX.preset === 'function') FX.preset(newBest ? 'record' : 'win');
    setTimeout(() => {
        if (typeof ResultScreen !== 'undefined') {
            const myWords = M.players[M.mode === 'online' ? M.me : 0].words;
            const resultScore = M.mode === 'solo60' ? M.players[0].score : calcSubmitScore(myWords);
            ResultScreen.show({
                title: youWin === null ? `${wp.name} chiến thắng!` : youWin ? 'Chiến thắng tuyệt đối!' : 'Tiếc quá, thua rồi!',
                isWin: youWin, score: resultScore, scoreLabel: 'Điểm', best: calcSubmitScore(best),
                stars: youWin === null ? undefined : youWin ? (newBest ? 3 : 2) : 0,
                stats: [
                    ...(M.mode === 'solo60' ? [{ label: 'T\u1eeb \u0111\u00e3 d\u00f9ng', value: M.chain.map((item) => item.word).join(', ') }] : []),
                    ...(M.theme ? [{ label: 'Từ đúng chủ đề', value: M.themeHits }] : []),
                    { label: 'Tổng số từ', value: M.totalWords },
                    { label: 'Từ dài nhất trong vòng', value: M.longestRound },
                    { label: 'Điểm của bạn', value: M.players[M.mode === 'online' ? M.me : 0].score },
                    ...(M.mode === 'solo60' ? [] : [{ label: 'Điểm đối thủ', value: M.players[M.mode === 'online' ? 1 - M.me : 1].score }])
                ],
                onLobby: backToMenu,
                onReplay: playAgain,
                onShare: shareResult
            });
            enhanceResultWords();
        } else {
            $('modal-result').classList.remove('hidden');
            AdsManager.onGameEnd();
        }
    }, 450);
}

/* =========================================================
   ONLINE
   ========================================================= */
function hostStartOnlineMatch() {
    const names = [State.name, NetworkManager.guestName];
    startMatch({ mode: 'online', diff: State.diff, rule: State.rule, names, emojis: ['🦊', '🐼'], me: 0 });
    const start = Dict.pickStart(M.rule, M.used);
    NetworkManager.send({ type: 'match_start', rule: M.rule, start, names });
    startRound(start, 0, 'Vòng 1 · Bắt đầu!');
}

function startOnlineMatchAsGuest(data) {
    if (!data) return;
    // Chỉ nhận ván mới khi đang ở phòng chờ hoặc ván trước đã kết thúc; từ khởi đầu phải hợp lệ
    const inRoom = !$('screen-room').classList.contains('hidden');
    if (!inRoom && !(M && M.over)) return;
    const start = sanitizeStart(data.start);
    if (!start) return;
    const clean = (n, d) => (typeof n === 'string' ? n.replace(/[\x00-\x1f<>]/g, '').trim().slice(0, 14) : '') || d;
    const names = Array.isArray(data.names) ? [clean(data.names[0], 'Chủ phòng'), clean(data.names[1], State.name)] : ['Chủ phòng', State.name];
    State.mode = 'online';
    startMatch({ mode: 'online', diff: State.diff, rule: data.rule === 'hard' ? 'hard' : 'easy', names, emojis: ['🦊', '🐼'], me: 1 });
    startRound(start, 0, 'Vòng 1 · Bắt đầu!');
}

/** Dữ liệu từ đối thủ chỉ là "đề xuất": phải qua từ điển/luật như nước đi của chính mình. */
function onNetMove(data) {
    if (!M || M.over || M.mode !== 'online' || M.turn === M.me) return;
    if (!data || typeof data.word !== 'string' || data.word.length > 60) return;
    const word = Dict.norm(data.word);
    if (!word || word.length > 24 || word.split(' ').length > 4) return;
    const res = Dict.resolve(word, M.required, M.rule, M.used);
    if (!res.ok || res.word !== word) return;            // sai từ điển/âm tiết đầu/đã dùng/thiếu dấu
    if (Dict.isDeadEnd(word, M.rule, M.used)) return;     // từ bị cấm vì làm bí đường
    applyMove(word, calcPoints(word), true);              // điểm tự tính, không tin điểm của peer
}

/** Chuỗi hợp lệ làm từ khởi đầu vòng do peer gửi ('' nếu sai). */
function sanitizeStart(v) {
    if (typeof v !== 'string' || v.length > 60) return '';
    const w = Dict.norm(v);
    const n = w.split(' ').length;
    return w && w.length <= 24 && n >= 2 && n <= 4 && /^[\p{L} ]+$/u.test(w) ? w : '';
}

/** Đối thủ không gửi `timeout` đúng hạn: trừ mạng họ và mở vòng mới (hoặc kết thúc), không tính điểm thắng. */
function fallbackOpponentTimeout() {
    if (!M || M.over || M.mode !== 'online' || M.turn === M.me) return;
    stopTimers();
    M.suspect = true;
    const loser = M.turn;
    const p = M.players[loser];
    p.lives--;
    audio.playLifeLost();
    renderPlayers();
    if (p.lives <= 0) {
        endMatch(1 - loser, `${p.name} không phản hồi và đã hết mạng!`, { noSubmit: true });
        return;
    }
    M.round++;
    startRound(Dict.pickStart(M.rule, M.used), 1 - loser, `⏰ ${p.name} không phản hồi (−1 ❤️) · Vòng ${M.round}`);
}

function onNetTimeout(data) {
    if (!M || M.over || M.mode !== 'online' || M.turn === M.me || !data) return;
    const start = sanitizeStart(data.start);
    const loser = M.turn;
    const p = M.players[loser];
    // Còn mạng mà không có từ khởi đầu hợp lệ → bỏ qua (deadline dự phòng sẽ xử lý)
    if (p.lives > 1 && !start) return;
    stopTimers();
    p.lives--;
    audio.playLifeLost();
    renderPlayers();
    if (p.lives <= 0) {
        endMatch(1 - loser, `${p.name} đã hết mạng!`);
        return;
    }
    M.round++;
    startRound(start, 1 - loser, `⏰ ${p.name} hết giờ (−1 ❤️) · Vòng ${M.round}`);
}

function onOpponentLeft(msg) {
    if (!M || M.mode !== 'online') return;
    if (!M.over && !$('screen-game').classList.contains('hidden')) {
        endMatch(M.me, msg, { noSubmit: true }); // thắng do đối thủ rời → không gửi điểm
    }
    const again = $('btn-play-again');
    if (again) {
        again.disabled = true;
        again.style.opacity = '0.45';
        again.style.pointerEvents = 'none';
    }
    const sub = $('result-subtitle');
    if (sub && !$('modal-result').classList.contains('hidden')) sub.textContent = msg;
}

/* =========================================================
   HIỂN THỊ
   ========================================================= */
function renderPlayers() {
    if (!M) return;
    for (let i = 0; i < 2; i++) {
        const p = M.players[i];
        const youTag = (M.mode === 'online' && i === M.me) || (M.mode === 'vs_bot' && i === 0) ? ' (Bạn)' : '';
        const nameEl = $(`pc-${i}-name`);
        const fullName = `${p.emoji} ${p.name}${youTag}`;
        nameEl.textContent = fullName;
        nameEl.title = fullName;
        nameEl.setAttribute('aria-label', fullName);
        $(`pc-${i}-lives`).textContent = '❤️'.repeat(Math.max(0, p.lives)) + '🖤'.repeat(NOITU_CONFIG.LIVES - Math.max(0, p.lives));
        $(`pc-${i}-score`).textContent = p.score;
    }
    $('chain-count').textContent = M.totalWords;
}

function renderTurn() {
    for (let i = 0; i < 2; i++) $(`pc-${i}`).classList.toggle('active', i === M.turn);

    const name = M.players[M.turn].name;
    const human = isHumanTurn();
    if (M.mode === 'solo60') {
        $('turn-label').textContent = '\u004e\u1ed1i chu\u1ed7i th\u1eadt nhanh!';
    } else if (M.mode === 'vs_bot') {
        $('turn-label').textContent = human ? '✏️ Đến lượt bạn!' : `${M.players[1].emoji} ${name} đang nghĩ...`;
    } else if (M.mode === 'local') {
        $('turn-label').textContent = `✏️ Lượt của ${name}`;
    } else {
        $('turn-label').textContent = human ? '✏️ Đến lượt bạn!' : `${M.players[M.turn].emoji} ${name} đang nghĩ...`;
    }

    $('need-syl').textContent = M.required;
    const input = $('word-input');
    const btn = $('btn-submit');
    input.disabled = !human;
    btn.disabled = !human;
    $('btn-hint').disabled = !human;
    $('btn-hint').classList.toggle('hidden', M.mode === 'solo60');
    $('btn-skip').classList.toggle('hidden', M.mode !== 'solo60');
    $('btn-skip').disabled = M.mode === 'solo60' && M.soloSkips <= 0;
    if (M.mode === 'solo60') $('btn-skip').textContent = `B\u1ecf qua (${M.soloSkips})`;
    $('btn-hint').textContent = `💡 Gợi ý (${human ? M.players[M.turn].hints : 0})`;
    if (human) {
        input.value = M.required + ' ';
        input.placeholder = `Nối tiếp “${M.required}”...`;
        setTimeout(() => {
            input.focus({ preventScroll: true });
            const len = input.value.length;
            try { input.setSelectionRange(len, len); } catch (e) {}
        }, 30);
    } else {
        input.value = '';
        input.placeholder = 'Chờ đến lượt bạn...';
    }
}

function renderWord(word) {
    const parts = word.split(' ');
    const last = parts.pop();
    const rest = parts.length ? escapeHtml(parts.join(' ')) + ' ' : '';
    const el = $('current-word');
    const syllables = parts.concat(last);
    const restHtml = parts.map((part, index) => `<span class="juice-syllable w-rest" style="--syllable-delay:${index * 70}ms">${escapeHtml(part)}</span>`).join(' ');
    el.innerHTML = `${restHtml}${restHtml ? ' ' : ''}<span class="juice-syllable w-last" style="--syllable-delay:${(syllables.length - 1) * 70}ms">${escapeHtml(last)}</span>`;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
}

function addChainChip(word, by, banner) {
    const log = $('chain-log');
    if (banner) {
        const div = document.createElement('div');
        div.className = 'chain-banner';
        div.textContent = banner;
        log.appendChild(div);
    }
    const parts = word.split(' ');
    const last = parts.pop();
    const chip = document.createElement('span');
    chip.className = 'chain-chip ' + (by === 0 ? 'p0' : by === 1 ? 'p1' : 'start');
    chip.innerHTML = (parts.length ? escapeHtml(parts.join(' ')) + ' ' : '') + `<b>${escapeHtml(last)}</b>`;
    log.appendChild(chip);
    log.scrollTop = log.scrollHeight;
}

function setFeedback(text, kind) {
    const el = $('feedback');
    el.textContent = text;
    el.className = 'feedback ' + (kind || '');
}
function clearFeedback() { setFeedback('', ''); }

/** Hiện hàng chọn chủ đề thưởng chỉ khi chọn Solo 60 giây */
function syncThemeSection() {
    const sec = $('theme-section');
    if (sec) sec.classList.toggle('hidden', State.mode !== 'solo60');
    const vs = $('vocab-section');
    if (vs) vs.classList.toggle('hidden', State.mode === 'online');
    document.querySelectorAll('.vocab-btn').forEach((b) => b.classList.toggle('active', b.dataset.vocab === State.vocab));
    document.querySelectorAll('.theme-btn').forEach((b) => b.classList.toggle('active', b.dataset.theme === State.theme));
}

/* =========================================================
   GỢI Ý
   ========================================================= */
function useHint() {
    if (!isHumanTurn()) return;
    const p = M.players[M.turn];
    if (p.hints <= 0) {
        showToast('Bạn đã dùng hết lượt gợi ý!');
        return;
    }
    const word = BotAI.chooseWord(M.required, M.rule, M.used, 'medium');
    if (!word) {
        setFeedback('Không còn từ nào để gợi ý...', 'error');
        return;
    }
    p.hints--;
    p.score = Math.max(0, p.score - NOITU_CONFIG.HINT_PENALTY);
    audio.playClick();
    setFeedback(`💡 Gợi ý: ${Dict.hintMask(word)}   (−${NOITU_CONFIG.HINT_PENALTY} điểm)`, 'hint');
    renderPlayers();
    $('btn-hint').textContent = `💡 Gợi ý (${p.hints})`;
}

/* =========================================================
   MENU & SỰ KIỆN
   ========================================================= */
function startFromMenu() {
    if (State.mode !== 'online') { try { localStorage.setItem('noitu_last_match', JSON.stringify({ mode: State.mode, diff: State.diff, rule: State.rule })); } catch (e) {} }

    State.name = ($('input-name').value || '').trim().slice(0, 14) || 'Bạn';
    saveSetting('noitu_name', State.name);

    if (State.mode === 'online') {
        switchScreen('screen-room');
        return;
    }

    if (State.mode === 'solo60') {
        startMatch({ mode: 'solo60', diff: State.diff, rule: State.rule, names: [State.name, 'Solo'], emojis: ['👤', '⏱'], me: 0, theme: State.theme });
        startRound(Dict.pickStart(State.rule, M.used), 0, 'Bắt đầu 60 giây!' + (M.theme ? ' Chủ đề thưởng: ' + NOITU_THEMES[M.theme].name : ''));
        return;
    } else if (State.mode === 'vs_bot') {
        const eff = resolveBotDiff(State.diff);
        const prof = BotAI.profiles[eff];
        startMatch({
            mode: 'vs_bot', diff: eff, rule: State.rule,
            names: [State.name, `Bot ${prof.label}`], emojis: ['🙂', prof.emoji], me: 0
        });
    } else {
        startMatch({
            mode: 'local', diff: State.diff, rule: State.rule,
            names: [State.name, 'Người chơi 2'], emojis: ['🦊', '🐼'], me: 0
        });
    }
    startRound(Dict.pickStart(State.rule, M.used), 0, 'Vòng 1 · Bắt đầu!');
}

const NOITU_LEVELS = ['easy', 'medium', 'hard'];
/** 'auto' → mức bot theo điểm kỹ năng (MGSkill) để tỉ lệ thắng ~55–65%; còn lại giữ nguyên. */
function resolveBotDiff(setting) {
    if (NOITU_LEVELS.includes(setting)) return setting;
    return NOITU_LEVELS[window.MGSkill ? MGSkill.pickLevel('noitu_vs_bot', NOITU_LEVELS) : 1];
}

function playAgain() {
    audio.playClick();
    $('modal-result').classList.add('hidden');
    if (State.mode === 'online') {
        if (NetworkManager.isHost) {
            hostStartOnlineMatch();
        } else {
            NetworkManager.send({ type: 'rematch_request' });
            showToast('⏳ Đã gửi lời mời đấu lại, chờ chủ phòng...');
        }
        return;
    }
    startFromMenu();
}

function backToMenu() {
    audio.playClick();
    $('modal-result').classList.add('hidden');
    if (State.mode === 'online') NetworkManager.disconnect();
    switchScreen('screen-menu');
    refreshBest();
}

function exitGame() {
    audio.playClick();
    if (State.mode === 'online') NetworkManager.disconnect();
    stopMatch();
    switchScreen('screen-menu');
    refreshBest();
}

function refreshBest() {
    $('menu-best').textContent = loadSetting('noitu_best', '0');
}

function shareResult() {
    audio.playClick();
    const text = `Mình vừa nối được ${M ? M.totalWords : 0} từ trong game Nối Từ Vui! Thử thách bạn nối dài hơn nhé 🔗`;
    let url = '';
    try { url = (window.parent !== window ? window.parent.location.href : window.location.href).split('?')[0]; } catch (e) {}
    if (!url || url.startsWith('about:') || url === 'srcdoc') url = window.location.href.split(/[?#]/)[0];

    const copy = () => {
        const full = `${text} ${url}`;
        const done = (ok) => showToast(ok ? '📋 Đã chép lời thách đấu và liên kết!' : text);
        if (window.ShareCard && ShareCard.copyText) { ShareCard.copyText(full).then(done); return; }
        if (navigator.clipboard) navigator.clipboard.writeText(full).then(() => done(true), () => done(false));
        else done(false);
    };
    if (window.ShareCard && ShareCard.native) {
        // App Android: bảng chia sẻ native; null = không phải app → dùng Web Share / chép link
        ShareCard.native({ title: 'Nối Từ Vui', text, url }).then((r) => { if (!r) webShareNoiTu(text, url, copy); });
        return;
    }
    webShareNoiTu(text, url, copy);
}
function webShareNoiTu(text, url, copy) {
    if (navigator.share) {
        // AbortError = tự đóng bảng chia sẻ; lỗi khác (iframe thiếu quyền, WebView) → chép link thay vì im lặng
        navigator.share({ title: 'Nối Từ Vui', text, url }).catch((err) => { if (!err || err.name !== 'AbortError') copy(); });
        return;
    }
    copy();
}

function bindUI() {
    const btnSound = $('btn-sound');
    const syncSound = () => { btnSound.textContent = audio.isMuted ? '🔇' : '🔊'; };
    syncSound();
    btnSound.addEventListener('click', () => { audio.toggleMute(); syncSound(); audio.playClick(); });

    // Trong Cổng Game đã có nút "Về Sảnh" ở thanh trên → ẩn nút này để khỏi trùng lặp
    if (window.parent && window.parent !== window) $('btn-portal-back').classList.add('hidden');

    $('btn-portal-back').addEventListener('click', () => {
        audio.playClick();
        // Đang đấu online: hỏi lại trước khi bỏ ván
        if (State.mode === 'online' && NetworkManager.isConnected && M && !M.over) {
            if (!confirm('Bạn đang trong ván đấu Online. Bạn có muốn thoát về Sảnh Game không?')) return;
        }
        if (State.mode === 'online') NetworkManager.disconnect();
        stopMatch();

        // Game chạy trong iframe srcdoc cùng origin với Cổng → gọi trực tiếp portalApp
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
    });

    document.querySelectorAll('.mode-card').forEach((card) => {
        card.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.mode-card').forEach((c) => c.classList.remove('active'));
            card.classList.add('active');
            State.mode = card.dataset.mode;
            $('difficulty-section').classList.toggle('hidden', State.mode !== 'vs_bot');
            syncThemeSection();
        });
    });

    document.querySelectorAll('.theme-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            audio.playClick();
            State.theme = btn.dataset.theme;
            saveSetting('noitu_theme', State.theme);
            syncThemeSection();
        });
    });
    document.querySelectorAll('.vocab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            audio.playClick();
            State.vocab = btn.dataset.vocab === 'common' ? 'common' : 'full';
            saveSetting('noitu_vocab', State.vocab);
            syncThemeSection();
        });
    });
    syncThemeSection();

    document.querySelectorAll('.diff-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
            audio.playClick();
            document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            State.diff = btn.dataset.diff;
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

    $('btn-start-game').addEventListener('click', () => { audio.playClick(); startFromMenu(); });
    const continueButton = $('btn-continue-saved');
    try {
        const saved = JSON.parse(localStorage.getItem('noitu_last_match'));
        if (saved && ['vs_bot', 'local', 'solo60'].includes(saved.mode) && ['auto', 'easy', 'medium', 'hard'].includes(saved.diff) && ['easy', 'hard'].includes(saved.rule)) {
            const modeName = saved.mode === 'vs_bot' ? '\u0110\u1ea5u Bot' : saved.mode === 'solo60' ? 'Solo 60 gi\u00e2y' : 'Hai ng\u01b0\u1eddi';
            continueButton.textContent = `▶ Chơi tiếp: ${modeName} · ${saved.diff === 'auto' ? 'Tự động' : saved.diff === 'easy' ? 'Dễ' : saved.diff === 'hard' ? 'Khó' : 'Vừa'} · ${saved.rule === 'hard' ? 'Đúng dấu' : 'Bỏ dấu'}`;
            continueButton.hidden = false;
            continueButton.addEventListener('click', () => {
                State.mode = saved.mode; State.diff = saved.diff; State.rule = saved.rule;
                syncThemeSection();
                document.querySelectorAll('.mode-card').forEach(card => card.classList.toggle('active', card.dataset.mode === saved.mode));
                document.querySelectorAll('.difficulty-btn, .diff-btn').forEach(button => button.classList.toggle('active', button.dataset.diff === saved.diff));
                document.querySelectorAll('.rule-btn').forEach(button => button.classList.toggle('active', button.dataset.rule === saved.rule));
                startFromMenu();
            });
        }
    } catch (e) {}

    // Form gõ từ
    $('word-form').addEventListener('submit', (e) => {
        e.preventDefault();
        if (composing) return; // đang gõ dở Telex/VNI/Gboard: chưa gửi
        submitWord($('word-input').value);
    });
    // Enter lúc IME đang soạn chữ chỉ để chốt chữ, không được gửi từ (Gboard báo keyCode 229)
    const wordInput = $('word-input');
    let composing = false;
    wordInput.addEventListener('compositionstart', () => { composing = true; });
    wordInput.addEventListener('compositionend', () => { composing = false; });
    wordInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (composing || e.isComposing || e.keyCode === 229)) e.preventDefault();
    });
    $('btn-hint').addEventListener('click', useHint);
    $('btn-skip').addEventListener('click', () => {
        if (!M || M.over || M.mode !== 'solo60' || M.soloSkips <= 0) return;
        M.soloSkips--;
        M.deadline = Math.max(Date.now(), M.deadline - 1000);
        let next = Dict.pickStart(M.rule, M.used);
        if (M.used.has(next)) {
            const available = Array.from(Dict.set).filter((word) => !M.used.has(word));
            next = available[Math.floor(Math.random() * available.length)];
        }
        if (!next) return;
        M.used.add(next);
        M.required = Dict.lastSyl(next);
        M.chain.push({ word: next, by: -1 });
        addChainChip(next, -1, 'B\u1ecf qua -1 gi\u00e2y');
        renderWord(next);
        renderTurn();
        onTick();
    });
    $('btn-exit-game').addEventListener('click', exitGame);

    // Kết quả
    $('btn-play-again').addEventListener('click', playAgain);
    $('btn-back-menu').addEventListener('click', backToMenu);
    $('btn-share').addEventListener('click', shareResult);

    // Phòng online
    $('btn-room-back').addEventListener('click', () => {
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
            $('tab-create').classList.toggle('hidden', tab.dataset.tab !== 'create');
            $('tab-join').classList.toggle('hidden', tab.dataset.tab !== 'join');
        });
    });
    $('btn-create-room').addEventListener('click', () => { audio.playClick(); NetworkManager.createRoom(); });
    $('btn-copy-link').addEventListener('click', () => {
        audio.playClick();
        const url = NetworkManager.getShareUrl();
        navigator.clipboard?.writeText(url).then(
            () => showToast('📋 Đã copy link mời bạn!'),
            () => showToast(`Mã phòng của bạn: ${NetworkManager.roomCode}`)
        );
    });
    $('btn-join-room').addEventListener('click', () => {
        audio.playClick();
        State.name = ($('input-name').value || '').trim().slice(0, 14) || 'Bạn';
        NetworkManager.joinRoom($('input-room-code').value);
    });
    // Danh sách "Phòng đang chờ": bấm Vào = điền mã + vào phòng
    if (window.RoomLobby) {
        RoomLobby.mount(document.getElementById('room-lobby'), {
            game: 'noitu',
            valid: (c) => /^[A-HJ-NP-Z2-9]{8}$/.test(c),
            exclude: () => NetworkManager.roomCode,
            onJoin: (code) => {
                audio.playClick();
                const inp = document.getElementById('input-room-code');
                if (inp) inp.value = code;
                State.name = ($('input-name').value || '').trim().slice(0, 14) || 'Bạn';
                NetworkManager.joinRoom(code);
            }
        });
    }
}

/* =========================================================
   KHỞI ĐỘNG: nạp từ điển rồi mở menu
   ========================================================= */
async function boot() {
    bindUI();
    document.addEventListener('visibilitychange', () => NetworkManager.notifyAway(document.hidden));
    $('input-name').value = loadSetting('noitu_name', '');
    $('input-name-room').value = $('input-name').value;
    State.name = ($('input-name').value || '').trim().slice(0, 14) || 'Bạn';
    // Đồng bộ ô tên ở menu và ở phòng chờ (khách vào bằng link không qua menu)
    [['input-name', 'input-name-room'], ['input-name-room', 'input-name']].forEach(([a, b]) => {
        $(a).addEventListener('input', () => {
            $(b).value = $(a).value;
            State.name = ($(a).value || '').trim().slice(0, 14) || 'Bạn';
            saveSetting('noitu_name', ($(a).value || '').trim().slice(0, 14));
        });
    });
    refreshBest();
    switchScreen('screen-loading');

    $('btn-retry-dict').addEventListener('click', () => { audio.playClick(); loadDictionary(); });
    $('btn-use-fallback').addEventListener('click', () => {
        audio.playClick();
        if (!Dict.applyFallback()) { showToast('Không có bản rút gọn, hãy thử lại!'); return; }
        showToast('⚠️ Đang dùng từ điển rút gọn (thiếu một số từ). Đấu online dễ lệch từ điển với đối thủ.');
        enterMenu();
    });
    loadDictionary();
}

function enterMenu() {
    switchScreen('screen-menu');
    NetworkManager.checkRoomFromUrl();
}

/** Nạp (hoặc nạp lại) các shard từ điển lỗi; lỗi thì hiện cảnh báo + nút "Thử lại". */
async function loadDictionary() {
    $('btn-retry-dict').classList.add('hidden');
    $('btn-use-fallback').classList.add('hidden');
    switchScreen('screen-loading');
    const ok = await Dict.loadAll((done, total) => {
        const pct = Math.round((done / total) * 100);
        $('loading-bar').style.transform = 'scaleX(' + (Math.max(0, Math.min(100, pct)) / 100).toFixed(4) + ')';
        $('loading-text').textContent = `Đang nạp từ điển... ${pct}%`;
    });
    if (ok) { enterMenu(); return; }
    $('loading-text').textContent = `⚠️ Không nạp được ${Dict.failedLetters.length}/${Dict.LETTERS.length} phần từ điển (mạng yếu?). Hãy thử lại.`;
    $('btn-retry-dict').classList.remove('hidden');
    if (typeof DICT_FALLBACK_WORDS !== 'undefined') $('btn-use-fallback').classList.remove('hidden');
}

window.getAIHintContext = function () { return M && M.required || ''; };
window.addEventListener('DOMContentLoaded', function () { if (window.MiniAIHint) window.MiniAIHint.init('noitu'); });
window.addEventListener('DOMContentLoaded', boot);
