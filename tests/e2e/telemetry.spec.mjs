import { test, expect } from './helpers.mjs';

// U.7.1: lỗi JS trong game → Bridge GAME_ERROR → Portal gửi report_error (request bị chặn lại trong test).
test.skip(({ viewport }) => viewport.width < 1300, 'chỉ chạy ở project desktop');

test('lỗi JS trong game được gửi report_error đúng trang, chỉ 1 lần cho lỗi trùng', async ({ page }) => {
  const reports = [];
  await page.route('**/rest/v1/rpc/report_error', async (route) => {
    reports.push(JSON.parse(route.request().postData() || '{}'));
    await route.fulfill({ status: 204, body: '' });
  });
  await page.addInitScript(() => localStorage.setItem('mg_telemetry_local', '1'));
  await page.goto('/#caro1v1');
  await expect.poll(() => page.evaluate(() => (window.__bridge || []).some((m) => m.type === 'GAME_READY'))).toBe(true);
  const configured = await page.evaluate(() => Boolean(window.Telemetry && window.Telemetry.enabled()));
  test.skip(!configured, 'bản này chưa cấu hình Supabase trong config.js');

  const frame = page.frame({ url: /\/games\/caro1v1\// });
  await frame.evaluate(() => {
    const boom = () => { throw new Error('LOI_THU_TELEMETRY'); };
    setTimeout(boom);
    setTimeout(boom, 10); // cùng lỗi, cùng dòng → chỉ gửi 1 lần
  });
  await expect.poll(() => reports.length).toBeGreaterThan(0);
  await page.waitForTimeout(300);
  expect(reports).toHaveLength(1);
  expect(reports[0]).toMatchObject({ p_page: 'games/caro1v1', p_message: expect.stringContaining('LOI_THU_TELEMETRY') });
  expect(reports[0].p_visitor).toMatch(/^[a-z0-9]{8,64}$/);
});
