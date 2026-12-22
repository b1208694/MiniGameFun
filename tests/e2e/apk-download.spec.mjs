// Nút "Tải app Android": chỉ hiện trên trình duyệt Android khi đã cấu hình link; ẩn ở nơi khác và trong app.
import { test, expect } from './helpers.mjs';

const URL_APK = 'https://github.com/b1208694/MiniGameFun/releases/latest/download/MiniGameHub.apk';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';

test.beforeEach(({}, testInfo) => {
  test.skip(!['desktop', 'phone'].includes(testInfo.project.name), 'đủ với desktop + phone');
});

async function open(browser, baseURL, { ua, url = URL_APK, native = false, viewport }) {
  const ctx = await browser.newContext({ baseURL, serviceWorkers: 'block', userAgent: ua, viewport });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  await ctx.route('**/js/config.js*', async (r) => {
    const res = await r.fetch();
    await r.fulfill({ response: res, body: (await res.text()).replace(/androidApkUrl:\s*"[^"]*"/, `androidApkUrl:"${url}"`) });
  });
  await ctx.addInitScript((n) => {
    localStorage.setItem('mg_onboarded', '1');
    localStorage.setItem('mg_guest_profile', JSON.stringify({ displayName: 'Khách E2E', nameSet: true }));
    if (n) window.Capacitor = { isNativePlatform: () => true, Plugins: {} };
  }, native);
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('.game-portal-card').first()).toBeVisible();
  return { ctx, page };
}

test('Android: nút tải APK hiện, đúng link, bấm được (không bị dock che)', async ({ browser, baseURL, viewport }) => {
  const { ctx, page } = await open(browser, baseURL, { ua: ANDROID, viewport });
  const btn = page.locator('#btn-android-apk');
  await expect(btn).toBeVisible();
  await expect(btn).toHaveAttribute('href', URL_APK);
  await btn.click({ trial: true });
  const box = await btn.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `test-results/apk-button-${viewport.width}.png` });
  await ctx.close();
});

test('Nút tải APK ẩn trên máy tính, trong app và khi chưa có link', async ({ browser, baseURL }) => {
  for (const o of [{}, { ua: ANDROID, native: true }, { ua: ANDROID, url: '' }]) {
    const { ctx, page } = await open(browser, baseURL, { viewport: { width: 412, height: 846 }, ...o });
    await expect(page.locator('#android-apk')).toBeHidden();
    await ctx.close();
  }
});
