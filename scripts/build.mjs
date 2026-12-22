import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { optimize } from './optimize.mjs';
import { generateSeo } from './seo.mjs';
import { optimizeImages } from './images.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'src');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');

function copyRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function listFiles(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    return e.isDirectory() ? listFiles(full, base) : [path.relative(base, full).split(path.sep).join('/')];
  });
}

fs.rmSync(DIST_DIR, { recursive: true, force: true });
fs.mkdirSync(DIST_DIR, { recursive: true });

copyRecursive(PUBLIC_DIR, DIST_DIR);
copyRecursive(SRC_DIR, DIST_DIR);

// Phiên bản app Android đóng gói trong APK, để app so với bản mới nhất (src/js/app-update.js)
const appVersion = Object.fromEntries([...fs.readFileSync(path.join(ROOT, 'android/version.properties'), 'utf8').matchAll(/^(\w+)=(.+?)\s*$/gm)].map((m) => [m[1], m[2]]));
if (!/^\d+$/.test(appVersion.VERSION_CODE || '') || !appVersion.VERSION_NAME) throw new Error('android/version.properties thiếu VERSION_CODE/VERSION_NAME');
fs.writeFileSync(path.join(DIST_DIR, 'app-version.json'), JSON.stringify({ code: Number(appVersion.VERSION_CODE), name: appVersion.VERSION_NAME }));

// Trang giới thiệu từng game + sitemap.xml + robots.txt (U.6.1), trước bước tối ưu để được gộp CSS và gắn ?v=
const seo = generateSeo(ROOT, DIST_DIR);

// Gộp CSS theo trang, nén JS/CSS, gắn ?v=hash (bỏ qua với --no-optimize để gỡ lỗi)
if (!process.argv.includes('--no-optimize')) await optimize(DIST_DIR);
// Ảnh JPG/PNG dùng bởi <img> trong HTML → AVIF/WebP + <picture> + width/height (U.2.2)
await optimizeImages(DIST_DIR);

