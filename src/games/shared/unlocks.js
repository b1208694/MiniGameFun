// @ts-check
/**
 * unlocks.js - Mở khóa giao diện (skin, chủ đề) theo cấp của người chơi.
 * Cấp lấy từ PORTAL_USER_CONTEXT (Portal gửi { level, xp }). Chạy độc lập, không có Portal
 * thì KHÔNG khóa gì (không có cách nào để lên cấp). Chỉ là phần thưởng giao diện, không ảnh hưởng điểm.
 *   Unlocks.known()          // đã nhận được cấp từ Portal chưa
 *   Unlocks.level()          // cấp hiện tại (>= 1)
 *   Unlocks.isUnlocked(n)    // đủ cấp n chưa
 *   Unlocks.onChange(fn)     // gọi lại khi Portal gửi cấp mới
 *   Unlocks.lockText(n)      // "Mở ở cấp n"
 */
(function (global) {
    function ctx() { return global.MiniGameBridge && global.MiniGameBridge.userContext; }
    const Unlocks = {
        known() { const c = ctx(); return !!c && Number.isFinite(Number(c.level)); },
        level() { return Unlocks.known() ? Math.max(1, Math.floor(Number(ctx().level))) : 1; },
        isUnlocked(req) { return !Unlocks.known() || Unlocks.level() >= (Number(req) || 1); },
        lockText(req) { return global.MiniI18n.t("unlock.lock", { n: req }); },
        onChange(fn) { global.addEventListener("portal-user-context", fn); }
    };
    global.Unlocks = Unlocks;
})(window);
