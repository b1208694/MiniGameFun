/**
 * keyboard-inset.js - Giữ ô nhập luôn thấy được khi bàn phím điện thoại mở (Nối Từ, Tiếng Anh nghe-gõ).
 *
 * Màn chơi khóa 100dvh + overflow:hidden nên trình duyệt không cuộn được tới ô nhập dưới cùng → bàn phím che mất.
 *   - Viewport có interactive-widget=resizes-content (Chrome Android): trang tự thu nhỏ khi bàn phím mở.
 *   - Dự phòng (iOS Safari, trình duyệt bỏ qua tùy chọn trên, game trong iframe Portal): đo phần bị bàn phím che
 *     qua visualViewport của trang ngoài cùng → CSS var --kb-inset trên <html>.
 *   - Khi bàn phím mở: <body> có class "kb-open" để game thu gọn bố cục; ô nhập được cuộn vào tầm nhìn.
 */
(function (global) {
    'use strict';
    const doc = global.document;
    const root = doc.documentElement;
    let baseH = 0, baseW = 0, raf = 0;

    function topWin() {
        try { if (global.top && global.top.document) return global.top; } catch (_) {}
        return global;
    }
    function editable(el) {
        if (!el || el.disabled || el.readOnly) return false;
        if (el.isContentEditable) return true;
        if (el.tagName === 'TEXTAREA') return true;
        return el.tagName === 'INPUT' && !/^(checkbox|radio|range|button|submit|reset|file|color|hidden)$/i.test(el.type || 'text');
    }

    /** Số px phía dưới khung này đang bị bàn phím che (0 nếu trang đã tự thu nhỏ). */
    function obscured() {
        const t = topWin(), vv = t.visualViewport;
        if (!vv) return 0;
        const visibleBottom = vv.offsetTop + vv.height;
        let frameTop = 0;
        if (t !== global) {
            try { frameTop = global.frameElement ? global.frameElement.getBoundingClientRect().top : 0; } catch (_) { return 0; }
        }
        return Math.max(0, Math.round(frameTop + global.innerHeight - visibleBottom));
    }

    function update() {
        raf = 0;
        const t = topWin();
        const w = t.innerWidth, h = t.innerHeight;
        if (w !== baseW) { baseW = w; baseH = h; }          // xoay màn hình: lấy lại mốc
        const focused = editable(doc.activeElement);
        if (!focused) baseH = Math.max(baseH, h);
        const inset = focused ? obscured() : 0;
        const vvH = t.visualViewport ? t.visualViewport.height : h;
        const open = focused && (inset > 60 || h < baseH * 0.8 || vvH < baseH * 0.8);
        root.style.setProperty('--kb-inset', inset + 'px');
        if (doc.body) doc.body.classList.toggle('kb-open', open);
        if (open) {
            const el = doc.activeElement;
            global.setTimeout(() => { try { el.scrollIntoView({ block: 'nearest' }); } catch (_) {} }, 30);
        }
    }
    function schedule() { if (!raf) raf = global.requestAnimationFrame(update); }

    doc.addEventListener('focusin', () => { schedule(); global.setTimeout(schedule, 350); }); // bàn phím mở có độ trễ
    doc.addEventListener('focusout', () => global.setTimeout(schedule, 50));
    const t = topWin();
    const vv = t.visualViewport;
    if (vv) { vv.addEventListener('resize', schedule); vv.addEventListener('scroll', schedule); }
    t.addEventListener('resize', schedule);
    global.addEventListener('resize', schedule);
    // Game trong iframe bị đổi/đóng: gỡ listener đã gắn lên trang Portal
    global.addEventListener('pagehide', () => {
        if (vv) { vv.removeEventListener('resize', schedule); vv.removeEventListener('scroll', schedule); }
        t.removeEventListener('resize', schedule);
    });
    schedule();

    global.KeyboardInset = { update: schedule };
})(window);
