// U.4.6: giao diện Việt/Anh cho vỏ Portal và vỏ game dùng chung (nội dung học và chữ riêng từng game không dịch).
import fs from 'node:fs';
import { test, expect } from './helpers.mjs';

const VI_MARKS = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const lang = (page) => page.evaluate(() => localStorage.getItem('mg_lang'));
const htmlLang = (page) => page.locator('html').getAttribute('lang');

test.describe('Đa ngôn ngữ Việt/Anh', () => {
  test('mặc định là tiếng Việt, không tự đổi theo ngôn ngữ trình duyệt', async ({ page }) => {
    await page.goto('/');
    expect(await htmlLang(page)).toBe('vi');
    await expect(page.locator('#desktop-nav-tabs [data-nav-tab="lobby"]')).toHaveText('🎮 Sảnh Game');
    await expect(page.locator('.game-portal-card[data-game-id="ghepthe"] .card-title')).toHaveText('Siêu Thử Thách Ghép Thẻ');
    expect(await lang(page)).toBeNull();
  });

  test('chuyển EN ở sảnh: header, điều hướng, thẻ game đều tiếng Anh; giữ sau khi tải lại; về VI khôi phục', async ({ page }) => {
    await page.goto('/');
    await page.locator('#lang-select').selectOption('en');
    expect(await htmlLang(page)).toBe('en');
    expect(await lang(page)).toBe('en');

    await expect(page.locator('#desktop-nav-tabs [data-nav-tab="lobby"]')).toHaveText('🎮 Game Lobby');
    await expect(page.locator('#desktop-nav-tabs [data-nav-tab="leaderboard"]')).toHaveText('🏆 Leaderboard');
    await expect(page.locator('#bottom-dock [data-nav-tab="lobby"] span').last()).toHaveText('Lobby');
    await expect(page.locator('#search-game-input')).toHaveAttribute('placeholder', /Search games/);
    await expect(page.locator('#category-pills .category-pill').first()).toContainText('All Games');
    await expect(page.locator('.hero-title')).toHaveText('English Learning 1v1 Arena for Everyone');
    const card = page.locator('.game-portal-card[data-game-id="ghepthe"]');
    await expect(card.locator('.card-title')).toHaveText('Super Challenge Tile Match');
    await expect(card.locator('.btn-play-game')).toContainText('Play Now');
    await expect(card.locator('.card-category-label')).toHaveText('Puzzle & Brain');
    await expect(page.locator('.footer-links a').first()).toHaveText('Home');
    await expect(page.locator('#daily-card .daily-title')).toHaveText("📅 Today's challenge");
    await expect(page).toHaveTitle(/Your Online Game Portal/);

    // Không còn dấu tiếng Việt ở vỏ (header, điều hướng, chân trang, tiêu đề mục)
    for (const sel of ['.portal-header', '#desktop-nav-tabs', '#bottom-dock', '.portal-footer', '.section-title', '#daily-card', '#category-pills']) {
      const text = (await page.locator(sel).first().innerText()).replace('Khách E2E', ''); // tên người chơi do người dùng đặt, không dịch
      expect(text, `${sel} còn chữ Việt: ${text}`).not.toMatch(VI_MARKS);
    }

    // Các tab khác
    await page.evaluate(() => document.querySelector('[data-nav-tab="leaderboard"]').click());
    await expect(page.locator('#screen-leaderboard .section-title')).toHaveText('🏆 Leaderboard Podium');
    await page.evaluate(() => document.querySelector('[data-nav-tab="profile"]').click());
    await expect(page.locator('#profile-view')).toContainText('Guest mode');
    await expect(page.locator('#profile-view [data-lang-set="en"]')).toHaveAttribute('aria-pressed', 'true');

    // Tải lại vẫn EN
    await page.reload();
    expect(await htmlLang(page)).toBe('en');
    await expect(page.locator('.game-portal-card[data-game-id="ghepthe"] .card-title')).toHaveText('Super Challenge Tile Match');
    await expect(page.locator('#lang-select')).toHaveValue('en');

    // Về tiếng Việt
    await page.locator('#lang-select').selectOption('vi');
    expect(await htmlLang(page)).toBe('vi');
    await expect(page.locator('#desktop-nav-tabs [data-nav-tab="lobby"]')).toHaveText('🎮 Sảnh Game');
    await expect(page.locator('.game-portal-card[data-game-id="ghepthe"] .card-title')).toHaveText('Siêu Thử Thách Ghép Thẻ');
    await expect(page.locator('.game-portal-card[data-game-id="ghepthe"] .btn-play-game')).toContainText('Chơi Ngay');
    await expect(page).toHaveTitle(/Cổng Game Trực Tuyến/);
  });

  test('nút ngôn ngữ ở tab Hồ sơ đổi ngôn ngữ và giữ tiêu điểm bàn phím', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => document.querySelector('[data-nav-tab="profile"]').click());
    const en = page.locator('#profile-view [data-lang-set="en"]');
    await en.click();
    expect(await lang(page)).toBe('en');
    await expect(page.locator('#profile-view [data-lang-set="en"]')).toBeFocused();
    await expect(page.locator('#screen-profile .section-title')).toHaveText('👤 Profile & 3D Settings');
    await page.locator('#profile-view [data-lang-set="vi"]').click();
    await expect(page.locator('#screen-profile .section-title')).toHaveText('👤 Hồ Sơ & Cài Đặt 3D');
  });

  test('trong game: màn kết quả và hộp "Cách chơi" theo ngôn ngữ, đổi ngôn ngữ thì game đổi theo', async ({ page, errors }) => {
    await page.addInitScript(() => localStorage.setItem('mg_lang', 'en'));
    await page.goto('/#caro1v1');
    const isCaro = (fr) => /\/games\/caro1v1\//.test(fr.url());
    await expect.poll(() => page.frames().some(isCaro), { timeout: 15_000 }).toBe(true);
    const frame = page.frames().find(isCaro);
    await frame.waitForFunction(() => window.ResultScreen && window.HowToPlay && document.querySelector('.howto-btn'));
    expect(await frame.evaluate(() => document.documentElement.lang)).toBe('en');

    // Hộp "Cách chơi": nút + tiêu đề + nút đóng
    const f = page.frameLocator('#game-frame');
    await expect(f.locator('.howto-btn')).toHaveText('❓ How to play');
    await f.locator('.howto-btn').dispatchEvent('click'); // nút nổi của Portal có thể che nút trên điện thoại
    await expect(f.locator('#howto-title')).toHaveText('How to play');
    await expect(f.locator('.howto-close')).toHaveAttribute('aria-label', 'Close');
    await f.locator('.howto-close').dispatchEvent('click');

    // Màn kết quả dùng chung
    await frame.evaluate(() => window.ResultScreen.show({ score: 12, best: 5, isWin: true, onReplay() {}, onLobby() {} }));
    await expect(f.locator('.rs-kicker')).toHaveText('ROUND RESULT');
    await expect(f.locator('.rs-title')).toHaveText('You won!');
    await expect(f.locator('.rs-score-label')).toHaveText('points');
    await expect(f.locator('.rs-replay')).toHaveText('Play again');
    await expect(f.locator('.rs-lobby')).toHaveText('Back to lobby');
    await expect(f.locator('.rs-share')).toHaveText('Share');
    await expect(f.locator('.rs-record')).toHaveText('New record! +7 over your old record');
    await frame.evaluate(() => window.ResultScreen.hide());

    // Chuỗi game truyền vào trùng từ điển Việt cũng được dịch; chữ riêng của game giữ nguyên
    await frame.evaluate(() => window.ResultScreen.show({ score: 3, best: 9, title: 'Ván chơi kết thúc', scoreLabel: 'điểm', replayLabel: 'Chơi lại', lobbyLabel: 'Tên riêng của game', onReplay() {} }));
    await expect(f.locator('.rs-title')).toHaveText('Round over');
    await expect(f.locator('.rs-record')).toHaveText('6 points to your record');
    await expect(f.locator('.rs-replay')).toHaveText('Play again');
    await expect(f.locator('.rs-lobby')).toHaveText('Tên riêng của game');
    await frame.evaluate(() => window.ResultScreen.hide());

    // Portal đổi lại tiếng Việt → iframe nhận sự kiện storage và đổi theo
    await page.evaluate(() => window.MiniI18n.setLang('vi'));
    await expect(f.locator('.howto-btn')).toHaveText('❓ Cách chơi');
    expect(await frame.evaluate(() => document.documentElement.lang)).toBe('vi');
    await frame.evaluate(() => window.ResultScreen.show({ score: 12, best: 5, isWin: true, onReplay() {}, onLobby() {} }));
    await expect(f.locator('.rs-kicker')).toHaveText('KẾT QUẢ VÁN CHƠI');
    await expect(f.locator('.rs-title')).toHaveText('Bạn đã thắng!');
    await expect(f.locator('.rs-record')).toHaveText('Kỷ lục mới! +7 so với kỷ lục cũ');
    expect(errors).toEqual([]);
  });

  test('từ điển: mọi khóa Việt đều có bản Anh và ngược lại, không rỗng, đủ biến {x}', async () => {
    const load = (files) => {
      const dict = { vi: {}, en: {} };
      const MiniI18n = { register: (l, d) => Object.assign(dict[l], d) };
      for (const f of files) new Function('MiniI18n', fs.readFileSync(`src/i18n/${f}.js`, 'utf8'))(MiniI18n);
      return dict;
    };
    for (const files of [['vi', 'en'], ['portal-vi', 'portal-en']]) {
      const { vi, en } = load(files);
      expect(Object.keys(vi).length).toBeGreaterThan(10);
      expect(Object.keys(en).sort()).toEqual(Object.keys(vi).sort());
      const vars = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
      for (const k of Object.keys(vi)) {
        expect(String(en[k]).trim(), `en.${k} rỗng`).not.toBe('');
        expect(vars(en[k]), `biến {x} của ${k} khác nhau`).toBe(vars(vi[k]));
      }
    }
  });
});
