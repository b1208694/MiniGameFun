// SEO tĩnh (U.6.1): sinh trang giới thiệu từng game, sitemap.xml, robots.txt vào dist/ từ src/js/games-data.js.
//  - /game/<id>/index.html (số ít "game": đường /games/<id>/ đã là chính game chạy trong iframe).
//  - Nút "Chơi ngay" trỏ về /#<id> (đường dẫn sâu của Portal, giữ nguyên hoạt động cũ).
//  - Địa chỉ gốc lấy từ APP_CONFIG.siteUrl trong src/js/config.js (một nguồn duy nhất), có thể ghi đè bằng biến SITE_URL.
//  - Không có script chạy được trong trang (chỉ JSON-LD dạng dữ liệu) nên hợp CSP script-src 'self'.
import fs from 'node:fs';
import path from 'node:path';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function readSiteUrl(root) {
  const cfg = fs.readFileSync(path.join(root, 'src/js/config.js'), 'utf8');
  const m = cfg.match(/siteUrl:\s*["']([^"']+)["']/);
  const url = (process.env.SITE_URL || (m && m[1]) || '').replace(/\/+$/, '');
  if (!/^https?:\/\//.test(url)) throw new Error('Thiếu APP_CONFIG.siteUrl trong src/js/config.js');
  return url;
}

export function readGames(root) {
  const src = fs.readFileSync(path.join(root, 'src/js/games-data.js'), 'utf8');
  return new Function(src + '; return PORTAL_GAMES;')();
}

const plain = (t) => String(t).replace(/\s+/g, ' ').trim();

function landing(g, games, site) {
  const url = `${site}/game/${g.id}/`;
  const image = `${site}/assets/og/${g.id}.png`;
  const title = `${g.title} - Chơi miễn phí | MiniGame Hub`;
  const desc = plain(g.desc);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'VideoGame',
    name: g.title,
    alternateName: g.titleEn,
    description: desc,
    url,
    image,
    genre: g.categoryName,
    gamePlatform: ['Web', 'Android'],
    applicationCategory: 'Game',
    operatingSystem: 'Any',
    inLanguage: 'vi',
    keywords: (g.tags || []).join(', '),
    playMode: /1v1|2 Người|Online/i.test(g.title + g.desc) ? ['SinglePlayer', 'MultiPlayer'] : 'SinglePlayer',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'VND', availability: 'https://schema.org/InStock' },
    publisher: { '@type': 'Organization', name: 'MiniGame Hub', url: site },
  };
  // Chống đóng thẻ script sớm: thay "<" trong JSON bằng <
  const ldText = JSON.stringify(ld).replace(/</g, '\\u003c');
  const others = games.filter((o) => o.id !== g.id)
    .map((o) => `<li><a href="../${o.id}/">${esc(o.title)}</a></li>`).join('');
  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="MiniGame Hub 3D">
<meta property="og:locale" content="vi_VN">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${image}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${image}">
<meta name="theme-color" content="#FFF4DC">
<link rel="icon" type="image/svg+xml" href="../../favicon.svg">
<link rel="icon" type="image/png" href="../../assets/favicon.png">
<link rel="stylesheet" href="../../assets/fonts/fonts.css">
<link rel="stylesheet" href="../../css/landing.css">
<script type="application/ld+json">${ldText}</script>
</head>
<body>
<header class="lp-top"><a class="lp-brand" href="../../">MiniGame Hub</a></header>
<main class="lp-main">
<section class="lp-hero" style="background:${esc(g.gradient)}">
<img src="../../assets/og/${g.id}.png" width="1200" height="630" alt="Ảnh minh họa ${esc(g.title)}">
<div>
<p class="lp-kicker">${esc(g.categoryName)}</p>
<h1>${esc(g.title)}</h1>
<p>${esc(desc)}</p>
<a class="lp-play" href="../../#${g.id}" data-game="${g.id}">Chơi ngay</a>
</div>
</section>
<section class="lp-card"><h2>Cách chơi</h2><ol>${(g.howTo || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ol></section>
<section class="lp-card"><h2>Điểm nổi bật</h2><ul>${(g.features || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>
<section class="lp-card"><h2>Chủ đề</h2><ul class="lp-tags">${(g.tags || []).map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>
<section class="lp-card"><h2>Game khác</h2><ul class="lp-others">${others}</ul></section>
<p class="lp-foot">Miễn phí, chơi ngay trên trình duyệt hoặc cài như ứng dụng. <a href="../../privacy/">Quyền riêng tư</a> · <a href="../../terms/">Điều khoản</a></p>
</main>
</body>
</html>
`;
}

/** Ghi trang giới thiệu + sitemap + robots vào dist; thay __SITE_URL__ trong index.html. */
export function generateSeo(root, dist) {
  const site = readSiteUrl(root);
  const games = readGames(root);
  for (const g of games) {
    const dir = path.join(dist, 'game', g.id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), landing(g, games, site));
  }
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${site}/`, pri: '1.0' },
    ...games.map((g) => ({ loc: `${site}/game/${g.id}/`, pri: '0.8' })),
    { loc: `${site}/privacy/`, pri: '0.3' },
    { loc: `${site}/terms/`, pri: '0.3' },
  ];
  fs.writeFileSync(path.join(dist, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><priority>${u.pri}</priority></url>`).join('\n') + `\n</urlset>\n`);
  fs.writeFileSync(path.join(dist, 'robots.txt'),
    `User-agent: *\nAllow: /\nDisallow: /admin/\n\nSitemap: ${site}/sitemap.xml\n`);
  const p = path.join(dist, 'index.html');
  if (fs.existsSync(p)) fs.writeFileSync(p, fs.readFileSync(p, 'utf8').split('__SITE_URL__').join(site));
  return { site, urls };
}
