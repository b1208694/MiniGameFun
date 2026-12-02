/**
 * ads.js - Quản lý quảng cáo Google AdSense & H5 Game Ads chuẩn chính sách
 */

class AdsManager {
    constructor() {
        // Publisher ID AdSense (Thay bằng ID thực tế của bạn khi duyệt web)
        this.publisherId = "ca-pub-7959926217130088";
        this.isRealAds = false; // Đổi thành true khi gắn mã AdSense thật
        this.rewardedAvailable = true;
    }

    /**
     * Hiển thị quảng cáo chuyển tiếp (Interstitial) khi hết ván
     */
    showInterstitial(onCompleted) {
        console.log("🎬 [AdSense] Kích hoạt quảng cáo chuyển tiếp Interstitial...");
        
        if (this.isRealAds && window.adsbygoogle) {
            // Logic gọi H5 Games Ads API hoặc AdSense
            try {
                if (window.adBreak) {
                    window.adBreak({
                        type: "next",
                        name: "next_round",
                        beforeAd: () => console.log("Ad starting"),
                        afterAd: () => { if (onCompleted) onCompleted(); }
                    });
                    return;
                }
            } catch (e) {
                console.warn("H5 Ads API not ready", e);
            }
        }

        // Chế độ mô phỏng hiển thị popup ngắn để test UX
        this.showSimulationModal("Quảng Cáo Google AdSense", "Đang chuyển tiếp sang ván mới...", 1500, onCompleted);
    }

    /**
     * Hiển thị quảng cáo nhận thưởng (Rewarded Video) để mở khóa quà
     */
    showRewarded(rewardName, onRewardSuccess) {
        console.log(`🎁 [AdSense] Kích hoạt quảng cáo có thưởng cho: ${rewardName}`);

        if (this.isRealAds && window.adBreak) {
            try {
                window.adBreak({
                    type: "reward",
                    name: "unlock_theme",
                    beforeReward: (showAdFn) => { showAdFn(); },
                    adViewed: () => { if (onRewardSuccess) onRewardSuccess(); }
                });
                return;
            } catch (e) {
                console.warn("H5 Ads API not ready", e);
            }
        }

        // Mô phỏng xem video nhận thưởng 2 giây
        this.showSimulationModal("🎬 Xem Video Nhận Thưởng", `Xem hết quảng cáo để nhận: <strong>${rewardName}</strong>`, 2000, onRewardSuccess);
    }

    showSimulationModal(title, message, durationMs, callback) {
        const modal = document.createElement("div");
        modal.className = "ad-simulation-overlay";
        modal.innerHTML = `
            <div class="ad-simulation-box">
                <div class="ad-tag">📢 QUẢNG CÁO MÔ PHỎNG</div>
                <h3>${title}</h3>
                <p>${message}</p>
                <div class="ad-progress-bar"><div class="ad-progress-fill" style="animation-duration: ${durationMs}ms"></div></div>
                <div class="ad-note">Vị trí này sẽ tự động thay bằng Video Google AdSense khi đưa lên web thật.</div>
            </div>
        `;
        document.body.appendChild(modal);

        setTimeout(() => {
            if (modal.parentNode) {
                modal.parentNode.removeChild(modal);
            }
            if (callback) callback();
        }, durationMs);
    }
}

window.adsMgr = new AdsManager();
