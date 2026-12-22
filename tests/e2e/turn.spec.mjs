// TURN Cloudflare: game lấy /api/turn (Worker) trước khi tạo Peer và gộp vào iceServers; API lỗi thì vẫn tạo Peer như cũ.
/* global Peer, NetworkManager -- biến toàn cục trong trang game */
import { test, expect } from './helpers.mjs';

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'chỉ chạy trên desktop');
});

async function openAndCreate(page) {
  // Ghi lại cấu hình truyền vào new Peer(...)
  await page.addInitScript(() => {
    // Buộc đi PeerJS (TURN chỉ dùng cho P2P) và không chạm Supabase thật
    localStorage.setItem('mg_flags', JSON.stringify({ rooms_via_server: { on: false } }));
    localStorage.setItem('mg_rt_url', 'ws://127.0.0.1:9/');
    window.__peerOpts = [];
    let Real;
    Object.defineProperty(window, 'Peer', {
      configurable: true,
      get: () => (Real ? function (...a) { window.__peerOpts.push(a[a.length - 1]); return new Real(...a); } : undefined),
      set: (v) => { Real = v; },
    });
  });
  await page.goto('/games/noitu/');
  await page.locator('.mode-card[data-mode="online"]').click();
  await page.locator('#btn-start-game').click();
  await page.locator('#btn-create-room').click();
  await expect.poll(() => page.evaluate(() => window.__peerOpts.length), { timeout: 10_000 }).toBeGreaterThan(0);
  return page.evaluate(() => window.__peerOpts[0].config.iceServers);
}

test('Có TURN: iceServers gồm STUN của game + TURN từ /api/turn', async ({ page }) => {
  let hits = 0;
  await page.route('**/api/turn', (route) => { hits++; route.fulfill({ json: { iceServers: [{ urls: ['turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' }] } }); });
  const ice = await openAndCreate(page);
  expect(hits).toBe(1);
  expect(ice.some((s) => String(s.urls).includes('stun.l.google.com'))).toBe(true);
  expect(ice).toContainEqual({ urls: ['turns:turn.cloudflare.com:443?transport=tcp'], username: 'u', credential: 'c' });
});

test('/api/turn lỗi: vẫn tạo Peer chỉ với STUN', async ({ page }) => {
  await page.route('**/api/turn', (route) => route.fulfill({ status: 500, body: 'x' }));
  const ice = await openAndCreate(page);
  expect(ice.length).toBeGreaterThan(0);
  expect(ice.every((s) => !String(s.urls).startsWith('turn'))).toBe(true);
});
