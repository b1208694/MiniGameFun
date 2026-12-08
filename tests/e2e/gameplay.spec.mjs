// T.3: chơi thật từng game (1 người / đấu máy) đến hết ván → Portal nhận ĐÚNG MỘT GAME_SCORE
// hợp lệ (số hữu hạn, trong trần của supabase/migrations/002_anticheat.sql) và không có lỗi JS.
import { test, expect } from './helpers.mjs';

// Trần theo mode (game_mode_limits) — phải khớp migration 002_anticheat.sql
const CAPS = {
  ghepthe: { default: 4830 }, tienganh1v1: { vs_bot: 1600 }, caro1v1: { vs_bot: 100 },
  hoctoan: { zen: 300, ai: 300, speed: 1200 }, ransanmoi: { vs_bot: 1200 },
  noitu: { vs_bot: 120 }, chemtraicay: { classic: 1500, timed: 600 },
};

// eslint-disable-next-line no-empty-pattern -- Playwright bắt buộc tham số đầu dạng destructuring
test.beforeEach(({}, testInfo) => {
  test.skip(!['desktop', 'phone'].includes(testInfo.project.name), 'gameplay chỉ chạy trên desktop + phone');
});

const scores = (page, gid) => page.evaluate((g) =>
  (window.__bridge || []).filter((m) => m.type === 'GAME_SCORE' && m.payload && m.payload.gameId === g).map((m) => m.payload), gid);

async function open(page, id) {
  await page.goto(`/#${id}`);
  await expect(page.locator('#game-frame')).toBeVisible();
  await expect.poll(() => page.evaluate((g) => (window.__bridge || []).some((m) => m.type === 'GAME_READY' && m.payload.gameId === g), id)).toBe(true);
  return page.frameLocator('#game-frame');
}

/** Chờ GAME_SCORE, đợi thêm 1.5s để chắc chắn không có lần gửi thứ hai, rồi kiểm tra. */
async function expectOneScore(page, errors, id, timeout = 30_000) {
  await expect.poll(async () => (await scores(page, id)).length, { timeout }).toBeGreaterThan(0);
  await page.waitForTimeout(1500);
  const list = await scores(page, id);
  expect(list, 'phải đúng 1 GAME_SCORE').toHaveLength(1);
  const p = list[0];
  expect(Number.isFinite(p.score) && p.score >= 0, 'score hữu hạn, >= 0: ' + p.score).toBe(true);
  const caps = CAPS[id];
  const cap = caps[p.mode] ?? caps.default;
  expect(cap, 'mode lạ: ' + p.mode).toBeDefined();
  expect(p.score).toBeLessThanOrEqual(cap);
  expect(typeof p.isWin).toBe('boolean');
  expect(Number.isFinite(p.durationSec) && p.durationSec >= 0).toBe(true);
  expect(errors).toEqual([]);
  return p;
}

test('chemtraicay: Cổ Điển, để trái cây rơi hết 3 mạng', async ({ page, errors }) => {
  const f = await open(page, 'chemtraicay');
  await f.locator('.mode-card[data-mode="classic"]').click();
  await f.locator('#btn-start').click();
  await expect(f.locator('#screen-game')).toBeVisible();
  const p = await expectOneScore(page, errors, 'chemtraicay', 40_000);
  expect(p.mode).toBe('classic');
});

test('ransanmoi: đấu Bot, rắn của bạn đâm tường/đối thủ cho đến khi hết ván', async ({ page, errors }) => {
  const f = await open(page, 'ransanmoi');
  await f.locator('.mode-card[data-mode="vs_bot"]').click();
  await f.locator('#btn-start-game').click();
  await expect(f.locator('#screen-game')).toBeVisible();
  // Không điều khiển → rắn đi thẳng vào tường
  const p = await expectOneScore(page, errors, 'ransanmoi', 40_000);
  expect(p.mode).toBe('vs_bot');
});

test('ghepthe: chơi màn 1, bấm thẻ bừa đến khi thắng hoặc đầy khay (thua thì bấm "Chơi lại" để chốt điểm)', async ({ page, errors }) => {
  const f = await open(page, 'ghepthe');
  await f.locator('#gt-cta').click(); // "Chơi tiếp" → vào thẳng màn 1
  await expect(f.locator('#game-board .game-tile').first()).toBeVisible();
  const over = f.locator('#game-over-modal');
  const won = f.locator('.rs-overlay');
  for (let i = 0; i < 60 && !(await over.isVisible()) && !(await won.isVisible()); i++) {
    const tile = f.locator('#game-board .game-tile.free:not(.blocked)').first();
    if (await tile.count() === 0) { await page.waitForTimeout(300); continue; }
    await tile.click({ force: true });
    await page.waitForTimeout(250);
  }
  expect((await over.isVisible()) || (await won.isVisible()), 'ván phải kết thúc (thắng/thua)').toBe(true);
  // Thua mà còn quyền hồi sinh: điểm thua chỉ gửi khi người chơi chơi lại / thoát → bấm "Chơi lại"
  if (await over.isVisible()) await f.locator('#btn-restart-game').click();
  const p = await expectOneScore(page, errors, 'ghepthe', 15_000);
  expect(p.mode).toMatch(/^level\d+$/);
});

