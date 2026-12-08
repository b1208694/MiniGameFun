// U.1.4 (visual regression): ảnh chụp so sánh cho sảnh và màn kết quả game, trên desktop + phone.
// OPT-IN: chỉ chạy khi VISUAL=1 (npm run test:visual). Lý do: Windows và Linux render chữ/bóng khác nhau nên ảnh
// chuẩn (baseline) commit trong tests/e2e/visual.spec.mjs-snapshots/ là bản Windows; CI Linux không chạy.
// Cập nhật ảnh chuẩn sau khi cố ý đổi giao diện:  npm run test:visual -- --update-snapshots
import { test, expect } from './helpers.mjs';

test.describe('visual', () => {
  test.skip(!process.env.VISUAL, 'Bật bằng VISUAL=1 (npm run test:visual)');
  test.beforeEach(({ browserName }, testInfo) => {
    test.skip(!['desktop', 'phone'].includes(testInfo.project.name), 'visual chỉ chạy trên desktop + phone');
  });

  const common = { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.02 };

  test('sảnh Portal', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(page.locator('.game-portal-card')).toHaveCount(7);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    await expect(page).toHaveScreenshot('lobby.png', {
      ...common,
      // Nội dung đổi theo ngày/ngẫu nhiên: thử thách ngày, sân khấu 3D, banner sự kiện
      mask: [page.locator('#daily-card, #hero-3d-canvas, .hero-visual-3d')],
    });
  });

  test('màn kết quả ván chơi (chemtraicay, dữ liệu cố định)', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/games/chemtraicay/');
    await page.waitForFunction(() => typeof window.ResultScreen !== 'undefined');
    await page.evaluate(() => {
      window.ResultScreen.show({
        title: 'Hết Mạng Rồi!', isWin: false, score: 1234, scoreLabel: 'Điểm', best: 2000, animate: false,
        stats: [{ label: 'Đã chém', value: 42 }, { label: 'Combo cao nhất', value: 7 }, { label: 'Chế độ', value: 'Cổ Điển' }],
        onReplay: () => {}, onLobby: () => {},
      });
    });
    const dialog = page.locator('.rs-dialog');
    await expect(dialog).toBeVisible();
    await page.waitForTimeout(600);
    await expect(dialog).toHaveScreenshot('result-screen.png', common);
  });
});
