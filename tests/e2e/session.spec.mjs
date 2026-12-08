import { test, expect } from './helpers.mjs';

// U.3.2: phiên chơi do máy chủ cấp. Khách: không gọi mạng. Đã đăng nhập (Supabase giả lập bằng page.route):
// Portal xin phiên khi bắt đầu ván, gửi seed vào game, gắn token kèm điểm; mỗi điểm một token khác nhau.
test.skip(({ viewport }) => viewport.width < 1300, 'chỉ chạy ở project desktop');

const SB = /^https:\/\/[a-z0-9]+\.supabase\.co\//;

test('Khách: bắt đầu ván + ghi điểm không gọi start_game_session/submit_game_score', async ({ page, errors }) => {
  const calls = [];
  await page.route(SB, (route) => { calls.push(new URL(route.request().url()).pathname); return route.abort(); });
  await page.goto('/#caro1v1');
  await expect.poll(() => page.evaluate(() => (window.__bridge || []).some((m) => m.type === 'GAME_READY'))).toBe(true);
  const frame = page.frame({ url: /\/games\/caro1v1\// });
  await frame.evaluate(() => {
    window.MiniGameBridge.startRound();
    window.MiniGameBridge.submitScore({ mode: 'vs_bot', score: 7, isWin: false });
  });
  // GAME_SCORE_RESULT / PORTAL_SESSION do Portal gửi vào iframe; GAME_ROUND_START do game gửi lên Portal
  await expect.poll(() => frame.evaluate(() => (window.__bridge || []).filter((m) => m.type === 'GAME_SCORE_RESULT').length)).toBe(1);
  await page.waitForTimeout(300);
  const toPortal = await page.evaluate(() => (window.__bridge || []).map((m) => m.type));
  const toGame = await frame.evaluate(() => (window.__bridge || []).map((m) => m.type));
  expect(toPortal).toContain('GAME_ROUND_START');
  expect(toGame).not.toContain('PORTAL_SESSION');
  expect(calls.filter((p) => /start_game_session|submit_game_score/.test(p))).toEqual([]);
  expect(errors).toEqual([]);
});

test('Đã đăng nhập: token phiên chơi đi kèm điểm, seed tới game, mỗi lần ghi một token', async ({ page, errors }) => {
  const sessions = [];
  const submits = [];
  await page.route(SB, async (route) => {
    const req = route.request();
    const p = new URL(req.url()).pathname;
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (p.endsWith('/rpc/start_game_session')) {
      const n = sessions.length + 1;
      const token = `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
      sessions.push({ token, body: JSON.parse(req.postData() || '{}') });
      return json({ token, seed: 4200 + n, expires_at: new Date(Date.now() + 7200e3).toISOString() });
    }
    if (p.endsWith('/rpc/submit_game_score')) {
      submits.push(JSON.parse(req.postData() || '{}'));
      return json({ xp_gained: 11, xp: 11, level: 1, best_score: 7, new_best: true, unlocked: [] });
    }
    if (p.endsWith('/auth/v1/user')) return json({ id: 'e2e-user', email: 'e2e@example.test', identities: [] });
    if (p.includes('/rest/v1/rpc/')) return json(null);
    return json([]);
  });
  await page.addInitScript(() => {
    localStorage.setItem('mg_sb_session', JSON.stringify({
      access_token: 'e2e-access', refresh_token: 'e2e-refresh', expires_at: Date.now() + 3600e3,
      user: { id: 'e2e-user', email: 'e2e@example.test' }
    }));
  });
  await page.goto('/#caro1v1');
  const configured = await page.evaluate(() => Boolean(window.MiniGameAPI && window.MiniGameAPI.isConfigured()));
  test.skip(!configured, 'bản này chưa cấu hình Supabase trong config.js');
  await expect.poll(() => page.evaluate(() => (window.__bridge || []).some((m) => m.type === 'GAME_READY'))).toBe(true);
  const frame = page.frame({ url: /\/games\/caro1v1\// });

  await frame.evaluate(() => window.MiniGameBridge.startRound());
  await expect.poll(() => frame.evaluate(() => window.MiniGameBridge.session && window.MiniGameBridge.session.seed)).toBeGreaterThan(4200);

  // Game cố tự gắn token giả → Portal bỏ qua, dùng token của mình
  await frame.evaluate(() => window.MiniGameBridge.submitScore({ mode: 'vs_bot', score: 7, isWin: false, log: [[0, 'x']], sessionToken: 'fake' }));
  await expect.poll(() => submits.length).toBe(1);
  const issued = sessions.map((s) => s.token);
  expect(issued).toContain(submits[0].p_session);
  expect(submits[0].p_log).toEqual([[0, 'x']]);

  // Ván kế tiếp (không gọi startRound): Portal đã chuẩn bị sẵn phiên mới
  const usedIdx = issued.indexOf(submits[0].p_session);
  await expect.poll(() => sessions.length).toBeGreaterThan(usedIdx + 1);
  await frame.evaluate(() => window.MiniGameBridge.submitScore({ mode: 'vs_bot', score: 3, isWin: false }));
  await expect.poll(() => submits.length).toBe(2);
  expect(submits[1].p_session).toBeTruthy();
  expect(submits[1].p_session).not.toBe(submits[0].p_session);
  expect(submits[1].p_log).toBeUndefined();
  expect(sessions.every((s) => s.body.p_game === 'caro1v1')).toBe(true);
  expect(errors).toEqual([]);
});

// U.6.4: BXH "Tuần Này" có dòng mùa giải tuần; "Tuần Trước" với Khách/offline không hiện dữ liệu cũ của máy.
test('BXH: mùa giải tuần (Tuần Này / Tuần Trước) chạy được khi không có máy chủ', async ({ page, errors }) => {
  await page.goto('/');
  const dock = page.locator('#bottom-dock .dock-item', { hasText: 'Đua Top' });
  const desk = page.locator('#desktop-nav-tabs button', { hasText: 'Đua Top' });
  await ((await dock.isVisible()) ? dock : desk).click();
  await expect(page.locator('#screen-leaderboard')).toBeVisible();
  const note = page.locator('#lb-season-note');
  await expect(note).toBeVisible();
  await expect(note).toContainText('Mùa giải tuần');
  await page.locator('[data-lb-time="lastweek"]').click();
  await expect(note).toContainText('Mùa tuần trước');
  await expect(page.locator('#leaderboard-list')).toContainText('Chưa có ai');
  await page.locator('[data-lb-time="all"]').click();
  await expect(note).toBeHidden();
  // Mốc tuần: Thứ Hai 00:00 giờ VN (UTC+7)
  const w = await page.evaluate(() => window.LeaderboardUI.seasonWeek(Date.UTC(2026, 11, 7, 16, 59))); // 23:59 Thứ Hai 07/12 giờ VN
  expect(new Date(w.start).toISOString()).toBe('2026-12-06T17:00:00.000Z');
  const w2 = await page.evaluate(() => window.LeaderboardUI.seasonWeek(Date.UTC(2026, 11, 6, 16, 59))); // 23:59 Chủ Nhật 06/12 giờ VN
  expect(new Date(w2.start).toISOString()).toBe('2026-11-29T17:00:00.000Z');
  expect(errors).toEqual([]);
});