test('hoctoan: Chạy 60 giây — trả lời 1 câu rồi tua đồng hồ (page.clock) cho hết 60s', async ({ page, errors }) => {
  await page.clock.install();
  const f = await open(page, 'hoctoan');
  await f.locator('#btn-blitz').click();
  await expect(f.locator('#screen-play')).toBeVisible();
  await f.locator('#choices button').first().click(); // 1 câu (đúng hay sai đều được)
  // Chế độ giới hạn 60s: tua giờ giả thay vì chờ thật
  await page.clock.fastForward(65_000);
  await page.clock.runFor(2_000);
  const p = await expectOneScore(page, errors, 'hoctoan', 20_000);
  expect(p.mode).toBe('speed');
});

test('noitu: đấu Bot, không nhập từ nào — hết giờ 3 lần (page.clock) là hết mạng', async ({ page, errors }) => {
  await page.clock.install();
  const f = await open(page, 'noitu');
  await expect(f.locator('#screen-menu')).toBeVisible(); // đợi nạp từ điển xong
  await f.locator('.mode-card[data-mode="vs_bot"]').click();
  await f.locator('#btn-start-game').click();
  await expect(f.locator('#screen-game')).toBeVisible();
  for (let i = 0; i < 10 && (await scores(page, 'noitu')).length === 0; i++) await page.clock.runFor(10_000);
  const p = await expectOneScore(page, errors, 'noitu', 10_000);
  expect(p.mode).toBe('vs_bot');
});

test('tienganh1v1: đấu Bot (Nghe – Chọn hình), bấm thẻ đầu tiên mỗi vòng đến hết các vòng', async ({ page, errors }) => {
  test.slow(); // chạy song song 8 luồng thì ván dài gần chạm trần 45s
  await page.clock.install(); // vòng nào cũng có độ trễ chuyển vòng/bot → tua giờ giả cho nhanh
  const f = await open(page, 'tienganh1v1');
  await f.locator('#btn-play-bot').click();
  await expect(f.locator('#screen-game')).toBeVisible();
  for (let i = 0; i < 40 && (await scores(page, 'tienganh1v1')).length === 0; i++) {
    const card = f.locator('#cards-grid-p1 > *').first();
    if (await card.isVisible().catch(() => false)) await card.click({ force: true, timeout: 2000 }).catch(() => {});
    await page.clock.runFor(2500);
  }
  const p = await expectOneScore(page, errors, 'tienganh1v1', 10_000);
  expect(p.mode).toBe('vs_bot');
});

test('caro1v1: đấu Bot (dễ), đánh rải rác đến khi có người thắng', async ({ page, errors }) => {
  test.slow(); // chạy song song 8 luồng thì ván dài gần chạm trần 45s
  const f = await open(page, 'caro1v1');
  await f.locator('.mode-card[data-mode="vs_bot"]').click();
  await f.locator('.diff-btn[data-diff="easy"]').click();
  await f.locator('#btn-start-game').click();
  await expect(f.locator('#screen-game')).toBeVisible();
  const over = f.locator('#screen-gameover');
  // Đánh dọc hàng 7 rồi hàng 8 (ô đã bị chiếm thì click không có tác dụng) đến khi hiện màn kết thúc
  const moves = [];
  for (const r of [7, 8]) for (let c = 0; c < 15; c++) moves.push([r, c]);
  for (const [r, c] of moves) {
    if (await over.isVisible() || await f.locator('.rs-overlay').isVisible()) break; // màn kết quả dùng chung (ResultScreen) hoặc màn cũ
    const cell = f.locator(`.cell[data-row="${r}"][data-col="${c}"]`);
    await cell.click({ force: true });
    // Cảm ứng: mặc định "chạm 2 lần" (ngắm rồi đặt quân); trên máy tính lần 2 là no-op vì ô đã có quân
    if (test.info().project.name === 'phone') await cell.click({ force: true });
    await page.waitForTimeout(600);
  }
  const p = await expectOneScore(page, errors, 'caro1v1', 20_000);
  expect(p.mode).toBe('vs_bot');
});
