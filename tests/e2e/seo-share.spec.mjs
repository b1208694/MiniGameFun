/* global ShareCard, ResultScreen, Challenge, State, newMatch, spawnWave, G -- chạy trong trang game qua page.evaluate */
/* global W, H -- gán trong trang game để có kích thước sân */
/* eslint no-global-assign: "off" */
import { test, expect, GAMES } from './helpers.mjs';

// U.6.1 trang giới thiệu + sitemap, U.6.2 thẻ chia sẻ + thách đấu cùng hạt giống. Chỉ cần chạy ở desktop.
test.skip(({ viewport }) => viewport.width < 1300, 'chỉ chạy ở project desktop');

test('mỗi game có trang giới thiệu: tiêu đề, JSON-LD hợp lệ, og:image riêng, nút Chơi ngay', async ({ page, errors }) => {
  for (const id of GAMES) {
    await page.goto(`/game/${id}/`);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.lp-card ol li').first()).toBeVisible(); // có hướng dẫn cách chơi
    const ld = await page.evaluate(() => JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent));
    expect(ld['@type']).toBe('VideoGame');
    expect(ld.name.length).toBeGreaterThan(3);
    expect(ld.url).toMatch(new RegExp(`/game/${id}/$`));
    expect(ld.image).toMatch(new RegExp(`/assets/og/${id}\\.png$`));
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe(ld.url);
    expect(await page.locator('meta[property="og:image"]').getAttribute('content')).toBe(ld.image);
    expect(await page.locator('meta[name="twitter:card"]').getAttribute('content')).toBe('summary_large_image');
    expect(await page.locator('meta[property="og:description"]').getAttribute('content')).toBeTruthy();
    // ảnh bìa tải được
    await expect.poll(() => page.locator('.lp-hero img').evaluate((i) => i.naturalWidth)).toBeGreaterThan(0);
    expect(await page.locator('.lp-play').getAttribute('href')).toBe(`../../#${id}`);
  }
  expect(errors).toEqual([]);
});

