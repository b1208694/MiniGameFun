// U.2.2: Tối ưu ảnh trong build. Với mỗi <img src="x.jpg|png"> trong HTML của dist/:
//  - sinh x.avif + x.webp cạnh file gốc (sharp), chỉ khi nhỏ hơn bản gốc;
//  - bọc <img> trong <picture><source type=avif><source type=webp><img></picture>;
//  - thêm width/height thật (chống CLS) nếu thiếu; loading="lazy" + decoding="async" cho ảnh thường;
//    ảnh hero (đã có fetchpriority="high" hoặc thuộc tính data-hero) được nạp ưu tiên, không lazy.
// Ảnh gốc luôn còn trong dist/ làm dự phòng. build.mjs quét <source srcset> nên SW precache đủ các định dạng.
// Ảnh chỉ dùng từ JS/CSS (không phải <img> trong HTML) không bị đụng tới.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
});
const attr = (tag, name) => (tag.match(new RegExp('\\s' + name + '=["\']([^"\']*)["\']', 'i')) || [])[1];

export async function optimizeImages(distDir) {
  const htmls = walk(distDir).filter((f) => f.endsWith('.html'));
  const made = new Map(); // abs file ảnh -> {w,h,avif,webp}
  let rewritten = 0, saved = 0;

  async function variants(abs) {
    if (made.has(abs)) return made.get(abs);
    const info = { w: 0, h: 0, avif: false, webp: false };
    made.set(abs, info);
    if (!fs.existsSync(abs)) return info;
    const img = sharp(abs);
    const meta = await img.metadata();
    info.w = meta.width || 0; info.h = meta.height || 0;
    const orig = fs.statSync(abs).size;
    const base = abs.replace(/\.(png|jpe?g)$/i, '');
    for (const [fmt, opts] of [['avif', { quality: 55, effort: 4 }], ['webp', { quality: 78 }]]) {
      const buf = await sharp(abs)[fmt](opts).toBuffer();
      if (buf.length < orig * 0.9) { fs.writeFileSync(`${base}.${fmt}`, buf); info[fmt] = true; saved += orig - buf.length; }
    }
    return info;
  }

  for (const file of htmls) {
    const html = fs.readFileSync(file, 'utf8');
    // Bỏ qua <img> đã nằm trong <picture>
    const pictures = [...html.matchAll(/<picture\b[\s\S]*?<\/picture>/gi)].map((m) => [m.index, m.index + m[0].length]);
    const inPicture = (i) => pictures.some(([a, b]) => i >= a && i < b);
    let out = '', cursor = 0, changed = false;
    for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
      const tag = m[0];
      const src = attr(tag, 'src');
      if (!src || inPicture(m.index) || /^(?:[a-z]+:|\/\/|data:)/i.test(src) || !/\.(png|jpe?g)$/i.test(src.split(/[?#]/)[0])) continue;
      const clean = src.split(/[?#]/)[0];
      const abs = clean.startsWith('/') ? path.join(distDir, clean) : path.resolve(path.dirname(file), clean);
      const v = await variants(abs);
      let t = tag;
      const add = (s) => { t = t.replace(/\s*\/?>$/, ` ${s}>`); };
      if (v.w && !attr(t, 'width')) add(`width="${v.w}"`);
      if (v.h && !attr(t, 'height')) add(`height="${v.h}"`);
      const hero = /\bfetchpriority=["']high["']/i.test(t) || /\bdata-hero\b/i.test(t);
      if (hero) { if (!/\bfetchpriority=/i.test(t)) add('fetchpriority="high"'); }
      else if (!/\bloading=/i.test(t)) add('loading="lazy"');
      if (!/\bdecoding=/i.test(t)) add('decoding="async"');
      const stem = clean.replace(/\.(png|jpe?g)$/i, '');
      const sources = [v.avif && `<source type="image/avif" srcset="${stem}.avif">`, v.webp && `<source type="image/webp" srcset="${stem}.webp">`].filter(Boolean).join('');
      out += html.slice(cursor, m.index) + (sources ? `<picture>${sources}${t}</picture>` : t);
      cursor = m.index + tag.length;
      changed = true; rewritten++;
    }
    if (changed) fs.writeFileSync(file, out + html.slice(cursor));
  }
  console.log(`[images] ${rewritten} thẻ <img> xử lý, ${made.size} ảnh, bớt ~${(saved / 1024).toFixed(0)}KB (AVIF/WebP tạo thêm cạnh ảnh gốc)`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename || '')) {
  await optimizeImages(path.resolve(process.argv[2] || 'dist'));
}
