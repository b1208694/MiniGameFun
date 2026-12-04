/**
 * ai-bot.js – Trí tuệ nhân tạo Bot AI Cờ Caro (Gomoku) Đỉnh Cao
 * Hỗ trợ 3 cấp độ:
 * - 🐌 Ốc Sên (Dễ): Thân thiện, cho người mới làm quen, thi thoảng đi sơ hở để người chơi thắng
 * - 🦊 Cáo Ranh (Vừa): Đánh bài bản, biết chặn 3, chặn 4, tìm thế cờ công thủ toàn diện
 * - 🐉 Rồng Lửa (Khó): Trí tuệ kiện tướng! Đánh giá thế cờ đa tầng, đòn kép (3-3, 4-3), Minimax Lookahead
 */

class CaroAI {
    constructor(difficulty = 'medium') {
        this.difficulty = difficulty;
        this.config = {
            easy:   { name: '🐌 Ốc Sên',   delay: [600, 1100] },
            medium: { name: '🦊 Cáo Ranh',  delay: [500,  900] },
            hard:   { name: '🐉 Rồng Lửa', delay: [400,  700] },
        };

        // Bảng điểm đánh giá thế cờ (Heuristic Pattern Scores)
        this.SCORE = {
            FIVE:         10000000, // 5 quân liên tiếp (Thắng ngay)
            OPEN_FOUR:     2000000, // 4 quân hở 2 đầu (Chắc chắn thắng ván sau)
            BLOCKED_FOUR:   250000, // 4 quân hở 1 đầu (Đối thủ bắt buộc phải đỡ)
            OPEN_THREE:      80000, // 3 quân hở 2 đầu (Cực kỳ nguy hiểm)
            BLOCKED_THREE:    6000, // 3 quân hở 1 đầu
            OPEN_TWO:         2000, // 2 quân hở 2 đầu
            BLOCKED_TWO:       200, // 2 quân hở 1 đầu
            OPEN_ONE:           20, // 1 quân đơn lẻ
        };

        // Trọng số ưu tiên vị trí trung tâm bàn cờ (từ 0 đến 7)
        this.centerWeights = this._generateCenterWeights();
    }

    _generateCenterWeights() {
        const weights = Array.from({ length: 15 }, () => Array(15).fill(0));
        for (let r = 0; r < 15; r++) {
            for (let c = 0; c < 15; c++) {
                const dist = Math.max(Math.abs(r - 7), Math.abs(c - 7));
                weights[r][c] = (7 - dist) * 8; // Càng gần tâm (7,7) điểm càng cao
            }
        }
        return weights;
    }

    setDifficulty(diff) {
        if (this.config[diff]) {
            this.difficulty = diff;
        }
    }

    getInfo() {
        return this.config[this.difficulty];
    }

    /**
     * Lấy nước đi tốt nhất của Bot AI
     * @param {number[][]} board - Bàn cờ 15×15 (0=trống, 1=Người chơi/X, 2=Bot/O)
     * @param {number} aiPlayer - Số hiệu của Bot (mặc định là 2)
     * @returns {{row: number, col: number}}
     */
    getMove(board, aiPlayer = 2) {
        const humanPlayer = aiPlayer === 1 ? 2 : 1;
        const candidates = this._getCandidates(board);

        // Trường hợp bàn cờ trống hoàn toàn: đánh ngay vào tâm (7, 7)
        if (candidates.length === 0) {
            return { row: 7, col: 7 };
        }

        // Nếu chỉ có 1 ứng viên duy nhất
        if (candidates.length === 1) {
            return candidates[0];
        }

        switch (this.difficulty) {
            case 'easy':
                return this._getMoveEasy(board, candidates, aiPlayer, humanPlayer);
            case 'medium':
                return this._getMoveMedium(board, candidates, aiPlayer, humanPlayer);
            case 'hard':
            default:
                return this._getMoveHard(board, candidates, aiPlayer, humanPlayer);
        }
    }

