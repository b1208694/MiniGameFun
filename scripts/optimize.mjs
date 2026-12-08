// Bước tối ưu cho dist/ (U.1.1 — làm bằng esbuild thay vì chuyển hẳn sang Vite, xem PLAN Mục 10):
//  1. Gộp các thẻ <link rel="stylesheet"> liền nhau của mỗi trang HTML thành một file
//     bundles/<trang>.<hash>.css (giữ thứ tự cascade, nhúng @import, viết lại url() tương đối).
//     → giảm số file CSS chặn hiển thị (Portal: 8 → 1).
//  2. Nén mọi file .js/.css còn lại tại chỗ (bỏ qua vendor/ và *.min.js).
//     JS KHÔNG gộp: các file là script cổ điển dùng biến toàn cục, có file "use strict",
//     gộp sẽ đổi ngữ nghĩa và một lỗi ở file này làm chết cả các file sau.
//  3. Gắn ?v=<hash nội dung> vào src/href cục bộ trong HTML để trình duyệt không dùng bản cũ.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as esbuild from 'esbuild';

const sha = (buf, n = 10) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, n);
const toPosix = (p) => p.split(path.sep).join('/');
const isLocal = (u) => u && !/^(?:[a-z]+:|\/\/|#|\/)/i.test(u);

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}

