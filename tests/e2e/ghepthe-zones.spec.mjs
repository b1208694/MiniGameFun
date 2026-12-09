// 6I.3: bốn khu mới của Ghép Thẻ (Tết & Lễ hội, Biển xanh, Vũ trụ, Thể thao) + 48 thẻ sưu tập + BXH theo màn.
import { test, expect } from './helpers.mjs';

const seed = (page, entries) => page.addInitScript((e) => {
  for (const [k, v] of Object.entries(e)) localStorage.setItem(k, JSON.stringify(v));
}, entries);
const full = (n = 12) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, 3]));
const NEW_ZONES = ['tet', 'sea', 'space', 'sports'];

async function openGame(page) {
  await page.goto('/#ghepthe');
  await expect(page.locator('#game-frame')).toBeVisible();
  const f = page.frameLocator('#game-frame');
  await expect(f.locator('#gt-lobby')).toBeVisible();
  return f;
}
const gameFrame = (page) => page.frames().find((fr) => /\/games\/ghepthe\//.test(fr.url()));
async function noHScroll(page) {
  const over = await gameFrame(page).evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over, 'không cuộn ngang').toBeLessThanOrEqual(1);
}
async function minTouch(loc) {
  for (const b of await loc.all()) {
    if (!(await b.isVisible())) continue;
    const box = await b.boundingBox();
    expect(box.height, 'vùng chạm cao >= 44px').toBeGreaterThanOrEqual(44);
    expect(box.width, 'vùng chạm rộng >= 44px').toBeGreaterThanOrEqual(44);
  }
}

test('dữ liệu khu mới: 8 khu, chủ đề đủ thẻ, mọi màn sinh bàn giải được theo thứ tự gỡ dựng sẵn', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'kiểm tra dữ liệu, một viewport là đủ');
  await openGame(page);
  const r = await gameFrame(page).evaluate((zones) => {
    const W = window.GTWorlds, out = { worlds: W.list.map((w) => w.id), problems: [], themes: {}, needs: W.list.map((w) => w.needStars) };
    const eng = window.gameEngine;
    for (const w of W.list) {
      const th = window.GAME_THEMES[w.themeId];
      if (!th) { out.problems.push('thiếu chủ đề ' + w.id); continue; }
      const icons = new Set(th.items.map((i) => i.icon)), ids = new Set(th.items.map((i) => i.id));
      out.themes[w.id] = th.items.length;
      if (icons.size !== th.items.length || ids.size !== th.items.length) out.problems.push('trùng thẻ ' + w.id);
      if (!window.GTBoard.MASKS[w.shape]) out.problems.push('thiếu hình bàn ' + w.shape);
      if (w.stages.length !== 12) out.problems.push('khu ' + w.id + ' không đủ 12 màn');
      for (let n = 1; n <= 12; n++) {
        const { tiles, info } = eng.previewStage(w.id, n);
        const tag = w.id + ' màn ' + n;
        if (tiles.length % 3 !== 0 || tiles.length < 9) { out.problems.push(tag + ': số thẻ ' + tiles.length); continue; }
        const byId = new Map(tiles.map((t) => [t.id, t]));
        const alive = new Set(tiles.map((t) => t.id));
        const sol = tiles.solution;
        if (!sol || sol.length !== tiles.length) { out.problems.push(tag + ': thiếu lời giải'); continue; }
        let bad = false;
        sol.forEach((id, k) => {
          const t = byId.get(id);
          for (const o of alive) if (o !== id && window.GTBoard.covers(byId.get(o), t, eng.tileWidth, eng.tileHeight)) bad = true;
          alive.delete(id);
          if (k % 3 === 2 && !(byId.get(sol[k]).itemId === byId.get(sol[k - 1]).itemId && byId.get(sol[k]).itemId === byId.get(sol[k - 2]).itemId)) bad = true;
        });
        if (bad) out.problems.push(tag + ': lời giải sai');
        const types = new Set(tiles.map((t) => t.itemId)).size;
        if (types > th.items.length) out.problems.push(tag + ': quá nhiều loại');
        if (info.cfg.trayCap < 6) out.problems.push(tag + ': khay');
      }
    }
    return out;
  }, NEW_ZONES);
  expect(r.worlds).toEqual(['food', 'pets', 'fruit', 'bakery', 'tet', 'sea', 'space', 'sports']);
  for (const id of r.worlds) expect(r.themes[id]).toBe(14);
  expect(r.needs).toEqual([0, 0, 20, 45, 70, 100, 130, 160]);
  expect(r.problems).toEqual([]);
});

