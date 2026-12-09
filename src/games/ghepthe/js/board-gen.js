/**
 * board-gen.js - Sinh bàn Ghép Thẻ (hàm thuần, không đụng DOM): dùng cho ván chơi và ảnh xem trước.
 *  - 7 bố cục cổ điển theo cấp (giữ nguyên từ game.js cũ) + bàn có hình theo chủ đề (mặt nạ).
 *  - Chồng thẻ: nhiều thẻ cùng một chỗ, chỉ thấy thẻ trên cùng.
 *  - Gán loại thẻ theo một thứ tự gỡ hợp lệ (từng bộ 3 liên tiếp) => bàn luôn có lời giải.
 *  - Thẻ úp (ẩn hình khi còn bị đè) và thẻ đóng băng (chỉ đóng băng thẻ chắc chắn tan được trong lời giải).
 * Nạp TRƯỚC game.js và lobby.js.
 */
(function (global) {
    'use strict';

    var TILE_W = 50, TILE_H = 56;
    // Thẻ B đè thẻ A: B ở tầng cao hơn và chồng lên đủ nhiều (giống updateOverlaps trong game.js)
    function covers(b, a, tw, th) {
        return b.layer > a.layer && Math.abs(b.x - a.x) < tw - 6 && Math.abs(b.y - a.y) < th - 6;
    }

    /** 7 bố cục cổ điển (màn 1..7) */
    function classicPositions(levelNumber, boardWidth, boardHeight, tw, th) {
        const cx = boardWidth  / 2 - tw / 2;
        const cy = boardHeight / 2 - th / 2 - 15;
        const positions = [];

        if (levelNumber === 1) {
            // ── Màn 1: Kim tự tháp 2 tầng cực nhỏ, 9 thẻ ──────────────────
            // Tầng 0: 6 thẻ hình vòng cung
            const ring = [
                { x: cx - 60, y: cy - 50 }, { x: cx + 60, y: cy - 50 },
                { x: cx - 60, y: cy + 50 }, { x: cx + 60, y: cy + 50 },
                { x: cx,      y: cy - 70 }, { x: cx,      y: cy + 70 }
            ];
            ring.forEach(p => positions.push({ ...p, layer: 0 }));
            // Tầng 1: 2 thẻ giữa
            positions.push({ x: cx - 28, y: cy, layer: 1 });
            positions.push({ x: cx + 28, y: cy, layer: 1 });
            // Tầng 2: đỉnh
            positions.push({ x: cx, y: cy, layer: 2 });

        } else if (levelNumber === 2) {
            // ── Màn 2: Hoa sen 3 tầng, 18 thẻ (4 loại thẻ) ─────────────────
            // Tầng 0: 10 thẻ
            for (let r of [-1, 0, 1]) {
                for (let c of [-1, 0, 1]) {
                    if (r !== 0 || c !== 0) {
                        positions.push({ x: cx + c * 48, y: cy + r * 50, layer: 0 });
                    }
                }
            }
            positions.push({ x: cx - 96, y: cy, layer: 0 });
            positions.push({ x: cx + 96, y: cy, layer: 0 });
            // Tầng 1: 6 thẻ đè lên
            positions.push({ x: cx, y: cy - 36, layer: 1 });
            positions.push({ x: cx, y: cy + 36, layer: 1 });
            positions.push({ x: cx - 36, y: cy, layer: 1 });
            positions.push({ x: cx + 36, y: cy, layer: 1 });
            positions.push({ x: cx - 24, y: cy - 24, layer: 1 });
            positions.push({ x: cx + 24, y: cy + 24, layer: 1 });
            // Tầng 2: 2 thẻ ở đỉnh giữa
            positions.push({ x: cx - 14, y: cy, layer: 2 });
            positions.push({ x: cx + 14, y: cy, layer: 2 });

        } else if (levelNumber === 3) {
            // ── Màn 3: Tháp trung tâm 3 tầng + 2 cánh bên, 27 thẻ (5 loại) ──
            // Tầng 0: Lưới 3x3 = 9 thẻ
            for (let r = -1; r <= 1; r++) {
                for (let c = -1; c <= 1; c++) {
                    positions.push({ x: cx + c * 44, y: cy + r * 46, layer: 0 });
                }
            }
            // Tầng 1: Lưới 2x2 = 4 thẻ
            for (let r of [-0.5, 0.5]) {
                for (let c of [-0.5, 0.5]) {
                    positions.push({ x: cx + c * 44, y: cy + r * 46, layer: 1 });
                }
            }
            // Tầng 2: 3 thẻ tam giác
            positions.push({ x: cx, y: cy - 20, layer: 2 });
            positions.push({ x: cx - 20, y: cy + 20, layer: 2 });
            positions.push({ x: cx + 20, y: cy + 20, layer: 2 });
            // Tầng 3: 1 thẻ đỉnh chóp
            positions.push({ x: cx, y: cy, layer: 3 });
            // Cánh trái: 5 thẻ xếp bậc
            for (let i = 0; i < 5; i++) {
                positions.push({ x: 18 + (i % 2) * 6, y: cy - 50 + i * 24, layer: i });
            }
            // Cánh phải: 5 thẻ xếp bậc
            for (let i = 0; i < 5; i++) {
                positions.push({ x: boardWidth - tw - 18 - (i % 2) * 6, y: cy - 50 + i * 24, layer: i });
            }

        } else if (levelNumber === 4) {
            // ── Màn 4: Tháp 4 tầng + 2 cánh, 36 thẻ (6 loại thẻ) ───────────
            // Tầng 0: 14 thẻ
            for (let r = -1; r <= 1; r++) {
                for (let c = -1; c <= 1; c++) {
                    positions.push({ x: cx + c * 42, y: cy + r * 44, layer: 0 });
                }
            }
            for (let [r, c] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1.5, -1.5]]) {
                positions.push({ x: cx + c * 42, y: cy + r * 44, layer: 0 });
            }
            // Tầng 1: 9 thẻ
            for (let [r, c] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, -1], [0, 1], [-1, 0], [1, 0], [0, 0]]) {
                positions.push({ x: cx + c * 38, y: cy + r * 40, layer: 1 });
            }
            // Tầng 2: 4 thẻ
            for (let [r, c] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
                positions.push({ x: cx + c * 34, y: cy + r * 36, layer: 2 });
            }
            // Tầng 3: 1 thẻ
            positions.push({ x: cx, y: cy, layer: 3 });
            // Cánh trái: 4 thẻ
            for (let i = 0; i < 4; i++) {
                positions.push({ x: 16 + i * 4, y: cy - 40 + i * 26, layer: i });
            }
            // Cánh phải: 4 thẻ
            for (let i = 0; i < 4; i++) {
                positions.push({ x: boardWidth - tw - 16 - i * 4, y: cy - 40 + i * 26, layer: i });
            }

        } else if (levelNumber === 5) {
            // ── Màn 5: Tháp kim tự tháp dày đặc + 2 cánh đôi, 51 thẻ (7 loại) ──
            // Tầng 0: 16 thẻ
            for (let r = -2; r <= 2; r++) {
                for (let c = -2; c <= 2; c++) {
                    if (Math.abs(r) + Math.abs(c) <= 3 && !(r === 0 && c === 0)) {
                        positions.push({ x: cx + c * 40, y: cy + r * 42, layer: 0 });
                    }
                }
            }
            // Tầng 1: 9 thẻ lệch
            for (let r of [-1, 0, 1]) {
                for (let c of [-1, 0, 1]) {
                    positions.push({ x: cx + (c - 0.5) * 36, y: cy + (r - 0.5) * 38, layer: 1 });
                }
            }
            // Tầng 2: 5 thẻ
            for (let [r, c] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0, 0]]) {
                positions.push({ x: cx + c * 34, y: cy + r * 36, layer: 2 });
            }
            // Tầng 3: 2 thẻ đỉnh
            positions.push({ x: cx - 16, y: cy, layer: 3 });
            positions.push({ x: cx + 16, y: cy, layer: 3 });
            // Cánh trái & phải 2 cột
            for (let i = 0; i < 4; i++) {
                positions.push({ x: 16 + i * 3, y: cy - 55 + i * 6, layer: i });
                positions.push({ x: 16 + i * 3, y: cy + 35 - i * 6, layer: i });
                positions.push({ x: boardWidth - tw - 16 - i * 3, y: cy - 55 + i * 6, layer: i });
                positions.push({ x: boardWidth - tw - 16 - i * 3, y: cy + 35 - i * 6, layer: i });
            }

        } else if (levelNumber === 6) {
            // ── Màn 6: Tháp 5 tầng kịch tính + 4 cột cánh bên, 66 thẻ (8 loại) ──
            // Tầng 0: 18 thẻ
            for (let r = -2; r <= 2; r++) {
                for (let c = -2; c <= 2; c++) {
                    if (Math.abs(r) + Math.abs(c) <= 3) {
                        positions.push({ x: cx + c * 38, y: cy + r * 40, layer: 0 });
                    }
                }
            }
            positions.push({ x: cx, y: cy - 110, layer: 0 });
            positions.push({ x: cx, y: cy + 110, layer: 0 });
            positions.push({ x: cx - 110, y: cy, layer: 0 });
            positions.push({ x: cx + 110, y: cy, layer: 0 });
            // Tầng 1: 12 thẻ
            for (let r of [-1.5, -0.5, 0.5, 1.5]) {
                for (let c of [-1, 0, 1]) {
                    positions.push({ x: cx + c * 38, y: cy + r * 38, layer: 1 });
                }
            }
            // Tầng 2: 8 thẻ
            for (let [r, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [-0.5, 0], [0.5, 0], [0, -0.5], [0, 0.5]]) {
                positions.push({ x: cx + c * 34, y: cy + r * 34, layer: 2 });
            }
            // Tầng 3: 4 thẻ
            for (let [r, c] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
                positions.push({ x: cx + c * 30, y: cy + r * 30, layer: 3 });
            }
            // Tầng 4: 1 thẻ đỉnh cao nhất
            positions.push({ x: cx, y: cy, layer: 4 });
            // Cánh trái & phải 4 cột bài
            for (let i = 0; i < 4; i++) {
                positions.push({ x: 16 + i * 3, y: cy - 60 + i * 6, layer: i });
                positions.push({ x: 16 + i * 3, y: cy + 40 - i * 6, layer: i });
                positions.push({ x: boardWidth - tw - 16 - i * 3, y: cy - 60 + i * 6, layer: i });
                positions.push({ x: boardWidth - tw - 16 - i * 3, y: cy + 40 - i * 6, layer: i });
            }

        } else {
            // ── Màn 7: Huyền Thoại — tháp 5 tầng full + cánh bên lớn ───────
            const sp = 38;
            // Tầng 0: diamond 5×5 bầu dục lớn
            for (let r = -2; r <= 2; r++)
                for (let c = -2; c <= 2; c++)
                    if (Math.abs(r) + Math.abs(c) <= 3)
                        positions.push({ x: cx + c * sp, y: cy + r * sp, layer: 0 });
            // Tầng 1: 4×4 lệch
            for (let r = -1.5; r <= 1.5; r++)
                for (let c = -1.5; c <= 1.5; c++)
                    positions.push({ x: cx + c * sp, y: cy + r * sp, layer: 1 });
            // Tầng 2: 3×3
            for (let r = -1; r <= 1; r++)
                for (let c = -1; c <= 1; c++)
                    positions.push({ x: cx + c * sp, y: cy + r * sp, layer: 2 });
            // Tầng 3: 2×2
            [[-0.5,-0.5],[0.5,-0.5],[-0.5,0.5],[0.5,0.5]].forEach(([r,c]) =>
                positions.push({ x: cx + c * sp, y: cy + r * sp, layer: 3 }));
            // Tầng 4: đỉnh
            positions.push({ x: cx, y: cy, layer: 4 });
            // Cánh trái
            for (let i = 0; i < 4; i++) {
                positions.push({ x: 16 + i * 4, y: cy + 60 + i * 4, layer: i });
                positions.push({ x: 16 + i * 4, y: cy - 60 - i * 4, layer: i });
            }
            // Cánh phải
            for (let i = 0; i < 4; i++) {
                positions.push({ x: boardWidth - tw - 16 - i * 4, y: cy + 60 + i * 4, layer: i });
                positions.push({ x: boardWidth - tw - 16 - i * 4, y: cy - 60 - i * 4, layer: i });
            }
        }
        return positions;
    }

    /* ---- Bàn có hình theo chủ đề: mặt nạ 7 cột × tối đa 6 hàng, X = có thẻ ---- */
    var MASKS = {
        bowl: { name: 'bát phở', rows: ['XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '.XXXXX.'] },
        paw: { name: 'dấu chân', rows: ['.XX.XX.', '.XX.XX.', '.......', '.XXXXX.', 'XXXXXXX', 'XXXXXXX'] },
        strawberry: { name: 'quả dâu', rows: ['.XXXXX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'] },
        cake: { name: 'bánh kem', rows: ['...X...', '..XXX..', '.XXXXX.', '.XXXXX.', 'XXXXXXX', 'XXXXXXX'] },
        lantern: { name: 'đèn lồng', rows: ['...X...', '.XXXXX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '...X...'] },
        fish: { name: 'chú cá', rows: ['.XXX...', 'XXXXX.X', 'XXXXXXX', 'XXXXX.X', '.XXX...'] },
        rocket: { name: 'tên lửa', rows: ['...X...', '..XXX..', '..XXX..', '.XXXXX.', 'XXXXXXX', 'X.XXX.X'] },
        ball: { name: 'quả bóng', rows: ['..XXX..', '.XXXXX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..'] },
        crown: { name: 'vương miện', rows: ['X..X..X', 'XX.X.XX', 'XXXXXXX', 'XXXXXXX', 'XXXXXXX', '.XXXXX.'] }
    };
    var STEP_X = 46, STEP_Y = 52; // nửa bước: 23 / 26 → tầng trên đè đúng 4 thẻ dưới

    /** Tầng 0 = mặt nạ; tầng L+1 đặt lệch nửa bước, chỉ ở chỗ có đủ 4 thẻ tầng L bên dưới (kim tự tháp) */
    function maskPositions(maskId, boardWidth, boardHeight, tw, th, maxLayers) {
        var mask = MASKS[maskId];
        if (!mask) return null;
        var rows = mask.rows, nr = rows.length, nc = rows[0].length;
        var key = function (x, y) { return x + ',' + y; };
        var layer = new Map();
        for (var r = 0; r < nr; r++) for (var c = 0; c < nc; c++) if (rows[r][c] === 'X') layer.set(key(2 * c, 2 * r), [2 * c, 2 * r]);
        var w = (nc - 1) * STEP_X + tw, h = (nr - 1) * STEP_Y + th;
        var ox = (boardWidth - w) / 2, oy = Math.max(4, (boardHeight - h) / 2 - 10);
        var positions = [];
        for (var L = 0; L < Math.max(1, maxLayers) && layer.size; L++) {
            layer.forEach(function (p) { positions.push({ x: ox + p[0] * STEP_X / 2, y: oy + p[1] * STEP_Y / 2, layer: L }); });
            var next = new Map();
            layer.forEach(function (p) {
                var x = p[0], y = p[1];
                if (layer.has(key(x + 2, y)) && layer.has(key(x, y + 2)) && layer.has(key(x + 2, y + 2))) next.set(key(x + 1, y + 1), [x + 1, y + 1]);
            });
            layer = next;
        }
        return positions;
    }

    /** Chồng thẻ: `count` chồng ở hai góc dưới, mỗi chồng `size` thẻ cùng một chỗ */
    function addStacks(positions, count, size, boardWidth, boardHeight, tw, th) {
        var top = positions.reduce(function (m, p) { return Math.max(m, p.layer); }, 0);
        var spots = [
            { x: 8, y: boardHeight - th - 6 },
            { x: boardWidth - tw - 8, y: boardHeight - th - 6 },
            { x: 8, y: 6 },
            { x: boardWidth - tw - 8, y: 6 }
        ];
        // Ưu tiên góc còn trống (không đè lên thẻ của bàn), thiếu thì mới dùng góc có thẻ
        var clear = function (sp) {
            return !positions.some(function (p) { return Math.abs(p.x - sp.x) < tw && Math.abs(p.y - sp.y) < th; });
        };
        var ordered = spots.filter(clear).concat(spots.filter(function (sp) { return !clear(sp); }));
        for (var s = 0; s < Math.min(count, ordered.length); s++) {
            for (var k = 0; k < size; k++) {
                positions.push({ x: ordered[s].x, y: ordered[s].y, layer: top + 1 + k, stackId: 's' + s });
            }
        }
    }

    function shuffle(arr, rng) {
        var rand = rng || Math.random;
        for (var i = arr.length - 1; i > 0; i--) {
            var j = Math.floor(rand() * (i + 1));
            var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
        }
        return arr;
    }

    /**
     * Sinh bàn. opts: { levelNumber, cfg {numTypes, maxLayers, shape?, stacks?, mechanics?[]}, items, rng,
     *   boardWidth, boardHeight, tileWidth, tileHeight, maxTiles? }
     * Trả về mảng thẻ { id, itemId, icon, name, x, y, layer, faceDown, frozen, stackId }.
     */
    function build(opts) {
        var tw = opts.tileWidth || TILE_W, th = opts.tileHeight || TILE_H;
        var W = opts.boardWidth, H = opts.boardHeight;
        var cfg = opts.cfg || {};
        var rng = opts.rng || Math.random;
        var mech = cfg.mechanics || [];

        var positions = (cfg.shape && maskPositions(cfg.shape, W, H, tw, th, cfg.maxLayers || 3)) ||
            classicPositions(opts.levelNumber, W, H, tw, th);
        // Bàn hình chủ đề: giữ số thẻ gần với cấp độ (bỏ bớt thẻ tầng cao nhất)
        if (opts.maxTiles && positions.length > opts.maxTiles) {
            positions.sort(function (a, b) { return a.layer - b.layer; });
            positions.length = opts.maxTiles;
        }
        if (mech.indexOf('stack') !== -1) addStacks(positions, cfg.stacks || 2, 4, W, H, tw, th);

        // Tổng số thẻ là bội số của 3 (bỏ thẻ thường ở tầng cao nhất trước, không cắt chồng thẻ)
        var extra = positions.length % 3;
        while (extra > 0) {
            var idx = -1, best = -1;
            for (var i = 0; i < positions.length; i++) {
                if (!positions[i].stackId && positions[i].layer >= best) { best = positions[i].layer; idx = i; }
            }
            positions.splice(idx < 0 ? positions.length - 1 : idx, 1);
            extra--;
        }
        positions = positions.map(function (p) { return { x: Math.round(p.x), y: Math.round(p.y), layer: p.layer, stackId: p.stackId || null }; });

        // ---- Thứ tự gỡ hợp lệ: mỗi bước lấy ngẫu nhiên một thẻ đang không bị đè ----
        var n = positions.length;
        var alive = positions.map(function () { return true; });
        var isFree = function (i) {
            for (var j = 0; j < n; j++) if (alive[j] && j !== i && covers(positions[j], positions[i], tw, th)) return false;
            return true;
        };
        var order = [];
        var freeAtMatch = []; // freeAtMatch[k] = tập thẻ đang lộ ngay sau bộ 3 thứ k
        for (var step = 0; step < n; step++) {
            var free = [];
            for (var a = 0; a < n; a++) if (alive[a] && isFree(a)) free.push(a);
            var pick = free[Math.floor(rng() * free.length)];
            order.push(pick);
            alive[pick] = false;
            if (order.length % 3 === 0) {
                var set = new Set();
                for (var b = 0; b < n; b++) if (alive[b] && isFree(b)) set.add(b);
                freeAtMatch.push(set);
            }
        }

        // ---- Gán loại thẻ: bộ 3 liên tiếp trong thứ tự gỡ cùng một loại ----
        var items = shuffle(opts.items.slice(), rng);
        var numTypes = Math.max(1, Math.min(cfg.numTypes || 3, items.length));
        var sets = n / 3;
        var typeSeq = [];
        for (var s = 0; s < sets; s++) typeSeq.push(items[s % numTypes]);
        shuffle(typeSeq, rng);
        var tiles = new Array(n);
        order.forEach(function (posIdx, k) {
            var item = typeSeq[Math.floor(k / 3)];
            var p = positions[posIdx];
            tiles[posIdx] = {
                id: 'tile_' + opts.levelNumber + '_' + posIdx,
                itemId: item.id, icon: item.icon, name: item.name,
                x: p.x, y: p.y, layer: p.layer, stackId: p.stackId,
                faceDown: false, frozen: false, isBlocked: false, el: null
            };
        });

        // ---- Thẻ úp: một phần thẻ đang bị đè lúc đầu (không tính thẻ dưới chồng, vốn đã bị che) ----
        if (mech.indexOf('facedown') !== -1) {
            alive = positions.map(function () { return true; });
            var hidden = [];
            for (var h = 0; h < n; h++) if (!positions[h].stackId && !isFree(h)) hidden.push(h);
            shuffle(hidden, rng).slice(0, Math.round(hidden.length * 0.45)).forEach(function (i) { tiles[i].faceDown = true; });
        }

        // ---- Thẻ đóng băng: chỉ thẻ đã lộ ra ở một lần ghép bộ 3 nào đó trước lúc nó được gỡ ----
        if (mech.indexOf('ice') !== -1) {
            var rank = new Array(n);
            order.forEach(function (posIdx, k) { rank[posIdx] = k; });
            var ok = [];
            for (var t = 0; t < n; t++) {
                if (positions[t].stackId) continue;
                for (var m = 0; m < freeAtMatch.length && (m + 1) * 3 <= rank[t]; m++) {
                    if (freeAtMatch[m].has(t)) { ok.push(t); break; }
                }
            }
            var want = Math.min(cfg.iceMax || 6, Math.max(2, Math.round(n / 9)));
            shuffle(ok, rng).slice(0, want).forEach(function (i) { tiles[i].frozen = true; });
        }

        // Lời giải dựng sẵn (thứ tự id thẻ) — dùng để kiểm thử, có thể làm gợi ý sau này
        tiles.solution = order.map(function (i) { return tiles[i].id; });
        return tiles;
    }

    global.GTBoard = {
        TILE_W: TILE_W, TILE_H: TILE_H,
        MASKS: MASKS,
        covers: covers,
        build: build,
        maskName: function (id) { return MASKS[id] ? MASKS[id].name : ''; },
        /** Số thẻ của bố cục cổ điển theo cấp (để bàn hình chủ đề có độ dày tương đương) */
        classicCount: function (level) { return classicPositions(level, 330, 380, TILE_W, TILE_H).length; }
    };
})(window);
