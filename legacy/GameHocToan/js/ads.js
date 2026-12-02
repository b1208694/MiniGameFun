/**
 * ads.js - Quản lý quảng cáo Google AdSense chuẩn Family-Friendly (COPPA)
 */

class MathAdsManager {
  constructor() {
    this.publisherId = "ca-pub-7959926217130088";
    this.isRealAds = false;
  }

  showInterstitial(onCompleted) {
    if (this.isRealAds && window.adBreak) {
      try {
        window.adBreak({
          type: "next",
          name: "math_round_end",
          afterAd: () => { if (onCompleted) onCompleted(); }
        });
        return;
      } catch (e) {
        // Fallback nếu chưa sẵn sàng
      }
    }
    if (onCompleted) onCompleted();
  }
}

window.mathAds = new MathAdsManager();