// ── Service Worker 2 tầng (U.2.1): CORE tải lúc cài, mỗi game một bộ file tải khi cần ──
const all = listFiles(DIST_DIR).filter((f) => f !== 'sw.js' && !f.endsWith('.map')).sort();
const exists = (f) => fs.existsSync(path.join(DIST_DIR, f)) && fs.statSync(path.join(DIST_DIR, f)).isFile();
const isLocalRef = (u) => u && !/^(?:[a-z]+:|\/\/|#)/i.test(u);

/** Các file cục bộ mà một HTML/CSS trỏ tới (đệ quy qua CSS: @import, url()). */
function refsOf(rel, seen = new Set()) {
  if (seen.has(rel) || !exists(rel)) return seen;
  seen.add(rel);
  if (!/\.(html|css)$/.test(rel)) return seen;
  const text = fs.readFileSync(path.join(DIST_DIR, rel), 'utf8');
  const dir = path.posix.dirname(rel);
  const re = rel.endsWith('.html')
    ? /\b(?:src|href|srcset)=["']([^"']+)["']/g // srcset: <picture><source> của images.mjs (mỗi nguồn một URL)
    : /(?:url\(\s*['"]?([^'")]+)['"]?\s*\)|@import\s*['"]([^'"]+)['"])/g;
  for (const m of text.matchAll(re)) {
    const u = (m[1] || m[2] || '').split(/[?#]/)[0].trim();
    if (!isLocalRef(u)) continue;
    const target = u.startsWith('/') ? u.slice(1) : path.posix.normalize(path.posix.join(dir, u));
    refsOf(target, seen);
  }
  return seen;
}
const under = (prefix) => all.filter((f) => f.startsWith(prefix));

// Vỏ Portal: những gì index.html dùng + biểu tượng/emoji/linh vật + manifest. (Hero dùng CSS/SVG, không còn Three.js.)
const core = new Set([
  ...refsOf('index.html'),
  ...refsOf('privacy/index.html'), ...refsOf('terms/index.html'),
  'manifest.webmanifest',
  // Biểu tượng PWA trong manifest do trình duyệt tự tải khi cài, không cần precache
  'assets/icons/apple-touch-180.png', ...under('assets/emoji3d/'), ...under('assets/mascot/'), ...under('assets/gameicons/'),
].filter((f) => exists(f)));

const GAME_IDS = fs.readdirSync(path.join(DIST_DIR, 'games'), { withFileTypes: true })
  .filter((e) => e.isDirectory() && e.name !== 'shared' && exists(`games/${e.name}/index.html`)).map((e) => e.name);
// Tài nguyên dùng chung của các game (âm thanh, shared/ có thể nạp động)
// Mã phòng online chỉ tính cho game có khai báo trong index.html (refsOf), không gom vào mọi game
const ONLINE_ONLY = /games\/shared\/(net-room|room-lobby)\.js$/;
const sharedGame = [...under('games/shared/').filter((f) => !ONLINE_ONLY.test(f)), ...under('assets/sfx/'), ...under('assets/jingles/')];
const fileHash = (list) => {
  const h = crypto.createHash('sha1');
  for (const f of list) { h.update(f); h.update(fs.readFileSync(path.join(DIST_DIR, f))); }
  return h.digest('hex').slice(0, 10);
};
const sizeOf = (list) => list.reduce((n, f) => n + fs.statSync(path.join(DIST_DIR, f)).size, 0);

const games = {};
for (const id of GAME_IDS) {
  const list = [...new Set([
    ...refsOf(`games/${id}/index.html`), ...under(`games/${id}/`), ...under(`assets/${id}/`), ...sharedGame,
  ])].filter((f) => exists(f) && !core.has(f)).sort();
  games[id] = { hash: fileHash(list), bytes: sizeOf(list), files: list };
}

const coreList = [...core].sort();

// URL đúng như HTML gọi (có ?v=hash từ optimize.mjs) để SW tra cache khớp chính xác
const versioned = new Map();
for (const h of all.filter((f) => f.endsWith('.html'))) {
  const dir = path.posix.dirname(h);
  for (const m of fs.readFileSync(path.join(DIST_DIR, h), 'utf8').matchAll(/\b(?:src|href)=["']([^"'?#]+)\?v=([0-9a-f]+)["']/g)) {
    versioned.set(path.posix.normalize(path.posix.join(dir, m[1])), m[2]);
  }
}
const urlOf = (f) => './' + f + (versioned.has(f) ? '?v=' + versioned.get(f) : '');
// Phiên bản theo nội dung mọi file + mã nguồn sw.js (đổi logic SW cũng ra cache mới)
const version = crypto.createHash('sha1').update(fileHash(all)).update(fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'))).digest('hex').slice(0, 10);
const precache = ['./', ...coreList.map(urlOf)];
for (const id of GAME_IDS) games[id].files = games[id].files.map(urlOf);

const swPath = path.join(DIST_DIR, 'sw.js');
let sw = fs.readFileSync(swPath, 'utf8');
const before = sw;
sw = sw.replace('const VERSION = "dev";', `const VERSION = "${version}";`);
sw = sw.replace('[] /*PRECACHE_LIST*/', JSON.stringify(precache));
sw = sw.replace('{} /*GAME_LISTS*/', JSON.stringify(games));
if (sw === before || !sw.includes(version) || sw.includes('/*PRECACHE_LIST*/') || sw.includes('/*GAME_LISTS*/')) {
  throw new Error('Không chèn được VERSION/PRECACHE/GAME_LISTS vào sw.js');
}
fs.writeFileSync(swPath, sw);

console.log(`[seo] ${seo.urls.length} URL trong sitemap (${seo.site})`);
// Mọi url() cục bộ trong gói CSS phải trỏ tới file có thật (chặn lỗi viết lại đường dẫn làm hỏng font/ảnh)
const brokenUrls = [];
for (const f of all.filter((x) => /^bundles\/.*\.css$/.test(x))) {
  for (const m of fs.readFileSync(path.join(DIST_DIR, f), 'utf8').matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    const u = m[1].split(/[?#]/)[0].trim();
    if (!isLocalRef(u) || u.startsWith('data:')) continue;
    const target = u.startsWith('/') ? u.slice(1) : path.posix.normalize(path.posix.join('bundles', u));
    if (!exists(target)) brokenUrls.push(`${f} → ${u}`);
  }
}
if (brokenUrls.length) throw new Error('url() trong CSS trỏ tới file không có:\n  ' + [...new Set(brokenUrls)].slice(0, 20).join('\n  '));

const kb = (n) => (n / 1024).toFixed(0) + 'KB';
console.log(`[MiniGame Hub] Built dist/ (SW v${version}): vỏ ${precache.length} file ${kb(sizeOf(coreList))}; ` +
  GAME_IDS.map((id) => `${id} ${kb(games[id].bytes)}`).join(', '));
