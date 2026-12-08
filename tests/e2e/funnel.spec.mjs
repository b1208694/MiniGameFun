import { test, expect } from './helpers.mjs';

// U.4.4 onboarding, U.5.2 gợi ý trên máy, U.7.3 phễu ẩn danh, U.7.4 cờ tính năng.

test.describe('Onboarding lần đầu', { tag: '@onboarding' }, () => {
  test('hiện đúng một lần, bỏ qua được, lần sau không hiện lại', async ({ page, errors }) => {
    await page.goto('/');
    const modal = page.locator('#welcome-modal');
    await expect(modal).toBeVisible({ timeout: 8000 });
    await expect(modal.getByRole('button', { name: /Chơi ngay/ })).toBeVisible();
    await modal.getByRole('button', { name: 'Để sau' }).click();
    await expect(modal).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('mg_onboarded'))).toBe('1');
    await page.reload();
    await page.waitForTimeout(2500);
    await expect(page.locator('#welcome-modal')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('gợi ý đúng game theo thiết bị và mở game khi bấm Chơi ngay', async ({ page }) => {
    await page.goto('/');
    const modal = page.locator('#welcome-modal');
    await expect(modal).toBeVisible({ timeout: 8000 });
    const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
    await expect(modal).toContainText(coarse ? 'Chém Trái Cây' : 'Nối Từ');
    await modal.getByRole('button', { name: /Chơi ngay/ }).click();
    await expect(page).toHaveURL(coarse ? /#chemtraicay/ : /#noitu/);
  });

  test('không hiện khi vào thẳng link game', async ({ page }) => {
    await page.goto('/#caro1v1');
    await page.waitForTimeout(2500);
    await expect(page.locator('#welcome-modal')).toHaveCount(0);
  });
});

test.describe('Gợi ý cá nhân hóa (trên máy)', () => {
  test('kỷ lục trong tầm tay và game lâu chưa chơi hiện thành chip, bấm mở game', async ({ page, errors }) => {
    await page.addInitScript(() => {
      localStorage.setItem('mg_local_best_scores', JSON.stringify({ ransanmoi: 500 }));
      localStorage.setItem('mg_play_log', JSON.stringify({
        ransanmoi: { n: 3, last: Date.now() - 3600_000, lastScore: 380 },
        caro1v1: { n: 2, last: Date.now() - 5 * 86400_000, lastScore: 10 },
      }));
    });
    await page.goto('/');
    const chips = page.locator('#suggest-chips .suggest-chip');
    await expect(chips.first()).toContainText('Còn 120 điểm nữa là phá kỷ lục Rắn!');
    await expect(chips).toHaveCount(2);
    await expect(chips.nth(1)).toContainText('5 ngày bạn chưa chơi Caro');
    await chips.nth(1).click();
    await expect(page).toHaveURL(/#caro1v1/);
    expect(errors).toEqual([]);
  });

  test('không có lịch sử thì không hiện chip', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#games-grid .game-portal-card').first()).toBeVisible();
    await expect(page.locator('#suggest-chips')).toHaveCount(0);
  });
});

test.describe('Phễu ẩn danh và cờ tính năng', () => {
  test.skip(({ viewport }) => viewport.width < 1300, 'chỉ chạy ở project desktop');

  test('mở game → bắt đầu ván gọi track_funnel đúng bước, mỗi bước một lần', async ({ page }) => {
    const calls = [];
    await page.route('**/rest/v1/rpc/track_funnel', async (route) => { calls.push(JSON.parse(route.request().postData() || '{}')); await route.fulfill({ status: 204, body: '' }); });
    await page.addInitScript(() => localStorage.setItem('mg_telemetry_local', '1'));
    await page.goto('/#caro1v1');
    await expect.poll(() => page.evaluate(() => (window.__bridge || []).some((m) => m.type === 'GAME_READY'))).toBe(true);
    const on = await page.evaluate(() => Boolean(window.Funnel && window.Funnel._enabled()));
    test.skip(!on, 'bản này chưa cấu hình Supabase');
    await expect.poll(() => calls.some((c) => c.p_step === 'game_open' && c.p_game === 'caro1v1')).toBe(true);
    const frame = page.frame({ url: /\/games\/caro1v1\// });
    await frame.locator('body').click({ position: { x: 5, y: 5 } });
    await expect.poll(() => calls.some((c) => c.p_step === 'round_start' && c.p_game === 'caro1v1')).toBe(true);
    expect(calls.every((c) => /^[a-z0-9]{8,64}$/.test(c.p_visitor))).toBe(true);
    expect(calls.filter((c) => c.p_step === 'round_start')).toHaveLength(1);
  });

  test('Do Not Track: không gửi track_funnel', async ({ page }) => {
    const calls = [];
    await page.route('**/rest/v1/rpc/track_funnel', async (route) => { calls.push(1); await route.fulfill({ status: 204, body: '' }); });
    await page.addInitScript(() => {
      localStorage.setItem('mg_telemetry_local', '1');
      Object.defineProperty(navigator, 'doNotTrack', { get: () => '1' });
    });
    await page.goto('/#caro1v1');
    await page.waitForTimeout(1500);
    expect(calls).toHaveLength(0);
  });

  test('MiniFlags đọc cờ đã lưu: tắt, bật, theo phần trăm', async ({ page }) => {
    await page.goto('/');
    const r = await page.evaluate(() => {
      window.MiniFlags.save({ a: { on: false }, b: { on: true, pct: 100 }, c: { on: true, pct: 0 } });
      return [window.MiniFlags.isOn('a', true), window.MiniFlags.isOn('b', false), window.MiniFlags.isOn('c', true), window.MiniFlags.isOn('zzz', false), window.MiniFlags.isOn('zzz', true)];
    });
    expect(r).toEqual([false, true, false, false, true]);
  });

  test('window.SiteConfig.normalize giữ cờ hợp lệ và bỏ cờ sai tên', async ({ page }) => {
    await page.goto('/');
    const flags = await page.evaluate(() => window.SiteConfig.normalize({ flags: { realtime_rooms: { on: true, pct: 250 }, 'Bad Name': { on: true }, ok_flag: { on: 'yes' } } }).flags);
    expect(flags).toEqual({ realtime_rooms: { on: true, pct: 100 }, ok_flag: { on: false, pct: 100 } });
  });
});