test('Chơi ngay trên trang giới thiệu mở đúng game trong Portal; đường #id cũ vẫn chạy', async ({ page }) => {
  await page.goto('/game/caro1v1/');
  await page.locator('.lp-play').click();
  await expect(page).toHaveURL(/\/#caro1v1$/);
  await expect(page.locator('iframe')).toHaveAttribute('src', /games\/caro1v1\//);
  await page.goto('/#hoctoan');
  await expect(page.locator('iframe')).toHaveAttribute('src', /games\/hoctoan\//);
});

test('sitemap.xml liệt kê mọi game, robots.txt trỏ tới sitemap', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  for (const id of GAMES) expect(xml).toContain(`/game/${id}/</loc>`);
  expect((xml.match(/<url>/g) || []).length).toBe(GAMES.length + 3);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
  // trang chủ có canonical tuyệt đối (placeholder đã được thay)
  const home = await (await request.get('/')).text();
  expect(home).toMatch(/rel="canonical" href="https?:\/\/[^"]+\/"/);
  expect(home).not.toContain('__SITE_URL__');
});

test('thẻ chia sẻ vẽ ra ảnh PNG; Web Share kèm file ảnh khi trình duyệt hỗ trợ, nút Chia sẻ có sẵn ở màn kết quả', async ({ page, errors }) => {
  await page.goto('/games/chemtraicay/index.html');
  const png = await page.evaluate(async () => {
    const blob = await ShareCard.render({ gameName: 'Chém Trái Cây Vui', score: 1234, scoreLabel: 'Điểm', playerName: 'Khách E2E', siteHost: 'example.test', c1: '#16A34A', c2: '#F97316' });
    const head = Array.from(new Uint8Array(await blob.slice(0, 8).arrayBuffer()));
    return { type: blob.type, size: blob.size, head };
  });
  expect(png.type).toBe('image/png');
  expect(png.size).toBeGreaterThan(5000);
  expect(png.head).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // Màn kết quả: giả lập Web Share Level 2 để bắt tệp được chia sẻ
  await page.evaluate(() => {
    window.__shared = null;
    navigator.canShare = (d) => Boolean(d && d.files && d.files.length);
    navigator.share = async (d) => { window.__shared = { title: d.title, text: d.text, url: d.url, files: d.files.map((f) => ({ name: f.name, type: f.type, size: f.size })) }; };
    ResultScreen.show({ title: 'Hết giờ', score: 321, scoreLabel: 'Điểm', onReplay() {} });
  });
  await page.locator('.rs-share').click();
  await expect.poll(() => page.evaluate(() => window.__shared)).not.toBeNull();
  const shared = await page.evaluate(() => window.__shared);
  expect(shared.files).toHaveLength(1);
  expect(shared.files[0]).toMatchObject({ type: 'image/png', name: 'ket-qua-chemtraicay.png' });
  expect(shared.files[0].size).toBeGreaterThan(5000);
  expect(shared.text).toContain('321');
  expect(shared.url).toMatch(/\/game\/chemtraicay\/$/);
  expect(errors).toEqual([]);
});

test('thách đấu bằng hạt giống: cùng seed ra cùng thứ tự vật phẩm, khác seed thì khác', async ({ page }) => {
  const firstItems = async (url) => {
    await page.goto(url);
    return page.evaluate(() => {
      W = 800; H = 600; State.mode = 'timed';
      newMatch();
      for (let i = 0; i < 4; i++) spawnWave();
      return { seed: G.seed, items: G.queue.map((q) => [q.item.type.emoji, Math.round(q.item.x), Math.round(q.item.vx), q.item.golden, q.t.toFixed(3)]) };
    });
  };
  const a = await firstItems('/games/chemtraicay/index.html?seed=4242&challenge=100&by=An');
  const b = await firstItems('/games/chemtraicay/index.html?seed=4242&challenge=100&by=An');
  const c = await firstItems('/games/chemtraicay/index.html?seed=9999');
  expect(a.seed).toBe(4242);
  expect(a.items.length).toBeGreaterThanOrEqual(4);
  expect(b.items).toEqual(a.items);
  expect(c.items).not.toEqual(a.items);
  // không có seed: mỗi ván một hạt giống ngẫu nhiên mới (chơi bình thường), nhưng vẫn ghi lại được để thách đấu
  const d1 = await firstItems('/games/chemtraicay/index.html');
  const d2 = await firstItems('/games/chemtraicay/index.html');
  expect(d1.seed).not.toBe(d2.seed);
});

test('Portal chuyển ?seed&challenge&by vào game, màn kết quả hiện "Vượt ... điểm của ..." và link thách đấu mang seed', async ({ page, errors }) => {
  await page.goto('/?seed=4242&challenge=100&by=An#chemtraicay');
  await expect(page.locator('iframe')).toHaveAttribute('src', /chemtraicay\/index\.html\?seed=4242&challenge=100&by=An/);
  const f = page.frames().find((x) => x.url().includes("/games/chemtraicay/"));
  await f.waitForFunction(() => window.Challenge && window.ResultScreen && window.ShareCard);
  const out = await f.evaluate(() => {
    const round = Challenge.round();
    ResultScreen.show({ title: 'Hết giờ', score: 80, scoreLabel: 'Điểm', gameId: 'chemtraicay', seed: round.seed, onReplay() {} });
    return { seed: round.seed, line: document.querySelector('.rs-challenge').textContent, link: ShareCard.info({ gameId: 'chemtraicay', seed: round.seed }, 80).url };
  });
  expect(out.seed).toBe(4242);
  expect(out.line).toBe('Còn 20 điểm để vượt An');
  expect(out.link).toMatch(/\/\?seed=4242&challenge=80&by=[^&]+#chemtraicay$/);
  expect(errors).toEqual([]);
});
