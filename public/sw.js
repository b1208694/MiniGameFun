/**
 * sw.js - Service Worker MiniGame Hub (PWA offline)
 * Bản build (scripts/build.mjs) thay VERSION và danh sách PRECACHE bên dưới.
 * Bản dev (VERSION = "dev") không cache gì để tránh bị kẹt file cũ khi đang sửa code.
 *
 * Chiến lược:
 *  - Cài đặt: tải sẵn toàn bộ app shell + 7 game + từ điển Nối Từ vào cache theo phiên bản.
 *  - Điều hướng (HTML): ưu tiên mạng, mất mạng thì dùng cache (đúng trang, bỏ query ?room=...).
 *  - File tĩnh cùng origin: cache-first (đã gắn phiên bản; bản mới => cache mới).
 *  - Không còn phụ thuộc CDN (font, thư viện đã chép về public/); EXT_HOSTS để trống, thêm host vào nếu cần.
 */
const VERSION = "dev";
const PRECACHE = [] /*PRECACHE_LIST*/;

const CACHE_APP = "minigame-hub-app-" + VERSION;
const CACHE_EXT = "minigame-hub-ext-v1";
const EXT_HOSTS = [];
const IS_DEV = VERSION === "dev";

self.addEventListener("install", (event) => {
    if (IS_DEV) { self.skipWaiting(); return; }
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_APP);
        const results = await Promise.allSettled(
            PRECACHE.map(async (url) => {
                const res = await fetch(new Request(url, { cache: "reload" }));
                if (!res.ok) throw new Error(url + " " + res.status);
                await cache.put(url, res);
            })
        );
        // index.html là bắt buộc; các file phụ lỗi lẻ tẻ thì bỏ qua, lần dùng sau sẽ tự cache
        const core = PRECACHE.indexOf("./index.html");
        if (core >= 0 && results[core].status === "rejected") throw results[core].reason;
        self.skipWaiting();
    })());
});

self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys
            .filter((k) => k.startsWith("minigame-hub-") && k !== CACHE_APP && k !== CACHE_EXT)
            .map((k) => caches.delete(k)));
        await self.clients.claim();
    })());
});

async function networkFirst(request) {
    const cache = await caches.open(CACHE_APP);
    try {
        const res = await fetch(request);
        if (res && res.ok) cache.put(request, res.clone());
        return res;
    } catch (err) {
        const hit = await cache.match(request, { ignoreSearch: true });
        if (hit) return hit;
        const shell = await cache.match("./index.html");
        if (shell && new URL(request.url).pathname.split("/").filter(Boolean).length <= 1) return shell;
        throw err;
    }
}

async function cacheFirst(request) {
    const cache = await caches.open(CACHE_APP);
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(request);
    if (res && res.ok) cache.put(request, res.clone());
    return res;
}

async function staleWhileRevalidate(request) {
    const cache = await caches.open(CACHE_EXT);
    const hit = await cache.match(request);
    const refresh = fetch(request).then((res) => {
        if (res && (res.ok || res.type === "opaque")) cache.put(request, res.clone());
        return res;
    }).catch(() => hit);
    return hit || refresh;
}

self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (IS_DEV || req.method !== "GET") return;
    const url = new URL(req.url);

    if (url.origin === self.location.origin) {
        if (url.pathname.endsWith("/sw.js")) return;
        event.respondWith(req.mode === "navigate" ? networkFirst(req) : cacheFirst(req));
    } else if (EXT_HOSTS.includes(url.hostname)) {
        event.respondWith(staleWhileRevalidate(req));
    }
});
