// Sinh ảnh chia sẻ 1200x630 cho từng game (U.6.1) vào public/assets/og/<id>.png.
// Chạy tay khi đổi danh mục game: node scripts/gen-og.mjs  (cần Chrome cài sẵn, dùng Playwright như E2E).
// Ảnh được commit vào repo nên build không phụ thuộc bước này.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(ROOT, 'src/js/games-data.js'), 'utf8');
const { PORTAL_GAMES } = new Function(src + '; return { PORTAL_GAMES };')();
const OUT = path.join(ROOT, 'public/assets/og');
fs.mkdirSync(OUT, { recursive: true });
const fontsUrl = pathToFileURL(path.join(ROOT, 'public/assets/fonts/fonts.css')).href;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || 'chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const g of PORTAL_GAMES) {
  const icon = pathToFileURL(path.join(ROOT, `public/assets/gameicons/${g.id}.svg`)).href;
  const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${fontsUrl}"><style>
    *{box-sizing:border-box}body{margin:0;width:1200px;height:630px;display:flex;align-items:center;gap:56px;padding:0 80px;
    background:${g.gradient};font-family:'Baloo 2','Nunito',sans-serif;color:#fff;position:relative;overflow:hidden}
    .ic{width:300px;height:300px;flex:none;filter:drop-shadow(0 14px 0 rgba(42,27,93,.35))}
    .t{flex:1;min-width:0}.k{font:800 30px 'Nunito';letter-spacing:.12em;opacity:.92;text-transform:uppercase}
    h1{margin:10px 0 18px;font-size:64px;line-height:1.05;font-weight:800;text-shadow:0 5px 0 rgba(42,27,93,.4)}
    .b{display:inline-block;padding:10px 26px;border-radius:999px;background:#fff;color:#2A1B5D;font:800 30px 'Nunito'}
    .s{position:absolute;right:48px;bottom:30px;font:800 26px 'Nunito';opacity:.9}
  </style><img class="ic" src="${icon}"><div class="t"><div class="k">${esc(g.categoryName)}</div><h1>${esc(g.title)}</h1><span class="b">Chơi miễn phí</span></div><div class="s">MiniGame Hub</div>`;
  const tmp = path.join(OUT, '_tmp.html'); // file:// → file:// mới nạp được font và biểu tượng cục bộ
  fs.writeFileSync(tmp, html);
  await page.goto(pathToFileURL(tmp).href);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, `${g.id}.png`) });
  console.log('og', g.id);
}
await browser.close();
fs.rmSync(path.join(OUT, '_tmp.html'), { force: true });
