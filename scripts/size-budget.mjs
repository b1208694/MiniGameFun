// U.1.6: Ngân sách dung lượng. Chạy sau `npm run build` (đọc dist/). Vượt ngân sách trong size-budget.json → thoát mã 1.
// Dùng:  npm run size   ·   node scripts/size-budget.mjs --json   (in số đo dạng JSON)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const budget = JSON.parse(fs.readFileSync(path.join(ROOT, 'size-budget.json'), 'utf8'));

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error('[size] Chưa có dist/. Chạy `npm run build` trước.');
  process.exit(2);
}

const gz = (buf) => zlib.gzipSync(buf, { level: 9 }).length;
const kb = (n) => (n / 1024).toFixed(1) + 'KB';
const stripUrl = (u) => u.split(/[?#]/)[0];
const read = (rel) => fs.readFileSync(path.join(DIST, rel));

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

const results = [];
function check(name, actual, limit) {
  results.push({ name, actual, limit, ok: actual <= limit });
}

// 1) Portal tải lần đầu: mọi <script src> và <link rel=stylesheet> cục bộ trong index.html (gzip)
const html = read('index.html').toString('utf8');
let jsGz = 0, cssGz = 0;
for (const m of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
  const u = stripUrl(m[1]);
  if (/^(?:[a-z]+:|\/\/)/i.test(u) || !fs.existsSync(path.join(DIST, u))) continue;
  jsGz += gz(read(u));
}
for (const m of html.matchAll(/<link\b[^>]*\brel=["']stylesheet["'][^>]*>/gi)) {
  const href = (m[0].match(/\bhref=["']([^"']+)["']/i) || [])[1];
  const u = href && stripUrl(href);
  if (!u || /^(?:[a-z]+:|\/\/)/i.test(u) || !fs.existsSync(path.join(DIST, u))) continue;
  cssGz += gz(read(u));
}
check('Portal JS lần đầu (gzip)', jsGz, budget.portalJsGzip);
check('Portal CSS lần đầu (gzip)', cssGz, budget.portalCssGzip);
check('Portal JS+CSS lần đầu (gzip)', jsGz + cssGz, budget.portalFirstLoadGzip);

// 2) SW: tổng precache lõi + từng gói game (đọc từ dist/sw.js sau khi build chèn danh sách)
const swSrc = read('sw.js').toString('utf8');
const pick = (name) => {
  const line = swSrc.split(/\r?\n/).find((l) => l.startsWith('const ' + name + ' = '));
  if (!line) return null;
  return vm.runInNewContext('(' + line.slice(('const ' + name + ' = ').length).trim().replace(/;$/, '') + ')');
};
const precache = pick('PRECACHE');
const gameLists = pick('GAMES');
const sizeOfUrls = (urls) => urls.reduce((n, u) => {
  const rel = stripUrl(u).replace(/^\.\//, '');
  const p = path.join(DIST, rel);
  return n + (rel && fs.existsSync(p) && fs.statSync(p).isFile() ? fs.statSync(p).size : 0);
}, 0);
if (!precache || !gameLists) {
  console.error('[size] Không đọc được PRECACHE/GAMES từ dist/sw.js (đổi tên biến? sửa scripts/size-budget.mjs).');
  process.exit(2);
}
check('SW precache lõi (byte thô)', sizeOfUrls(precache), budget.swCorePrecache);
for (const [id, g] of Object.entries(gameLists)) {
  check(`Gói game ${id} (byte thô)`, sizeOfUrls(g.files || g), budget.gameBundles[id] ?? budget.gameBundleDefault);
}

// 3) Ảnh lớn nhất (png/jpg/webp/avif/gif/svg) trong dist/
const imgs = walk(DIST).filter((f) => /\.(png|jpe?g|webp|avif|gif|svg)$/i.test(f))
  .map((f) => ({ f: path.relative(DIST, f).split(path.sep).join('/'), n: fs.statSync(f).size }))
  .sort((a, b) => b.n - a.n);
if (imgs[0]) check(`Ảnh lớn nhất: ${imgs[0].f}`, imgs[0].n, budget.largestImage);

if (process.argv.includes('--json')) console.log(JSON.stringify(results, null, 2));
let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'OK  ' : 'VƯỢT'} ${r.name}: ${kb(r.actual)} / ${kb(r.limit)}`);
}
if (failed) {
  console.error(`[size] ${failed} mục vượt ngân sách (size-budget.json).`);
  process.exit(1);
}
console.log('[size] Tất cả trong ngân sách.');
