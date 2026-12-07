import { test, expect, GAMES } from './helpers.mjs';

for (const id of GAMES) {
  test.describe(`Game ${id}`, () => {
    test('mở từ Portal: gửi GAME_READY, vào chế độ edge-to-edge, không lỗi JS', async ({ page, errors }) => {
      await page.goto(`/#${id}`);
      const frame = page.locator('#game-frame');
      await expect(frame).toBeVisible();
      await expect.poll(() => page.evaluate((gid) =>
        (window.__bridge || []).some((m) => m.type === 'GAME_READY' && m.payload && m.payload.gameId === gid), id),
        { message: 'game phải gửi GAME_READY đúng gameId' }).toBe(true);

      // Điện thoại/tablet: khung game chiếm ≥ 96% màn hình (tiêu chí Phase 1 / 6C)
      const vp = page.viewportSize();
      if (vp.width <= 1366 && (await page.evaluate(() => document.body.classList.contains('is-playing')))) {
        const box = await frame.boundingBox();
        expect((box.width * box.height) / (vp.width * vp.height)).toBeGreaterThanOrEqual(0.96);
      }
      expect(errors).toEqual([]);
    });

    test('mở thẳng URL game không lỗi JS và không cuộn ngang', async ({ page, errors }) => {
      await page.goto(`/games/${id}/index.html`);
      await page.waitForLoadState('load');
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, 'cuộn ngang').toBeLessThanOrEqual(1);
      expect(errors).toEqual([]);
    });
  });
}
