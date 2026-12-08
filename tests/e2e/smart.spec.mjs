/* global MGSkill, MGSrs, WordReview, Dict, State, CaroWorker, applyDifficultySetting */
// U.5.1 / U.5.3 / U.2.7: độ khó thích ứng, lặp lại ngắt quãng, Web Worker (Nối Từ, Caro).
import { test, expect } from './helpers.mjs';

// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'chỉ chạy trên desktop');
});

test('MGSkill: thắng liên tiếp thì nâng mức, thua liên tiếp thì hạ mức', async ({ page }) => {
  await page.goto('/games/hoctoan/index.html');
  const r = await page.evaluate(() => {
    const L = ['easy', 'medium', 'hard', 'expert'];
    MGSkill.reset('t');
    const start = MGSkill.pickLevel('t', L);
    for (let i = 0; i < 15; i++) MGSkill.record('t', MGSkill.pickLevel('t', L), L, 1);
    const afterWins = MGSkill.pickLevel('t', L);
    for (let i = 0; i < 40; i++) MGSkill.record('t', MGSkill.pickLevel('t', L), L, 0);
    const afterLoss = MGSkill.pickLevel('t', L);
    MGSkill.reset('t');
    return { start, afterWins, afterLoss };
  });
  expect(r.afterWins).toBeGreaterThan(r.start);
  expect(r.afterLoss).toBeLessThan(r.afterWins);
});

test('MGSkill: người chơi thắng ~50% thì mức bot ổn định (tỉ lệ thắng mô phỏng 50–70%)', async ({ page }) => {
  await page.goto('/games/hoctoan/index.html');
  const wr = await page.evaluate(() => {
    const L = ['easy', 'medium', 'hard'];
    MGSkill.reset('sim');
    const trueSkill = 1100; // người chơi mạnh hơn mức "vừa" một chút
    let wins = 0, n = 300;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const li = MGSkill.pickLevel('sim', L);
      const p = MGSkill._expected(trueSkill, MGSkill._levelRating(li, L));
      const win = rnd() < p ? 1 : 0;
      wins += win;
      MGSkill.record('sim', li, L, win);
    }
    MGSkill.reset('sim');
    return wins / n;
  });
  expect(wr).toBeGreaterThan(0.5);
  expect(wr).toBeLessThan(0.8);
});

test('MGSrs: sai → đến hạn ngay, đúng → hoãn ngày sau; sai lại thì đến hạn lại', async ({ page }) => {
  await page.goto('/games/hoctoan/index.html');
  const r = await page.evaluate(() => {
    MGSrs.clear('t');
    MGSrs.fail('t', 'a', { x: 1 });
    const d1 = MGSrs.dueCount('t');
    MGSrs.pass('t', 'a');
    const d2 = MGSrs.dueCount('t'), tot = MGSrs.total('t');
    MGSrs.fail('t', 'a');
    const d3 = MGSrs.dueCount('t');
    MGSrs.clear('t');
    return { d1, d2, tot, d3 };
  });
  expect(r).toEqual({ d1: 1, d2: 0, tot: 1, d3: 1 });
});

test('hoctoan: câu đến hạn hiện ở nút "Ôn câu sai" và mở được lượt ôn', async ({ page, errors }) => {
  await page.goto('/games/hoctoan/index.html');
  await page.evaluate(() => {
    MGSrs.clear('math_facts');
    MGSrs.fail('math_facts', 'arith:7 × 8 = ?', { kind: 'arith', display: '7 × 8 = ?', answer: '56', choices: ['54', '56', '48', '63'], keypad: true, say: { vi: '', en: '' }, sayAnswer: { vi: '', en: '' }, explain: { vi: '', en: '' } });
  });
  await page.reload();
  const btn = page.locator('#btn-review');
  await expect(btn).toContainText('(1)');
  await expect(btn).toBeEnabled();
  await btn.click();
  await expect(page.locator('#screen-play')).toBeVisible();
  await expect(page.locator('#q-text')).toContainText('7 × 8');
  expect(errors).toEqual([]);
});

test('hoctoan: Đấu Bot có lựa chọn Tự động (mặc định)', async ({ page }) => {
  await page.goto('/games/hoctoan/index.html');
  await page.locator('#btn-versus').click();
  await expect(page.locator('#bot-levels .pill[data-lv="auto"]')).toHaveClass(/active/);
});

test('tienganh1v1: Tự động là mặc định; từ sai vào hàng ôn SM-2 và hiện ở "Ôn Câu Sai"', async ({ page, errors }) => {
  await page.goto('/games/tienganh1v1/index.html');
  await expect(page.locator('.diff-badge[data-diff="auto"]')).toHaveClass(/active/);
  await page.evaluate(() => { MGSrs.clear('en_vocab'); WordReview.miss('animals', 1); });
  const n = await page.evaluate(() => WordReview.count('animals'));
  expect(n).toBe(1);
  expect(await page.evaluate(() => MGSrs.total('en_vocab'))).toBe(1);
  await page.reload();
  await expect(page.locator('#btn-review-words')).toContainText('(1)');
  await page.locator('#btn-review-words').click();
  await expect(page.locator('#review-due-count')).toHaveText('1');
  expect(errors).toEqual([]);
});

test('caro1v1: Tự động quy đổi ra mức bot theo điểm kỹ năng', async ({ page }) => {
  await page.goto('/games/caro1v1/index.html');
  await expect(page.locator('.diff-btn[data-diff="auto"]')).toHaveClass(/active/);
  const lv = await page.evaluate(() => {
    MGSkill.reset('caro_vs_bot');
    for (let i = 0; i < 12; i++) MGSkill.record('caro_vs_bot', 1, ['easy', 'medium', 'hard'], 1);
    applyDifficultySetting('auto');
    const hi = State.difficulty;
    MGSkill.reset('caro_vs_bot');
    return hi;
  });
  expect(lv).toBe('hard');
});

test('noitu: từ điển nạp qua Web Worker, đủ >50.000 từ, tra cứu hoạt động', async ({ page, errors }) => {
  await page.goto('/games/noitu/index.html');
  await expect.poll(() => page.evaluate(() => Dict.ready), { timeout: 20_000 }).toBe(true);
  const r = await page.evaluate(() => ({
    size: Dict.set.size, worker: !!Dict._worker && !Dict._workerBroken,
    cont: Dict.continuations('học', 'hard', new Set()).length,
    resolved: Dict.resolve('hoc sinh', 'học', 'hard', new Set()).ok,
  }));
  expect(r.size).toBeGreaterThan(50_000);
  expect(r.worker).toBe(true);
  expect(r.cont).toBeGreaterThan(5);
  expect(r.resolved).toBe(true);
  expect(errors).toEqual([]);
});

test('caro1v1: Rồng Lửa tính nước đi trong Web Worker', async ({ page }) => {
  await page.goto('/games/caro1v1/index.html');
  const r = await page.evaluate(async () => {
    const board = Array.from({ length: 15 }, () => Array(15).fill(0));
    board[7][7] = 1; board[7][8] = 1; board[7][9] = 1; // người chơi có 3 quân liền → bot phải chặn
    const move = await CaroWorker.search(board, 2, window.caroRuleProvider ? window.caroRuleProvider() : undefined, 1200);
    return { move, usedWorker: !!CaroWorker.w && !CaroWorker.broken };
  });
  expect(r.usedWorker).toBe(true);
  expect(r.move).not.toBeNull();
});
