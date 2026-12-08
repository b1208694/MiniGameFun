import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const USE_DIST = process.argv.includes('--dist');
const PORT = Number(process.env.PORT || process.env.E2E_PORT || 4173);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};

function resolveFile(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0]);
  const roots = USE_DIST
    ? [path.join(ROOT, 'dist')]
    : [path.join(ROOT, 'src'), path.join(ROOT, 'public')];

  for (const base of roots) {
    let candidate = path.join(base, cleanPath === '/' ? 'index.html' : cleanPath);
    if (!candidate.startsWith(base)) continue;

    if (fs.existsSync(candidate) && fs.statSync(candidate).isDirectory()) {
      candidate = path.join(candidate, 'index.html');
    }
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }
  return null;
}

// Với --dist: gửi đúng header CSP lấy từ dist/_headers (khối `/*`) để E2E chạy dưới chính sách thật.
function loadCsp() {
  if (!USE_DIST) return null;
  try {
    const lines = fs.readFileSync(path.join(ROOT, 'dist', '_headers'), 'utf8').split(String.fromCharCode(10));
    const start = lines.findIndex((l) => l.trim() === '/*');
    if (start < 0) return null;
    for (let i = start + 1; i < lines.length && lines[i].trim() !== ''; i++) {
      const m = lines[i].trim().match(/^Content-Security-Policy:\s*(.+)$/i);
      if (m) return m[1];
    }
  } catch (_) {}
  return null;
}
// E2E (U.3.3): cho phép WebSocket tới máy chủ Realtime giả trên 127.0.0.1 (chỉ khi test bật E2E_ALLOW_LOCAL_WS; header thật không đổi)
const CSP = (() => {
  const c = loadCsp();
  if (!c || process.env.E2E_ALLOW_LOCAL_WS !== '1') return c;
  return c.replace(/connect-src ([^;]*)/, 'connect-src $1 ws://127.0.0.1:*');
})();

const server = http.createServer((req, res) => {
  const filePath = resolveFile(req.url || '/');
  if (!filePath) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const headers = { 'Content-Type': mime, 'Cache-Control': 'no-cache' };
  if (CSP) headers['Content-Security-Policy'] = CSP;
  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  const mode = USE_DIST ? 'dist' : 'src + public';
  console.log(`[MiniGame Hub] Dev server (${mode}${CSP ? ', CSP' : ''}) running at http://127.0.0.1:${PORT}/`);
});
