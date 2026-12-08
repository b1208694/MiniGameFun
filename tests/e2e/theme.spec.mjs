// U.4.2 / U.4.3 / U.4.5: giao dien Tu ong/Sang/Toi (ca trong iframe game), co chu, ban phim + vong tieu iem, rung phan hoi.
import { test, expect } from './helpers.mjs';

const theme = (page) => page.evaluate(() => document.documentElement.getAttribute('data-theme'));

test.describe('Giao dien Tu ong / Sang / Toi', () => {
  test('header theme control persists the selected preference', async ({ page }) => {
    await page.goto('/');
    const select = page.locator('#theme-select');
    await select.selectOption('dark');
    expect(await theme(page)).toBe('dark');
    expect(await page.evaluate(() => localStorage.getItem('mg_theme'))).toBe('dark');
    await select.selectOption('auto');
    expect(await page.evaluate(() => localStorage.getItem('mg_theme'))).toBe('auto');
  });

  test.describe('he thong toi', () => {
    test.use({ colorScheme: 'dark' });
    test('Tu ong theo he thong; chon Sang thi ghi nho sau khi tai lai', async ({ page }) => {
      await page.goto('/');
      expect(await theme(page)).toBe('dark');
      await page.evaluate(() => window.MGTheme.set('light'));
      expect(await theme(page)).toBe('light');
      expect(await page.evaluate(() => localStorage.getItem('mg_theme'))).toBe('light');
      await page.reload();
      expect(await theme(page)).toBe('light');
      await page.evaluate(() => window.MGTheme.set('auto'));
      expect(await theme(page)).toBe('dark');
    });
  });

  test('Profile theme and font controls preserve keyboard focus', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.querySelector('[data-nav-tab="profile"]').click());
    const dark = page.locator('#profile-view [data-theme-pref="dark"]');
    await dark.click();
    expect(await theme(page)).toBe('dark');
    await expect(page.locator('#profile-view [data-theme-pref="dark"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#profile-view [data-theme-pref="dark"]')).toBeFocused();
    await page.locator('[data-font-scale-set="130"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-font-scale', '130');
    const px = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
    expect(px).toBeCloseTo(16 * 1.3, 0);
    await page.locator('[data-font-scale-set="100"]').click();
    await expect(page.locator('html')).not.toHaveAttribute('data-font-scale', /.+/);
  });

  test('Game iframe follows Portal theme changes', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mg_theme', 'dark'));
    await page.goto('/#caro1v1');
    const frame = page.frameLocator('#game-frame');
    await expect(frame.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.evaluate(() => window.MGTheme.set('light'));
    await expect(frame.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test.describe('Ban phim', () => {
  test('Tab navigation keeps a visible focus ring', async ({ page }) => {
    await page.goto('/');
    await page.locator('#games-grid .game-portal-card').first().waitFor();
    const seen = new Set();
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Tab');
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const visible = (parseFloat(cs.outlineWidth) > 0 && cs.outlineStyle !== 'none') || cs.boxShadow !== 'none';
        return { id: el.id || el.className || el.tagName, visible };
      });
      if (!info) continue;
      seen.add(info.id);
      expect(info.visible, 'Focus ring not visible on ' + info.id).toBe(true);
    }
    expect(seen.size).toBeGreaterThanOrEqual(12);
  });

  test('Enter tren nut "Choi Ngay" mo game', async ({ page }) => {
    await page.goto('/');
    const btn = page.locator('#games-grid .btn-play-game').first();
    await btn.waitFor();
    await btn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#game-frame')).toBeVisible();
  });
});

test.describe('Rung phan hoi (Haptics)', () => {
  const stub = () => {
    window.__vib = [];
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: (p) => { window.__vib.push(p); return true; } });
  };

  test('Sfx events invoke haptics unless disabled', async ({ page }) => {
    await page.addInitScript(stub);
    await page.goto('/games/hoctoan/index.html');
    await page.waitForLoadState('load');
    // Mac inh (chuyen ong ay u tru khi may bat giam chuyen ong)
    const full = await page.evaluate(() => window.Motion.level() === 'full');
    test.skip(!full, 'Motion khong o muc ay u trong moi truong nay');
    await page.evaluate(() => { window.Sfx.play('success'); });
    await page.evaluate(() => new Promise((r) => setTimeout(r, 90)));
    await page.evaluate(() => { window.Sfx.play('error'); });
    await page.evaluate(() => new Promise((r) => setTimeout(r, 90)));
    await page.evaluate(() => { window.Sfx.play('win'); });
    const calls = await page.evaluate(() => window.__vib);
    expect(calls.length).toBe(3);
    expect(Array.isArray(calls[1])).toBe(true); // sai: mau rung oi
    // Tat rung
    await page.evaluate(() => { window.__vib.length = 0; window.Sfx.setHapticsEnabled(false); });
    await page.evaluate(() => new Promise((r) => setTimeout(r, 90)));
    await page.evaluate(() => { window.Sfx.play('error'); });
    expect(await page.evaluate(() => window.__vib.length)).toBe(0);
  });

  test('khong rung khi nguoi dung bat giam chuyen ong', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(stub);
    await page.goto('/games/hoctoan/index.html');
    await page.waitForLoadState('load');
    await page.evaluate(() => { window.Sfx.play('error'); window.Haptics.win(); });
    expect(await page.evaluate(() => window.__vib.length)).toBe(0);
  });

  test('app Android (Capacitor) dung plugin Haptics thay vi navigator.vibrate', async ({ page }) => {
    await page.addInitScript(() => {
      window.__cap = [];
      window.Capacitor = { Plugins: { Haptics: { notification: (o) => window.__cap.push(['notification', o.type]), impact: (o) => window.__cap.push(['impact', o.style]), vibrate: () => {} } } };
    });
    await page.goto('/games/hoctoan/index.html');
    await page.waitForLoadState('load');
    const full = await page.evaluate(() => window.Motion.level() === 'full');
    test.skip(!full, 'Motion khong o muc ay u trong moi truong nay');
    await page.evaluate(() => { window.Haptics.correct(); });
    await page.evaluate(() => new Promise((r) => setTimeout(r, 90)));
    await page.evaluate(() => { window.Haptics.wrong(); });
    expect(await page.evaluate(() => window.__cap)).toEqual([['notification', 'SUCCESS'], ['notification', 'ERROR']]);
  });
});
