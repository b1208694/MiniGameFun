/**
 * sw.js - Service Worker MiniGame Hub (PWA offline, 2 tầng — U.2.1)
 * Bản build (scripts/build.mjs) thay VERSION, PRECACHE (vỏ Portal) và GAMES (bộ file từng game).
 * Bản dev (VERSION = "dev") không cache gì để tránh bị kẹt file cũ khi đang sửa code.
 *
 * Chiến lược:
 *  - Cài đặt: chỉ tải sẵn VỎ Portal (~1MB) thay vì cả 7 game (~7MB).
 *  - Game: file nào đã mở thì được lưu lại (cache khi dùng); người chơi bấm "Tải offline" để lưu ĐỦ bộ file
 *    của game vào cache riêng "minigame-hub-game-<id>-<hash>". Game không đổi qua các bản → cache giữ nguyên;
 *    game có đổi → tự tải bộ mới khi có mạng, tải xong mới xóa bộ cũ.
 *  - Bản mới: lần cài đầu kích hoạt ngay; các lần sau CHỜ người chơi bấm "Cập nhật" (tránh đổi code giữa ván).
 *  - Điều hướng (HTML): ưu tiên mạng, mất mạng thì dùng cache (bỏ query ?room=...).
 *  - File tĩnh: cache-first theo ĐÚNG URL (?v=hash do build gắn); mất mạng mới tra bỏ query.
 */
const VERSION = "dev";
const PRECACHE = [] /*PRECACHE_LIST*/;
const GAMES = {} /*GAME_LISTS*/;

const PREFIX = "minigame-hub-";
const CACHE_CORE = PREFIX + "core-" + VERSION;
const CACHE_RT = PREFIX + "rt-" + VERSION;
const GAME_PREFIX = PREFIX + "game-";
const IS_DEV = VERSION === "dev";

const gameCacheName = (id) => GAME_PREFIX + id + "-" + GAMES[id].hash;
const parseGameCache = (name) => {
    const m = name.startsWith(GAME_PREFIX) && name.slice(GAME_PREFIX.length).match(/^(.+)-([0-9a-f]+)$/);
    return m ? { id: m[1], hash: m[2] } : null;
};

async function putAll(cacheName, urls, onProgress) {
    const cache = await caches.open(cacheName);
    let done = 0, failed = 0;
    const queue = urls.slice();
    const worker = async () => {
        while (queue.length) {
            const url = queue.shift();
            try {
                const res = await fetch(new Request(url, { cache: "reload" }));
                if (!res.ok) throw new Error(url + " " + res.status);
                await cache.put(url, res);
            } catch (_) { failed++; }
            done++;
            if (onProgress) onProgress(done, urls.length);
        }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    return failed === 0;
}

async function isGameComplete(id) {
    if (!GAMES[id] || !(await caches.has(gameCacheName(id)))) return false;
    const keys = await (await caches.open(gameCacheName(id))).keys();
    return keys.length >= GAMES[id].files.length;
}

async function cacheGame(id, onProgress) {
    if (!GAMES[id]) return false;
    return putAll(gameCacheName(id), GAMES[id].files, onProgress);
}

self.addEventListener("install", (event) => {
    if (IS_DEV) { self.skipWaiting(); return; }
    event.waitUntil((async () => {
        const ok = await putAll(CACHE_CORE, PRECACHE);
        // index.html là bắt buộc; file phụ lỗi lẻ tẻ thì bỏ qua, lần dùng sau sẽ tự cache
        if (!ok && !(await (await caches.open(CACHE_CORE)).match("./index.html"))) throw new Error("index.html");
        // Lần cài đầu (chưa có bản nào chạy): kích hoạt ngay. Có bản cũ: chờ người chơi bấm "Cập nhật".
        if (!self.registration.active) self.skipWaiting();
    })());
});

self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        const stale = [];
        const pinned = new Set();
        for (const k of keys) {
            if (!k.startsWith(PREFIX)) continue;
            const g = parseGameCache(k);
            if (g) {
                if (GAMES[g.id] && g.hash === GAMES[g.id].hash) continue;
                if (GAMES[g.id]) pinned.add(g.id);
                stale.push(k);
            } else if (k !== CACHE_CORE && k !== CACHE_RT) {
                await caches.delete(k); // vỏ/runtime của bản cũ, và cache "minigame-hub-app-*" đời trước
            }
        }
        await self.clients.claim();
        // Game người chơi đã tải offline mà có bản mới: tải bộ mới, xong mới xóa bộ cũ (mất mạng thì giữ bộ cũ).
        for (const id of pinned) {
            if (await cacheGame(id)) {
                await Promise.all(stale.filter((k) => (parseGameCache(k) || {}).id === id).map((k) => caches.delete(k)));
            }
        }
        await Promise.all(stale.filter((k) => !GAMES[(parseGameCache(k) || {}).id]).map((k) => caches.delete(k)));
    })());
});

