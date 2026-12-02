/**
 * ads.js – Quản lý quảng cáo Google AdSense cho game Chém Trái Cây Vui.
 * Chỉ hiện quảng cáo xen kẽ SAU khi hết ván, không bao giờ khi đang chơi.
 */
const AdsManager = {
    gameCount: 0,
    INTERSTITIAL_EVERY: 3,

    onGameEnd() {
        this.gameCount++;
        if (this.gameCount % this.INTERSTITIAL_EVERY === 0) this.showInterstitial();
    },

    showInterstitial() {
        if (typeof window.adBreak === 'function') {
            window.adBreak({ type: 'next', name: 'chemtraicay_next_game' });
        }
    }
};
