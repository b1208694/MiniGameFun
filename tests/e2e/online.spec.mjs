// U.3.3 + U.6.5: phòng online qua lớp truyền tin chung MiniNet.
//  - Realtime: hai trình duyệt chơi Caro qua máy chủ Realtime giả (tests/e2e/realtime-mock.mjs), không chạm Supabase thật.
//  - Chủ phòng mở bằng link "Mời bạn" (?host=1) → phòng tự tạo; khách vào bằng link ?room= có sẵn.
//  - Hai phía gửi GAME_ONLINE_RESULT cùng matchId + hash (nền cho xác nhận kết quả / Elo).
//  - Cờ tắt → vẫn dùng PeerJS; cờ bật mà Realtime hỏng → tự lùi về PeerJS.
/* global State, MiniNet -- biến toàn cục trong iframe game, dùng trong frame.evaluate */
import { test, expect } from './helpers.mjs';
import { startRealtimeMock } from './realtime-mock.mjs';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'online chỉ chạy trên desktop (hai trình duyệt + máy chủ giả)');
});

const IGNORED = [/Failed to load resource/i, /net::ERR_/i, /ERR_FAILED/i];

/** Chuẩn bị một trang: chặn mạng ngoài, hồ sơ khách, bật/tắt cờ Realtime, URL máy chủ giả, ghi Bridge. */
async function prepare(page, { flagOn, rtUrl, name }) {
  const errors = [];
  await page.context().route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (route) => route.abort());
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !IGNORED.some((re) => re.test(m.text()))) errors.push('console: ' + m.text());
  });
  await page.addInitScript(({ flagOn, rtUrl, name }) => {
    window.__bridge = window.__bridge || [];
    if (window === window.top) window.addEventListener('message', (e) => { if (e.data && typeof e.data.type === 'string') window.__bridge.push(e.data); });
    try {
      localStorage.setItem('mg_guest_profile', JSON.stringify({ displayName: name, nameSet: true }));
      localStorage.setItem('mg_flags', JSON.stringify({ rooms_via_server: { on: flagOn } }));
      if (rtUrl) localStorage.setItem('mg_rt_url', rtUrl); else localStorage.removeItem('mg_rt_url');
    } catch (_) {}
  }, { flagOn, rtUrl, name });
  return errors;
}

const bridge = (page, type) => page.evaluate((t) => (window.__bridge || []).filter((m) => m.type === t).map((m) => m.payload), type);

