// 6I.3 Giữ chân (Ghép Thẻ): xu, trợ giúp mang theo, rương sao, bộ sưu tập thẻ.
// Mọi giá trị chỉ lưu trên máy (localStorage `ghepthe_meta`), không gửi lên Portal.
import { test, expect } from './helpers.mjs';

const META = 'ghepthe_meta';
const seed = (page, entries) => page.addInitScript((e) => {
  for (const [k, v] of Object.entries(e)) localStorage.setItem(k, JSON.stringify(v));
}, entries);

async function openGame(page) {
  await page.goto('/#ghepthe');
  await expect(page.locator('#game-frame')).toBeVisible();
  const f = page.frameLocator('#game-frame');
  await expect(f.locator('#gt-lobby')).toBeVisible();
  return f;
}
const gameFrame = (page) => page.frames().find((fr) => /\/games\/ghepthe\//.test(fr.url()));

async function noHScroll(page, f) {
  const over = await gameFrame(page).evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over, 'không cuộn ngang').toBeLessThanOrEqual(1);
  expect(f).toBeTruthy();
}
async function minTouch(loc) {
  for (const b of await loc.all()) {
    const box = await b.boundingBox();
    expect(box.height, 'vùng chạm cao >= 44px').toBeGreaterThanOrEqual(44);
    expect(box.width, 'vùng chạm rộng >= 44px').toBeGreaterThanOrEqual(44);
  }
}

test('GTMeta: xu khi thắng, rương mỗi 9 sao, thẻ trùng đổi xu, mang theo tối đa 2', async ({ page }) => {
  await seed(page, { [META]: { xu: 0, chestsOpened: 0, cards: {} } });
  await openGame(page);
  const r = await gameFrame(page).evaluate(() => {
    const M = window.GTMeta;
    M.reload();
    const out = {};
    out.win3 = M.awardWin(3);                 // 10 + 3*5
    out.xuAfterWin = M.xu();
    out.due8 = M.chestsDue(8);
    out.due9 = M.chestsDue(9);
    out.next = M.starsToNextChest(10);
    const first = M.openChests(9, () => 0);   // rng=0 → thẻ đầu tiên (f1), mới
    out.firstDup = first[0].dup; out.firstXu = first[0].xu; out.firstCard = first[0].card.id;
    out.dueAfter = M.chestsDue(9);
    const second = M.openChests(18, () => 0); // cùng thẻ → trùng
    out.secondDup = second[0].dup; out.secondXu = second[0].xu;
    out.owned = M.ownedCount(); out.copies = M.copies('f1');
    out.total = M.xu();
    out.cards = M.CARDS.length;
    out.norm = M.normalizeCarry(['undo', 'undo', 'bogus', 'shuffle', 'stash']);
    M.addXu(-5); // âm bị coi là 0
    out.afterNeg = M.xu();
    const before = M.xu();
    out.paid = M.payCarry(['undo', 'shuffle', 'stash']);
    out.spent = before - M.xu();
    out.broke = M.spend(M.xu() + 1);
    out.persisted = JSON.parse(localStorage.getItem('ghepthe_meta'));
    return out;
  });
  expect(r.win3).toBe(25);
  expect(r.xuAfterWin).toBe(25);
  expect(r.due8).toBe(0);
  expect(r.due9).toBe(1);
  expect(r.next).toBe(8);
  expect(r.firstDup).toBe(false);
  expect(r.firstXu).toBe(30);
  expect(r.firstCard).toBe('f1');
  expect(r.dueAfter).toBe(0);
  expect(r.secondDup).toBe(true);
  expect(r.secondXu).toBe(45);
  expect(r.owned).toBe(1);
  expect(r.copies).toBe(2);
  expect(r.total).toBe(25 + 30 + 45);
  expect(r.cards).toBe(24);
  expect(r.norm).toEqual(['undo', 'shuffle']);
  expect(r.afterNeg).toBe(100);
  expect(r.paid).toEqual(['undo', 'shuffle']);
  expect(r.spent).toBe(40);
  expect(r.broke).toBe(false);
  expect(r.persisted.chestsOpened).toBe(2);
});

