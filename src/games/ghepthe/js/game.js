/**
 * MiniGame: Cừu & Cừu (Match-3 Layer Stacking Game)
 * Động cơ game chính: Quản lý va chạm đa tầng, Khay 7 ô, Quyền trợ giúp & Hệ thống chủ đề
 */

/**
 * CẤU HÌNH ĐỘ KHÓ TỪNG MÀN
 * Mỗi màn định nghĩa: tên hiển thị, số loại thẻ, số tầng, cấu hình layout
 * Người chơi sẽ trải qua 7 màn tăng dần từ Tutorial → Huyền Thoại
 */
const LEVEL_CONFIGS = [
    // Màn 1: Tập Sự — 3 loại, 9 thẻ, 2 tầng đơn giản (Tutorial)
    {
        name: 'Màn 1: Tập Sự', badge: '🌱', cssClass: 'level-1',
        numTypes: 3, maxLayers: 2, timeLimit: 60,
        description: 'Khởi động nhẹ nhàng! Dành cho người mới bắt đầu.'
    },
    // Màn 2: Học Việc — 4 loại, 18 thẻ, 3 tầng
    {
        name: 'Màn 2: Học Việc', badge: '🌿', cssClass: 'level-2',
        numTypes: 4, maxLayers: 3, timeLimit: 90,
        description: '18 thẻ 3 tầng, bắt đầu cần quan sát kỹ hơn!'
    },
    // Màn 3: Có Kinh Nghiệm — 5 loại, 27 thẻ, 3 tầng + 2 cánh
    {
        name: 'Màn 3: Có Kinh Nghiệm', badge: '⭐', cssClass: 'level-3',
        numTypes: 5, maxLayers: 3, timeLimit: 120,
        description: 'Xuất hiện cánh bài phụ — tính toán cẩn thận kẻo đầy khay!'
    },
    // Màn 4: Thách Thức — 6 loại, 36 thẻ, 4 tầng + cánh
    {
        name: 'Màn 4: Thách Thức', badge: '🌟', cssClass: 'level-4',
        numTypes: 6, maxLayers: 4, timeLimit: 150,
        description: 'Chỉ 20% người chơi vượt được màn này!'
    },
    // Màn 5: Chuyên Gia — 7 loại, 51 thẻ, 4 tầng dày đặc + 2 cánh đôi
    {
        name: 'Màn 5: Chuyên Gia', badge: '💎', cssClass: 'level-5',
        numTypes: 7, maxLayers: 4, timeLimit: 180,
        description: 'TOP 10% Cao Thủ! Bẫy tầng sâu đòi hỏi tư duy logic cao.'
    },
    // Màn 6: Siêu Cấp — 8 loại, 66 thẻ, 5 tầng kịch tính
    {
        name: 'Màn 6: Siêu Cấp', badge: '🔥', cssClass: 'level-6',
        numTypes: 8, maxLayers: 5, timeLimit: 210,
        description: 'ĐỊA NGỤC CHỈ 5% QUA ĐƯỢC! Ranh giới trước khi chạm đỉnh Huyền Thoại.'
    },
    // Màn 7: Huyền Thoại — MAX LEVEL 5 tầng full + cánh bên
    {
        name: 'Màn 7: Huyền Thoại', badge: '👑', cssClass: 'level-7',
        numTypes: 8, maxLayers: 5, timeLimit: 240,
        description: 'Chỉ 0.1% người chơi chinh phục được Huyền Thoại!'
    }
];

const MAX_LEVEL = LEVEL_CONFIGS.length; // 7