test('Caro qua Supabase Realtime (máy chủ giả): mời bạn bằng link, vào phòng, đánh đến khi X thắng, hai phía báo cùng kết quả', async ({ browser }) => {
  const mock = await startRealtimeMock();
  const ctxA = await browser.newContext({ viewport: { width: 1366, height: 800 }, serviceWorkers: 'block' });
  const ctxB = await browser.newContext({ viewport: { width: 1366, height: 800 }, serviceWorkers: 'block' });
  try {
    const host = await ctxA.newPage();
    const guest = await ctxB.newPage();
    const errA = await prepare(host, { flagOn: true, rtUrl: mock.url, name: 'Chủ E2E' });
    // Khách cũng bật cờ: E2E chặn broker PeerJS nên peer PeerJS của khách không mở được (trường hợp khách tắt cờ: xem test dưới)
    const errB = await prepare(guest, { flagOn: true, rtUrl: mock.url, name: 'Khách E2E' });

    // "Mời bạn" từ Portal: ?host=1 → Caro tự mở phòng riêng
    await host.goto('/?game=caro1v1&host=1#caro1v1');
    const fA = host.frameLocator('#game-frame');
    const codeEl = fA.locator('#room-code');
    await expect(codeEl).toHaveText(/^\d{8}$/, { timeout: 15_000 });
    const code = (await codeEl.textContent()).trim();
    const transport = await host.frames().find((f) => f.url().includes('/games/caro1v1/')).evaluate(() => State.online.peer.transport);
    expect(transport).toBe('realtime');
    expect(await host.evaluate(() => location.search), 'host=1 phải được xóa khỏi URL').not.toContain('host=1');
    // Mã phòng Realtime mang dấu: tổng mã ký tự của id chia hết cho 7
    const sum = [...('caro-vui-' + code)].reduce((s, ch) => s + ch.charCodeAt(0), 0);
    expect(sum % 7).toBe(0);

    // Khách mở link mời ?room= có sẵn và bấm Vào Phòng
    await guest.goto(`/?game=caro1v1&room=${code}#caro1v1`);
    const fB = guest.frameLocator('#game-frame');
    await expect(fB.locator('#room-input')).toHaveValue(code, { timeout: 15_000 });
    await fB.locator('#btn-join-room').click();

    await expect(fA.locator('#screen-game')).toBeVisible({ timeout: 15_000 });
    await expect(fB.locator('#screen-game')).toBeVisible({ timeout: 15_000 });

    // X (chủ phòng) đánh hàng 7 cột 3..7; O (khách) đánh hàng 10 cột 3..6
    const cell = (f, r, c) => f.locator(`.cell[data-row="${r}"][data-col="${c}"]`);
    for (let i = 0; i < 5; i++) {
      await cell(fA, 7, 3 + i).click({ force: true });
      await expect.poll(() => guest.frames().find((f) => f.url().includes('/games/caro1v1/')).evaluate(([r, c]) => State.board[r][c], [7, 3 + i])).toBe(1);
      if (i === 4) break;
      await cell(fB, 10, 3 + i).click({ force: true });
      await expect.poll(() => host.frames().find((f) => f.url().includes('/games/caro1v1/')).evaluate(([r, c]) => State.board[r][c], [10, 3 + i])).toBe(2);
    }

    // Hai phía gửi kết quả đã băm, cùng matchId + hash, vai khác nhau, X (chủ phòng) thắng
    await expect.poll(async () => (await bridge(host, 'GAME_ONLINE_RESULT')).length, { timeout: 10_000 }).toBe(1);
    await expect.poll(async () => (await bridge(guest, 'GAME_ONLINE_RESULT')).length, { timeout: 10_000 }).toBe(1);
    const [rA] = await bridge(host, 'GAME_ONLINE_RESULT');
    const [rB] = await bridge(guest, 'GAME_ONLINE_RESULT');
    expect(rA.role).toBe('host');
    expect(rB.role).toBe('guest');
    expect(rA.matchId).toMatch(/^[0-9a-f]{64}$/);
    expect(rA.matchId).toBe(rB.matchId);
    expect(rA.hash).toBe(rB.hash);
    expect(JSON.parse(rA.summary)).toEqual({ g: 'caro1v1', m: rA.matchId, w: 'host' });

    // Điểm vẫn gửi như cũ: đúng 1 GAME_SCORE mỗi bên, chủ phòng thắng
    await expect.poll(async () => (await bridge(host, 'GAME_SCORE')).length).toBe(1);
    await expect.poll(async () => (await bridge(guest, 'GAME_SCORE')).length).toBe(1);
    expect((await bridge(host, 'GAME_SCORE'))[0]).toMatchObject({ mode: 'online_p2p', isWin: true });
    expect((await bridge(guest, 'GAME_SCORE'))[0]).toMatchObject({ mode: 'online_p2p', isWin: false });

    expect(mock.stats.broadcasts).toBeGreaterThan(5);
    expect(errA).toEqual([]);
    expect(errB).toEqual([]);
  } finally {
    await ctxA.close();
    await ctxB.close();
    await mock.close();
  }
});

