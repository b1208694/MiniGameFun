import { test, expect } from './helpers.mjs';

// Service Worker 2 tầng (U.2.1): chỉ chạy ở khung máy bàn cho nhanh; SW được bật riêng cho file này.
test.use({ serviceWorkers: 'allow' });
test.skip(({ viewport }) => viewport.width < 1300, 'chỉ chạy ở project desktop');

async function waitForController(page) {
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30_000 });
}

test('cài lần đầu chỉ precache vỏ Portal, không tải sẵn game', async ({ page }) => {
  await page.goto('/');
  await waitForController(page);
  const info = await page.evaluate(async () => {
    const keys = await caches.keys();
    const core = keys.find((k) => k.startsWith('minigame-hub-core-'));
    const entries = core ? (await (await caches.open(core)).keys()).map((r) => new URL(r.url).pathname) : [];
    return { keys, count: entries.length, hasGame: entries.some((p) => p.startsWith('/games/') && !p.startsWith('/games/shared/')), hasThree: entries.some((p) => p.includes('three')) };
  });
  expect(info.keys.some((k) => k.startsWith('minigame-hub-game-'))).toBe(false);
  expect(info.count).toBeGreaterThan(50);
  expect(info.hasGame).toBe(false);
  expect(info.hasThree).toBe(false);
});

test('tải offline một game rồi chơi được khi mất mạng', async ({ page, context, errors }) => {
  await page.goto('/');
  await waitForController(page);
  const btn = page.locator('.game-portal-card[data-game-id="chemtraicay"] .btn-offline');
  await expect(btn).toContainText(/KB|MB/);
  await btn.click();
  await expect(btn).toHaveClass(/is-cached/, { timeout: 30_000 });
  await expect(btn).toContainText('Offline');

  await context.setOffline(true);
  await page.goto('/#chemtraicay');
  await expect.poll(() => page.evaluate(() => (window.__bridge || []).some((m) => m.type === 'GAME_READY' && m.payload.gameId === 'chemtraicay')),
    { timeout: 20_000 }).toBe(true);

  // Sảnh vẫn mở được khi mất mạng
  await page.goto('/');
  await expect(page.locator('#games-grid .game-portal-card')).toHaveCount(7);
  await context.setOffline(false);
  expect(errors.filter((e) => !/Failed to fetch|NetworkError|ERR_INTERNET_DISCONNECTED/i.test(e))).toEqual([]);
});

test('xóa bản offline trả nút về trạng thái tải', async ({ page }) => {
  await page.goto('/');
  await waitForController(page);
  const btn = page.locator('.game-portal-card[data-game-id="hoctoan"] .btn-offline');
  await btn.click();
  await expect(btn).toHaveClass(/is-cached/, { timeout: 30_000 });
  page.once('dialog', (d) => d.accept());
  await btn.click();
  await expect(btn).not.toHaveClass(/is-cached/);
  const left = await page.evaluate(async () => (await caches.keys()).filter((k) => k.includes('-game-hoctoan-')).length);
  expect(left).toBe(0);
});

// T.6: tải offline cả 7 game, mất mạng, mở từng game: phải sẵn sàng (GAME_READY) và không lỗi JS/tải tài nguyên cục bộ
test('cả 7 game chơi được khi mất mạng sau khi tải offline', async ({ page, context, errors }) => {
  test.setTimeout(180_000);
  const ids = ['ghepthe', 'tienganh1v1', 'caro1v1', 'hoctoan', 'ransanmoi', 'noitu', 'chemtraicay'];
  await page.goto('/');
  await waitForController(page);
  for (const id of ids) {
    const btn = page.locator(`.game-portal-card[data-game-id="${id}"] .btn-offline`);
    await expect(btn).toContainText(/KB|MB/);
    await btn.click();
    await expect(btn).toHaveClass(/is-cached/, { timeout: 60_000 });
  }
  await context.setOffline(true);
  const failed = [];
  page.on('requestfailed', (r) => { const u = new URL(r.url()); if (u.origin === new URL(page.url()).origin) failed.push(u.pathname); });
  for (const id of ids) {
    await page.goto('/');
    await page.evaluate(() => { window.__bridge = []; });
    await page.goto(`/#${id}`);
    await expect.poll(() => page.evaluate((g) => (window.__bridge || []).some((m) => m.type === 'GAME_READY' && m.payload.gameId === g), id),
      { timeout: 25_000, message: `${id} không sẵn sàng khi offline` }).toBe(true);
  }
  await context.setOffline(false);
  expect(failed).toEqual([]);
  expect(errors.filter((e) => !/Failed to fetch|NetworkError|ERR_INTERNET_DISCONNECTED/i.test(e))).toEqual([]);
});
