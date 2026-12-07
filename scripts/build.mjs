import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { optimize } from './optimize.mjs';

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

// Gộp CSS theo trang, nén JS/CSS, gắn ?v=hash (bỏ qua với --no-optimize để gỡ lỗi)
if (!process.argv.includes('--no-optimize')) await optimize(DIST_DIR);

// ── Service Worker: sinh danh sách precache + phiên bản theo nội dung ──
const files = listFiles(DIST_DIR)
  .filter((f) => f !== 'sw.js' && !f.endsWith('.map'))
  .sort();

const hash = crypto.createHash('sha1');
for (const f of files) {
  hash.update(f);
  hash.update(fs.readFileSync(path.join(DIST_DIR, f)));
}
const version = hash.digest('hex').slice(0, 10);

const precache = ['./', ...files.map((f) => './' + f)];

const swPath = path.join(DIST_DIR, 'sw.js');
let sw = fs.readFileSync(swPath, 'utf8');
const before = sw;
sw = sw.replace('const VERSION = "dev";', `const VERSION = "${version}";`);
sw = sw.replace('[] /*PRECACHE_LIST*/', JSON.stringify(precache));
if (sw === before || !sw.includes(version) || sw.includes('/*PRECACHE_LIST*/')) {
  throw new Error('Không chèn được VERSION/PRECACHE vào sw.js');
}
fs.writeFileSync(swPath, sw);

console.log(`[MiniGame Hub] Built clean web bundle into dist/ (SW v${version}, precache ${precache.length} mục)`);
