/**
 * GET /api/app-version → { code, name } của bản APK mới nhất, cho app Android tự báo có bản mới (src/js/app-update.js).
 * app-release.json do `npm run android:release` ghi. Chỉ báo khi GitHub Releases đang phục vụ đúng file đó
 * (cùng dung lượng, đăng sau lúc build), nên push mã trước hay đăng file trước đều được. Chưa khớp → {}.
 */
const APK_URL = 'https://github.com/b1208694/MiniGameFun/releases/latest/download/MiniGameHub.apk';
const CACHE_MS = 10 * 60 * 1000;
let cached = null; // { at, body }

export async function latestApp(release, fetcher = fetch, now = Date.now()) {
    if (cached && now - cached.at < CACHE_MS) return cached.body;
    const res = await fetcher(APK_URL, { method: 'HEAD', redirect: 'follow' });
    if (!res.ok) throw new Error('release ' + res.status);
    const uploaded = Date.parse(res.headers.get('Last-Modified') || '');
    const published = Number(res.headers.get('Content-Length')) === release.size && uploaded >= Date.parse(release.builtAt) - 60_000;
    const body = published ? { code: release.code, name: release.name } : {};
    cached = { at: now, body };
    return body;
}
/** Chỉ dùng trong test. */
export function resetCache() { cached = null; }