test('bộ sưu tập 48 thẻ: dữ liệu lưu cũ (24 thẻ + xu) giữ nguyên, thẻ mới chưa có', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'kiểm tra dữ liệu, một viewport là đủ');
  await seed(page, { ghepthe_meta: { xu: 77, chestsOpened: 3, cards: { f1: 2, p3: 1, b6: 1 } } });
  await openGame(page);
  const r = await gameFrame(page).evaluate(() => {
    const M = window.GTMeta; M.reload();
    const per = {};
    M.CARDS.forEach((c) => { per[c.world] = (per[c.world] || 0) + 1; });
    const ids = new Set(M.CARDS.map((c) => c.id));
    const rar = {};
    M.CARDS.forEach((c) => { rar[c.r] = (rar[c.r] || 0) + 1; });
    const emoji = M.CARDS.every((c) => c.e && c.n);
    // 36 sao = 4 rương, đã mở 3 → 1 rương; rng cuối → thẻ cuối danh sách (khu Thể thao)
    const opened = M.openChests(36, () => 0.999999);
    return { n: M.CARDS.length, per, unique: ids.size, rar, emoji, xu: M.xu(), owned: M.ownedCount(), f1: M.copies('f1'), p3: M.copies('p3'), b6: M.copies('b6'),
      lastCard: opened.length ? opened[opened.length - 1].card.world : null, saved: JSON.parse(localStorage.getItem('ghepthe_meta')) };
  });
  expect(r.n).toBe(48);
  expect(r.unique).toBe(48);
  expect(r.per).toEqual({ food: 6, pets: 6, fruit: 6, bakery: 6, tet: 6, sea: 6, space: 6, sports: 6 });
  expect(r.rar).toEqual({ 1: 24, 2: 16, 3: 8 });
  expect(r.emoji).toBe(true);
  expect(r.f1).toBe(2); expect(r.p3).toBe(1); expect(r.b6).toBe(1);
  expect(r.lastCard).toBe('sports');
  expect(r.xu).toBe(77 + 30); // xu cũ giữ nguyên + 30 của rương (thẻ mới, không trùng)
  expect(r.owned).toBe(4);
  expect(r.saved.cards.g6).toBe(1);
});

test('sảnh có 8 khu; khu Tết mở bằng sao, khu sau còn khóa; vào được màn của khu mới (390x844 / 800x360)', async ({ page, errors }, testInfo) => {
  test.skip(!['phone', 'phone-landscape'].includes(testInfo.project.name), 'kiểm tra bố cục di động');
  // 72 sao (Ẩm thực + Thú cưng đầy sao) ≥ 70 → mở Tết; chưa đủ 100 cho Biển xanh
  await seed(page, { ghepthe_progress: { food: full(), pets: full() } });
  const f = await openGame(page);
  await expect(f.locator('.gt-world')).toHaveCount(8);
  await expect(f.locator('.gt-world.is-locked')).toHaveCount(3);
  await gameFrame(page).evaluate(() => window.gameEngine.lobby.select(4, false)); // khu Tết
  await expect(f.locator('.gt-world.is-on')).toContainText('Tết & Lễ hội');
  await expect(f.locator('#gt-cta-sub')).toContainText('Tết & Lễ hội');
  await noHScroll(page);
  await minTouch(f.locator('#gt-cta'));

  await f.locator('.gt-world.is-on').click(); // khu đang chọn → mở bản đồ
  await expect(f.locator('#gt-map')).toBeVisible();
  await noHScroll(page);
  await f.locator('#gt-map-play').click();
  const sheet = f.locator('#gt-sheet');
  await expect(sheet).toBeVisible();
  await expect(f.locator('#gt-sheet-sub')).toContainText('Tết & Lễ hội');
  await noHScroll(page);
  await f.locator('#gt-sheet-go').scrollIntoViewIfNeeded();
  await minTouch(f.locator('#gt-sheet-go'));
  await f.locator('#gt-sheet-go').click();
  const tiles = f.locator('#game-board .game-tile');
  await expect(tiles.first()).toBeVisible();
  const icons = await tiles.locator('.tile-icon').allTextContents();
  const tetIcons = await gameFrame(page).evaluate(() => window.GAME_THEMES.tet_festival.items.map((i) => i.icon));
  expect(icons.length % 3).toBe(0);
  for (const ic of icons) expect(tetIcons).toContain(ic.trim());
  await noHScroll(page);
  expect(errors).toEqual([]);
});