    /* ═══════════════════════════════════════════
       1. CẤP ĐỘ DỄ (🐌 ỐC SÊN)
    ═══════════════════════════════════════════ */
    _getMoveEasy(board, candidates, aiPlayer, humanPlayer) {
        // 1. Kiểm tra nếu Bot có nước thắng ngay (5 liên tiếp) -> Thắng luôn
        for (const cand of candidates) {
            if (this._checkWinMove(board, cand.row, cand.col, aiPlayer)) {
                return cand;
            }
        }

        // 2. Kiểm tra nếu Đối thủ có nước thắng ngay -> Có 65% xác suất nhận ra để chặn
        for (const cand of candidates) {
            if (this._checkWinMove(board, cand.row, cand.col, humanPlayer)) {
                if (Math.random() < 0.65) return cand;
            }
        }

        // 3. Với tỉ lệ 35%, Bot đánh ngẫu nhiên vào các ô gần để người chơi dễ chiến thắng
        if (Math.random() < 0.35) {
            return candidates[Math.floor(Math.random() * candidates.length)];
        }

        // 4. Đánh nước có điểm tương đối
        const scored = candidates.map(pos => ({
            ...pos,
            score: this._evaluatePosition(board, pos.row, pos.col, aiPlayer, humanPlayer, 0.9)
        }));
        scored.sort((a, b) => b.score - a.score);

        // Chọn trong top 3 nước tốt nhất
        const topPool = scored.slice(0, Math.min(3, scored.length));
        return topPool[Math.floor(Math.random() * topPool.length)];
    }

    /* ═══════════════════════════════════════════
       2. CẤP ĐỘ VỪA (🦊 CÁO RANH)
    ═══════════════════════════════════════════ */
    _getMoveMedium(board, candidates, aiPlayer, humanPlayer) {
        // 1. Thắng ngay nếu có 5
        for (const cand of candidates) {
            if (this._checkWinMove(board, cand.row, cand.col, aiPlayer)) {
                return cand;
            }
        }

        // 2. Chặn đối thủ nếu đối thủ sắp nối 5
        for (const cand of candidates) {
            if (this._checkWinMove(board, cand.row, cand.col, humanPlayer)) {
                return cand;
            }
        }

        // 3. Đánh giá tất cả vị trí bằng Heuristic đa hướng
        let bestScore = -Infinity;
        let bestMoves = [];

        for (const pos of candidates) {
            // Hệ số phòng thủ 1.15 để chú trọng chặn đối thủ
            const score = this._evaluatePosition(board, pos.row, pos.col, aiPlayer, humanPlayer, 1.15);
            if (score > bestScore) {
                bestScore = score;
                bestMoves = [pos];
            } else if (score === bestScore) {
                bestMoves.push(pos);
            }
        }

        return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }

    /* ═══════════════════════════════════════════
       3. CẤP ĐỘ KHÓ (🐉 RỒNG LỬA – KIỆN TƯỚNG)
    ═══════════════════════════════════════════ */
    _getMoveHard(board, candidates, aiPlayer, humanPlayer) {
        // BƯỚC 1: Kiểm tra nước thắng tuyệt đối (5 quân)
        for (const cand of candidates) {
            if (this._checkWinMove(board, cand.row, cand.col, aiPlayer)) {
                return cand;
            }
        }

        // BƯỚC 2: Chặn đối thủ nối 5 ngay lập tức
        for (const cand of candidates) {
            if (this._checkWinMove(board, cand.row, cand.col, humanPlayer)) {
                return cand;
            }
        }

        // BƯỚC 3: Kiểm tra nước cờ sát thủ "4 hở 2 đầu" hoặc đòn tấn công kép
        for (const cand of candidates) {
            const pattern = this._getPointPatterns(board, cand.row, cand.col, aiPlayer);
            if (pattern.openFour > 0 || (pattern.blockedFour + pattern.openThree >= 2)) {
                return cand; // Nước cờ tất thắng!
            }
        }

        // BƯỚC 4: Chặn đối thủ nếu đối thủ có thể tạo ra đòn kép hoặc 4 hở
        let urgentBlocks = [];
        for (const cand of candidates) {
            const hPattern = this._getPointPatterns(board, cand.row, cand.col, humanPlayer);
            if (hPattern.openFour > 0 || (hPattern.blockedFour + hPattern.openThree >= 2)) {
                urgentBlocks.push(cand);
            }
        }
        if (urgentBlocks.length > 0) {
            return urgentBlocks[0]; // Chặn ngay tử huyệt!
        }

        // BƯỚC 5: Minimax nông (Lookahead 2 nước) trên Top các nước đi tiềm năng nhất
        // Sắp xếp ứng viên theo Heuristic tĩnh để tỉa nhánh
        const scoredCandidates = candidates.map(pos => ({
            ...pos,
            score: this._evaluatePosition(board, pos.row, pos.col, aiPlayer, humanPlayer, 1.35)
        })).sort((a, b) => b.score - a.score);

        // Lấy top 8 nước đi sáng giá nhất để phân tích sâu
        const topCandidates = scoredCandidates.slice(0, Math.min(8, scoredCandidates.length));

        let bestVal = -Infinity;
        let bestMove = topCandidates[0];

        for (const move of topCandidates) {
            // Thử Bot đánh nước này
            board[move.row][move.col] = aiPlayer;

            // Tìm phản ứng phòng thủ/phản công tốt nhất của đối thủ
            const oppCandidates = this._getCandidates(board).slice(0, 6);
            let worstHumanReply = -Infinity;

            for (const hMove of oppCandidates) {
                const hScore = this._evaluatePosition(board, hMove.row, hMove.col, humanPlayer, aiPlayer, 1.2);
                if (hScore > worstHumanReply) {
                    worstHumanReply = hScore;
                }
            }

            // Hoàn tác
            board[move.row][move.col] = 0;

            // Điểm tổng thể = Điểm lợi thế của Bot - Điểm nguy cơ từ phản ứng của đối thủ
            const totalValue = move.score - worstHumanReply * 0.7;
            if (totalValue > bestVal) {
                bestVal = totalValue;
                bestMove = move;
            }
        }

        return bestMove;
    }