/** Thay PeerJS bằng lớp giả trong iframe game để xem MiniNet chọn cách truyền nào (mạng ngoài bị chặn trong E2E). */
async function probeTransport(page, flagOn, rtUrl) {
  await prepare(page, { flagOn, rtUrl, name: 'Khách E2E' });
  await page.goto('/#caro1v1');
  await expect(page.locator('#game-frame')).toBeVisible();
  let frame;
  await expect.poll(() => { frame = page.frames().find((f) => f.url().includes('/games/caro1v1/')); return Boolean(frame); }).toBe(true);
  await frame.waitForFunction(() => window.MiniNet);
  return frame.evaluate(() => new Promise((resolve) => {
    const made = [];
    window.Peer = class FakePeer {
      constructor(id, opts) { this.id = id; this.opts = opts; this.h = {}; made.push(id); setTimeout(() => (this.h.open || []).forEach((f) => f(id)), 10); }
      on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }
      destroy() { this.destroyed = true; }
    };
    const p = MiniNet.createPeer('caro-vui-12345678', { flag: 'rooms_via_server', peerjs: { debug: 0 } });
    p.on('open', (id) => resolve({ id, transport: p.transport, made, marked: MiniNet.isRealtimeId(id) }));
    setTimeout(() => resolve({ id: null, transport: p.transport, made }), 12_000);
  }));
}

test('Cờ rooms_via_server tắt: vẫn dùng PeerJS, mã phòng không mang dấu Realtime', async ({ page }) => {
  const r = await probeTransport(page, false, null);
  expect(r.transport).toBe('peerjs');
  expect(r.made).toHaveLength(1);
  expect(r.marked).toBe(false);
});

test('Cờ bật nhưng Realtime không kết nối được: tự lùi về PeerJS', async ({ page }) => {
  // Cổng 9 trên 127.0.0.1 không có máy chủ → WebSocket lỗi ngay
  const r = await probeTransport(page, true, 'ws://127.0.0.1:9/realtime/v1/websocket?vsn=1.0.0');
  expect(r.transport).toBe('peerjs');
  expect(r.made).toHaveLength(1);
  expect(r.marked).toBe(false);
});

test('Khách tắt cờ vẫn vào được phòng Realtime: mã phòng tự chỉ đường, tin nhắn đi hai chiều', async ({ page }) => {
  const mock = await startRealtimeMock();
  try {
    await prepare(page, { flagOn: true, rtUrl: mock.url, name: 'Khách E2E' });
    await page.goto('/#caro1v1');
    let frame;
    await expect.poll(() => { frame = page.frames().find((f) => f.url().includes('/games/caro1v1/')); return Boolean(frame); }).toBe(true);
    await frame.waitForFunction(() => window.MiniNet);
    const r = await frame.evaluate(() => new Promise((resolve, reject) => {
      setTimeout(() => reject(new Error('quá thời gian')), 15_000);
      // Peer PeerJS giả: mở ngay, không gọi đi được (để chắc chắn đường đi là Realtime)
      window.Peer = class FakePeer {
        constructor(id) { this.id = typeof id === 'string' ? id : 'fake-guest'; this.h = {}; this.open = false; setTimeout(() => { this.open = true; (this.h.open || []).forEach((f) => f(this.id)); }, 10); }
        on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }
        connect() { throw new Error('PeerJS không được dùng'); }
        destroy() { this.destroyed = true; }
      };
      const log = [];
      const host = MiniNet.createPeer('caro-vui-55555555', { flag: 'rooms_via_server' }); // cờ đang bật
      host.on('connection', (c) => { c.on('data', (d) => { log.push('host<' + d.type); c.send({ type: 'pong' }); }); });
      host.on('open', (hostId) => {
        localStorage.setItem('mg_flags', JSON.stringify({ rooms_via_server: { on: false } })); // khách: cờ tắt
        const guest = MiniNet.createPeer('caro-vui-11111111', { flag: 'rooms_via_server' });
        guest.on('open', () => {
          const c = guest.connect(hostId, { reliable: true });
          c.on('open', () => c.send({ type: 'ping' }));
          c.on('data', (d) => {
            log.push('guest<' + d.type);
            resolve({ hostT: host.transport, guestT: guest.transport, connT: c.transport, hostId, log });
            guest.destroy(); host.destroy();
          });
        });
      });
    }));
    expect(r.hostT).toBe('realtime');
    expect(r.guestT).toBe('peerjs');
    expect(r.connT).toBe('realtime');
    expect(r.log).toEqual(['host<ping', 'guest<pong']);
  } finally {
    await mock.close();
  }
});

