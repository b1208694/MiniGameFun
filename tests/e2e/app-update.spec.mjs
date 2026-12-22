// App Android tự báo có bản APK mới (src/js/app-update.js + worker/app-version.js). Giả môi trường Capacitor.
import { test, expect } from './helpers.mjs';
import { latestApp, resetCache } from '../../worker/app-version.js';

test.use({ bypassCSP: true }); // trong APK không có header CSP của web

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'đủ với phone');
});

async function openApp(page, latest, { native = true } = {}) {
  let calls = 0;
  await page.addInitScript((n) => { if (n) window.Capacitor = { isNativePlatform: () => true, Plugins: {} }; }, native);
  await page.route('**/app-version.json', (r) => r.fulfill({ json: { code: 5, name: '1.5' } }));
  await page.route('https://minigamehub.tnhweb.workers.dev/api/app-version', (r) => {
    calls++;
    return latest === null ? r.abort() : r.fulfill({ json: latest, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  await page.goto('/');
  await expect(page.locator('.game-portal-card').first()).toBeVisible();
  return () => calls;
}

test('Có bản mới: hiện dải báo, nút Cập nhật đúng link, "Để sau" ẩn trong ngày', async ({ page, errors }) => {
  await openApp(page, { code: 6, name: '1.6' });
  const bar = page.locator('#app-update-bar');
  await expect(bar).toContainText('1.6', { timeout: 8000 });
  const get = bar.locator('a');
  await expect(get).toHaveAttribute('href', /releases\/latest\/download\/MiniGameHub\.apk$/);
  await get.click({ trial: true });
  const box = await bar.boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
  await bar.locator('button').click();
  await expect(bar).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(3500);
  await expect(bar).toHaveCount(0);
  // Qua một ngày thì nhắc lại
  await page.evaluate(() => localStorage.setItem('mg_app_update_later', JSON.stringify({ code: 6, until: Date.now() - 1 })));
  await page.reload();
  await expect(bar).toBeVisible({ timeout: 8000 });
  expect(errors).toEqual([]);
});

for (const [name, latest, opt, asked] of [
  ['cùng phiên bản', { code: 5, name: '1.5' }, {}, 1],
  ['bản mới chưa đăng', {}, {}, 1],
  ['mất mạng', null, {}, 1],
  ['trình duyệt web', { code: 9, name: '9' }, { native: false }, 0],
]) {
  test(`Không báo: ${name}`, async ({ page, errors }) => {
    const calls = await openApp(page, latest, opt);
    await page.waitForTimeout(3500);
    await expect(page.locator('#app-update-bar')).toHaveCount(0);
    expect(calls()).toBe(asked);
    expect(errors).toEqual([]);
  });
}

test('Worker chỉ báo khi GitHub đang phục vụ đúng file vừa build', async () => {
  const rel = { code: 6, name: '1.6', size: 100, builtAt: '2026-12-22T10:00:00Z' };
  const ask = (size, at, ok = true) => {
    resetCache();
    return latestApp(rel, async () => ({ ok, status: ok ? 200 : 404, headers: new Headers({ 'Content-Length': String(size), 'Last-Modified': at }) }));
  };
  expect(await ask(100, 'Tue, 22 Dec 2026 10:05:00 GMT')).toEqual({ code: 6, name: '1.6' });
  expect(await ask(99, 'Tue, 22 Dec 2026 10:05:00 GMT')).toEqual({});
  expect(await ask(100, 'Mon, 21 Dec 2026 10:05:00 GMT')).toEqual({}); // file cũ tình cờ cùng dung lượng
  expect(await ask(100, '')).toEqual({});
  await expect(ask(0, '', false)).rejects.toThrow('404');
  resetCache();
});
