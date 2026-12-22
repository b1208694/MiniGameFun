/**
 * Worker của MiniGame Hub: phục vụ file tĩnh (dist/) + API nhỏ.
 *
 * GET /api/turn → { iceServers: [...] } cho kết nối P2P (Caro, Rắn, Nối Từ) đi vòng qua TURN của Cloudflare
 * khi hai máy không nối thẳng được (4G/CGNAT, Wi-Fi công ty...).
 *   - Bí mật đặt bằng: npx wrangler secret put TURN_KEY_ID  /  npx wrangler secret put TURN_KEY_API_TOKEN
 *     (KHÔNG ghi vào mã nguồn). Chưa đặt → trả { iceServers: [] }, game vẫn chạy như cũ (chỉ STUN).
 *   - Thông tin đăng nhập TURN là tạm thời (TTL ngắn), sinh mới qua API Cloudflare, cache vài phút trong Worker.
 *   - Chỉ trả cho trang của chính site (Origin/Referer cùng host) và app Android (https://localhost) để hạn chế bị dùng ké băng thông.
 *
 * GET /api/relay/<id phòng> (WebSocket) → trung chuyển cho Rắn khi không nối thẳng được, không cần TURN (xem relay.js).
 * GET /api/app-version → bản APK mới nhất cho app Android (xem app-version.js).
 */
import { RoomRelay, ROOM_RE } from './relay.js';
import { latestApp } from './app-version.js';
import release from './app-release.json';

export { RoomRelay };

const TURN_TTL = 4 * 3600;          // credential sống 4 giờ (đủ một buổi chơi)
const CACHE_SECONDS = 600;          // Worker dùng lại credential trong 10 phút
const APP_ORIGINS = ['https://localhost', 'capacitor://localhost', 'http://localhost'];

let cached = null; // { at, body }

function allowedOrigin(request, url) {
    const origin = request.headers.get('Origin');
    if (origin) return origin === url.origin || APP_ORIGINS.includes(origin) ? origin : null;
    // Yêu cầu cùng nguồn kiểu GET có thể không gửi Origin: kiểm tra Referer
    const ref = request.headers.get('Referer');
    try { if (ref && new URL(ref).origin === url.origin) return url.origin; } catch (_) {}
    return null;
}

/** Chuẩn hóa kết quả API (mảng iceServers hoặc một object) và bỏ URL cổng 53 (trình duyệt hay chặn / làm chậm ICE). */
function normalize(data) {
    let list = data && data.iceServers;
    if (!list) return [];
    if (!Array.isArray(list)) list = [list];
    return list.map((s) => {
        const urls = (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => typeof u === 'string' && !/:53(\?|$)/.test(u));
        if (!urls.length) return null;
        const out = { urls };
        if (s.username) out.username = s.username;
        if (s.credential) out.credential = s.credential;
        return out;
    }).filter(Boolean);
}

async function turnServers(env) {
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return [];
    if (cached && Date.now() - cached.at < CACHE_SECONDS * 1000) return cached.body;
    const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(env.TURN_KEY_ID)}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: TURN_TTL })
    });
    if (!res.ok) throw new Error('TURN API ' + res.status);
    const body = normalize(await res.json());
    cached = { at: Date.now(), body };
    return body;
}

function json(obj, status, origin) {
    const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (origin) { headers['Access-Control-Allow-Origin'] = origin; headers.Vary = 'Origin'; }
    return new Response(JSON.stringify(obj), { status, headers });
}

export default {
    async fetch(request, env) {
        const url = new URL(request.url);
        if (url.pathname === '/api/turn') {
            const origin = allowedOrigin(request, url);
            if (request.method === 'OPTIONS') {
                return new Response(null, { status: 204, headers: origin ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : {} });
            }
            if (request.method !== 'GET') return json({ error: 'method' }, 405, origin);
            if (!origin) return json({ error: 'forbidden' }, 403, null);
            try {
                return json({ iceServers: await turnServers(env) }, 200, origin);
            } catch (_) {
                return json({ iceServers: [] }, 200, origin); // TURN lỗi: game vẫn thử nối thẳng
            }
        }
        if (url.pathname === '/api/app-version') {
            if (request.method !== 'GET') return json({ error: 'method' }, 405, null);
            try { return json(await latestApp(release), 200, allowedOrigin(request, url)); } catch (_) { return json({}, 200, allowedOrigin(request, url)); }
        }
        if (url.pathname.startsWith('/api/relay/')) {
            const room = url.pathname.slice('/api/relay/'.length);
            if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket' }, 426, null);
            if (!allowedOrigin(request, url)) return json({ error: 'forbidden' }, 403, null);
            if (!ROOM_RE.test(room)) return json({ error: 'room' }, 400, null);
            return env.RELAY.get(env.RELAY.idFromName(room)).fetch(request);
        }
        if (url.pathname.startsWith('/api/')) return json({ error: 'not_found' }, 404, null);
        return env.ASSETS.fetch(request);
    }
};