test('khu bị khóa không vào được; mở đủ sao thì chơi được cả 3 khu cuối (390x844)', async ({ page, errors }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'một viewport là đủ');
  await seed(page, { ghepthe_progress: { food: full(), pets: full(), fruit: full(), bakery: full(), tet: full() }, ghepthe_last_world: 'sea' });
  await openGame(page);
  for (const [id, label] of [['sea', 'Biển xanh'], ['space', 'Vũ trụ'], ['sports', 'Thể thao']]) {
    // 180 sao: đủ mở cả 3 khu; vào thẳng màn 1 và đối chiếu chủ đề
    await gameFrame(page).evaluate((w) => window.gameEngine.startStage(w, 1), id);
    const f = page.frameLocator('#game-frame');
    await expect(f.locator('#game-board .game-tile').first()).toBeVisible();
    const theme = await gameFrame(page).evaluate((w) => window.GTWorlds.get(w).themeId, id);
    expect(await gameFrame(page).evaluate(() => window.gameEngine.currentThemeId)).toBe(theme);
    expect(label.length).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

test('khu chưa đủ sao không vào được qua startStage (không đổi chủ đề)', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'một viewport là đủ');
  await seed(page, { ghepthe_progress: { food: full(), pets: full() } });
  await openGame(page);
  const r = await gameFrame(page).evaluate(() => {
    window.gameEngine.startStage('sea', 1); // cần 100 sao, mới có 72
    return { theme: window.gameEngine.currentThemeId, open: window.GTWorlds.isWorldOpen(window.GTWorlds.get('sea')), tet: window.GTWorlds.isWorldOpen(window.GTWorlds.get('tet')) };
  });
  expect(r).toEqual({ theme: 'vietnam_food', open: false, tet: true });
});

test('bộ sưu tập 8 khu × 6 thẻ cuộn được, không tràn ngang, nút quay lại >= 44px (390x844 / 800x360)', async ({ page }, testInfo) => {
  test.skip(!['phone', 'phone-landscape'].includes(testInfo.project.name), 'kiểm tra bố cục di động');
  await seed(page, { ghepthe_meta: { xu: 10, chestsOpened: 0, cards: { f1: 1, t1: 1, a6: 2, u3: 1, g6: 1 } } });
  const f = await openGame(page);
  await f.locator('.gt-world.is-on').click();
  await f.locator('#gt-map-play').click();
  await f.locator('#gt-sheet-coll').scrollIntoViewIfNeeded();
  await f.locator('#gt-sheet-coll').click();
  await expect(f.locator('#gt-coll')).toBeVisible();
  await expect(f.locator('.gt-ccard')).toHaveCount(48);
  await expect(f.locator('.gt-coll-sec')).toHaveCount(8);
  await expect(f.locator('.gt-ccard.is-own')).toHaveCount(5);
  await expect(f.locator('.gt-ccard[data-card="a6"]')).toContainText('×2');
  await expect(f.locator('.gt-ccard[data-card="g6"]')).toContainText('Huy chương vàng');
  await noHScroll(page);
  // thẻ cuối cuộn tới được trong khung chứa
  await f.locator('.gt-ccard[data-card="g6"]').scrollIntoViewIfNeeded();
  await expect(f.locator('.gt-ccard[data-card="g6"]')).toBeInViewport();
  await minTouch(f.locator('#gt-coll-back'));
  await noHScroll(page);
});

test('Portal: BXH có ô lọc theo màn cho Ghép Thẻ (ẩn với game khác), gọi đúng RPC theo mode', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'một viewport là đủ');
  await page.goto('/');
  await page.evaluate(() => document.querySelector('[data-nav-tab="leaderboard"]').click());
  const sel = page.locator('#lb-level-filter');
  await expect(page.locator('#lb-game-filter')).toBeVisible();
  await expect(sel).toBeHidden();
  await page.selectOption('#lb-game-filter', 'ghepthe');
  await expect(sel).toBeVisible();
  await expect(sel.locator('option')).toHaveCount(8); // Tất cả màn + Màn 1..7
  await sel.selectOption('3');
  await expect(sel).toHaveValue('3');
  await page.selectOption('#lb-game-filter', 'caro1v1');
  await expect(sel).toBeHidden();
  await page.selectOption('#lb-game-filter', 'ghepthe');
  await expect(sel).toHaveValue('all'); // đổi game rồi quay lại: về "Tất cả màn"
  // Tab Elo / Tuần trước không dùng ô lọc màn
  await page.click('[data-lb-time="lastweek"]');
  await expect(sel).toBeHidden();
  // Gọi API: tác vụ theo mode (khách/offline → rỗng, source local)
  const res = await page.evaluate(() => window.MiniGameAPI.getModeLeaderboard({ gameId: 'ghepthe', mode: 'level3' }));
  expect(res).toEqual({ source: 'local', entries: [] });
});
