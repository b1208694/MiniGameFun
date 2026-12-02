/**
 * ads.js - STUB không quảng cáo (APP_CONFIG.adsEnabled = false).
 * Giữ API cũ để game không lỗi; không tải script quảng cáo, không gọi mạng.
 */
const AdsManager = {
    isSkinUnlocked() { return true; },
    unlockSkin() {},
    onGameEnd() {},
    showInterstitial(cb) { if (typeof cb === 'function') cb(); },
    showRewarded(_name, onReward) { if (typeof onReward === 'function') onReward(); }
};
window.adsMgr = AdsManager;