function dailyDateKey(date) { return 'ghepthe_daily_' + date; }
function dailySeed(date) {
    let hash = 2166136261;
    for (let i = 0; i < date.length; i++) { hash ^= date.charCodeAt(i); hash = Math.imul(hash, 16777619); }
    return hash >>> 0;
}
function dailyMulberry32(seed) {
    let state = seed >>> 0;
    return function () {
        state = (state + 0x6D2B79F5) >>> 0;
        let value = state;
        value = Math.imul(value ^ (value >>> 15), value | 1);
        value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

// ===== Quy tắc điểm gửi lên Portal (số nguyên, có trần) =====
// Điểm = min(combo, 600*màn) + 2*giây còn lại (<= 2*timeLimit) + 50*power-up chưa dùng (<= 150).
// Trần tổng mỗi màn = 600*màn + 2*timeLimit + 150 => 870/1530/2190/2850/3510/4170/4830 (màn 1..7).
// Thua: chỉ gửi min(combo, 600*màn), không cộng bonus.
const SCORE_COMBO_CAP_PER_LEVEL = 600;
const SCORE_TIME_BONUS_PER_SEC = 2;
const SCORE_POWERUP_BONUS = 50;

const LEVEL_BANNER_URLS = {
    1: '../../assets/ghepthe/level1.jpg',
    2: '../../assets/ghepthe/level2.jpg',
    3: '../../assets/ghepthe/level3.jpg',
    4: '../../assets/ghepthe/level4.jpg',
    5: '../../assets/ghepthe/level5.jpg',
    6: '../../assets/ghepthe/level6.jpg',
    7: '../../assets/ghepthe/level7.jpg',
};

function showToastSafe(msg) { try { if (window.adManager && window.adManager.showToast) window.adManager.showToast(msg); } catch (e) {} }

class MiniGameEngine {
    constructor() {
        this.currentThemeId = localStorage.getItem('sheep_theme') || 'vietnam_food';
        this.currentLevel = 1; // 1 → MAX_LEVEL
        this.boardTiles = []; // Các thẻ trên bàn cờ
        this.trayTiles = []; // Các thẻ đang trong khay chứa (tối đa 7)
        this.stashTiles = []; // Các thẻ đang ở bục chờ tạm thời (Trợ giúp 1)
        this.history = []; // Lịch sử các bước đi để phục vụ Undo

        this.tileWidth = 50; // px
        this.tileHeight = 56; // px

        // Quyền trợ giúp: mỗi quyền có 1 lượt miễn phí ban đầu, sau đó tặng 1 lần quà tiếp sức
        this.powerups = {
            stash: { count: 1, giftClaimed: false, name: 'Bốc 3 thẻ ra ngoài' },
            undo: { count: 1, giftClaimed: false, name: 'Hoàn tác bước đi' },
            shuffle: { count: 1, giftClaimed: false, name: 'Xáo trộn thẻ bài' }
        };
        this.reviveClaimed = false;
        this._scoreSent = false;
        this.dailyDate = null;
        this.endless = null;
        this.dailyPowerupsUsed = 0;
        this._pendingLoss = null; // điểm thua chờ gửi (nếu còn quyền hồi sinh)
        this.usedUndo = false;
        this.usedHelp = false;

        this.isAnimating = false;
        this.isGameOver = false;
        this.score = 0;
        this.combo = 0;
        this.wins = parseInt(localStorage.getItem('sheep_wins') || '0', 10) || 0;

        // Quản lý đếm ngược thời gian kịch tính
        this.timeRemaining = 0;
        this.initialTime = 0;
        this.timerInterval = null;

        this.initDOM();
        this.bindEvents();
        this.applyTheme(this.currentThemeId);
        // Cấp từ Portal đến sau khi vào game: nếu chủ đề đang dùng bị khóa thì về chủ đề mặc định
        Unlocks.onChange(() => {
            const t = window.GAME_THEMES[this.currentThemeId];
            if (t && !Unlocks.isUnlocked(t.unlockLevel || 1)) this.applyTheme('vietnam_food');
        });
        const initialLevel = this.detectLevelFromUrl();
        this.startLevel(initialLevel);
    }

    /** Màn cao nhất đã mở khóa (= màn cao nhất đã qua + 1), lưu trong localStorage */
    getUnlockedLevel() {
        let n = 1;
        try { n = parseInt(localStorage.getItem('sheep_unlocked') || '1', 10); } catch (e) {}
        if (!(n >= 1)) n = 1;
        return Math.min(n, MAX_LEVEL);
    }

    unlockLevel(lvl) {
        const target = Math.min(Math.max(1, lvl), MAX_LEVEL);
        if (target > this.getUnlockedLevel()) {
            try { localStorage.setItem('sheep_unlocked', String(target)); } catch (e) {}
        }
    }

    detectLevelFromUrl() {
        try {
            let search = window.location.search ? window.location.search.toLowerCase() : '';
            let path = window.location.pathname ? window.location.pathname.toLowerCase() : '';

            // Nếu đang chạy trong iframe của Portal (Portal)
            try {
                if (window.top && window.top.location) {
                    if (window.top.location.search) {
                        search += ' ' + window.top.location.search.toLowerCase();
                    }
                    if (window.top.location.pathname) {
                        path += ' ' + window.top.location.pathname.toLowerCase();
                    }
                }
            } catch (e) {}

            const match = path.match(/man-(\d+)/) || search.match(/level=(\d+)/);
            if (match) {
                const lvl = parseInt(match[1], 10);
                // Chỉ nhận màn đã mở khóa; link nhảy cóc sẽ bị đưa về màn 1
                if (lvl >= 1 && lvl <= this.getUnlockedLevel()) {
                    return lvl;
                }
            }
        } catch (e) {}
        // 6D.4: không có chỉ định trong URL thì tiếp tục màn chơi gần nhất (nếu đã mở khóa)
        try {
            const last = parseInt(localStorage.getItem('sheep_last_level') || '1', 10);
            if (last >= 1 && last <= this.getUnlockedLevel()) return last;
        } catch (e) {}
        return 1;
    }

    initDOM() {
        this.boardEl = document.getElementById('game-board');
        this.trayEl = document.getElementById('game-tray');
        this.stashEl = document.getElementById('game-stash');
        this.levelBadge = document.getElementById('level-badge');
        this.scoreEl = document.getElementById('score-display');
        this.winsEl = document.getElementById('wins-display');
        this.themeNameEl = document.getElementById('current-theme-name');

        // Các phần tử hiển thị thời gian
        this.timerBarStripEl = document.getElementById('timer-bar-strip');
        this.timerDisplayEl = document.getElementById('timer-display');
        this.timerProgressBarEl = document.getElementById('timer-progress-bar');
        this.timerHurryTextEl = document.getElementById('timer-hurry-text');
        this.timerIconEl = document.getElementById('timer-icon');

        if (this.winsEl) this.winsEl.textContent = this.wins;
    }

    bindEvents() {
        document.getElementById('btn-level-select')?.addEventListener('click', () => this.openLevelSelect());
        document.getElementById('btn-endless')?.addEventListener('click', () => {
            document.getElementById('level-select-modal').classList.add('hidden');
            this.startEndless();
        });
        document.getElementById('btn-daily-challenge')?.addEventListener('click', () => {
            const date = this.getLocalDateKey();
            document.getElementById('level-select-modal').classList.add('hidden');
            this.startLevel(3, date);
        });
        document.getElementById('btn-continue-level')?.addEventListener('click', () => {
            const level = this.getSavedUnlockedLevel();
            if (level > 1) {
                document.getElementById('level-select-modal').classList.add('hidden');
                this.startLevel(level);
            }
        });

        // Nút Quyền Trợ Giúp
        document.getElementById('btn-powerup-stash').addEventListener('click', () => this.useStashPowerup());
        document.getElementById('btn-powerup-undo').addEventListener('click', () => this.useUndoPowerup());
        document.getElementById('btn-powerup-shuffle').addEventListener('click', () => this.useShufflePowerup());

        // Nút Âm Thanh
        const soundBtn = document.getElementById('btn-sound-toggle');
        if (soundBtn) {
            soundBtn.addEventListener('click', () => {
                const isEnabled = window.soundManager.toggle();
                soundBtn.textContent = isEnabled ? '🔊' : '🔇';
                soundBtn.classList.toggle('muted', !isEnabled);
            });
        }

        // Nút Chọn Chủ Đề
        const themeBtn = document.getElementById('btn-theme-modal');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => this.openThemeModal());
        }

        // Nút Hướng Dẫn & Chính Sách
        const helpBtn = document.getElementById('btn-help-modal');
        if (helpBtn) {
            helpBtn.addEventListener('click', () => {
                document.getElementById('help-modal').classList.remove('hidden');
            });
        }

        const privacyBtn = document.getElementById('btn-privacy-modal');
        if (privacyBtn) {
            privacyBtn.addEventListener('click', () => {
                document.getElementById('privacy-modal').classList.remove('hidden');
            });
        }

        // Nút Chơi Lại / Tiếp Tục
        document.getElementById('btn-restart-game').addEventListener('click', () => {
            document.getElementById('game-over-modal').classList.add('hidden');
            window.adManager.showInterstitial(() => {
                this.startLevel(this.currentLevel);
            });
        });

        document.getElementById('btn-revive-game').addEventListener('click', () => {
            window.adManager.showRewardedAd('Hồi sinh & Xóa 3 thẻ', () => {
                this.reviveGame();
            });
        });

        // Nút Khoe Chiến Tích & Chia Sẻ Mạng Xã Hội
        const shareHeaderBtn = document.getElementById('btn-share-modal');
        if (shareHeaderBtn) {
            shareHeaderBtn.addEventListener('click', () => this.openShareModal('header'));
        }

        const shareWinBtn = document.getElementById('btn-share-win');
        if (shareWinBtn) {
            shareWinBtn.addEventListener('click', () => {
                this.openShareModal(this.currentLevel >= MAX_LEVEL ? 'win_level_2' : 'win_level_1');
            });
        }

        const shareGameOverBtn = document.getElementById('btn-share-gameover');
        if (shareGameOverBtn) {
            shareGameOverBtn.addEventListener('click', () => this.openShareModal('game_over'));
        }

        // Các nút trong Modal Chia Sẻ
        document.getElementById('btn-native-share')?.addEventListener('click', () => this.shareNative());
        document.getElementById('btn-share-facebook')?.addEventListener('click', () => this.shareFacebook());
        document.getElementById('btn-share-zalo')?.addEventListener('click', () => this.shareZalo());
        document.getElementById('btn-copy-link')?.addEventListener('click', () => this.copyShareLink());
        document.getElementById('btn-download-share-img')?.addEventListener('click', () => this.downloadShareImage());

        document.getElementById('btn-next-level').addEventListener('click', () => {
            document.getElementById('win-modal').classList.add('hidden');
            this.startLevel(this.currentLevel + 1);
        });

        document.getElementById('btn-replay-win').addEventListener('click', () => {
            document.getElementById('win-modal').classList.add('hidden');
            this.startLevel(1);
        });

        // Xử lý các nút đóng Modal chung
        document.querySelectorAll('.modal-close-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal-backdrop');
                if (modal) modal.classList.add('hidden');
            });
        });
    }

    /**
     * Chuyển đổi và áp dụng chủ đề mới
     */
    applyTheme(themeId) {
        const theme = window.GAME_THEMES[themeId];
        if (!theme) return;

        this.currentThemeId = themeId;
        localStorage.setItem('sheep_theme', themeId);

        if (this.themeNameEl) {
            this.themeNameEl.textContent = `${theme.badge} ${theme.name}`;
        }

        document.documentElement.style.setProperty('--primary-color', theme.primaryColor);
        document.documentElement.style.setProperty('--accent-color', theme.accentColor);
        document.body.style.background = theme.bgGradient;

        // Cập nhật lại các thẻ đang hiển thị nếu có
        this.boardTiles.forEach(tile => {
            const item = theme.items.find(i => i.id === tile.itemId) || theme.items[0];
            tile.icon = item.icon;
            tile.name = item.name;
            if (tile.el) {
                const iconEl = tile.el.querySelector('.tile-icon');
                if (iconEl) iconEl.textContent = item.icon;
            }
        });

        this.trayTiles.forEach(tile => {
            const item = theme.items.find(i => i.id === tile.itemId) || theme.items[0];
            tile.icon = item.icon;
            if (tile.el) {
                const iconEl = tile.el.querySelector('.tile-icon');
                if (iconEl) iconEl.textContent = item.icon;
            }
        });
    }

    openThemeModal() {
        const modal = document.getElementById('theme-modal');
        const listEl = document.getElementById('theme-options-list');
        listEl.innerHTML = '';

        Object.values(window.GAME_THEMES).forEach(theme => {
            const card = document.createElement('div');
            const need = theme.unlockLevel || 1;
            const locked = !Unlocks.isUnlocked(need);
            card.className = `theme-option-card ${theme.id === this.currentThemeId ? 'active' : ''}${locked ? ' locked' : ''}`;
            card.innerHTML = `
                <div class="theme-card-icon">${theme.badge}</div>
                <div class="theme-card-info">
                    <h4>${theme.name}${locked ? ' \ud83d\udd12 ' + Unlocks.lockText(need) : ''}</h4>
                    <p>${theme.description}</p>
                    <div class="theme-card-preview">
                        ${theme.items.slice(0, 5).map(i => `<span>${i.icon}</span>`).join(' ')}
                    </div>
                </div>
            `;
            card.onclick = () => {
                if (locked) {
                    showToastSafe('\ud83d\udd12 Ch\u1ee7 \u0111\u1ec1 n\u00e0y ' + Unlocks.lockText(need).toLowerCase() + ' \u2014 ch\u01a1i th\u00eam \u0111\u1ec3 l\u00ean c\u1ea5p nh\u00e9!');
                    return;
                }
                this.applyTheme(theme.id);
                modal.classList.add('hidden');
                window.soundManager.playClick();
            };
            listEl.appendChild(card);
        });

        modal.classList.remove('hidden');
    }

    /**
     * Bắt đầu một màn chơi mới (hỗ trợ 7 màn tăng dần)
     */
    getSavedUnlockedLevel() {
        let last = 1;
        try { last = parseInt(localStorage.getItem('sheep_last_level') || '1', 10); } catch (e) {}
        if (!Number.isFinite(last) || last < 1) return 1;
        return Math.min(last, this.getUnlockedLevel(), MAX_LEVEL);
    }

    openLevelSelect() {
        const list = document.getElementById('level-options-list');
        const continueBtn = document.getElementById('btn-continue-level');
        if (!list || !continueBtn) return;
        const unlocked = this.getUnlockedLevel();
        const saved = this.getSavedUnlockedLevel();
        const endlessButton = document.getElementById('btn-endless');
        if (endlessButton) endlessButton.textContent = '♾️ Vô tận' + (this.getEndlessBest() ? ' (kỷ lục ' + this.getEndlessBest() + ' vòng)' : '');
        const dailyButton = document.getElementById('btn-daily-challenge');
        if (dailyButton) {
            const result = this.readDailyResult(this.getLocalDateKey());
            dailyButton.textContent = result
                ? 'M\u00e0n h\u1eb1ng ng\u00e0y - \u0111\u00e3 ch\u01a1i (' + result.stars + '/3 sao) - ch\u01a1i l\u1ea1i'
                : 'M\u00e0n h\u1eb1ng ng\u00e0y';
        }
        continueBtn.classList.toggle('hidden', saved <= 1);
        continueBtn.textContent = `Tiếp tục (Màn ${saved})`;
        list.replaceChildren();
        LEVEL_CONFIGS.slice(0, unlocked).forEach((config, index) => {
            const level = index + 1;
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'level-option-btn';
            const st = Math.max(0, Math.min(3, this.readLevelStars()[level] | 0));
            button.textContent = `Chơi lại ${config.name}` + (st ? ' ' + '★'.repeat(st) + '☆'.repeat(3 - st) : '');
            button.addEventListener('click', () => {
                document.getElementById('level-select-modal').classList.add('hidden');
                this.startLevel(level);
            });
            list.appendChild(button);
        });
        document.getElementById('level-select-modal').classList.remove('hidden');
    }

    getLocalDateKey() {
        const now = new Date();
        return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
    }

    readDailyResult(date) {
        try {
            const value = JSON.parse(localStorage.getItem(dailyDateKey(date)) || 'null');
            if (!value || !Number.isInteger(value.stars) || value.stars < 0 || value.stars > 3 ||
                !Number.isFinite(value.time) || value.time < 0 || value.time > 120) return null;
            return { stars: value.stars, time: value.time };
        } catch (e) { return null; }
    }

    saveDailyResult(date, stars, time) {
        const previous = this.readDailyResult(date);
        const result = previous && (previous.stars > stars || (previous.stars === stars && previous.time >= time))
            ? previous : { stars, time };
        try { localStorage.setItem(dailyDateKey(date), JSON.stringify(result)); } catch (e) {}
        return result;
    }

    /* ---- Chấm sao theo màn (lưu tốt nhất) ---- */
    readLevelStars() {
        try {
            const v = JSON.parse(localStorage.getItem('ghepthe_stars') || '{}');
            return v && typeof v === 'object' ? v : {};
        } catch (e) { return {}; }
    }

    saveLevelStars(level, stars) {
        const all = this.readLevelStars();
        if (!(all[level] >= stars)) {
            all[level] = stars;
            try { localStorage.setItem('ghepthe_stars', JSON.stringify(all)); } catch (e) {}
        }
    }

    /* ---- Chế độ Vô tận: vượt vòng liên tiếp, thua là kết thúc; chỉ lưu kỷ lục trên máy, không gửi BXH ---- */
    getEndlessBest() {
        try { return parseInt(localStorage.getItem('ghepthe_endless_best') || '0', 10) || 0; } catch (e) { return 0; }
    }

    endlessLevelFor(cleared) {
        return Math.min(MAX_LEVEL, 1 + Math.floor(cleared / 2));
    }

    startEndless() {
        const run = { cleared: 0, ended: false };
        this.startLevel(this.endlessLevelFor(0), null, run);
        // Không gửi điểm Portal trong chế độ Vô tận
        this._scoreSent = true;
    }

    endlessVictory() {
        const run = this.endless;
        run.cleared++;
        const best = Math.max(this.getEndlessBest(), run.cleared);
        try { localStorage.setItem('ghepthe_endless_best', String(best)); } catch (e) {}
        window.soundManager?.playWin?.();
        if (typeof FX !== 'undefined' && FX && FX.preset) FX.preset('win');
        showToastSafe('♾️ Vòng ' + run.cleared + ' xong! Kỷ lục: ' + best);
        setTimeout(() => {
            if (this.endless !== run || run.ended) return;
            this.startLevel(this.endlessLevelFor(run.cleared), null, run);
            this._scoreSent = true;
        }, 1100);
    }

    endlessEnd(reason) {
        const run = this.endless;
        if (!run || run.ended) return;
        run.ended = true;
        this.isGameOver = true;
        this.stopTimer();
        this._scoreSent = true;
        this._pendingLoss = null;
        const best = this.getEndlessBest();
        document.getElementById('game-over-modal')?.classList.add('hidden');
        if (typeof ResultScreen === 'undefined') { showToastSafe('Vô tận kết thúc: ' + run.cleared + ' vòng'); return; }
        ResultScreen.show({
            title: reason === 'timeout' ? 'Hết thời gian!' : 'Khay đã đầy!',
            isWin: run.cleared > 0, score: run.cleared, scoreLabel: 'vòng', best,
            stars: run.cleared >= 7 ? 3 : run.cleared >= 4 ? 2 : run.cleared >= 1 ? 1 : 0,
            stats: [
                { label: 'Chế độ', value: 'Vô tận' },
                { label: 'Vòng vượt qua', value: String(run.cleared) },
                { label: 'Kỷ lục', value: String(best) }
            ],
            replayLabel: 'Chơi Vô tận lại',
            onReplay: () => this.startEndless()
        });
    }

    showDailyResult(isWin, score, stars) {
        if (!this.dailyDate || typeof ResultScreen === 'undefined') return;
        const date = this.dailyDate;
        const remaining = Math.max(0, Math.floor(this.timeRemaining));
        this.saveDailyResult(date, stars, remaining);
        document.getElementById('game-over-modal')?.classList.add('hidden');
        document.getElementById('win-modal')?.classList.add('hidden');
        ResultScreen.show({
            title: isWin ? 'M\u00e0n h\u1eb1ng ng\u00e0y ho\u00e0n th\u00e0nh!' : 'Th\u1eed th\u00e1ch h\u00f4m nay k\u1ebft th\u00fac',
            isWin, score, scoreLabel: '\u0111i\u1ec3m', stars, best: null,
            stats: [
                { label: 'Ng\u00e0y', value: date },
                { label: 'Sao', value: String(stars) + '/3' },
                { label: 'Th\u1eddi gian c\u00f2n', value: String(remaining) + ' gi\u00e2y' },
                { label: 'Power-up da dung', value: String(this.dailyPowerupsUsed) }
            ],
            replayLabel: 'Choi lai thu thach',
            onReplay: () => this.startLevel(3, date),
            onShare: () => this.openShareModal(isWin ? 'win_level_1' : 'game_over')
        });
    }

    startLevel(levelNumber, dailyDate = null, endless = null) {
        // Gửi nốt điểm thua đang chờ (nếu người chơi bỏ hồi sinh và chơi lại)
        this.flushPendingLoss();
        this.dailyDate = dailyDate;
        this.endless = endless;
        this.dailyPowerupsUsed = 0;
        this._scoreSent = false;
        this._pendingLoss = null;
        this.usedUndo = false;
        this.usedHelp = false;
        this.score = 0; // điểm combo tính riêng cho từng ván
        if (this.scoreEl) this.scoreEl.textContent = 0;
        try { if (window.MiniGameBridge && MiniGameBridge.startRound) MiniGameBridge.startRound(); } catch (e) {}
        this.currentLevel = Math.min(Math.max(1, levelNumber), MAX_LEVEL);
        if (!this.dailyDate && !this.endless) { try { localStorage.setItem('sheep_last_level', String(this.currentLevel)); } catch (e) {} }
        this.isGameOver = false;
        this.isAnimating = false;
        this.boardTiles = [];
        this.trayTiles = [];
        this.stashTiles = [];
        this.history = [];
        this.combo = 0;

        // Đặt lại quyền trợ giúp cho ván chơi mới
        this.powerups = {
            stash: { count: 1, giftClaimed: false, name: 'Bốc 3 thẻ ra ngoài' },
            undo: { count: 1, giftClaimed: false, name: 'Hoàn tác bước đi' },
            shuffle: { count: 1, giftClaimed: false, name: 'Xáo trộn thẻ bài' }
        };
        this.reviveClaimed = false;

        const cfg = LEVEL_CONFIGS[this.currentLevel - 1];
        if (this.levelBadge) {
            this.levelBadge.textContent = `${cfg.badge} ${cfg.name.replace('Màn ' + this.currentLevel + ': ', '')}`;
            this.levelBadge.className = `level-badge ${cfg.cssClass}`;
            if (this.endless) this.levelBadge.textContent = `♾️ Vòng ${this.endless.cleared + 1} · ${cfg.badge}`;
        }

        this.updatePowerupButtonsUI();
        this.renderTray();
        this.renderStash();

        const theme = window.GAME_THEMES[this.dailyDate ? 'vietnam_food' : this.currentThemeId];
        this.generateLevel(this.currentLevel, theme, cfg, this.dailyDate ? dailyMulberry32(dailySeed(this.dailyDate)) : null);

        this.renderBoard();
        this.updateOverlaps();

        // Kích hoạt đếm ngược thời gian kịch tính cho màn chơi
        this.stopTimer();
        this.timeRemaining = cfg.timeLimit || 90;
        this.initialTime = this.timeRemaining;
        this.updateTimerUI();
        this.startTimer();
    }

    /**
     * Bắt đầu đếm ngược thời gian
     */
    startTimer() {
        this.stopTimer();
        this.timerInterval = setInterval(() => {
            this.tickTimer();
        }, 1000);
    }

    /**
     * Tạm dừng hoặc hủy đếm ngược
     */
    stopTimer() {
        if (this.timerInterval) {
            clearInterval(this.timerInterval);
            this.timerInterval = null;
        }
    }

    /**
     * Xử lý từng giây trôi qua
     */
    tickTimer() {
        if (this.isGameOver) return;

        // Tự động tạm dừng khi đang mở popup (xem ads, xem hướng dẫn, chủ đề...)
        const activeModal = document.querySelector('.modal-backdrop:not(.hidden)');
        if (activeModal) return;

        this.timeRemaining--;

        // Âm thanh tích tắc cảnh báo dồn dập khi còn 5 giây cuối
        if (this.timeRemaining <= 5 && this.timeRemaining > 0) {
            if (window.soundManager && typeof window.soundManager.playTick === 'function') {
                window.soundManager.playTick();
            }
        }

        this.updateTimerUI();

        // Hết giờ -> Kích hoạt Thua vì hết thời gian
        if (this.timeRemaining <= 0) {
            this.stopTimer();
            this.triggerGameOver('timeout');
        }
    }

    /**
     * Cập nhật giao diện thanh đếm thời gian
     */
    updateTimerUI() {
        if (!this.timerDisplayEl) return;
        const total = Math.max(0, this.timeRemaining);
        const mins = Math.floor(total / 60);
        const secs = total % 60;
        this.timerDisplayEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

        const pct = this.initialTime > 0 ? Math.max(0, Math.min(100, (total / this.initialTime) * 100)) : 0;
        if (this.timerProgressBarEl) {
            this.timerProgressBarEl.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
        }

        const isUrgent = total <= 15 || pct <= 15;
        const isWarning = !isUrgent && (total <= 30 || pct <= 35);

        this.timerDisplayEl.classList.toggle('last-ten', total <= 10 && total > 0);
        if (this.timerBarStripEl) {
            this.timerBarStripEl.classList.toggle('warning', isWarning);
            this.timerBarStripEl.classList.toggle('urgent', isUrgent);
        }

        if (this.timerHurryTextEl) {
            if (isUrgent) {
                this.timerHurryTextEl.textContent = '⚠️ Sắp hết!';
            } else if (isWarning) {
                this.timerHurryTextEl.textContent = 'Nhanh tay!';
            } else {
                this.timerHurryTextEl.textContent = 'Thời gian';
            }
        }
    }

    /**
     * Sinh bàn cờ theo cấu hình màn — tăng dần từ màn 1 đến màn 7
     */
    generateLevel(levelNumber, theme, cfg, rng = null) {
        const boardWidth  = (this.boardEl && this.boardEl.clientWidth  > 250) ? this.boardEl.clientWidth  : 360;
        const boardHeight = (this.boardEl && this.boardEl.clientHeight > 250) ? this.boardEl.clientHeight : 380;
        const cx = boardWidth  / 2 - this.tileWidth  / 2;
        const cy = boardHeight / 2 - this.tileHeight / 2 - 15;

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
                positions.push({ x: boardWidth - this.tileWidth - 18 - (i % 2) * 6, y: cy - 50 + i * 24, layer: i });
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
                positions.push({ x: boardWidth - this.tileWidth - 16 - i * 4, y: cy - 40 + i * 26, layer: i });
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
                positions.push({ x: boardWidth - this.tileWidth - 16 - i * 3, y: cy - 55 + i * 6, layer: i });
                positions.push({ x: boardWidth - this.tileWidth - 16 - i * 3, y: cy + 35 - i * 6, layer: i });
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
                positions.push({ x: boardWidth - this.tileWidth - 16 - i * 3, y: cy - 60 + i * 6, layer: i });
                positions.push({ x: boardWidth - this.tileWidth - 16 - i * 3, y: cy + 40 - i * 6, layer: i });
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
                positions.push({ x: boardWidth - this.tileWidth - 16 - i * 4, y: cy + 60 + i * 4, layer: i });
                positions.push({ x: boardWidth - this.tileWidth - 16 - i * 4, y: cy - 60 - i * 4, layer: i });
            }
        }

        // Trim/pad để tổng số thẻ là bội số của 3
        const remainder = positions.length % 3;
        if (remainder !== 0) positions.splice(positions.length - remainder, remainder);

        const totalTiles = positions.length;
        const totalSets  = totalTiles / 3;

        // Lấy numTypes loại thẻ từ chủ đề (đủ để lấp hết)
        const availableItems = [...theme.items];
        this.shuffleArray(availableItems, rng);
        const numTypes = Math.min(cfg.numTypes, availableItems.length);

        const pool = [];
        let itemIndex = 0;
        for (let s = 0; s < totalSets; s++) {
            const item = availableItems[itemIndex % numTypes];
            for (let k = 0; k < 3; k++)
                pool.push({ itemId: item.id, icon: item.icon, name: item.name });
            itemIndex++;
        }
        this.shuffleArray(pool, rng);

        this.boardTiles = positions.map((pos, idx) => ({
            id: `tile_${levelNumber}_${idx}`,
            itemId: pool[idx].itemId,
            icon:   pool[idx].icon,
            name:   pool[idx].name,
            x: Math.round(pos.x),
            y: Math.round(pos.y),
            layer: pos.layer,
            isBlocked: false,
            el: null
        }));
    }

    /**
     * Thuật toán kiểm tra che khuất tầng (Overlap Collision)
     * Thẻ A bị chặn nếu có thẻ B ở tầng cao hơn (layer_B > layer_A) và đè lên A
     */
    updateOverlaps() {
        for (let i = 0; i < this.boardTiles.length; i++) {
            const tileA = this.boardTiles[i];
            let isCovered = false;

            for (let j = 0; j < this.boardTiles.length; j++) {
                if (i === j) continue;
                const tileB = this.boardTiles[j];

                if (tileB.layer > tileA.layer) {
                    const dx = Math.abs(tileB.x - tileA.x);
                    const dy = Math.abs(tileB.y - tileA.y);

                    // Khoảng cách an toàn để tính là đè lên nhau
                    if (dx < this.tileWidth - 6 && dy < this.tileHeight - 6) {
                        isCovered = true;
                        break;
                    }
                }
            }

            tileA.isBlocked = isCovered;
            if (tileA.el) {
                if (isCovered) {
                    tileA.el.classList.add('blocked');
                    tileA.el.classList.remove('free');
                } else {
                    tileA.el.classList.remove('blocked');
                    tileA.el.classList.add('free');
                }
            }
        }
    }

    renderBoard() {
        this.boardEl.innerHTML = '';
        this.boardTiles.forEach(tile => {
            const el = document.createElement('div');
            el.className = 'game-tile free';
            el.style.left = `${tile.x}px`;
            el.style.top = `${tile.y}px`;
            el.style.zIndex = tile.layer * 10 + 2;
            el.innerHTML = `
                <div class="tile-inner">
                    <span class="tile-icon">${tile.icon}</span>
                </div>
            `;

            el.addEventListener('click', (e) => {
                e.stopPropagation();
                this.onTileClick(tile);
            });

            tile.el = el;
            this.boardEl.appendChild(el);
        });
    }

    /**
     * Xử lý khi người chơi bấm vào 1 thẻ bài
     */
    onTileClick(tile) {
        if (this.isAnimating || this.isGameOver) return;
        if (tile.isBlocked) {
            // Hiệu ứng rung nhẹ khi bấm nhầm thẻ bị khóa
            if (tile.el) {
                tile.el.classList.add('shake');
                setTimeout(() => {
                    if (tile.el) tile.el.classList.remove('shake');
                }, 300);
            }
            return;
        }

        if (this.trayTiles.length >= 7) return;

        window.soundManager.playClick();

        // Ghi lại lịch sử để hỗ trợ tính năng Hoàn Tác (Undo)
        this.history.push({
            type: 'move_to_tray',
            tile: { ...tile }
        });

        // Xóa thẻ khỏi danh sách bàn cờ
        if (tile.el && document.documentElement.getAttribute('data-fx-level') !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const from = tile.el.getBoundingClientRect();
            const to = this.trayEl.getBoundingClientRect();
            const ghost = tile.el.cloneNode(true);
            ghost.classList.remove('free', 'blocked');
            ghost.classList.add('tile-fly');
            ghost.style.left = `${from.left}px`;
            ghost.style.top = `${from.top}px`;
            ghost.style.width = `${from.width}px`;
            ghost.style.height = `${from.height}px`;
            ghost.style.setProperty('--fly-x', `${to.left + to.width / 2 - from.left - from.width / 2}px`);
            ghost.style.setProperty('--fly-y', `${to.top + to.height / 2 - from.top - from.height / 2}px`);
            document.body.appendChild(ghost);
            void ghost.offsetWidth;
            ghost.classList.add('is-flying');
            setTimeout(() => ghost.remove(), 420);
        }
        const boardIndex = this.boardTiles.findIndex(t => t.id === tile.id);
        if (boardIndex !== -1) {
            this.boardTiles.splice(boardIndex, 1);
        }

        // Xóa phần tử DOM trên bàn cờ
        if (tile.el && tile.el.parentNode) {
            tile.el.parentNode.removeChild(tile.el);
        }

        // Đưa thẻ vào khay chứa & cập nhật trạng thái các thẻ bên dưới
        this.addTileToTray(tile);
        this.updateOverlaps();
        window.soundManager.playDrop();

        this.isAnimating = true;
        setTimeout(() => {
            this.checkTrayMatches();
        }, 60);
    }

    /**
     * Thêm thẻ vào khay chứa và tự động gom nhóm các thẻ giống nhau đứng cạnh nhau
     */
    addTileToTray(tile) {
        // Tìm xem trong khay đã có thẻ cùng loại chưa để xếp cạnh nhau
        let insertIndex = -1;
        for (let i = this.trayTiles.length - 1; i >= 0; i--) {
            if (this.trayTiles[i].itemId === tile.itemId) {
                insertIndex = i + 1;
                break;
            }
        }

        if (insertIndex !== -1) {
            this.trayTiles.splice(insertIndex, 0, tile);
        } else {
            this.trayTiles.push(tile);
        }

        this.renderTray();
    }

    renderTray() {
        const oldPositions = new Map();
        if (this._animateTrayReflow) this.trayEl.querySelectorAll('.game-tile[data-tile-id]').forEach((el, index) => oldPositions.set(el.dataset.tileId, index));
        this.trayEl.innerHTML = '';
        for (let i = 0; i < 7; i++) {
            const slot = document.createElement('div');
            slot.className = 'tray-slot';

            if (this.trayTiles[i]) {
                const tile = this.trayTiles[i];
                const tileEl = document.createElement('div');
                tileEl.className = 'game-tile in-tray';
                tileEl.dataset.tileId = String(tile.id);
                tileEl.innerHTML = `
                    <div class="tile-inner">
                        <span class="tile-icon">${tile.icon}</span>
                    </div>
                `;
                slot.appendChild(tileEl);
            }

            this.trayEl.appendChild(slot);
        }
        if (this._animateTrayReflow) {
            this.trayTiles.forEach((tile, index) => {
                const el = this.trayEl.querySelector(`[data-tile-id="${tile.id}"]`);
                const oldIndex = oldPositions.get(String(tile.id));
                if (!el || oldIndex === undefined || oldIndex === index) return;
                el.style.transform = `translateX(${(oldIndex - index) * 48}px)`;
                void el.offsetWidth;
                el.classList.add('tray-slide');
                requestAnimationFrame(() => { el.style.transform = ''; });
            });
            this._animateTrayReflow = false;
        }
    }

    /**
     * Kiểm tra điều kiện Ghép 3 (Match-3) trong khay chứa
     */
    checkTrayMatches() {
        const counts = {};
        this.trayTiles.forEach(tile => {
            counts[tile.itemId] = (counts[tile.itemId] || 0) + 1;
        });

        // Tìm loại thẻ đã đủ 3
        let matchedItemId = null;
        for (const itemId in counts) {
            if (counts[itemId] >= 3) {
                matchedItemId = itemId;
                break;
            }
        }

        if (matchedItemId) {
            this.isAnimating = true;
            window.soundManager.playMatch();
            this.combo++;
            if (typeof FX !== 'undefined' && FX) {
                const matchedSlot = this.trayEl && this.trayEl.querySelector('.tray-slot');
                if (FX.pop && matchedSlot) FX.pop(matchedSlot);
                if (this.combo >= 2 && FX.floatText) FX.floatText(`COMBO x${this.combo}`, null, null, { color: '#FFC93C' });
            }
            if (document.documentElement.getAttribute('data-fx-level') !== 'off' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const burstTarget = this.trayEl.querySelector('.tray-slot .tile-inner');
                if (burstTarget) {
                    const rect = burstTarget.getBoundingClientRect();
                    const color = getComputedStyle(burstTarget).backgroundColor;
                    for (let i = 0; i < 12; i++) {
                        const particle = document.createElement('i');
                        const angle = (Math.PI * 2 * i) / 12;
                        particle.className = 'match-particle';
                        particle.style.left = `${rect.left + rect.width / 2}px`;
                        particle.style.top = `${rect.top + rect.height / 2}px`;
                        particle.style.setProperty('--particle-x', `${Math.cos(angle) * 34}px`);
                        particle.style.setProperty('--particle-y', `${Math.sin(angle) * 28}px`);
                        particle.style.setProperty('--particle-color', color);
                        document.body.appendChild(particle);
                        void particle.offsetWidth;
                        particle.classList.add('is-bursting');
                        setTimeout(() => particle.remove(), 420);
                    }
                }
            }
            this.score += 30 * this.combo;
            if (this.scoreEl) this.scoreEl.textContent = this.score;

            // Chỉ nổ ĐÚNG 3 thẻ đầu tiên tìm thấy (tránh lỗi triệt tiêu 4-5 thẻ nếu bấm nhanh)
            const matchTileIds = new Set();
            const matchSlots = [];
            for (let i = 0; i < this.trayTiles.length; i++) {
                if (this.trayTiles[i].itemId === matchedItemId && matchTileIds.size < 3) {
                    matchTileIds.add(this.trayTiles[i].id);
                    matchSlots.push(i);
                }
            }

            // Gắn class hiệu ứng nổ cho các ô
            const slots = this.trayEl.querySelectorAll('.tray-slot');
            matchSlots.forEach(idx => {
                if (slots[idx] && slots[idx].firstChild) {
                    slots[idx].firstChild.classList.add('match-explode');
                }
            });

            setTimeout(() => {
                // Lọc bỏ ĐÚNG 3 thẻ đã nổ, bảo toàn nguyên vẹn mọi thẻ khác
                this.trayTiles = this.trayTiles.filter(t => !matchTileIds.has(t.id));
                this._animateTrayReflow = true;
                this.renderTray();

                // Kiểm tra xem trong khay còn bộ 3 nào khác cần nổ tiếp không (cascade combo)
                const remainingCounts = {};
                this.trayTiles.forEach(t => {
                    remainingCounts[t.itemId] = (remainingCounts[t.itemId] || 0) + 1;
                });
                const hasMoreMatches = Object.values(remainingCounts).some(c => c >= 3);

                if (hasMoreMatches) {
                    this.checkTrayMatches();
                } else {
                    this.isAnimating = false;
                    this.checkGameStatus();
                }
            }, 220);
        } else {
            this.combo = 0;
            this.isAnimating = false;
            this.checkGameStatus();
        }
    }

    /**
     * Kiểm tra Thắng hoặc Thua ván chơi
     */
    checkGameStatus() {
        // Điều kiện Thắng thông thường: Hết sạch thẻ trên bàn cờ VÀ khay trống VÀ bục chờ trống
        if (this.boardTiles.length === 0 && this.trayTiles.length === 0 && this.stashTiles.length === 0) {
            this.triggerVictory();
            return;
        }

        // Lưới bảo hiểm thông minh (Smart Safety Net):
        // Nếu bàn cờ đã dọn sạch hoàn toàn (0 thẻ trên bàn)
        if (this.boardTiles.length === 0) {
            const allRemaining = [...this.trayTiles, ...this.stashTiles];
            // Nếu tổng số thẻ còn lại <= 2 (không thể nào tạo thành bộ 3 nữa do lỗi ngoại cảnh)
            if (allRemaining.length <= 2) {
                this.trayTiles = [];
                this.stashTiles = [];
                this.renderTray();
                this.renderStash();
                this.triggerVictory();
                return;
            }

            // Nếu các thẻ còn lại hoàn toàn không thể tạo thêm bất kỳ bộ 3 nào và khay đã đầy
            const itemCounts = {};
            allRemaining.forEach(t => {
                itemCounts[t.itemId] = (itemCounts[t.itemId] || 0) + 1;
            });
            const canFormMatch = Object.values(itemCounts).some(cnt => cnt >= 3);
            if (!canFormMatch && this.trayTiles.length >= 7) {
                this.triggerGameOver('tray_full');
                return;
            }
        }

        // Điều kiện Thua: Đầy cả 7 ô trong khay
        if (this.trayTiles.length >= 7) {
            this.triggerGameOver('tray_full');
        }
    }

    triggerVictory() {
        this.isGameOver = true;
        this.stopTimer();
        if (this.endless) { this.endlessVictory(); return; }
        const finalScore = this.computeFinalScore(true);
        const windowStartTime = this.timeRemaining;
        if (!this.dailyDate) {
            const lvlStars = windowStartTime >= this.initialTime * 0.5 ? 3 : windowStartTime >= this.initialTime * 0.25 ? 2 : 1;
            this.saveLevelStars(this.currentLevel, lvlStars);
        }

        const cfg     = LEVEL_CONFIGS[this.currentLevel - 1];
        const nextCfg = LEVEL_CONFIGS[this.currentLevel]; // undefined nếu là màn cuối

        // Mở khóa màn kế tiếp (tiến độ cá nhân)
        if (!this.dailyDate) this.unlockLevel(this.currentLevel + 1);

        // Gửi điểm đúng một lần cho mỗi lần bắt đầu màn
        if (!this._scoreSent) {
            this._scoreSent = true;
            const isWin = this.dailyDate ? true : !this.usedUndo; // Daily clears count as wins.
            try {
                if (window.MiniGameBridge) {
                    MiniGameBridge.submitScore({
                        mode: 'level' + this.currentLevel,
                        score: finalScore,
                        isWin: isWin,
                        meta: { diff: '', usedUndo: this.usedUndo, usedHint: this.usedHelp }
                    });
                    if (isWin) {
                        MiniGameBridge.unlockAchievement({ achievementKey: 'sheep_clear', value: this.currentLevel });
                        MiniGameBridge.unlockAchievement({ achievementKey: 'sheep_lvl7', value: this.currentLevel });
                        if (!this.usedHelp) MiniGameBridge.unlockAchievement({ achievementKey: 'sheep_pure', value: 1 });
                    }
                }
            } catch (e) {}
        }

        const modal   = document.getElementById('win-modal');
        const title   = document.getElementById('win-title');
        const desc    = document.getElementById('win-desc');
        const nextBtn = document.getElementById('btn-next-level');

        if (nextCfg) {
            // Còn màn tiếp theo
            const progressMap = { 1:'🌟', 2:'⭐⭐', 3:'💪', 4:'🔥', 5:'💎', 6:'👑' };
            const emojiProg   = progressMap[this.currentLevel] || '🎉';
            title.textContent = `${emojiProg} VƯỢT QUA ${cfg.name.toUpperCase()}!`;
            desc.textContent  = `Tuyệt vời! Tiếp theo: ${nextCfg.badge} ${nextCfg.name} — ${nextCfg.description}`;
            nextBtn.textContent = `Chơi ${nextCfg.badge} ${nextCfg.name} →`;
            nextBtn.classList.remove('hidden');
        } else {
            // Màn 7 — Huyền Thoại
            this.wins++;
            localStorage.setItem('sheep_wins', this.wins);
            if (this.winsEl) this.winsEl.textContent = this.wins;

            title.textContent = '👑 HUYỀN THOẠI CHIẾN THẮNG!';
            desc.textContent  = `Bạn đã chinh phục cả 7 màn! Chỉ 0.1% người chơi làm được điều này. Tổng chiến thắng: ${this.wins}`;
            nextBtn.classList.add('hidden');
        }

        if (typeof ResultScreen !== 'undefined') {
            document.getElementById('win-modal').classList.add('hidden');
            document.getElementById('game-over-modal').classList.add('hidden');
            const stars = this.dailyDate
                ? (this.dailyPowerupsUsed <= 1 && windowStartTime > this.initialTime * 0.4 ? 3 : 2)
                : (windowStartTime >= this.initialTime * 0.5 ? 3 : windowStartTime >= this.initialTime * 0.25 ? 2 : 1);
            if (this.dailyDate) { this.showDailyResult(true, finalScore, stars); return; }
            ResultScreen.show({
                title: this.currentLevel >= MAX_LEVEL ? '👑 Huyền thoại chiến thắng!' : `Vượt qua ${cfg.name}!`,
                isWin: true, score: finalScore, scoreLabel: 'điểm', stars, best: null,
                customSound: () => window.soundManager?.playWin?.(),
                stats: [
                    { label: 'Màn chơi', value: `${this.currentLevel}/${MAX_LEVEL}` },
                    { label: 'Thời gian còn', value: `${windowStartTime} giây` },
                    { label: 'Hoàn tác', value: this.usedUndo ? 'Có' : 'Không' },
                    { label: 'Trợ giúp', value: this.usedHelp ? 'Đã dùng' : 'Chưa dùng' }
                ],
                replayLabel: 'Chơi lại màn',
                onReplay: () => this.startLevel(this.currentLevel),
                extraAction: nextCfg ? { label: `Màn ${this.currentLevel + 1} →`, onClick: () => this.startLevel(this.currentLevel + 1) } : null,
                onShare: () => this.openShareModal(this.currentLevel >= MAX_LEVEL ? 'win_level_2' : 'win_level_1')
            });
        } else {
            window.soundManager.playWin();
            modal.classList.remove('hidden');
            if (typeof FX !== 'undefined' && FX && FX.preset) FX.preset('win');
        }
    }

    triggerGameOver(reason = 'tray_full') {
        if (this.endless) { this.endlessEnd(reason); return; }
        this.lastGameOverReason = reason;
        if (!this.isGameOver && !this._scoreSent) {
            if (this.reviveClaimed) {
                // Hết quyền hồi sinh: gửi điểm thua ngay
                this.sendLoss();
            } else {
                // Còn quyền hồi sinh: giữ lại, chỉ gửi khi người chơi chơi lại/thoát
                this._pendingLoss = this.computeFinalScore(false);
            }
        }
        this.isGameOver = true;
        this.stopTimer();
        if (this.dailyDate) {
            const finalScore = this.computeFinalScore(false);
            this.sendLoss(finalScore);
            this.showDailyResult(false, finalScore, 0);
            return;
        }
        const modal = document.getElementById('game-over-modal');
        if (typeof ResultScreen === 'undefined' && typeof FX !== 'undefined' && FX && FX.shake && modal) FX.shake(modal);
        const reviveBtn = document.getElementById('btn-revive-game');
        const titleEl = document.getElementById('game-over-title');
        const descEl = document.getElementById('game-over-desc');
        const iconEl = document.getElementById('game-over-icon');

        if (reason === 'timeout') {
            if (iconEl) iconEl.textContent = '⏰';
            if (titleEl) titleEl.textContent = 'Hết Thời Gian!';
            if (descEl) descEl.textContent = 'Thời gian của màn chơi đã hết! Hãy hồi sinh để nhận thêm +60 giây tiếp tục chinh phục nhé!';
            if (reviveBtn) reviveBtn.innerHTML = '💖 Hồi Sinh (+60s & Giải Cứu Khay)';
        } else {
            if (iconEl) iconEl.textContent = '😭';
            if (titleEl) titleEl.textContent = 'Khay Đã Bị Đầy!';
            if (descEl) descEl.textContent = 'Chỉ còn một chút nữa thôi là thắng rồi! Bạn có muốn hồi sinh để tiếp tục không?';
            if (reviveBtn) reviveBtn.innerHTML = '💖 Hồi Sinh Tiếp Sức (Nhận Quà)';
        }

        // Mỗi ván chỉ được hồi sinh đúng 1 lần duy nhất
        if (reviveBtn) {
            if (this.reviveClaimed) {
                reviveBtn.style.display = 'none';
            } else {
                reviveBtn.style.display = 'block';
            }
        }

        if (this.reviveClaimed && typeof ResultScreen !== 'undefined') {
            if (modal) modal.classList.add('hidden');
            const finalScore = this._pendingLoss != null ? this._pendingLoss : this.computeFinalScore(false);
            ResultScreen.show({
                title: reason === 'timeout' ? 'Hết thời gian!' : 'Khay đã đầy!',
                isWin: false, score: finalScore, scoreLabel: 'điểm', best: null,
                stats: [
                    { label: 'Màn chơi', value: `${this.currentLevel}/${MAX_LEVEL}` },
                    { label: 'Thời gian còn', value: `${Math.max(0, this.timeRemaining)} giây` },
                    { label: 'Hoàn tác', value: this.usedUndo ? 'Có' : 'Không' },
                    { label: 'Trợ giúp', value: this.usedHelp ? 'Đã dùng' : 'Chưa dùng' }
                ],
                replayLabel: 'Chơi lại màn',
                onReplay: () => { this.flushPendingLoss(); this.startLevel(this.currentLevel); },
                onShare: () => this.openShareModal('game_over')
            });
        } else if (modal) {
            if (typeof ResultScreen === 'undefined') window.soundManager.playGameOver();
            modal.classList.remove('hidden');
        }
    }

    /** Tính điểm cuối ván (số nguyên, có trần). Thua: không cộng bonus. */
    computeFinalScore(isWin) {
        const lvl = this.currentLevel;
        let total = Math.min(Math.max(0, Math.floor(this.score) || 0), SCORE_COMBO_CAP_PER_LEVEL * lvl);
        if (isWin) {
            const cfg = LEVEL_CONFIGS[lvl - 1];
            const secs = Math.min(Math.max(0, Math.floor(this.timeRemaining) || 0), cfg.timeLimit);
            const unused = Object.values(this.powerups).reduce((a, p) => a + Math.max(0, Math.min(1, p.count)), 0);
            total += secs * SCORE_TIME_BONUS_PER_SEC + Math.min(3, unused) * SCORE_POWERUP_BONUS;
        }
        return total;
    }

    sendLoss(score) {
        if (this._scoreSent) return;
        this._scoreSent = true;
        const sc = (typeof score === 'number') ? score : this.computeFinalScore(false);
        try {
            if (window.MiniGameBridge) {
                MiniGameBridge.submitScore({
                    mode: 'level' + this.currentLevel, score: sc, isWin: false,
                    meta: { diff: '', usedUndo: this.usedUndo, usedHint: this.usedHelp }
                });
            }
        } catch (e) {}
    }

    flushPendingLoss() {
        if (this._pendingLoss !== null && this._pendingLoss !== undefined && !this._scoreSent) {
            this.sendLoss(this._pendingLoss);
        }
        this._pendingLoss = null;
    }

    /**
     * Hồi sinh người chơi (Mỗi ván tối đa 1 lần)
     */
    reviveGame() {
        document.getElementById('game-over-modal').classList.add('hidden');
        this.isGameOver = false;
        this.reviveClaimed = true; // Đánh dấu đã dùng lượt hồi sinh ván này
        this._pendingLoss = null;  // đã hồi sinh: hủy điểm thua đang chờ

        // Thêm +60 giây và khởi động lại bộ đếm thời gian
        this.timeRemaining = Math.max(60, this.timeRemaining + 60);
        this.updateTimerUI();
        this.startTimer();

        // Bốc 3 thẻ từ khay chuyển lên bục chờ tạm thời để giải phóng khay
        // Chỉ giải cứu khay khi khay thực sự đầy (thua vì đầy khay); hết giờ thì chỉ cộng thời gian
        if (this.trayTiles.length >= 7) {
            const rescued = this.trayTiles.splice(0, 3);
            this.stashTiles.push(...rescued);
        }

        this.renderTray();
        this.renderStash();
        window.soundManager.playPowerup();
        window.adManager.showToast(this.lastGameOverReason === 'timeout' ? '🎉 Hồi sinh thành công: +60 giây!' : '🎉 Hồi sinh thành công: +60 giây & Giải phóng khay!');
    }

    // ==========================================
    // CÁC QUYỀN TRỢ GIÚP (POWER-UPS)
    // ==========================================

    /**
     * Trợ giúp 1: Rút 3 thẻ từ khay lên bục chờ (Stash)
     */
    useStashPowerup() {
        if (this.isAnimating || this.isGameOver) return;

        const moveTilesToStash = () => {
            const countToMove = Math.min(3, this.trayTiles.length);
            if (countToMove > 0) {
                const moved = this.trayTiles.splice(0, countToMove);
                this.stashTiles.push(...moved);
                this.renderTray();
                this.renderStash();
                window.soundManager.playPowerup();
            }
            this.updatePowerupButtonsUI();
        };

        // Nếu người chơi còn lượt miễn phí
        if (this.powerups.stash.count > 0) {
            if (this.trayTiles.length === 0) {
                window.adManager.showToast('Khay đang trống, hãy dùng khi khay có thẻ nhé!');
                return;
            }
            this.powerups.stash.count--;
            this.usedHelp = true; moveTilesToStash();
            window.adManager.showToast('📦 Đã bốc 3 thẻ lên bục chờ!');
            return;
        }

        // Nếu hết lượt miễn phí ban đầu
        const isAds = window.adManager && window.adManager.isAdsApproved;
        if (!isAds && this.powerups.stash.giftClaimed) {
            window.adManager.showToast('Bạn đã dùng hết quà tiếp sức bốc thẻ ván này rồi! 💪');
            return;
        }

        const onClaimSuccess = () => {
            this.powerups.stash.giftClaimed = true;
            this.updatePowerupButtonsUI();
        };

        if (this.trayTiles.length > 0) {
            // Khi khay đang có thẻ: Nhận quà tiếp sức sẽ bốc 3 thẻ NGAY LẬP TỨC
            window.adManager.showRewardedAd('Bốc 3 thẻ ra ngoài', () => {
                this.usedHelp = true; moveTilesToStash();
                onClaimSuccess();
                window.adManager.showToast('🎉 Đã giải cứu khay: Bốc 3 thẻ thành công!');
            });
        } else {
            // Khi khay đang trống: Nhận quà tiếp sức để tích lũy +1 lượt dự trữ
            window.adManager.showRewardedAd('Nhận 1 lượt Bốc 3 thẻ dự trữ', () => {
                this.powerups.stash.count++;
                onClaimSuccess();
                window.soundManager.playPowerup();
                window.adManager.showToast('🎁 Đã nhận thêm 1 lượt Bốc 3 thẻ dự trữ!');
            });
        }
    }

    renderStash() {
        if (!this.stashEl) return;
        this.stashEl.innerHTML = '';

        const wrapper = document.getElementById('stash-wrapper');
        const countEl = document.getElementById('stash-count');
        const hintEl = document.getElementById('stash-scroll-hint');

        // Nếu bục chờ trống -> Ẩn toàn bộ để giải phóng không gian cho bàn cờ
        if (this.stashTiles.length === 0) {
            if (wrapper) wrapper.style.display = 'none';
            return;
        }

        // Khi có thẻ trên bục chờ -> Hiện khung bục chờ
        if (wrapper) wrapper.style.display = 'flex';
        if (countEl) countEl.textContent = this.stashTiles.length;
        if (hintEl) {
            hintEl.style.display = this.stashTiles.length > 5 ? 'inline' : 'none';
        }

        this.stashTiles.forEach((tile, index) => {
            const tileEl = document.createElement('div');
            tileEl.className = 'game-tile in-stash';
            tileEl.innerHTML = `
                <div class="tile-inner">
                    <span class="tile-icon">${tile.icon}</span>
                </div>
            `;
            // Người chơi có thể bấm lại vào thẻ ở bục chờ để đưa vào khay
            tileEl.addEventListener('click', () => {
                if (this.isAnimating || this.isGameOver) return;
                if (this.trayTiles.length < 7) {
                    this.isAnimating = true;
                    this.stashTiles.splice(index, 1);
                    this.renderStash();
                    this.addTileToTray(tile);
                    window.soundManager.playClick();
                    setTimeout(() => {
                        this.checkTrayMatches();
                    }, 60);
                }
            });
            this.stashEl.appendChild(tileEl);
        });

        // Tự động cuộn sang phải để người chơi nhìn thấy thẻ mới nhất vừa bốc ra
        setTimeout(() => {
            if (this.stashEl) {
                this.stashEl.scrollLeft = this.stashEl.scrollWidth;
            }
        }, 50);
    }

    /**
     * Trợ giúp 2: Hoàn tác 1 bước đi gần nhất (Undo)
     */
    useUndoPowerup() {
        if (this.isAnimating || this.isGameOver) return;

        const performUndo = () => {
            const lastAction = this.history.pop();
            if (lastAction && lastAction.type === 'move_to_tray') {
                const tileData = lastAction.tile;

                // Tìm và bỏ thẻ đó khỏi khay
                const trayIdx = this.trayTiles.findIndex(t => t.id === tileData.id);
                if (trayIdx === -1) {
                    window.adManager.showToast('Không thể hoàn tác bước đi đã nổ thẻ!');
                    this.updatePowerupButtonsUI();
                    return false;
                }
                this.trayTiles.splice(trayIdx, 1);

                // Đưa thẻ trở lại bàn cờ
                this.boardTiles.push(tileData);
                this.renderBoard();
                this.renderTray();
                this.updateOverlaps();
                window.soundManager.playPowerup();
                this.usedUndo = true;
                if (this.dailyDate) this.dailyPowerupsUsed++;
                this.updatePowerupButtonsUI();
                return true;
            }
            this.updatePowerupButtonsUI();
            return false;
        };

        // Nếu còn lượt miễn phí
        if (this.powerups.undo.count > 0) {
            if (this.history.length === 0) {
                window.adManager.showToast('Chưa có bước đi nào để hoàn tác!');
                return;
            }
            // Chỉ trừ lượt SAU khi chắc chắn hoàn tác được
            if (performUndo()) {
                this.powerups.undo.count--;
                this.updatePowerupButtonsUI();
                window.adManager.showToast('↩️ Đã hoàn tác 1 bước!');
            }
            return;
        }

        // Nếu hết lượt -> Nhận quà tiếp sức (tối đa 1 lần mỗi ván)
        const isAds = window.adManager && window.adManager.isAdsApproved;
        if (!isAds && this.powerups.undo.giftClaimed) {
            window.adManager.showToast('Bạn đã dùng hết quà tiếp sức hoàn tác ván này rồi! 💪');
            return;
        }

        const onClaimSuccess = () => {
            this.powerups.undo.giftClaimed = true;
            this.updatePowerupButtonsUI();
        };

        if (this.history.length > 0) {
            window.adManager.showRewardedAd('Hoàn tác bước đi gần nhất', () => {
                if (performUndo()) {
                    onClaimSuccess();
                    window.adManager.showToast('🎉 Hoàn tác bước đi thành công!');
                }
            });
        } else {
            window.adManager.showRewardedAd('Nhận 1 lượt Hoàn tác dự trữ', () => {
                this.powerups.undo.count++;
                onClaimSuccess();
                window.soundManager.playPowerup();
                window.adManager.showToast('🎁 Đã nhận thêm 1 lượt Hoàn tác dự trữ!');
            });
        }
    }

    /**
     * Trợ giúp 3: Xáo trộn toàn bộ thẻ còn lại trên bàn (Shuffle)
     */
    useShufflePowerup() {
        if (this.isAnimating || this.isGameOver) return;

        const performShuffle = () => {
            const items = this.boardTiles.map(t => ({
                itemId: t.itemId,
                icon: t.icon,
                name: t.name
            }));
            this.shuffleArray(items);

            if (this.dailyDate) this.dailyPowerupsUsed++;
            this.boardTiles.forEach((tile, idx) => {
                tile.itemId = items[idx].itemId;
                tile.icon = items[idx].icon;
                tile.name = items[idx].name;
            });

            this.renderBoard();
            this.updateOverlaps();
            window.soundManager.playPowerup();
            this.updatePowerupButtonsUI();
        };

        // Nếu còn lượt miễn phí
        if (this.powerups.shuffle.count > 0) {
            if (this.boardTiles.length <= 1) {
                window.adManager.showToast('Không đủ thẻ trên bàn để xáo trộn!');
                return;
            }
            this.powerups.shuffle.count--;
            this.usedHelp = true; performShuffle();
            window.adManager.showToast('🔀 Đã xáo trộn thẻ!');
            return;
        }

        // Nếu hết lượt -> Nhận quà tiếp sức (tối đa 1 lần mỗi ván)
        const isAds = window.adManager && window.adManager.isAdsApproved;
        if (!isAds && this.powerups.shuffle.giftClaimed) {
            window.adManager.showToast('Bạn đã dùng hết quà tiếp sức xáo trộn ván này rồi! 💪');
            return;
        }

        const onClaimSuccess = () => {
            this.powerups.shuffle.giftClaimed = true;
            this.updatePowerupButtonsUI();
        };

        if (this.boardTiles.length > 1) {
            window.adManager.showRewardedAd('Xáo trộn toàn bộ thẻ', () => {
                this.usedHelp = true; performShuffle();
                onClaimSuccess();
                window.adManager.showToast('🎉 Đã xáo trộn thẻ thành công!');
            });
        } else {
            window.adManager.showRewardedAd('Nhận 1 lượt Xáo trộn dự trữ', () => {
                this.powerups.shuffle.count++;
                onClaimSuccess();
                window.soundManager.playPowerup();
                window.adManager.showToast('🎁 Đã nhận thêm 1 lượt Xáo trộn dự trữ!');
            });
        }
    }

    updatePowerupButtonsUI() {
        const updateBadge = (id, powerup) => {
            const el = document.getElementById(id);
            if (el) {
                if (powerup.count > 0) {
                    el.textContent = powerup.count;
                    el.className = 'powerup-badge free-badge';
                } else {
                    const isAds = window.adManager && window.adManager.isAdsApproved;
                    if (isAds) {
                        el.textContent = '📺 Ads';
                        el.className = 'powerup-badge ad-badge';
                    } else if (!powerup.giftClaimed) {
                        el.textContent = '🎁 +1';
                        el.className = 'powerup-badge gift-badge';
                    } else {
                        el.textContent = '🔒 Hết';
                        el.className = 'powerup-badge lock-badge';
                    }
                }
            }
        };

        updateBadge('badge-stash', this.powerups.stash);
        updateBadge('badge-undo', this.powerups.undo);
        updateBadge('badge-shuffle', this.powerups.shuffle);
    }

    shuffleArray(array, rng = null) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor((rng || Math.random)() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    /**
     * Hiệu ứng pháo hoa chúc mừng chiến thắng (Confetti Animation)
     */
    openShareModal(context = 'general') {
        const modal = document.getElementById('share-modal');
        if (!modal) return;

        const cfg = LEVEL_CONFIGS[this.currentLevel - 1];
        const levelText = cfg ? `${cfg.badge} ${cfg.name}` : `Màn ${this.currentLevel}`;
        const levelEl = document.getElementById('share-stat-level');
        const scoreEl = document.getElementById('share-stat-score');
        const winsEl = document.getElementById('share-stat-wins');

        if (levelEl) levelEl.textContent = levelText;
        if (scoreEl) scoreEl.textContent = this.score;
        if (winsEl) winsEl.textContent = this.wins;

        const iconEl  = document.getElementById('share-trophy-icon');
        const titleEl = document.getElementById('share-card-title');
        const quoteEl = document.getElementById('share-quote-text');

        let challengeText = '';

        if (context === 'win_level_2') {
            // Màn cuối (Huyền Thoại)
            if (iconEl) iconEl.textContent = '👑';
            if (titleEl) titleEl.textContent = 'HUYỀN THOẠI CHIẾN THẮNG!';
            challengeText = `👑 Tôi vừa chinh phục Màn 7: Huyền Thoại của Siêu Ghép Thẻ! ${this.score} điểm — Chỉ 0.1% người chơi làm được. Bạn có dám thử không? 🎮`;
        } else if (context === 'game_over') {
            if (iconEl) iconEl.textContent = '🔥';
            if (titleEl) titleEl.textContent = 'THÁCH ĐẤU GIẢI CỨU!';
            challengeText = `😱 Tôi bị thua ở ${levelText} với ${this.score} điểm! Bàn cờ này quá hiểm hóc — có ai vào giải cứu giùm tôi không? 🎮`;
        } else if (context === 'win_level_1') {
            // Thắng màn trung gian (1–6)
            const nextCfg = LEVEL_CONFIGS[this.currentLevel]; // màn tiếp theo
            if (iconEl) iconEl.textContent = cfg ? cfg.badge : '🎉';
            if (titleEl) titleEl.textContent = `VƯỢT QUA ${cfg ? cfg.name.toUpperCase() : 'MÀN NÀY'}!`;
            const nextHint = nextCfg ? ` Tiếp theo: ${nextCfg.badge} ${nextCfg.name}.` : '';
            challengeText = `🚀 Tôi vừa vượt qua ${levelText} cực mượt với ${this.score} điểm!${nextHint} Vào chơi đọ điểm với tôi nhé! 🎮`;
        } else {
            if (iconEl) iconEl.textContent = '🎮';
            if (titleEl) titleEl.textContent = 'SIÊU THỬ THÁCH GHÉP THẺ';
            challengeText = `🔥 Trò chơi Siêu Ghép Thẻ cực kỳ gây nghiện! Kỷ lục hiện tại của tôi: ${this.score} điểm (${this.wins} trận thắng). Cùng vào so tài nhé! 🚀`;
        }

        if (quoteEl) quoteEl.textContent = `"${challengeText}"`;
        this.currentShareText = challengeText;

        modal.classList.remove('hidden');
        window.soundManager.playPowerup();

        // Sinh ảnh theo cấp độ bất đồng bộ
        this._generateShareImagePreview();
    }

    /**
     * Sinh ảnh preview trong share modal theo cấp độ hiện tại
     * @private
     */
    _generateShareImagePreview() {
        const loadingEl = document.getElementById('share-image-loading');
        const previewEl = document.getElementById('share-image-preview');
        if (!loadingEl || !previewEl) return;

        // Nếu có link banner CDN thật của màn này -> hiển thị ngay lập tức!
        const cdnBanner = LEVEL_BANNER_URLS[this.currentLevel];
        if (cdnBanner) {
            previewEl.src = cdnBanner;
            previewEl.style.display = 'block';
            loadingEl.style.display = 'none';
            return;
        }

        // Fallback tạo ảnh động Canvas nếu chưa có CDN banner
        if (!window.ShareImageGenerator) return;

        if (this._shareImageURL) {
            URL.revokeObjectURL(this._shareImageURL);
            this._shareImageURL = null;
        }

        loadingEl.style.display = 'block';
        previewEl.style.display = 'none';

        window.ShareImageGenerator.generateShareImageBlob(
            this.currentLevel, this.score, this.wins
        ).then(blob => {
            this._shareImageBlob = blob;
            const url = URL.createObjectURL(blob);
            this._shareImageURL = url;

            previewEl.src = url;
            previewEl.style.display = 'block';
            loadingEl.style.display = 'none';
        }).catch(() => {
            loadingEl.textContent = '(Không thể tạo ảnh preview)';
        });
    }

    getShareUrl() {
        const lvl = this.currentLevel || 1;
        // Ưu tiên link Portal (trang cha), nếu không thì dùng chính trang game
        try {
            if (window.top && window.top.location && window.top.location.origin && !window.top.location.href.startsWith('about:')) {
                const origin = window.top.location.origin;
                const pathname = window.top.location.pathname;
                return `${origin}${pathname}?game=ghepthe&level=${lvl}#ghepthe`;
            }
        } catch (e) {}

        return `${window.location.href.split(/[?#]/)[0]}?game=ghepthe&level=${lvl}#ghepthe`;
    }

    shareNative() {
        const text = this.currentShareText || 'Chơi game ghép thẻ cực cuốn cùng tôi nhé!';
        const url  = this.getShareUrl();

        // Thử share kèm file ảnh trước (iOS Safari / Android Chrome hỗ trợ)
        const tryShareWithImage = () => {
            if (this._shareImageBlob && navigator.canShare) {
                const file = new File([this._shareImageBlob], `sieu-ghep-the-man${this.currentLevel}.jpg`, { type: 'image/jpeg' });
                if (navigator.canShare({ files: [file] })) {
                    return navigator.share({ files: [file], title: 'Siêu Ghép Thẻ', text, url });
                }
            }
            return null;
        };

        if (navigator.share) {
            const withImageShare = tryShareWithImage();
            if (withImageShare) {
                withImageShare.catch(() => {
                    // Fallback: share text + link nếu share ảnh thất bại
                    navigator.share({ title: 'Siêu Ghép Thẻ', text, url }).catch(() => {});
                });
            } else {
                navigator.share({ title: 'Siêu Ghép Thẻ', text, url }).catch(() => {});
            }
        } else {
            this.copyShareLink();
        }
    }

    shareFacebook() {
        const url = encodeURIComponent(this.getShareUrl());
        const quote = encodeURIComponent(this.currentShareText || '');
        const fbUrl = `https://www.facebook.com/sharer/sharer.php?u=${url}&quote=${quote}`;
        window.open(fbUrl, '_blank', 'width=600,height=500');
    }

    downloadShareImage() {
        const cdnBanner = LEVEL_BANNER_URLS[this.currentLevel];
        if (cdnBanner) {
            window.open(cdnBanner, '_blank');
            window.adManager.showToast('🖼️ Đang mở ảnh chất lượng cao! Bạn có thể lưu ảnh và đăng bài nhé!');
            return;
        }

        if (!this._shareImageBlob) {
            window.adManager.showToast('⏳ Ảnh đang tạo, vui lòng thử lại sau giây lát!');
            return;
        }
        this._downloadShareImageFile();
        window.adManager.showToast('📥 Đã tải ảnh về! Mở Facebook và đính kèm ảnh vừa tải để đăng nhé!');
    }

    /** @private */
    _downloadShareImageFile() {
        const a = document.createElement('a');
        a.href = this._shareImageURL || URL.createObjectURL(this._shareImageBlob);
        a.download = `sieu-ghep-the-man${this.currentLevel}.jpg`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }

    shareZalo() {
        this.copyShareLink(true);
    }

    copyShareLink(isForZalo = false) {
        const text = `${this.currentShareText || 'Chơi game ghép thẻ cực cuốn!'}\n👉 Chơi ngay tại: ${this.getShareUrl()}`;

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => {
                if (isForZalo) {
                    window.adManager.showToast('💬 Đã sao chép! Hãy dán vào Zalo gửi cho bạn bè nhé!');
                    setTimeout(() => {
                        window.open('https://chat.zalo.me/', '_blank');
                    }, 500);
                } else {
                    window.adManager.showToast('📋 Đã sao chép lời thách đấu và link game!');
                }
            }).catch(() => {
                this.fallbackCopy(text);
            });
        } else {
            this.fallbackCopy(text);
        }
    }

    fallbackCopy(text) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            window.adManager.showToast('📋 Đã sao chép lời thách đấu và link!');
        } catch (e) {
            window.adManager.showToast('Không thể tự động sao chép, hãy chọn thủ công!');
        }
        document.body.removeChild(textarea);
    }
}

// Khởi tạo Game khi trang tải xong (Hỗ trợ cả iframe srcdoc & trang độc lập)
function _initGhepTheGame() {
    if (window._ghepTheGameLoaded) return;
    window._ghepTheGameLoaded = true;
    window.gameEngine = new MiniGameEngine();
    window.adManager.init();
}

if (document.readyState === "loading") {
    window.addEventListener("DOMContentLoaded", _initGhepTheGame);
} else {
    _initGhepTheGame();
}