test('Hồ Sơ: Bạn bè & phòng riêng — Khách thấy nút Mời bạn; bấm Mời bạn mở Caro với phòng riêng', async ({ page }) => {
  const mock = await startRealtimeMock();
  try {
    const errors = await prepare(page, { flagOn: true, rtUrl: mock.url, name: 'Khách E2E' });
    await page.goto('/#profile');
    const card = page.locator('#friends-view .friends-card');
    await expect(card).toBeVisible();
    await expect(card).toContainText('Đăng nhập để có mã bạn bè');
    await expect(card.locator('[data-invite-game]')).toHaveCount(3);
    await card.locator('[data-invite-game="caro1v1"]').click();
    await expect(page.frameLocator('#game-frame').locator('#room-code')).toHaveText(/^\d{8}$/, { timeout: 15_000 });
    expect(errors).toEqual([]);
  } finally {
    await mock.close();
  }
});

test('Hồ Sơ: đã đăng nhập — mã bạn bè, danh sách bạn kèm kỷ lục, kết bạn bằng mã (Supabase giả qua page.route)', async ({ page }) => {
  const errors = await prepare(page, { flagOn: false, rtUrl: null, name: 'Khách E2E' });
  const calls = [];
  let friends = [{ friend_id: '00000000-0000-4000-8000-000000000002', display_name: 'Lan <b>', avatar_id: '🦊', level: 3, best: { caro1v1: 100, noitu: 45 } }];
  // Đăng ký sau route chặn mạng ngoài của prepare() → được ưu tiên; không request nào ra mạng thật
  await page.context().route(/supabase\.co\//, async (route) => {
    const url = route.request().url();
    const json = (body) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
    if (url.includes('/rest/v1/rpc/')) {
      const name = url.split('/rest/v1/rpc/')[1].split('?')[0];
      calls.push({ name, body: route.request().postDataJSON() });
      if (name === 'get_my_friend_code') return json('ABCD2345');
      if (name === 'list_friends') return json(friends);
      if (name === 'add_friend_by_code') {
        friends = friends.concat([{ friend_id: '00000000-0000-4000-8000-000000000003', display_name: 'Minh', avatar_id: '🐼', level: 1, best: {} }]);
        return json({ status: 'ok', friend: { display_name: 'Minh' } });
      }
      return json(null);
    }
    if (url.includes('/auth/v1/user')) return json({ id: '00000000-0000-4000-8000-000000000001', email: 'an@example.test' });
    if (url.includes('/rest/v1/profiles')) return json([{ display_name: 'An', avatar_id: '🐱', xp: 0, level: 1, coins: 0 }]);
    return json([]);
  });
  await page.addInitScript(() => {
    localStorage.setItem('mg_sb_session', JSON.stringify({
      access_token: 'test-token', refresh_token: 'r', expires_at: Date.now() + 3600_000,
      user: { id: '00000000-0000-4000-8000-000000000001', email: 'an@example.test' },
    }));
  });
  await page.goto('/#profile');
  const card = page.locator('#friends-view .friends-card');
  await expect(card.locator('[data-copy-code]')).toContainText('ABCD2345');
  await expect(card.locator('.friend-row')).toHaveCount(1);
  await expect(card.locator('.friend-row').first()).toContainText('Lan <b>'); // tên được thoát HTML, hiện nguyên văn
  await expect(card.locator('.friend-best')).toHaveCount(2);
  await card.locator('input[name="code"]').fill('wxyz-6789');
  await card.locator('button[type="submit"]').click();
  await expect(card.locator('.friend-row')).toHaveCount(2);
  await expect(card).toContainText('Đã kết bạn với Minh');
  expect(calls.find((c) => c.name === 'add_friend_by_code').body).toEqual({ p_code: 'WXYZ6789' });
  // Mã sai định dạng: báo lỗi ngay, không gọi server
  const before = calls.length;
  await card.locator('input[name="code"]').fill('ab');
  await card.locator('button[type="submit"]').click();
  await expect(card).toContainText('Mã bạn bè gồm 8 ký tự');
  expect(calls.length).toBe(before);
  expect(errors).toEqual([]);
});
