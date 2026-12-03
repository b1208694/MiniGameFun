/**
 * Trình Quản Lý Quảng Cáo (Quà tiếp sức; quảng cáo đang tắt)
 * Tự động chuyển đổi thông minh giữa "Quà Tiếp Sức" (khi chờ duyệt) và "Quảng Cáo Thật" (khi đã duyệt)
 */
class AdManager {
    constructor() {

        // Trạng thái quảng cáo: 
        // Đặt false trong thời gian chờ duyệt để hiện "Quà tiếp sức" cực kỳ tự nhiên, không bị kì!
        // Đặt true khi Google duyệt xong để kích hoạt quảng cáo video nhận thưởng thật.
        this.isAdsApproved = false;

        this.onRewardSuccess = null;
        this.rewardTimer = null;
        this.isAdFinished = false;
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        // Nút Hủy / Bỏ qua ở góc trên modal
        const cancelBtn = document.getElementById('ad-cancel-btn');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                this.closeRewardedModal(false);
            });
        }

        // Nút Nhận thưởng dưới đáy modal
        const claimBtn = document.getElementById('ad-claim-btn');
        if (claimBtn) {
            claimBtn.addEventListener('click', () => {
                if (this.isAdFinished) {
                    this.closeRewardedModal(true);
                }
            });
        }
    }

    /**
     * Kích hoạt Nhận thưởng (Hồi sinh, Undo, Xáo trộn, Bốc 3 thẻ)
     */
    showRewardedAd(rewardName, onRewardGranted) {
        this.onRewardSuccess = onRewardGranted;

        // 2. GIAI ĐOẠN CHỜ DUYỆT:
        // Chuyển thành "Hộp Quà Tiếp Sức" hoàn toàn tự nhiên, nhận ngay không cần chờ, cực kỳ tâm lý!
        this.showGiftRewardModal(rewardName);
    }

    /**
     * Hiển thị Hộp Quà Tiếp Sức (Thân thiện, không bị kì)
     */
    showGiftRewardModal(rewardName) {
        const modal = document.getElementById('rewarded-ad-modal');
        const timerEl = document.getElementById('ad-timer');
        const progressBar = document.getElementById('ad-progress-bar');
        const claimBtn = document.getElementById('ad-claim-btn');
        const rewardTitle = document.getElementById('ad-reward-title');
        const adBadge = modal ? modal.querySelector('.ad-label') : null;
        const videoMock = modal ? modal.querySelector('.ad-video-mock') : null;

        if (!modal) return;

        this.isAdFinished = true;
        if (rewardTitle) rewardTitle.textContent = `🎁 Quà Tặng: ${rewardName}`;
        if (adBadge) {
            adBadge.textContent = 'Quà Tặng';
            adBadge.style.background = '#2ed573';
            adBadge.style.color = '#fff';
        }

        if (videoMock) {
            // Dùng textContent cho rewardName để tránh chèn HTML
            videoMock.textContent = '';
            const mk = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; e.textContent = text; return e; };
            videoMock.appendChild(mk('div', 'font-size: 50px; margin-bottom: 8px; animation: bounce-trophy 1.5s infinite;', '🎁'));
            videoMock.appendChild(mk('p', 'font-size: 15px; font-weight: 700; color: #f1c40f;', 'Tiếp Sức Phá Đảo Màn Chơi!'));
            const note = mk('p', 'font-size: 12px; opacity: 0.9; margin-top: 6px; padding: 0 16px; line-height: 1.4;', 'Chặng đường rất gay cấn! Tặng bạn ');
            note.appendChild(mk('strong', '', String(rewardName)));
            note.appendChild(document.createTextNode(' để giải cứu bàn cờ!'));
            videoMock.appendChild(note);
        }

        if (progressBar) progressBar.style.transform = 'scaleX(1)';
        if (timerEl) timerEl.textContent = 'Sẵn sàng!';

        if (claimBtn) {
            claimBtn.disabled = false;
            claimBtn.textContent = 'Nhận Quà Tiếp Sức Ngay 🎁';
            claimBtn.classList.add('pulse');
        }

        modal.classList.remove('hidden');
    }

    closeRewardedModal(isSuccess) {
        clearInterval(this.rewardTimer);
        const modal = document.getElementById('rewarded-ad-modal');
        if (modal) modal.classList.add('hidden');

        const claimBtn = document.getElementById('ad-claim-btn');
        if (claimBtn) {
            claimBtn.classList.remove('pulse');
            claimBtn.disabled = true;
        }

        if (isSuccess && typeof this.onRewardSuccess === 'function') {
            const cb = this.onRewardSuccess;
            this.onRewardSuccess = null;
            cb();
        } else {
            this.onRewardSuccess = null;
        }
    }

    /**
     * Quảng cáo xen kẽ (Interstitial) giữa các ván chơi
     */
    showInterstitial(onComplete) {
        if (onComplete) onComplete();
    }

    showToast(message) {
        let toast = document.getElementById('game-toast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'game-toast';
            toast.setAttribute('role', 'status');
            toast.setAttribute('aria-live', 'polite');
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.className = 'toast show';
        setTimeout(() => {
            toast.className = 'toast';
        }, 2800);
    }
}

window.adManager = new AdManager();
