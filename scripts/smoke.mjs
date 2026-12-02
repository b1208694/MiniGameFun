// Smoke test tĩnh trên dist/: mọi src/href tương đối trong HTML phải trỏ tới file có thật,
// manifest/sw tồn tại, mỗi game có index.html. Chạy sau `npm run build`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
if (!fs.existsSync(DIST)) { console.error('[smoke] chưa có dist/, chạy npm run build trước'); process.exit(1); }

const errors = [];
const need = (rel) => { if (!fs.existsSync(path.join(DIST, rel))) errors.push('thiếu ' + rel); };
['index.html', 'sw.js', 'manifest.webmanifest', '_headers'].forEach(need);
const GAMES = ['ghepthe', 'tienganh1v1', 'caro1v1', 'hoctoan', 'ransanmoi', 'noitu', 'chemtraicay'];
GAMES.forEach((g) => need(`games/${g}/index.html`));

const htmls = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) htmls.push(p);
  }
})(DIST);

let refs = 0;
for (const f of htmls) {
  const html = fs.readFileSync(f, 'utf8');
  for (const m of html.matchAll(/\b(?:src|href)=["']([^"'#?]+)(?:[?#][^"']*)?["']/g)) {
    const u = m[1];
    if (/^(https?:|data:|mailto:|tel:|javascript:|about:|\/\/)/i.test(u) || u === '') continue;
    refs++;
    const target = u.startsWith('/') ? path.join(DIST, u) : path.resolve(path.dirname(f), u);
    if (!fs.existsSync(target)) errors.push(`${path.relative(DIST, f)}: ${u} không tồn tại`);
  }
}
errors.forEach((e) => console.error('LỖI:', e));
console.log(`[smoke] ${htmls.length} HTML, ${refs} liên kết tương đối, ${errors.length} lỗi`);
process.exit(errors.length ? 1 : 0);