    /* ═══════════════════════════════════════════
       HÀM ĐÁNH GIÁ THẾ CỜ (HEURISTIC EVALUATOR)
    ═══════════════════════════════════════════ */

    /**
     * Đánh giá tổng điểm lợi thế tại một ô cờ
     */
    _evaluatePosition(board, row, col, myPlayer, oppPlayer, defenseWeight = 1.2) {
        // 1. Điểm Tấn công nếu ta đánh vào ô này
        const myPatterns = this._getPointPatterns(board, row, col, myPlayer);
        const attackScore = this._scorePatterns(myPatterns, true);

        // 2. Điểm Phòng thủ nếu đối thủ đánh vào ô này (phá thế đối thủ)
        const oppPatterns = this._getPointPatterns(board, row, col, oppPlayer);
        const defenseScore = this._scorePatterns(oppPatterns, false);

        // 3. Điểm vị trí trung tâm bàn cờ
        const centerScore = this.centerWeights[row][col];

        return attackScore + (defenseScore * defenseWeight) + centerScore;
    }

    /**
     * Quy đổi các chuỗi thế cờ thành điểm số cụ thể
     */
    _scorePatterns(p, isAttack) {
        let score = 0;

        if (p.five > 0) return this.SCORE.FIVE;
        if (p.openFour > 0) return this.SCORE.OPEN_FOUR;
        if (p.blockedFour > 0) score += this.SCORE.BLOCKED_FOUR * p.blockedFour;
        if (p.openThree > 0) score += this.SCORE.OPEN_THREE * p.openThree;
        if (p.blockedThree > 0) score += this.SCORE.BLOCKED_THREE * p.blockedThree;
        if (p.openTwo > 0) score += this.SCORE.OPEN_TWO * p.openTwo;
        if (p.blockedTwo > 0) score += this.SCORE.BLOCKED_TWO * p.blockedTwo;
        if (p.openOne > 0) score += this.SCORE.OPEN_ONE * p.openOne;

        // Thưởng điểm siêu lớn cho Đòn Kép (Double Threats)
        // Ví dụ: Tạo đồng thời hai đường 3 mở (3-3), hoặc 4 mở + 3 mở (4-3)
        if (p.openThree >= 2) {
            score += isAttack ? 1500000 : 1200000;
        }
        if (p.blockedFour >= 1 && p.openThree >= 1) {
            score += isAttack ? 1800000 : 1400000;
        }
        if (p.blockedFour >= 2) {
            score += isAttack ? 1800000 : 1400000;
        }

        return score;
    }

