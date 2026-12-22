// "Phòng đang chờ" (sảnh công khai qua Realtime Presence) cho 3 game online: Caro, Rắn, Nối Từ.
//  - Chủ phòng bấm "Tạo phòng" → phòng hiện trong danh sách của người khác (tab "Tìm Phòng").
//  - Khách bấm "Vào" → nối được với chủ phòng; phòng biến khỏi danh sách khi đã có người vào.
//  - Phòng mời riêng (?host=1) không hiện trong danh sách.
// Dùng máy chủ Realtime giả (tests/e2e/realtime-mock.mjs), không chạm Supabase thật.
/* global State, NetworkManager -- biến toàn cục trong trang game */
import { test, expect } from './helpers.mjs';
import { startRealtimeMock } from './realtime-mock.mjs';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'chỉ chạy trên desktop (nhiều trình duyệt + máy chủ giả)');
});

async function prepare(ctx, rtUrl, name) {
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort());
  await ctx.addInitScript(({ rtUrl, name }) => {
    try {
      localStorage.setItem('mg_guest_profile', JSON.stringify({ displayName: name, nameSet: true }));
      // Phòng đi qua Realtime (E2E chặn broker PeerJS); sảnh thì luôn dùng Realtime
      localStorage.setItem('mg_flags', JSON.stringify({ rooms_via_server: { on: true }, realtime_rooms_snake: { on: true } }));
      localStorage.setItem('mg_rt_url', rtUrl);
      localStorage.setItem('mg_onboarded', '1');
    } catch (_) {}
  }, { rtUrl, name });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return { page, errors };
}

/** Mở màn phòng online của game; tab: 'create' | 'join'. */
async function openRoomScreen(page, game, tab) {
  await page.goto(`/games/${game}/`);
  if (game === 'caro1v1') {
    await page.locator('.mode-card[data-mode="online_p2p"]').click();
    await page.locator(`.online-tab[data-tab="${tab}"]`).click();
  } else {
    await page.locator(`.mode-card[data-mode="${game === 'noitu' ? 'online' : 'online_p2p'}"]`).click();
    await page.locator('#btn-start-game').click();
    await page.locator(`.room-tab[data-tab="${tab}"]`).click();
  }
}

const CODE_SEL = { caro1v1: '#room-code', ransanmoi: '#room-code-display', noitu: '#room-code-display' };
const CODE_RE = { caro1v1: /^\d{6,9}$/, ransanmoi: /^[A-HJ-NP-Z2-9]{8}$/, noitu: /^[A-HJ-NP-Z2-9]{8}$/ };

for (const game of ['caro1v1', 'ransanmoi', 'noitu']) {
  test(`${game}: phòng vừa tạo hiện trong "Phòng đang chờ", bấm Vào thì nối được`, async ({ browser }) => {
    const mock = await startRealtimeMock();
    const ctxs = [];
    try {
      const mk = async (name) => { const c = await browser.newContext({ serviceWorkers: 'block' }); ctxs.push(c); return prepare(c, mock.url, name); };
      const A = await mk('Chủ Sảnh');
      const B = await mk('Khách Sảnh');

      // Khách mở danh sách trước: chưa có phòng
      await openRoomScreen(B.page, game, 'join');
      await expect(B.page.locator('#room-lobby .rl-empty')).toContainText('Chưa có phòng nào', { timeout: 10_000 });

      // Chủ tạo phòng công khai
      await openRoomScreen(A.page, game, 'create');
      await A.page.locator('#btn-create-room').click();
      const codeEl = A.page.locator(CODE_SEL[game]);
      await expect(codeEl).toHaveText(CODE_RE[game], { timeout: 15_000 });
      const code = (await codeEl.textContent()).trim();

      // Danh sách của khách tự cập nhật (không cần tải lại)
      const item = B.page.locator('#room-lobby .rl-item', { hasText: code });
      await expect(item).toBeVisible({ timeout: 10_000 });
      await expect(item).toContainText('Chủ Sảnh');
      // Chủ phòng không thấy phòng của chính mình trong danh sách
      await A.page.locator(game === 'caro1v1' ? '.online-tab[data-tab="join"]' : '.room-tab[data-tab="join"]').click();
      await expect(A.page.locator('#room-lobby .rl-empty')).toBeVisible({ timeout: 10_000 });
      await expect(A.page.locator('#room-lobby .rl-item')).toHaveCount(0);

      await item.locator('.rl-join').click();
      // Nối được: chủ phòng có kết nối tới khách
      await expect.poll(() => A.page.evaluate((g) => (g === 'caro1v1'
        ? Boolean(State.online.conn && State.online.isConnected)
        : Boolean(NetworkManager.conn && NetworkManager.isConnected)), game), { timeout: 15_000 }).toBe(true);

      // Người thứ ba: phòng đã có người vào nên không còn trong danh sách
      const C = await mk('Người Thứ Ba');
      await openRoomScreen(C.page, game, 'join');
      await expect(C.page.locator('#room-lobby .rl-empty')).toContainText('Chưa có phòng nào', { timeout: 10_000 });

      expect([...A.errors, ...B.errors, ...C.errors]).toEqual([]);
    } finally {
      for (const c of ctxs) await c.close();
      await mock.close();
    }
  });
}

