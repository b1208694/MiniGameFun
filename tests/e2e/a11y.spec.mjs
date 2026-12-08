// Run axe on the Portal and each game start screen in light and dark themes.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { test, expect, GAMES } from './helpers.mjs';

const require = createRequire(import.meta.url);
const AXE_SOURCE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function runAxe(page) {
  // Serve axe from the same origin because the application CSP disallows inline scripts.
  await page.route('**/__axe.js', (route) => route.fulfill({ contentType: 'text/javascript', body: AXE_SOURCE }));
  await page.addScriptTag({ url: '/__axe.js' });
  return page.evaluate(async (tags) => {
    const res = await window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
    return res.violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => ({
        id: v.id, impact: v.impact, help: v.help,
        nodes: v.nodes.slice(0, 6).map((n) => ({ target: n.target.join(' '), summary: (n.failureSummary || '').split('\n').slice(0, 3).join(' | ') })),
      }));
  }, TAGS);
}

const fmt = (violations) => violations.map((v) => `${v.id} (${v.impact}): ${v.help}\n` +
  v.nodes.map((n) => `    ${n.target}\n      ${n.summary}`).join('\n')).join('\n');

test.describe('Axe WCAG 2.2 AA', () => {
  test.beforeEach(({ page: _page }, testInfo) => {
    test.skip(!['phone', 'desktop'].includes(testInfo.project.name), 'Axe runs on phone and desktop only');
  });

  for (const scheme of ['light', 'dark']) {
    test.describe(`Theme ${scheme}`, () => {
      test.use({ colorScheme: scheme, reducedMotion: 'reduce' });

      test(`Portal lobby (${scheme})`, async ({ page }) => {
        await page.goto('/');
        await page.locator('#games-grid .game-portal-card').first().waitFor();
        await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
        await page.waitForTimeout(600);
        const violations = await runAxe(page);
        expect(violations, fmt(violations)).toEqual([]);
      });

      for (const id of GAMES) {
        test(`Game ${id} start screen (${scheme})`, async ({ page }) => {
          await page.goto(`/games/${id}/index.html`);
          await page.waitForLoadState('load');
          await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
          await page.waitForTimeout(900);
          const violations = await runAxe(page);
          expect(violations, fmt(violations)).toEqual([]);
        });
      }
    });
  }
});
