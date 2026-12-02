/**
 * ads.js – Quản lý Quảng Cáo Google AdSense cho Game Rắn Săn Mồi 1v1
 */

const AdsManager = {
    gameCount: 0,
    INTERSTITIAL_EVERY: 3,

    onGameEnd() {
        this.gameCount++;
        if (this.gameCount % this.INTERSTITIAL_EVERY === 0) {
            this.showInterstitial();
        }
    },

    showInterstitial() {
        if (typeof window.adBreak === 'function') {
            window.adBreak({
                type: 'next',
                name: 'snake_next_game'
            });
        }
    }
};