test('Phòng mời riêng (?host=1) không hiện trong "Phòng đang chờ"', async ({ browser }) => {
  const mock = await startRealtimeMock();
  const ctxs = [];
  try {
    const mk = async (name) => { const c = await browser.newContext({ serviceWorkers: 'block' }); ctxs.push(c); return prepare(c, mock.url, name); };
    const A = await mk('Chủ Riêng');
    const B = await mk('Khách');
    await A.page.goto('/games/noitu/?host=1');
    await expect(A.page.locator('#room-code-display')).toHaveText(CODE_RE.noitu, { timeout: 15_000 });
    await openRoomScreen(B.page, 'noitu', 'join');
    await expect(B.page.locator('#room-lobby .rl-empty')).toContainText('Chưa có phòng nào', { timeout: 10_000 });
    await B.page.waitForTimeout(1500);
    await expect(B.page.locator('#room-lobby .rl-item')).toHaveCount(0);
  } finally {
    for (const c of ctxs) await c.close();
    await mock.close();
  }
});

test('Chủ phòng chuyển tab/app khác: phòng ẩn khỏi danh sách, quay lại thì hiện lại', async ({ browser }) => {
  const mock = await startRealtimeMock();
  const ctxs = [];
  try {
    const mk = async (name) => { const c = await browser.newContext({ serviceWorkers: 'block' }); ctxs.push(c); return prepare(c, mock.url, name); };
    const A = await mk('Chủ Ẩn Hiện');
    const B = await mk('Khách');
    await openRoomScreen(B.page, 'noitu', 'join');
    await openRoomScreen(A.page, 'noitu', 'create');
    await A.page.locator('#btn-create-room').click();
    await expect(A.page.locator('#room-code-display')).toHaveText(CODE_RE.noitu, { timeout: 15_000 });
    const items = B.page.locator('#room-lobby .rl-item');
    await expect(items).toHaveCount(1, { timeout: 10_000 });
    const setHidden = (h) => A.page.evaluate((hidden) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    }, h);
    await setHidden(true);
    await expect(items).toHaveCount(0, { timeout: 10_000 });
    await setHidden(false);
    await expect(items).toHaveCount(1, { timeout: 10_000 });
  } finally {
    for (const c of ctxs) await c.close();
    await mock.close();
  }
});

for (const game of ['caro1v1', 'noitu']) {
  test(`${game}: chủ phòng rớt mạng rồi nối lại, phòng vẫn hiện trong danh sách và khách vẫn vào được bằng mã cũ`, async ({ browser }) => {
    const mock = await startRealtimeMock();
    const ctxs = [];
    try {
      const mk = async (name) => { const c = await browser.newContext({ serviceWorkers: 'block' }); ctxs.push(c); return prepare(c, mock.url, name); };
      const A = await mk('Chủ Rớt');
      const B = await mk('Khách Rớt');
      await openRoomScreen(A.page, game, 'create');
      await A.page.locator('#btn-create-room').click();
      await expect(A.page.locator(CODE_SEL[game])).toHaveText(CODE_RE[game], { timeout: 15_000 });
      const code = (await A.page.locator(CODE_SEL[game]).textContent()).trim();
      mock.dropAll();
      await openRoomScreen(B.page, game, 'join');
      const item = B.page.locator('#room-lobby .rl-item', { hasText: code });
      await expect(item).toBeVisible({ timeout: 15_000 });
      await item.locator('.rl-join').click();
      await expect(A.page.locator('#screen-game')).toBeVisible({ timeout: 15_000 });
      await expect(B.page.locator('#screen-game')).toBeVisible({ timeout: 15_000 });
      expect(await A.page.locator(CODE_SEL[game]).textContent()).toContain(code);
      expect([...A.errors, ...B.errors]).toEqual([]);
    } finally {
      for (const c of ctxs) await c.close();
      await mock.close();
    }
  });
}

test('PeerJS (Rắn): mất kết nối máy chủ ghép phòng thì tự reconnect, không báo mở phòng lần hai', async ({ browser }) => {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  try {
    const { page } = await prepare(ctx, 'ws://127.0.0.1:9/', 'Chủ Rắn');
    await page.goto('/games/ransanmoi/');
    const r = await page.evaluate(() => new Promise((resolve) => {
      let opens = 0, reconnects = 0;
      window.Peer = class {
        constructor(id) { this.id = id; this.h = {}; setTimeout(() => this.fire('open', id), 10); }
        on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }
        fire(ev, a) { (this.h[ev] || []).forEach((f) => f(a)); }
        reconnect() { reconnects++; this.disconnected = false; this.fire('open', this.id); }
        destroy() { this.destroyed = true; }
      };
      const p = window.MiniNet.createPeer('snake-vui-ABCDEFGH', { flag: 'khong_co' });
      p.on('open', () => { opens++; if (opens === 1) { p.pj.disconnected = true; p.pj.fire('disconnected'); } });
      setTimeout(() => resolve({ opens, reconnects, t: p.transport }), 6000);
    }));
    expect(r).toEqual({ opens: 1, reconnects: 1, t: 'peerjs' });
  } finally { await ctx.close(); }
});
