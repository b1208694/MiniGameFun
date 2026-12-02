/**
 * ads.js - STUB không quảng cáo (APP_CONFIG.adsEnabled = false).
 * Giữ API cũ để game không lỗi; không tải script quảng cáo, không gọi mạng.
 */
class MathAdsManager {
  showInterstitial(onCompleted) { if (typeof onCompleted === 'function') onCompleted(); }
}
window.mathAds = new MathAdsManager();