// Thông báo đẩy (U.6.3, người chơi tự bật): chỉ nhắc chuỗi ngày/thử thách ngày, máy chủ giới hạn 1 thông báo/ngày.
self.addEventListener("push", (event) => {
    let d = {};
    try { d = event.data ? event.data.json() : {}; } catch (_) { d = { body: event.data ? event.data.text() : "" }; }
    const title = String(d.title || "MiniGame Hub").slice(0, 80);
    event.waitUntil(self.registration.showNotification(title, {
        body: String(d.body || "").slice(0, 200),
        icon: "./assets/icons/icon-192.png",
        badge: "./assets/icons/icon-192.png",
        tag: String(d.tag || "mg-reminder"),
        data: { url: typeof d.url === "string" ? d.url : "./" }
    }));
});

self.addEventListener("notificationclick", (event) => {
    event.notification.close();
    // Chỉ mở địa chỉ cùng origin (chống link lạ trong payload)
    let target = new URL("./", self.registration.scope);
    try {
        const u = new URL((event.notification.data && event.notification.data.url) || "./", self.registration.scope);
        if (u.origin === target.origin) target = u;
    } catch (_) {}
    event.waitUntil((async () => {
        const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const c of list) {
            if (new URL(c.url).origin === target.origin && "focus" in c) {
                try { await c.navigate(target.href); } catch (_) {}
                return c.focus();
            }
        }
        return self.clients.openWindow(target.href);
    })());
});

self.addEventListener("message", (event) => {
    const msg = event.data || {};
    const reply = (data) => { if (event.source) event.source.postMessage(data); };
    if (msg.type === "SKIP_WAITING") {
        self.skipWaiting();
    } else if (msg.type === "GAME_STATUS") {
        event.waitUntil((async () => {
            const games = {};
            for (const id of Object.keys(GAMES)) games[id] = { bytes: GAMES[id].bytes, cached: await isGameComplete(id) };
            reply({ type: "GAME_STATUS", version: VERSION, games });
        })());
    } else if (msg.type === "CACHE_GAME" && GAMES[msg.id]) {
        event.waitUntil((async () => {
            const ok = await cacheGame(msg.id, (done, total) => reply({ type: "CACHE_PROGRESS", id: msg.id, done, total }));
            reply({ type: "CACHE_DONE", id: msg.id, ok: ok && (await isGameComplete(msg.id)) });
        })());
    } else if (msg.type === "UNCACHE_GAME" && GAMES[msg.id]) {
        event.waitUntil((async () => {
            await caches.delete(gameCacheName(msg.id));
            reply({ type: "CACHE_DONE", id: msg.id, ok: false });
        })());
    }
});

// Tra đúng URL (kể cả ?v=hash) để HTML mới luôn đi với JS/CSS mới; bỏ query chỉ khi mất mạng.
async function fromCache(request, loose) {
    return caches.match(request, loose ? { ignoreSearch: true } : undefined);
}

async function networkFirst(request) {
    try {
        const res = await fetch(request);
        if (res && res.ok) (await caches.open(CACHE_RT)).put(request, res.clone());
        return res;
    } catch (err) {
        const hit = await fromCache(request, true);
        if (hit) return hit;
        const shell = await caches.match("./index.html");
        if (shell && new URL(request.url).pathname.split("/").filter(Boolean).length <= 1) return shell;
        throw err;
    }
}

async function cacheFirst(request) {
    const hit = await fromCache(request);
    if (hit) return hit;
    try {
        const res = await fetch(request);
        if (res && res.ok) (await caches.open(CACHE_RT)).put(request, res.clone());
        return res;
    } catch (err) {
        const old = await fromCache(request, true);
        if (old) return old;
        throw err;
    }
}

self.addEventListener("fetch", (event) => {
    const req = event.request;
    if (IS_DEV || req.method !== "GET") return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin || url.pathname.endsWith("/sw.js")) return;
    if (url.pathname.startsWith("/api/")) return; // API động (TURN...): không cache
    if (req.headers.has("range")) return; // âm thanh/video tải theo đoạn: để trình duyệt tự xử lý
    event.respondWith(req.mode === "navigate" ? networkFirst(req) : cacheFirst(req));
});