    /**
     * Quét 4 hướng từ ô (row, col) để đếm các chuỗi hình cờ
     */
    _getPointPatterns(board, row, col, player) {
        const patterns = {
            five: 0,
            openFour: 0,
            blockedFour: 0,
            openThree: 0,
            blockedThree: 0,
            openTwo: 0,
            blockedTwo: 0,
            openOne: 0
        };

        const directions = [
            [0, 1],   // Ngang →
            [1, 0],   // Dọc ↓
            [1, 1],   // Chéo chính ↘
            [1, -1]   // Chéo phụ ↙
        ];

        for (const [dr, dc] of directions) {
            let count = 1;      // Tính cả quân ta giả định đặt tại (row, col)
            let openEnds = 0;   // Số đầu thông thoáng không bị chặn

            // 1. Quét theo chiều thuận
            let r = row + dr;
            let c = col + dc;
            while (r >= 0 && r < 15 && c >= 0 && c < 15 && board[r][c] === player) {
                count++;
                r += dr;
                c += dc;
            }
            if (r >= 0 && r < 15 && c >= 0 && c < 15 && board[r][c] === 0) {
                openEnds++;
            }

            // 2. Quét theo chiều nghịch
            r = row - dr;
            c = col - dc;
            while (r >= 0 && r < 15 && c >= 0 && c < 15 && board[r][c] === player) {
                count++;
                r -= dr;
                c -= dc;
            }
            if (r >= 0 && r < 15 && c >= 0 && c < 15 && board[r][c] === 0) {
                openEnds++;
            }

            // Phân loại thế cờ theo độ dài và số đầu mở
            if (count >= 5) {
                patterns.five++;
            } else if (count === 4) {
                if (openEnds === 2) patterns.openFour++;
                else if (openEnds === 1) patterns.blockedFour++;
            } else if (count === 3) {
                if (openEnds === 2) patterns.openThree++;
                else if (openEnds === 1) patterns.blockedThree++;
            } else if (count === 2) {
                if (openEnds === 2) patterns.openTwo++;
                else if (openEnds === 1) patterns.blockedTwo++;
            } else if (count === 1) {
                if (openEnds === 2) patterns.openOne++;
            }
        }

        return patterns;
    }

