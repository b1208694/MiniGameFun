// Bàn phím ảo che ô nhập: Chrome/Safari chỉ thu nhỏ visualViewport của trang ngoài cùng, 100dvh không đổi.
// Playwright không có bàn phím ảo thật nên giả visualViewport ở trang ngoài cùng.
import { test, expect } from './helpers.mjs';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'chỉ chạy trên điện thoại dọc');
});

async function setup(page, url) {
  await page.addInitScript(() => {
    if (window !== window.top) return;
    const vv = new EventTarget();
    let kb = 0, top = 0;
    Object.defineProperties(vv, {
      height: { get: () => window.innerHeight - kb }, width: { get: () => window.innerWidth },
      offsetTop: { get: () => top }, offsetLeft: { get: () => 0 }, scale: { get: () => 1 },
    });
    Object.defineProperty(window, 'visualViewport', { configurable: true, get: () => vv });
    window.__keyboard = (h, t = 0) => { kb = h; top = t; vv.dispatchEvent(new Event('resize')); };
  });
  await page.goto(url);
}

async function startNoiTu(f) {
  await expect(f.locator('#screen-menu')).toBeVisible();
  await f.locator('.mode-card[data-mode="solo60"]').click(); // luôn là lượt người chơi
  await f.locator('#btn-start-game').click();
  await expect(f.locator('#word-input')).toBeVisible();
}

const box = (loc) => loc.boundingBox();

for (const [w, h, kb] of [[412, 846, 384], [390, 844, 440], [360, 640, 280]]) {
  test(`Nối Từ trong Portal ${w}x${h}, bàn phím ${kb}px: ô nhập, nút Gửi, từ hiện tại nằm trên bàn phím`, async ({ page, errors }) => {
    await page.setViewportSize({ width: w, height: h });
    await setup(page, '/#noitu');
    const f = page.frameLocator('#game-frame');
    await startNoiTu(f);
    await page.evaluate((k) => window.__keyboard(k), kb);
    await expect.poll(async () => { const b = await box(f.locator('#word-input')); return b.y + b.height; }).toBeLessThanOrEqual(h - kb);
    for (const sel of ['#btn-submit', '#current-word', '#timer-text', '#btn-exit-game']) {
      const b = await box(f.locator(sel));
      expect(b.y, sel).toBeGreaterThanOrEqual(0);
      expect(b.y + b.height, sel).toBeLessThanOrEqual(h - kb);
    }
    await page.screenshot({ path: test.info().outputPath('keyboard.png') });
    // Trình duyệt cuộn vùng nhìn xuống: khung game đi theo
    await page.evaluate((k) => window.__keyboard(k, 60), kb);
    await expect.poll(async () => (await box(page.locator('#game-frame'))).y).toBeGreaterThanOrEqual(60);
    // Đóng bàn phím: khung game trở lại toàn màn
    await page.evaluate(() => window.__keyboard(0));
    await expect.poll(async () => (await box(page.locator('#game-frame'))).height).toBe(h);
    expect(errors).toEqual([]);
  });
}

test('Nối Từ mở trực tiếp (không qua Portal): ô nhập nằm trên bàn phím', async ({ page }) => {
  await setup(page, '/games/noitu/');
  await startNoiTu(page);
  await page.evaluate(() => window.__keyboard(384));
  await expect.poll(async () => { const b = await box(page.locator('#word-input')); return b.y + b.height; }).toBeLessThanOrEqual(844 - 384);
});

test('Nối Từ trong Portal: nút Cách chơi / âm thanh không đè thẻ người chơi và đồng hồ', async ({ page }) => {
  await setup(page, '/#noitu');
  const f = page.frameLocator('#game-frame');
  await expect(f.locator('#screen-menu')).toBeVisible();
  await f.locator('.mode-card[data-mode="vs_bot"]').click();
  await f.locator('#btn-start-game').click();
  await expect(f.locator('#pc-1')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('hud.png') });
  for (const a of ['.howto-btn', '#btn-sound']) for (const b of ['#pc-1', '#timer-text']) {
    const x = await box(f.locator(a)), y = await box(f.locator(b));
    const overlap = x.x < y.x + y.width && y.x < x.x + x.width && x.y < y.y + y.height && y.y < x.y + x.height;
    expect(overlap, `${a} đè ${b}`).toBe(false);
  }
});
