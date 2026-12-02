/**
 * ads.js - STUB không quảng cáo (APP_CONFIG.adsEnabled = false).
 * Giữ API cũ để game không lỗi; không tải script quảng cáo, không gọi mạng.
 */
class AdsManager {
    showInterstitial(onCompleted) { if (typeof onCompleted === 'function') onCompleted(); }
    showRewarded(_name, onReward) { if (typeof onReward === 'function') onReward(); }
}
window.adsMgr = new AdsManager();
