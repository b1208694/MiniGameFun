/* candy-fit.js - Thuần giao diện: tính hệ số phóng (--board-scale) để bàn chơi (thiết kế cố định 330x380)
   lấp đầy khung .board-wrapper. Không đụng tới logic game. */
(function () {
    var DESIGN_W = 330, DESIGN_H = 380;
    function fit() {
        var wrap = document.querySelector('.board-wrapper');
        if (!wrap) return;
        var w = wrap.clientWidth, h = wrap.clientHeight;
        if (!w || !h) return;
        var s = Math.min((w - 6) / DESIGN_W, (h - 6) / DESIGN_H);
        s = Math.max(0.4, Math.min(s, 1.9));
        wrap.style.setProperty('--board-scale', s.toFixed(3));
    }
    function init() {
        fit();
        var wrap = document.querySelector('.board-wrapper');
        if (wrap && window.ResizeObserver) new ResizeObserver(fit).observe(wrap);
        window.addEventListener('resize', fit);
        window.addEventListener('orientationchange', fit);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
