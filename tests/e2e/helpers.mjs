import { test as base, expect } from '@playwright/test';

export const GAMES = ['ghepthe', 'tienganh1v1', 'caro1v1', 'hoctoan', 'ransanmoi', 'noitu', 'chemtraicay'];

// Lỗi console được bỏ qua: chỉ những thứ do mạng ngoài bị chặn trong test (Supabase, PeerJS).
const IGNORED = [/Failed to load resource/i, /net::ERR_/i, /ERR_FAILED/i];

/**
 * Fixture `errors`: gom pageerror + console.error của trang và mọi iframe.
 * Chặn mọi request ra ngoài 127.0.0.1 để test ổn định, không phụ thuộc mạng / Supabase thật.
 */
export const test = base.extend({
  // auto: luôn chạy (chặn mạng ngoài, hồ sơ khách, ghi Bridge) kể cả khi test không khai báo `errors`
  errors: [async ({ page, context }, use, testInfo) => {
    const showOnboarding = testInfo.tags.includes('@onboarding');
    const errors = [];
    await context.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort());
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (m) => {
      if (m.type() !== 'error') return;
      const text = m.text();
      if (!IGNORED.some((re) => re.test(text))) errors.push('console: ' + text);
    });
    // Ghi lại thông điệp Bridge từ game gửi lên Portal
    await page.addInitScript((skipOnboarding) => {
      window.__bridge = [];
      window.addEventListener('message', (e) => {
        if (e.data && typeof e.data.type === 'string') window.__bridge.push(e.data);
      });
      // Bỏ qua màn chào mừng lần đầu (U.4.4); test gắn tag '@onboarding' thì giữ nguyên để màn đó hiện
      try { if (skipOnboarding) localStorage.setItem('mg_onboarded', '1'); } catch (_) {}
      // Hồ sơ khách đã đặt tên → Portal không bật hộp "Đặt tên người chơi" che giao diện
      try {
        if (!localStorage.getItem('mg_guest_profile')) {
          localStorage.setItem('mg_guest_profile', JSON.stringify({ displayName: 'Khách E2E', nameSet: true }));
        }
      } catch (_) {}
    }, !showOnboarding);
    await use(errors);
  }, { auto: true }],
});

export { expect };
