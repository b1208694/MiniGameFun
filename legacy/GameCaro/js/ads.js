/**
 * ads.js – Quản lý Quảng Cáo Google AdSense & Rewarded Video Mở Khóa Skin
 * Tuân thủ chính sách Google AdSense cho H5 Game & Family-friendly
 */

const AdsManager = {
    gameCount: 0,
    INTERSTITIAL_EVERY: 3, // Cứ mỗi 3 ván kết thúc thì hiển thị quảng cáo chuyển tiếp

    // Danh sách Skin đã mở khóa
    unlockedSkins: JSON.parse(localStorage.getItem('caro_unlocked_skins') || '["classic", "candy"]'),

    /**
     * Kiểm tra xem Skin đã mở khóa chưa
     */
    isSkinUnlocked(skinId) {
        return this.unlockedSkins.includes(skinId);
    },

    /**
     * Mở khóa Skin mới và lưu vào LocalStorage
     */
    unlockSkin(skinId) {
        if (!this.unlockedSkins.includes(skinId)) {
            this.unlockedSkins.push(skinId);
            localStorage.setItem('caro_unlocked_skins', JSON.stringify(this.unlockedSkins));
        }
    },

    /**
     * Gọi khi kết thúc một ván chơi
     */
    onGameEnd() {
        this.gameCount++;
        console.log(`[AdsManager] Ván thứ ${this.gameCount}`);

        if (this.gameCount % this.INTERSTITIAL_EVERY === 0) {
            this.showInterstitial();
        }
    },

    /**
     * Quảng cáo chuyển tiếp (Interstitial) giữa các ván
     */
    showInterstitial() {
        console.log('[AdsManager] Kích hoạt Quảng cáo chuyển tiếp (Interstitial)');
        // Nếu trang đã cấu hình Google H5 Games Ads
        if (typeof window.adBreak === 'function') {
            window.adBreak({
                type: 'next',
                name: 'next_game',
                beforeAd: () => {
                    console.log('Quảng cáo bắt đầu');
                },
                afterAd: () => {
                    console.log('Quảng cáo kết thúc');
                }
            });
        }
    },

    /**
     * Quảng cáo nhận thưởng (Rewarded Ads) để mở khóa skin đặc biệt
     * @param {string} skinId - ID của skin muốn mở khóa
     * @param {Function} onReward - Callback khi nhận thưởng thành công
     */
    showRewarded(skinId, onReward) {
        console.log(`[AdsManager] Xem quảng cáo để mở khóa skin: ${skinId}`);

        // Nếu có Google H5 Rewarded Ads SDK
        if (typeof window.adBreak === 'function') {
            window.adBreak({
                type: 'reward',
                name: `unlock_${skinId}`,
                beforeReward: (showAdFn) => {
                    showAdFn();
                },
                adDismissed: () => {
                    showToast('⚠️ Bạn chưa xem hết quảng cáo!');
                },
                adViewed: () => {
                    this.unlockSkin(skinId);
                    if (onReward) onReward();
                }
            });
            return;
        }

        // Mô phỏng Rewarded Ad thân thiện (3 giây) khi đang chạy thử nghiệm
        const overlay = document.createElement('div');
        overlay.id = 'rewarded-mock-overlay';
        overlay.style.cssText = `
            position: fixed; inset: 0; background: rgba(0,0,0,0.85); z-index: 9999;
            display: flex; flex-direction: column; align-items: center; justify-content: center;
            color: white; font-family: 'Nunito', sans-serif; text-align: center; padding: 20px;
        `;
        overlay.innerHTML = `
            <div style="font-size: 3rem; margin-bottom: 12px; animation: bounce 1s infinite;">🎬</div>
            <h2 style="font-size: 1.5rem; margin-bottom: 8px;">Đang Tải Video Nhận Thưởng...</h2>
            <p style="color: #FFD93D; font-weight: 700; margin-bottom: 16px;">Mở khóa bộ quân cờ đặc biệt!</p>
            <div id="reward-countdown" style="font-size: 2.2rem; font-weight: 900; color: #4ECDC4;">3</div>
        `;
        document.body.appendChild(overlay);

        let count = 3;
        const timer = setInterval(() => {
            count--;
            const countEl = document.getElementById('reward-countdown');
            if (countEl) countEl.textContent = count;

            if (count <= 0) {
                clearInterval(timer);
                overlay.remove();
                this.unlockSkin(skinId);
                if (onReward) onReward();
            }
        }, 1000);
    }
};

window.adsMgr = AdsManager;