/** Đọc một file CSS, nhúng @import cục bộ (đệ quy) và viết lại url() tương đối theo thư mục đích. */
function inlineCss(absFile, targetDir, seen = new Set()) {
  if (seen.has(absFile)) return '';
  seen.add(absFile);
  const dir = path.dirname(absFile);
  let css = fs.readFileSync(absFile, 'utf8');

  // Phần @import nhúng vào đã được viết lại url() theo thư mục của chính nó: giữ chỗ để không bị viết lại lần hai
  const inlined = [];
  css = css.replace(/@import\s+(?:url\(\s*)?(['"]?)([^'")\s;]+)\1\s*\)?\s*([^;]*);/g, (all, _q, href, media) => {
    if (!isLocal(href)) return all;
    const inner = inlineCss(path.resolve(dir, href), targetDir, seen);
    inlined.push(media.trim() ? `@media ${media.trim()}{\n${inner}\n}` : inner);
    return `\u0000IMPORT${inlined.length - 1}\u0000`;
  });

  css = css.replace(/url\(\s*(['"]?)([^'")]*)\1\s*\)/g, (all, q, u) => {
    if (!isLocal(u.trim())) return all;
    const [p, suffix = ''] = u.trim().split(/(?=[?#])/);
    const rebased = toPosix(path.relative(targetDir, path.resolve(dir, p))) + suffix;
    return `url(${q}${rebased}${q})`;
  });
  css = css.replace(/\u0000IMPORT(\d+)\u0000/g, (_, i) => inlined[Number(i)]);
  return `/* ${toPosix(path.basename(absFile))} */\n${css}\n`;
}

function pageName(distDir, htmlFile) {
  const rel = toPosix(path.relative(distDir, htmlFile)).replace(/\/?index\.html$/, '').replace(/\.html$/, '');
  return rel === '' ? 'portal' : rel.split('/').pop();
}

/** Gộp các <link rel="stylesheet" href="..."> liền nhau (chỉ cách nhau bởi khoảng trắng/chú thích). */
async function bundleCssInHtml(distDir, htmlFile, bundleDir) {
  let html = fs.readFileSync(htmlFile, 'utf8');
  const linkRe = /<link\b[^>]*>/gi;
  const links = [];
  for (const m of html.matchAll(linkRe)) {
    const tag = m[0];
    if (!/\brel=["']stylesheet["']/i.test(tag)) continue;
    const href = (tag.match(/\bhref=["']([^"']+)["']/i) || [])[1];
    const attrs = tag.replace(/<link|\/?>|\brel=["'][^"']*["']|\bhref=["'][^"']*["']/gi, '').trim();
    if (!isLocal(href) || attrs) continue; // có media/id/... thì để nguyên
    links.push({ start: m.index, end: m.index + tag.length, href });
  }

  // Nhóm các link liền nhau
  const groups = [];
  for (const l of links) {
    const last = groups[groups.length - 1];
    const prev = last && last[last.length - 1];
    if (prev && /^(?:\s|<!--[\s\S]*?-->)*$/.test(html.slice(prev.end, l.start))) last.push(l);
    else groups.push([l]);
  }

  const name = pageName(distDir, htmlFile);
  let out = '';
  let cursor = 0;
  let made = 0;
  for (const g of groups) {
    if (g.length < 2) continue;
    const htmlDir = path.dirname(htmlFile);
    const css = g.map((l) => inlineCss(path.resolve(htmlDir, l.href.split(/[?#]/)[0]), bundleDir)).join('\n');
    const { code } = await esbuild.transform(css, { loader: 'css', minify: true, target: ['chrome90', 'safari14', 'firefox90'] });
    const file = path.join(bundleDir, `${name}${made ? '-' + made : ''}.${sha(code)}.css`);
    fs.writeFileSync(file, code);
    const rel = toPosix(path.relative(htmlDir, file));
    out += html.slice(cursor, g[0].start) + `<link rel="stylesheet" href="${rel}">`;
    cursor = g[g.length - 1].end;
    made++;
  }
  if (!made) return 0;
  html = out + html.slice(cursor);
  fs.writeFileSync(htmlFile, html);
  return made;
}

async function minifyFile(file) {
  const src = fs.readFileSync(file, 'utf8');
  const loader = file.endsWith('.css') ? 'css' : 'js';
  try {
    // Không đặt format: esbuild giữ nguyên tên biến toàn cục cấp cao nhất của script cổ điển.
    // KHÔNG dùng keepNames: nó chèn biến trợ giúp cấp cao nhất (vd. H) trùng nhau giữa các file → "already been declared".
    const { code } = await esbuild.transform(src, {
      // JS: không hạ cú pháp (giữ nguyên như mã nguồn), chỉ nén. CSS: thêm tiền tố cho trình duyệt cũ.
      loader, minify: true, legalComments: 'inline', charset: 'utf8',
      ...(loader === 'css' ? { target: ['chrome90', 'safari14', 'firefox90'] } : {}),
    });
    if (code.length < src.length) fs.writeFileSync(file, code);
    return src.length - Math.min(code.length, src.length);
  } catch (err) {
    throw new Error(`Nén thất bại: ${file}\n${err.message}`);
  }
}

function versionRefs(htmlFile) {
  const dir = path.dirname(htmlFile);
  let html = fs.readFileSync(htmlFile, 'utf8');
  html = html.replace(/(<(?:script|link)\b[^>]*\b(?:src|href)=["'])([^"'?#]+\.(?:js|css))(["'])/gi, (all, pre, u, post) => {
    if (!isLocal(u)) return all;
    const f = path.resolve(dir, u);
    if (!fs.existsSync(f) || /\.[0-9a-f]{10}\.css$/.test(u)) return all;
    return `${pre}${u}?v=${sha(fs.readFileSync(f), 8)}${post}`;
  });
  fs.writeFileSync(htmlFile, html);
}

export async function optimize(distDir) {
  const t0 = Date.now();
  const bundleDir = path.join(distDir, 'bundles');
  fs.mkdirSync(bundleDir, { recursive: true });
  const htmls = walk(distDir).filter((f) => f.endsWith('.html'));

  let bundles = 0;
  for (const h of htmls) bundles += await bundleCssInHtml(distDir, h, bundleDir);

  const skip = (f) => {
    const rel = toPosix(path.relative(distDir, f));
    return rel === 'sw.js' || rel.startsWith('vendor/') || rel.startsWith('bundles/') || rel.endsWith('.min.js');
  };
  const targets = walk(distDir).filter((f) => /\.(?:js|css)$/.test(f) && !skip(f));
  let saved = 0;
  for (const f of targets) saved += await minifyFile(f);

  for (const h of htmls) versionRefs(h);
  console.log(`[optimize] ${bundles} gói CSS, nén ${targets.length} file JS/CSS (bớt ${(saved / 1024).toFixed(0)}KB), ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
