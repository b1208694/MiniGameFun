// Rắn: hai máy không nối thẳng được thì đi vòng qua Worker (worker/relay.js), không cần TURN.
// PeerJS giả: có mã phòng nhưng kết nối P2P không bao giờ thông (như 4G chặn).
/* global NetworkManager, GameLoop -- biến toàn cục trong trang game */
import WebSocket from 'ws';
import { test, expect } from './helpers.mjs';
import { startRelayMock } from './relay-mock.mjs';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'chỉ chạy trên desktop (hai trình duyệt + máy chủ giả)');
});

const FAKE_PEER = `window.Peer = class {
  constructor(id) { this.id = id; this.h = {}; setTimeout(() => { this.open = true; this.fire('open', id); }, 10); }
  on(ev, fn) { (this.h[ev] = this.h[ev] || []).push(fn); return this; }
  fire(ev, a) { (this.h[ev] || []).forEach((f) => f(a)); }
  connect(peer) { if (window.__noPeer) setTimeout(() => this.fire('error', { type: 'peer-unavailable' }), 50); return { peer, open: false, provider: this, on() {}, send() {}, close() {} }; }
  destroy() { this.destroyed = true; }
};`;

async function openRoom(browser, relayUrl, tab) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, (r) => r.abort());
  await ctx.route('**/vendor/peerjs*', (r) => r.fulfill({ contentType: 'application/javascript', body: FAKE_PEER }));
  await ctx.addInitScript((u) => { localStorage.setItem('mg_relay_url', u); localStorage.setItem('mg_rt_url', 'ws://127.0.0.1:9/'); }, relayUrl);
  const page = await ctx.newPage();
  await page.goto('/games/ransanmoi/');
  await page.locator('.mode-card[data-mode="online_p2p"]').click();
  await page.locator('#btn-start-game').click();
  await page.locator(`.room-tab[data-tab="${tab}"]`).click();
  return { ctx, page };
}

async function createRoom(page) {
  await page.locator('#btn-create-room').click();
  await expect(page.locator('#room-code-display')).toHaveText(/^[A-Z2-9]{8}$/);
  return (await page.locator('#room-code-display').textContent()).trim();
}
async function join(page, code) {
  await page.locator('#input-room-code').fill(code);
  await page.locator('#btn-join-room').click();
}

test('P2P bị chặn: khách vào phòng qua Worker, ván chạy và trạng thái đi hai chiều', async ({ browser }) => {
  const relay = await startRelayMock();
  const A = await openRoom(browser, relay.url, 'create');
  const B = await openRoom(browser, relay.url, 'join');
  try {
    const code = await createRoom(A.page);
    await expect.poll(() => relay.stats.host).toBeGreaterThan(0);
    relay.dropAll(); // chủ phòng rớt mạng khi đang chờ: phải tự nối lại
    await join(B.page, code);
    for (const p of [A.page, B.page]) await expect(p.locator('#screen-game')).toBeVisible({ timeout: 14_000 });
    expect(await A.page.evaluate(() => NetworkManager.conn.transport)).toBe('relay');
    await expect.poll(() => B.page.evaluate(() => NetworkManager.lastStateSeq)).toBeGreaterThan(20);
    await expect.poll(() => A.page.evaluate(() => NetworkManager.lastInputSeq), { timeout: 15_000 }).toBeGreaterThan(5);
    // Khách rời: chủ phòng được báo ngay
    await B.ctx.close();
    await expect.poll(() => A.page.evaluate(() => NetworkManager.isConnected || GameLoop.running)).toBe(false);
  } finally { await A.ctx.close(); await B.ctx.close().catch(() => {}); await relay.close(); }
});

test('Mã phòng không tồn tại: báo không tìm thấy phòng', async ({ browser }) => {
  const relay = await startRelayMock();
  const B = await openRoom(browser, relay.url, 'join');
  try {
    await B.page.evaluate(() => { window.__noPeer = true; });
    await join(B.page, 'ABCDEFGH');
    await expect(B.page.locator('#join-status-text')).toContainText('Phòng không tồn tại', { timeout: 14_000 });
  } finally { await B.ctx.close(); await relay.close(); }
});

test('RoomRelay: người lạ không chiếm được phòng, gửi quá nhanh hoặc quá lớn thì bị ngắt', async () => {
  const relay = await startRelayMock();
  const dial = (q) => {
    const ws = new WebSocket(`${relay.url}/api/relay/snake-vui-ABCDEFGH?${q}`);
    const got = [];
    ws.on('message', (m) => got.push(String(m)));
    const closed = new Promise((r) => ws.on('close', (c) => r(c)));
    return new Promise((r) => ws.on('open', () => r({ ws, got, closed })));
  };
  try {
    expect(await (await dial('role=guest&g=khach1')).closed).toBe(4004);
    const host = await dial('role=host&k=khoa-chu');
    expect(await (await dial('role=host&k=khoa-khac')).closed).toBe(4003);
    const g1 = await dial('role=guest&g=khach1');
    const g2 = await dial('role=guest&g=khach2');
    await expect.poll(() => host.got).toEqual(['+khach1', '+khach2']);
    host.ws.send('*khach1');
    host.ws.send('mkhach1|{"a":"|"}');
    await expect.poll(() => g1.got).toEqual(['ok', '{"a":"|"}']);
    expect(g2.got).toEqual([]);
    g1.ws.send('hi');
    await expect.poll(() => host.got.at(-1)).toBe('mkhach1|hi');
    host.ws.send('!khach2');
    expect(await g2.closed).toBe(4001);
    for (let i = 0; i < 200; i++) g1.ws.send('x');
    expect(await g1.closed).toBe(4008);
    const g3 = await dial('role=guest&g=khach3');
    g3.ws.send('x'.repeat(40_000));
    expect(await g3.closed).toBe(1009);
    const g4 = await dial('role=guest&g=khach4');
    host.ws.close();
    expect(await g4.closed).toBe(4000);
  } finally { await relay.close(); }
});