    /**
     * Kiểm tra nhanh xem nếu đặt quân vào (row, col) thì có thắng ngay (>= 5 liên tiếp) không
     */
    _checkWinMove(board, row, col, player) {
        const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];
        const rule = this.rule || (typeof window !== 'undefined' && window.caroRuleProvider ? window.caroRuleProvider() : 'free');
        for (const [dr, dc] of directions) {
            let count = 1;
            let r = row + dr, c = col + dc;
            while (r >= 0 && r < 15 && c >= 0 && c < 15 && board[r][c] === player) { count++; r += dr; c += dc; }
            const endA = board[r]?.[c];
            r = row - dr; c = col - dc;
            while (r >= 0 && r < 15 && c >= 0 && c < 15 && board[r][c] === player) { count++; r -= dr; c -= dc; }
            const endB = board[r]?.[c];
            if (count < 5) continue;
            if (rule === 'exact' && count !== 5) continue;
            if (rule === 'blocked' && endA && endA !== player && endB && endB !== player) continue;
            return true;
        }
        return false;
    }


    /* ═══════════════════════════════════════════
       4. TÌM KIẾM ALPHA-BETA (chạy trong Web Worker)
       Lặp sâu dần 2 → maxDepth, dừng khi hết thời gian; trả về nước tốt nhất của độ sâu đã xong.
    ═══════════════════════════════════════════ */
    searchMove(board, aiPlayer = 2, opts = {}) {
        const opp = aiPlayer === 1 ? 2 : 1;
        const timeMs = opts.timeMs || 1200;
        const maxDepth = opts.maxDepth || 6;
        if (opts.rule) this.rule = opts.rule;
        this._deadline = Date.now() + timeMs;
        this._timedOut = false;
        this._nodes = 0;

        const b = board.map((row) => row.slice());
        const cands = this._getCandidates(b);
        if (!cands.length) return { row: 7, col: 7 };
        for (const c of cands) if (this._checkWinMove(b, c.row, c.col, aiPlayer)) return c;
        for (const c of cands) if (this._checkWinMove(b, c.row, c.col, opp)) return c;

        let rootMoves = this._orderMoves(b, cands, aiPlayer, opp).slice(0, 14);
        let best = rootMoves[0];
        for (let depth = 2; depth <= maxDepth; depth++) {
            let bestV = -Infinity;
            let bestD = null;
            let alpha = -Infinity;
            for (const m of rootMoves) {
                b[m.row][m.col] = aiPlayer;
                const v = -this._negamax(b, depth - 1, -Infinity, -alpha, opp, aiPlayer, m);
                b[m.row][m.col] = 0;
                if (this._timedOut) break;
                if (v > bestV) { bestV = v; bestD = m; }
                if (v > alpha) alpha = v;
            }
            if (this._timedOut || !bestD) break;
            best = bestD;
            rootMoves = [bestD, ...rootMoves.filter((m) => m !== bestD)];
            if (bestV >= this.SCORE.FIVE / 2) break; // đã thấy đường thắng
        }
        return { row: best.row, col: best.col };
    }

    _orderMoves(b, cands, me, opp) {
        return cands
            .map((p) => ({ row: p.row, col: p.col, s: this._evaluatePosition(b, p.row, p.col, me, opp, 1.2) }))
            .sort((x, y) => y.s - x.s);
    }

    /** Giá trị theo góc nhìn của `player` (người sắp đi); `prev` đã vừa đánh nước `last`. */
    _negamax(b, depth, alpha, beta, player, prev, last) {
        if ((++this._nodes & 255) === 0 && Date.now() > this._deadline) this._timedOut = true;
        if (this._timedOut) return 0;
        const WIN = this.SCORE.FIVE;
        if (this._checkWinMove(b, last.row, last.col, prev)) return -(WIN + depth);
        if (depth === 0) return this._evalBoard(b, player);

        const cands = this._getCandidates(b);
        if (!cands.length) return 0;
        let moves = this._orderMoves(b, cands, player, prev);
        if (this._checkWinMove(b, moves[0].row, moves[0].col, player)) return WIN + depth;
        const must = cands.find((c) => this._checkWinMove(b, c.row, c.col, prev));
        if (must) moves = [must];
        else moves = moves.slice(0, depth >= 3 ? 9 : 7);

        let best = -Infinity;
        for (const m of moves) {
            b[m.row][m.col] = player;
            const v = -this._negamax(b, depth - 1, -beta, -alpha, prev, player, m);
            b[m.row][m.col] = 0;
            if (this._timedOut) return 0;
            if (v > best) best = v;
            if (v > alpha) alpha = v;
            if (alpha >= beta) break;
        }
        return best;
    }

    /** Điểm thế cờ toàn bàn: (quân của `me`) − (quân đối thủ), quét 4 hướng theo từng chuỗi liên tiếp. */
    _evalBoard(b, me) {
        const S = this.SCORE;
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        let total = 0;
        for (let r = 0; r < 15; r++) {
            for (let c = 0; c < 15; c++) {
                const p = b[r][c];
                if (!p) continue;
                for (const [dr, dc] of dirs) {
                    const pr = r - dr, pc = c - dc;
                    if (pr >= 0 && pr < 15 && pc >= 0 && pc < 15 && b[pr][pc] === p) continue; // không phải đầu chuỗi
                    let len = 1, nr = r + dr, nc = c + dc;
                    while (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && b[nr][nc] === p) { len++; nr += dr; nc += dc; }
                    let open = 0;
                    if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && b[nr][nc] === 0) open++;
                    if (pr >= 0 && pr < 15 && pc >= 0 && pc < 15 && b[pr][pc] === 0) open++;
                    let v = 0;
                    if (len >= 5) v = S.FIVE;
                    else if (len === 4) v = open === 2 ? S.OPEN_FOUR : open === 1 ? S.BLOCKED_FOUR : 0;
                    else if (len === 3) v = open === 2 ? S.OPEN_THREE : open === 1 ? S.BLOCKED_THREE : 0;
                    else if (len === 2) v = open === 2 ? S.OPEN_TWO : open === 1 ? S.BLOCKED_TWO : 0;
                    else v = open === 2 ? S.OPEN_ONE : 0;
                    total += p === me ? v : -v * 1.1;
                }
            }
        }
        return total;
    }

    /**
     * Lấy danh sách các ô trống lân cận có ý nghĩa chiến thuật (bán kính 2 ô quanh các quân đã đánh)
     */
    _getCandidates(board) {
        const candidateSet = new Set();
        let hasStones = false;

        for (let r = 0; r < 15; r++) {
            for (let c = 0; c < 15; c++) {
                if (board[r][c] !== 0) {
                    hasStones = true;
                    // Lấy tất cả các ô trống trong bán kính 2 ô
                    for (let dr = -2; dr <= 2; dr++) {
                        for (let dc = -2; dc <= 2; dc++) {
                            const nr = r + dr;
                            const nc = c + dc;
                            if (nr >= 0 && nr < 15 && nc >= 0 && nc < 15 && board[nr][nc] === 0) {
                                candidateSet.add(`${nr},${nc}`);
                            }
                        }
                    }
                }
            }
        }

        if (!hasStones) return [];

        return Array.from(candidateSet).map(key => {
            const [row, col] = key.split(',').map(Number);
            return { row, col };
        });
    }
}

// Khởi tạo đối tượng Bot AI toàn cục (trong Web Worker không có `window`)
if (typeof window !== 'undefined') window.caroAI = new CaroAI();