test('thắng một màn: nhận xu, mở rương ở sao thứ 9, thẻ vào bộ sưu tập, điểm gửi Portal không chứa xu/thẻ', async ({ page }, testInfo) => {
  test.skip(!['phone', 'desktop'].includes(testInfo.project.name), 'chỉ cần một viewport');
  // 8 sao sẵn có (khu Ẩm thực: màn 1-3) → thắng màn 4 sẽ vượt mốc 9 sao
  await seed(page, {
    ghepthe_progress: { food: { 1: 3, 2: 3, 3: 2 } },
    [META]: { xu: 5, chestsOpened: 0, cards: {} },
  });
  const f = await openGame(page);
  await f.locator('#gt-cta').click();
  await expect(f.locator('#game-board .game-tile').first()).toBeVisible();
  await gameFrame(page).evaluate(() => window.gameEngine.stageVictory(100));
  const overlay = f.locator('.rs-overlay');
  await expect(overlay).toBeVisible();
  await expect(overlay).toContainText('Xu');
  await expect(overlay).toContainText('Rương sao');
  await expect(overlay).toContainText('thẻ mới');
  const meta = await gameFrame(page).evaluate(() => JSON.parse(localStorage.getItem('ghepthe_meta')));
  expect(meta.chestsOpened).toBe(1);
  expect(Object.keys(meta.cards)).toHaveLength(1);
  expect(meta.xu).toBeGreaterThanOrEqual(5 + 10 + 5 + 30); // thắng (>=1 sao) + rương
  const scores = await page.evaluate(() => (window.__bridge || []).filter((m) => m.type === 'GAME_SCORE'));
  expect(scores.length).toBeGreaterThan(0);
  for (const s of scores) expect(JSON.stringify(s)).not.toMatch(/xu|chest|card|ghepthe_meta/i);
});

test('Chọn màn: mang theo tối đa 2 trợ giúp trả bằng xu, bộ sưu tập hiện thẻ đã có (390x844 / 800x360)', async ({ page }, testInfo) => {
  test.skip(!['phone', 'phone-landscape'].includes(testInfo.project.name), 'kiểm tra bố cục di động');
  await seed(page, {
    [META]: { xu: 100, chestsOpened: 1, cards: { f1: 2, p3: 1, b6: 1 } },
  });
  const f = await openGame(page);
  await noHScroll(page, f);
  await f.locator('.gt-world.is-on').click(); // khu đang chọn → mở bản đồ
  await f.locator('#gt-map-play').click();
  const sheet = f.locator('#gt-sheet');
  await expect(sheet).toBeVisible();
  await expect(f.locator('#gt-carry-xu')).toHaveText('100');

  const undo = f.locator('[data-helper="undo"]');
  const shuffle = f.locator('[data-helper="shuffle"]');
  const stash = f.locator('[data-helper="stash"]');
  await undo.scrollIntoViewIfNeeded();
  await minTouch(f.locator('.gt-carry-btn'));
  await undo.click();
  await shuffle.click();
  await expect(undo).toHaveAttribute('aria-pressed', 'true');
  await expect(stash).toBeDisabled(); // đã đủ 2 lượt
  await noHScroll(page, f);

  // Bộ sưu tập: từ bảng Chọn màn
  await f.locator('#gt-sheet-coll').scrollIntoViewIfNeeded();
  await minTouch(f.locator('#gt-sheet-coll'));
  await f.locator('#gt-sheet-coll').click();
  const coll = f.locator('#gt-coll');
  await expect(coll).toBeVisible();
  await expect(f.locator('.gt-ccard')).toHaveCount(24);
  await expect(f.locator('.gt-ccard.is-own')).toHaveCount(3);
  await expect(f.locator('.gt-ccard[data-card="f1"]')).toContainText('Phở bò');
  await expect(f.locator('.gt-ccard[data-card="f1"]')).toContainText('×2');
  await expect(f.locator('.gt-ccard[data-card="f2"]')).toContainText('Chưa có');
  await minTouch(f.locator('#gt-coll-back'));
  await noHScroll(page, f);
  await f.locator('#gt-coll-back').click();
  await expect(coll).toBeHidden();

  // Bắt đầu: trừ 2 × 20 xu, mỗi trợ giúp được thêm 1 lượt (ô huy hiệu hiện 2)
  await f.locator('#gt-sheet-go').scrollIntoViewIfNeeded();
  await f.locator('#gt-sheet-go').click();
  await expect(f.locator('#game-board .game-tile').first()).toBeVisible();
  await expect(f.locator('#badge-undo')).toHaveText('2');
  await expect(f.locator('#badge-shuffle')).toHaveText('2');
  await expect(f.locator('#badge-stash')).toHaveText('1');
  const xu = await gameFrame(page).evaluate(() => JSON.parse(localStorage.getItem('ghepthe_meta')).xu);
  expect(xu).toBe(60);
});
