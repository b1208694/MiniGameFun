// @ts-check
/**
 * viewport-fit.js - Giữ giao diện nằm trên bàn phím ảo (dùng cho Portal và game có ô nhập).
 * Bàn phím mở chỉ thu nhỏ visualViewport, 100dvh giữ nguyên nên phần đáy bị che.
 *  - html.vv-kb + --vvh / --vv-top: bàn phím đang mở, vùng nhìn thấy cao --vvh và bắt đầu ở --vv-top.
 *  - html.vv-short: vùng nhìn thấy hẹp và thấp (điện thoại dọc đang gõ), game dùng để thu gọn bố cục.
 * Trong iframe của Portal, Portal thu khung game lại nên game chỉ cần vv-short.
 */
(function () {
    'use strict';
    const KEYBOARD_MIN = 120; // thấp hơn mức này là thanh địa chỉ co giãn, không phải bàn phím
    const root = document.documentElement;
    const vv = window.visualViewport;

    function update() {
        const zoomed = !!vv && Math.abs(vv.scale - 1) > 0.01; // đang phóng to bằng hai ngón: không tính
        const height = vv && !zoomed ? vv.height : window.innerHeight;
        const keyboard = window.innerHeight - height > KEYBOARD_MIN;
        root.classList.toggle('vv-kb', keyboard);
        root.classList.toggle('vv-short', height <= 560 && window.innerWidth < 560);
        if (keyboard && vv) {
            root.style.setProperty('--vvh', Math.round(height) + 'px');
            root.style.setProperty('--vv-top', Math.round(vv.offsetTop) + 'px');
        } else {
            root.style.removeProperty('--vvh');
            root.style.removeProperty('--vv-top');
        }
    }

    if (vv) {
        vv.addEventListener('resize', update);
        vv.addEventListener('scroll', update);
    }
    window.addEventListener('resize', update);
    update();
})();
