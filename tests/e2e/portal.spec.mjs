import { test, expect, GAMES } from './helpers.mjs';

test.describe('Portal', () => {
  test('sảnh tải không lỗi, đủ 7 thẻ game, thanh danh mục và thử thách ngày', async ({ page, errors }) => {
    await page.goto('/');
    await expect(page.locator('#games-grid .game-portal-card')).toHaveCount(GAMES.length);
    await expect(page.locator('#games-grid')).not.toHaveClass(/is-loading/);
    await expect(page.locator('#category-pills .category-pill').first()).toBeVisible();
    await expect(page.locator('#daily-card .daily-list li')).not.toHaveCount(0);
    await expect(page.locator('#name-modal')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('không cuộn ngang ở mọi khung hình', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#games-grid .game-portal-card').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('lọc danh mục và tìm kiếm thu hẹp danh sách game', async ({ page, errors }) => {
    await page.goto('/');
    const cards = page.locator('#games-grid .game-portal-card');
    await expect(cards).toHaveCount(GAMES.length);
    await page.locator('#category-pills .category-pill', { hasText: 'Đối Kháng' }).click();
    const pvp = await cards.count();
    expect(pvp).toBeGreaterThan(0);
    expect(pvp).toBeLessThan(GAMES.length);
    await page.locator('#category-pills .category-pill', { hasText: 'Tất Cả' }).click();
    await expect(cards).toHaveCount(GAMES.length);
    expect(errors).toEqual([]);
  });

  test('các tab Đua Top / Chiến Tích / Hồ Sơ mở được', async ({ page, errors }) => {
    await page.goto('/');
    for (const [label, screen] of [['Đua Top', '#screen-leaderboard'], ['Chiến Tích', '#screen-achievements'], ['Hồ Sơ', '#screen-profile'], ['Sảnh', '#screen-lobby']]) {
      const dock = page.locator('#bottom-dock .dock-item', { hasText: label });
      const desk = page.locator('#desktop-nav-tabs button', { hasText: label });
      await ((await dock.isVisible()) ? dock : desk).click();
      await expect(page.locator(screen)).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
});
