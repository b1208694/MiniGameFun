/**
 * net-room.js - Lớp truyền tin dùng chung cho phòng online 1v1 (U.3.3).
 *
 * Một giao diện, hai cách truyền:
 *   - "peerjs"  : PeerJS P2P (mặc định, như trước).
 *   - "realtime": Supabase Realtime (Broadcast + Presence) qua WebSocket thuần, giao thức kênh Phoenix (vsn 1.0.0).
 *                 Bật theo MiniFlags.isOn(<cờ>, flagDefault); không kết nối được thì tự lùi về PeerJS.
 *                 Tin đi qua máy chủ nên không phụ thuộc NAT/4G (P2P cần TURN mới qua được).
 * Chủ phòng mất kết nối (điện thoại chuyển app, đổi mạng) thì tự nối lại với đúng mã phòng cũ.
 *
 * Giao diện (tập con API của PeerJS mà các game đang dùng, để game đổi ít nhất có thể):
 *   const peer = MiniNet.createPeer(id, { peerjs: opts, flag });   // thay cho `new Peer(id, opts)`; flag mặc định 'realtime_rooms'
 *   peer.on('open' | 'connection' | 'error' | 'disconnected', fn); peer.id; peer.destroyed; peer.transport
 *   const conn = peer.connect(targetId, { reliable: true });
 *   conn.on('open' | 'data' | 'close' | 'error', fn); conn.send(obj); conn.close(); conn.open; conn.peer; conn.dataChannel
 *   peer.destroy();
 * Tùy chọn `relay: true` (Rắn): PeerJS không nối thẳng được sau vài giây thì đi vòng qua Worker (worker/relay.js).
 * Lỗi có `type` giống PeerJS: 'peer-unavailable', 'unavailable-id', 'network'.
 *
 * Mã phòng mang dấu loại kết nối: tổng mã ký tự của id chia 7 dư 0 => phòng Realtime, còn lại => PeerJS.
 * Khách tự chọn đúng cách truyền theo mã (không phụ thuộc cờ của mình); phòng Realtime không thấy chủ phòng
 * thì thử tiếp PeerJS (phòng do bản cũ tạo trùng dấu).
 *
 * Xác nhận kết quả: MiniNet.reportResult(...) băm tóm tắt trận (SHA-256) và gửi lên Portal
 * (MiniGameBridge.reportOnlineResult) để RPC report_online_match ghi nhận khi cả hai phía báo giống nhau.
 */
(function (global) {
    'use strict';

    const RT_MARK = 7;
    const RT_JOIN_TIMEOUT = 6000;     // không vào được kênh trong 6s => coi như Realtime hỏng
    const RT_HOST_WAIT = 5000;        // khách chờ thấy chủ phòng tối đa 5s
    const RT_HEARTBEAT = 25000;
    const RT_KNOCK_MS = 2000;         // khách gõ cửa lại mỗi 2s tới khi chủ phòng trả lời
    const RELAY_AFTER = 4000;         // chờ P2P chừng này rồi mới đi vòng qua Worker
    const RELAY_RETRY = 1500;
    const RELAY_PING = 25000;
    const REVIVE_MS = 1500;           // chờ trước khi chủ phòng nối lại

    /* ───────────── Tiện ích ───────────── */
    function charSum(id) {
        let s = 0;
        for (let i = 0; i < id.length; i++) s += id.charCodeAt(i);
        return s;
    }
    function isRealtimeId(id) { return typeof id === 'string' && id.length > 0 && charSum(id) % RT_MARK === 0; }

    /** Đổi ký tự cuối của id (trong cùng nhóm ký tự) để id mang (hoặc không mang) dấu Realtime. */
    function markId(id, realtime) {
        id = String(id || '');
        if (!id || isRealtimeId(id) === realtime) return id;
        const last = id.charAt(id.length - 1);
        let pool = 'ABCDEFGH';
        if (/[0-9]/.test(last)) pool = '23456789';
        else if (/[a-z]/.test(last)) pool = 'abcdefgh';
        const head = id.slice(0, -1);
        for (const ch of pool) {
            const cand = head + ch;
            if (isRealtimeId(cand) === realtime) return cand;
        }
        return id;
    }

    function randomToken(n) {
        const abc = 'abcdefghijkmnpqrstuvwxyz23456789';
        const bytes = new Uint8Array(n);
        try { crypto.getRandomValues(bytes); } catch (_) { for (let i = 0; i < n; i++) bytes[i] = Math.random() * 256; }
        let out = '';
        for (const b of bytes) out += abc[b % abc.length];
        return out;
    }

    class Emitter {
        constructor() { this._h = {}; }
        on(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); return this; }
        off(ev, fn) { const l = this._h[ev]; if (l) this._h[ev] = fn ? l.filter((f) => f !== fn) : []; return this; }
        emit(ev, ...args) {
            (this._h[ev] || []).slice().forEach((fn) => { try { fn(...args); } catch (e) { setTimeout(() => { throw e; }); } });
        }
    }

    function makeError(type, message) {
        const e = /** @type {Error & { type?: string }} */ (new Error(message || type));
        e.type = type;
        return e;
    }

    /* ───────────── Cấu hình Realtime ───────────── */
    function appConfig() {
        try { if (global.parent && global.parent !== global && global.parent.APP_CONFIG) return global.parent.APP_CONFIG; } catch (_) {}
        return global.APP_CONFIG || null;
    }

    function isLocalHost() {
        const h = (global.location && global.location.hostname) || '';
        return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h.endsWith('.localhost');
    }

    /** URL WebSocket Realtime; null nếu chưa cấu hình. Máy dev (localhost) được ghi đè bằng localStorage "mg_rt_url" để test với máy chủ giả. */
    function realtimeUrl() {
        if (isLocalHost()) {
            try {
                const o = global.localStorage.getItem('mg_rt_url');
                if (o && /^wss?:\/\//.test(o)) return o;
            } catch (_) {}
        }
        const c = appConfig();
        const sb = c && c.supabase;
        if (!sb || !sb.url || !sb.anonKey) return null;
        const base = String(sb.url).replace(/\/$/, '').replace(/^http/, 'ws');
        return `${base}/realtime/v1/websocket?apikey=${encodeURIComponent(sb.anonKey)}&vsn=1.0.0`;
    }

    /* ───────────── TURN (Cloudflare, qua /api/turn của Worker) ─────────────
     * Hai máy không nối thẳng được (4G/CGNAT...) thì WebRTC đi vòng qua TURN. Credential tạm thời do Worker cấp;
     * chưa cấu hình / lỗi / quá 3 giây → [] và chỉ dùng STUN như cũ. App Android gọi về siteUrl. */
    let turnPromise = null;
    /** WebSocket trung chuyển của Worker; null nếu không có. Máy dev chỉ bật khi đặt localStorage "mg_relay_url". */
    function relayUrl(room, query) {
        const tail = '/api/relay/' + encodeURIComponent(room) + '?' + new URLSearchParams(query);
        if (/^snake-vui-[A-Z0-9]{6,8}$/.test(room) === false) return null;
        const c = appConfig();
        const native = c && typeof c.isNativeApp === 'function' && c.isNativeApp();
        if (native) return c.siteUrl ? String(c.siteUrl).replace(/\/+$/, '').replace(/^http/, 'ws') + tail : null;
        if (isLocalHost()) {
            try { const o = global.localStorage.getItem('mg_relay_url'); return o && /^wss?:\/\//.test(o) ? o.replace(/\/+$/, '') + tail : null; } catch (_) { return null; }
        }
        return global.location.protocol === 'https:' ? 'wss://' + global.location.host + tail : null;
    }
    function turnUrl() {
        const c = appConfig();
        const native = c && typeof c.isNativeApp === 'function' && c.isNativeApp();
        if (native && c.siteUrl) return String(c.siteUrl).replace(/\/+$/, '') + '/api/turn';
        return /^https?:$/.test(global.location.protocol) ? '/api/turn' : null;
    }
    function fetchTurn() {
        if (turnPromise) return turnPromise;
        const url = turnUrl();
        if (!url || typeof global.fetch !== 'function') return (turnPromise = Promise.resolve([]));
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = setTimeout(() => { if (ctrl) ctrl.abort(); }, 3000);
        turnPromise = global.fetch(url, { credentials: 'omit', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
            .then((r) => (r.ok ? r.json() : { iceServers: [] }))
            .then((d) => (Array.isArray(d && d.iceServers) ? d.iceServers.filter((x) => x && x.urls) : []))
            .catch(() => [])
            .then((list) => {
                clearTimeout(timer);
                if (!list.length) setTimeout(() => { turnPromise = null; }, 60000); // lỗi/trống: thử lại sau 1 phút
                return list;
            });
        return turnPromise;
    }
    let turnList = [];
    /** Gộp TURN vào cấu hình PeerJS của game (giữ STUN/TURN game tự khai). */
    function withTurn(opts) {
        if (!turnList.length) return opts;
        const o = Object.assign({}, opts || {});
        const cfg = Object.assign({}, o.config || {});
        cfg.iceServers = (cfg.iceServers || []).concat(turnList);
        o.config = cfg;
        return o;
    }

    function flagOn(name, fallback) {
        try { return global.MiniFlags ? global.MiniFlags.isOn(name || 'realtime_rooms', Boolean(fallback)) : Boolean(fallback); } catch (_) { return false; }
    }

    /* ───────────── Ổ cắm Realtime (Phoenix channel, JSON vsn 1.0.0) ───────────── */
    class RtSocket extends Emitter {
        constructor(url) {
            super();
            this.url = url;
            this.ref = 0;
            this.channels = new Map(); // topic -> RtChannel
            this.pending = new Map();  // ref -> {resolve, reject}
            this.ws = null;
            this.ready = null;
            this.closed = false;
        }

        connect() {
            if (this.ready) return this.ready;
            this.ready = new Promise((resolve, reject) => {
                let ws;
                try { ws = new WebSocket(this.url); } catch (e) { reject(makeError('network', 'Không mở được WebSocket')); return; }
                this.ws = ws;
                const timer = setTimeout(() => { reject(makeError('network', 'Realtime quá thời gian')); try { ws.close(); } catch (_) {} }, RT_JOIN_TIMEOUT);
                ws.onopen = () => {
                    clearTimeout(timer);
                    this.hb = setInterval(() => this.beat(), RT_HEARTBEAT);
                    resolve(this);
                };
                ws.onerror = () => { clearTimeout(timer); reject(makeError('network', 'Lỗi WebSocket Realtime')); };
                ws.onclose = () => {
                    clearTimeout(timer);
                    reject(makeError('network', 'Realtime đã đóng'));
                    this.onClosed();
                };
                ws.onmessage = (e) => this.onMessage(e.data);
            });
            return this.ready;
        }

        onClosed() {
            if (this.closed) return;
            this.closed = true;
            clearInterval(this.hb);
            this.pending.forEach((p) => p.reject(makeError('network', 'Realtime đã đóng')));
            this.pending.clear();
            this.channels.forEach((ch) => ch.onSocketClosed());
            this.channels.clear();
            this.emit('close');
        }

        /** Không có phản hồi thì coi như đứt: sau khi điện thoại ngủ, socket có thể vẫn báo "đang mở" dù đã chết. */
        beat() { this.push('phoenix', 'heartbeat', {}).promise.catch(() => this.close()); }

        push(topic, event, payload, joinRef) {
            const ref = String(++this.ref);
            if (!this.ws || this.ws.readyState !== 1) return { ref, promise: Promise.reject(makeError('network', 'Realtime chưa kết nối')) };
            const msg = { topic, event, payload, ref };
            // phx_join phải mang join_ref của chính nó: thiếu thì Realtime bỏ qua mọi tin presence/broadcast sau đó
            if (event === 'phx_join') msg.join_ref = ref;
            else if (joinRef) msg.join_ref = joinRef;
            const promise = new Promise((resolve, reject) => {
                this.pending.set(ref, { resolve, reject });
                setTimeout(() => { if (this.pending.delete(ref)) reject(makeError('network', 'Không nhận được phản hồi')); }, RT_JOIN_TIMEOUT);
            });
            promise.catch(() => {});
            try { this.ws.send(JSON.stringify(msg)); } catch (_) {}
            return { ref, promise };
        }

        onMessage(raw) {
            let msg;
            try { msg = JSON.parse(raw); } catch (_) { return; }
            if (!msg || typeof msg !== 'object') return;
            if (msg.event === 'phx_reply' && msg.ref != null && this.pending.has(String(msg.ref))) {
                const p = this.pending.get(String(msg.ref));
                this.pending.delete(String(msg.ref));
                const st = msg.payload && msg.payload.status;
                if (st === 'ok') p.resolve(msg.payload.response || {});
                else p.reject(makeError('network', 'Realtime từ chối: ' + JSON.stringify((msg.payload && msg.payload.response) || {}).slice(0, 120)));
                return;
            }
            const ch = this.channels.get(msg.topic);
            if (ch) ch.onMessage(msg);
        }

        channel(topic, presenceKey) {
            const ch = new RtChannel(this, topic, presenceKey);
            this.channels.set(topic, ch);
            return ch;
        }

        close() {
            try { if (this.ws) this.ws.close(); } catch (_) {}
            this.onClosed();
        }
    }

    class RtChannel extends Emitter {
        constructor(socket, topic, presenceKey) {
            super();
            this.socket = socket;
            this.topic = topic;
            this.key = presenceKey;
            this.joinRef = null;
            this.presence = {}; // key -> metas[]
            this.gotState = false;
            this.left = false;
        }

        join() {
            const r = this.socket.push(this.topic, 'phx_join', {
                config: { broadcast: { self: false, ack: false }, presence: { key: this.key, enabled: true }, private: false } // enabled: thiếu thì không nhận presence_state
            });
            this.joinRef = r.ref;
            return r.promise;
        }

        track(meta) {
            return this.socket.push(this.topic, 'presence', { type: 'presence', event: 'track', payload: meta || {} }, this.joinRef).promise;
        }

        send(event, payload) {
            if (this.left) return false;
            const ws = this.socket.ws;
            if (!ws || ws.readyState !== 1) return false;
            const msg = { topic: this.topic, event: 'broadcast', payload: { type: 'broadcast', event, payload }, ref: String(++this.socket.ref), join_ref: this.joinRef };
            try { ws.send(JSON.stringify(msg)); return true; } catch (_) { return false; }
        }

        has(key) { return Array.isArray(this.presence[key]) && this.presence[key].length > 0; }

        onMessage(msg) {
            const p = msg.payload || {};
            if (msg.event === 'broadcast') {
                if (p && typeof p.event === 'string') this.emit('broadcast', p.event, p.payload || {});
            } else if (msg.event === 'presence_state') {
                Object.keys(p).forEach((k) => { this.presence[k] = (p[k] && p[k].metas) || []; });
                this.gotState = true;
                this.emit('presence');
            } else if (msg.event === 'presence_diff') {
                const joins = p.joins || {}, leaves = p.leaves || {};
                Object.keys(joins).forEach((k) => { this.presence[k] = ((this.presence[k] || []).concat((joins[k] && joins[k].metas) || [])); });
                Object.keys(leaves).forEach((k) => {
                    const gone = new Set(((leaves[k] && leaves[k].metas) || []).map((m) => m.phx_ref));
                    this.presence[k] = (this.presence[k] || []).filter((m) => !gone.has(m.phx_ref));
                    if (!this.presence[k].length) { delete this.presence[k]; this.emit('leave', k); }
                });
                this.emit('presence');
            } else if (msg.event === 'phx_close' || msg.event === 'phx_error') {
                this.onSocketClosed();
            }
        }

        onSocketClosed() {
            if (this.left) return;
            this.left = true;
            this.emit('closed');
        }

        leave() {
            if (this.left) return;
            this.socket.push(this.topic, 'phx_leave', {}, this.joinRef);
            this.left = true;
            this.socket.channels.delete(this.topic);
        }
    }

    const topicOf = (id) => 'realtime:mg-' + id;

    /** Một kết nối 1-1 trên kênh Realtime của chủ phòng. Cùng sự kiện với DataConnection của PeerJS. */
    class RtLink extends Emitter {
        constructor(channel, localId, remoteId, ownsChannel) {
            super();
            this.channel = channel;
            this.localId = localId;
            this.peer = remoteId;
            this.open = false;
            this.ownsChannel = ownsChannel;
            this.closed = false;
        }
        get dataChannel() { const ws = this.channel.socket.ws; return { bufferedAmount: ws ? ws.bufferedAmount : 0 }; }
        markOpen() { if (this.open || this.closed) return; this.open = true; this.emit('open'); }
        deliver(d) { if (this.open && !this.closed) this.emit('data', d); }
        send(d) {
            if (!this.open || this.closed) return;
            this.channel.send('m', { f: this.localId, t: this.peer, d });
        }
        close() {
            if (this.closed) return;
            this.channel.send('x', { f: this.localId, t: this.peer });
            this.drop();
            if (this.ownsChannel) this.channel.leave();
        }
        drop() {
            if (this.closed) return;
            this.closed = true;
            this.open = false;
            this.emit('close');
        }
    }

    /** Một kết nối 1-1 qua Worker. `out(text)` gửi, `bye()` đóng phía máy chủ. */
    class RelayLink extends Emitter {
        constructor(ws, localId, out, bye) {
            super();
            this.ws = ws;
            this.localId = localId;
            this.out = out;
            this.bye = bye;
            this.open = true;
        }
        get dataChannel() { return { bufferedAmount: this.ws.bufferedAmount }; }
        deliver(raw) {
            if (!this.open) return;
            let d;
            try { d = JSON.parse(raw); } catch (_) { return; }
            this.emit('data', d);
        }
        send(d) { if (this.open && this.ws.readyState === 1) this.out(JSON.stringify(d)); }
        close() { if (this.open) { this.bye(); this.drop(); } }
        drop() { if (this.open) { this.open = false; this.emit('close'); } }
    }

    /* ───────────── Kết nối bọc (giao diện chung cho game) ───────────── */
    class NetConn extends Emitter {
        constructor(remoteId, localId) {
            super();
            this.peer = remoteId;
            this.localId = localId;
            this.inner = null;
            this.transport = '';
            /** @type {any} đang chọn giữa P2P và trung chuyển (xem NetPeer.dialRelay) */
            this.dial = null;
        }
        attach(inner, transport) {
            this.inner = inner;
            this.transport = transport;
            if (inner.localId) this.localId = inner.localId;
            else if (inner.provider && inner.provider.id) this.localId = inner.provider.id;
            ['open', 'data', 'close', 'error'].forEach((ev) => inner.on(ev, (...a) => {
                if (this.inner !== inner) return;                       // đã đổi sang đường khác
                if (this.dial && ev !== 'data' && !this.dial.onP2p(ev)) return;
                this.emit(ev, ...a);
            }));
            if (inner.open) setTimeout(() => { if (this.inner === inner) this.emit('open'); });
        }
        get open() { return Boolean(this.inner && this.inner.open && !(this.dial && this.dial.asking())); }
        get dataChannel() { return this.inner ? this.inner.dataChannel : null; }
        send(d) { if (this.inner) this.inner.send(d); }
        close() {
            this.closedByUser = true;
            if (this.dial) this.dial.cancel();
            if (this.inner) { try { this.inner.close(); } catch (_) {} } else this.emit('close');
        }
    }

    /* ───────────── Peer bọc ───────────── */
    class NetPeer extends Emitter {
        constructor(id, options) {
            super();
            this.opts = options || {};
            this.requestedId = String(id || randomToken(10));
            this.id = null;
            this._destroyed = false;
            this.transport = '';
            this.pj = null;        // Peer của PeerJS (lắng nghe)
            this.pjOut = null;     // Peer PeerJS phụ chỉ để gọi đi (khi mình đang ở Realtime)
            this.rt = null;        // RtSocket
            this.home = null;      // kênh của chính mình (chủ phòng)
            this.links = new Map(); // remoteKey -> {link, conn}
            this.pjConns = new Map(); // khách PeerJS -> NetConn (để đổi sang trung chuyển)
            this.relay = null;        // WebSocket trung chuyển của chủ phòng
            this.relayLinks = new Map();
            this.relayKey = randomToken(16);
            this.relayFails = 0;
            fetchTurn().then((list) => { turnList = list; }); // cho cả peer PeerJS phụ (gọi đi khi đang ở Realtime)
            const url = realtimeUrl();
            this._onWake = () => { if (!global.document.hidden) this.revive(0); };
            if (global.document) global.document.addEventListener('visibilitychange', this._onWake);
            if (url && flagOn(this.opts.flag, this.opts.flagDefault)) this.startRealtime(url);
            else setTimeout(() => this.startPeerJs());
        }

        get destroyed() { return this._destroyed || Boolean(this.pj && this.pj.destroyed && this.transport === 'peerjs'); }

        /* —— Realtime: lắng nghe trên kênh của chính mình —— */
        startRealtime(url) {
            this.transport = 'realtime';
            const id = markId(this.requestedId, true);
            const sock = new RtSocket(url);
            this.rt = sock;
            sock.connect().then(() => {
                if (this._destroyed) return null;
                const ch = sock.channel(topicOf(id), 'host');
                this.home = ch;
                ch.on('broadcast', (ev, p) => this.onHomeBroadcast(ev, p));
                ch.on('leave', (k) => { const e = this.links.get(k); if (e) { this.links.delete(k); e.link.drop(); } });
                ch.on('closed', () => this.onRealtimeLost());
                return ch.join().then(() => this.waitPresence(ch)).then(() => {
                    if (this._destroyed) return;
                    if (ch.has('host') && !this.id) {
                        // Mã đã có người dùng (hiếm): báo như PeerJS để game tạo mã khác
                        this.destroy();
                        this.emit('error', makeError('unavailable-id', 'Mã phòng đã được dùng'));
                        return;
                    }
                    return ch.track({ t: Date.now() }).then(() => {
                        if (this.id) return; // nối lại: game đã biết mã phòng
                        this.id = id;
                        this.emit('open', id);
                    });
                });
            }).catch((err) => {
                if (this._destroyed) return;
                if (this.id) { try { sock.close(); } catch (_) {} this.revive(REVIVE_MS * 2); return; }
                // Realtime không dùng được => lùi về PeerJS
                try { console.warn('[MiniNet] Realtime lỗi, dùng PeerJS:', err && err.message); } catch (_) {}
                try { sock.close(); } catch (_) {}
                this.rt = null;
                this.home = null;
                this.startPeerJs();
            });
        }

        waitPresence(ch) {
            if (ch.gotState) return Promise.resolve();
            return new Promise(/** @param {(v?: unknown) => void} resolve */ (resolve) => {
                const t = setTimeout(resolve, 1500);
                ch.on('presence', () => { clearTimeout(t); resolve(); });
            });
        }

        onRealtimeLost() {
            if (this._destroyed) return;
            this.links.forEach((e) => e.link.drop());
            this.links.clear();
            if (this.transport === 'realtime' && this.id) { this.emit('disconnected'); this.revive(REVIVE_MS); }
        }

        /** Nối lại với đúng mã phòng cũ khi đã mất kết nối; tab đang ẩn thì đợi tới lúc quay về. */
        revive(delay) {
            if (this._destroyed || !this.id) return;
            clearTimeout(this._reviveT);
            this._reviveT = setTimeout(() => {
                if (this._destroyed || (global.document && global.document.hidden)) return;
                if (this.relayHosting) { if (this.relay) this.relay.beat(); else { this.relayFails = 0; this.hostRelay(); } }
                if (this.transport === 'realtime') {
                    if (!this.rt || this.rt.closed || !this.home || this.home.left) this.startRealtime(realtimeUrl());
                    else this.rt.beat();
                } else if (this.pj && this.pj.disconnected && !this.pj.destroyed) {
                    try { this.pj.reconnect(); } catch (_) {}
                }
            }, delay);
        }

        onHomeBroadcast(ev, p) {
            if (!p || typeof p !== 'object' || typeof p.f !== 'string' || p.f.length > 40) return;
            if (ev === 'c') {
                if (this.links.has(p.f)) { this.home.send('a', { f: this.id, t: p.f }); return; } // khách chưa nhận được trả lời trước
                const link = new RtLink(this.home, this.id, p.f, false);
                const conn = new NetConn(p.f, this.id);
                this.links.set(p.f, { link, conn });
                link.on('close', () => { const e = this.links.get(p.f); if (e && e.link === link) this.links.delete(p.f); });
                conn.attach(link, 'realtime');
                this.emit('connection', conn);
                this.home.send('a', { f: this.id, t: p.f });
                link.markOpen();
            } else if (p.t === this.id) {
                const e = this.links.get(p.f);
                if (!e) return;
                if (ev === 'm') e.link.deliver(p.d);
                else if (ev === 'x') { this.links.delete(p.f); e.link.drop(); }
            }
        }

        /* —— PeerJS —— */
        newPeerJs(id) {
            if (typeof global.Peer === 'undefined') return null;
            const opts = withTurn(this.opts.peerjs || {});
            return id ? new global.Peer(id, opts) : new global.Peer(opts);
        }

        startPeerJs() {
            if (this._destroyed) return;
            this.transport = 'peerjs';
            // Lấy TURN trước khi tạo Peer (tối đa 3 giây, có cache); không có thì vẫn tạo như cũ
            if (!this._turnTried) {
                this._turnTried = true;
                fetchTurn().then((list) => { turnList = list; this.startPeerJs(); });
                return;
            }
            let p;
            try { p = this.newPeerJs(markId(this.requestedId, false)); } catch (_) { p = null; }
            if (!p) { this.emit('error', makeError('network', 'Chưa tải được thư viện kết nối')); return; }
            this.pj = p;
            p.on('open', (id) => { if (this.id) return; this.id = id; if (this.opts.relay) this.hostRelay(); this.emit('open', id); }); // nối lại: không báo lần hai
            p.on('connection', (inner) => {
                if (this.relayLinks.has(inner.peer)) { try { inner.close(); } catch (_) {} return; } // khách này đã đi vòng qua Worker
                const conn = new NetConn(inner.peer, p.id);
                this.pjConns.set(inner.peer, conn);
                const forget = () => { if (this.pjConns.get(inner.peer) === conn && conn.inner === inner) this.pjConns.delete(inner.peer); };
                inner.on('close', forget);
                inner.on('error', forget);
                conn.attach(inner, 'peerjs');
                this.emit('connection', conn);
            });
            p.on('error', (err) => {
                if (this.dial && err && err.type === 'peer-unavailable') { this.dial.p2pGone(); return; } // còn đường qua Worker
                // Lỗi máy chủ ghép phòng khi đã có mã: tự nối lại, không làm phiền người chơi
                if (this.id && err && ['network', 'server-error', 'socket-error', 'socket-closed', 'unavailable-id'].includes(err.type)) { this.revive(REVIVE_MS * 2); return; }
                this.emit('error', err);
            });
            p.on('disconnected', () => { this.emit('disconnected'); this.revive(REVIVE_MS); });
        }

        /* —— Trung chuyển qua Worker (dự phòng cho P2P) —— */
        /** Chủ phòng giữ một WebSocket tới phòng của mình để đón khách không nối thẳng được. Lỗi thì im lặng, P2P vẫn chạy. */
        hostRelay() {
            const url = relayUrl(this.id, { role: 'host', k: this.relayKey });
            if (!url || this._destroyed || this.relay) return;
            this.relayHosting = true;
            let ws;
            try { ws = new WebSocket(url); } catch (_) { return; }
            let waiting = 0;
            const down = () => {
                if (this.relay !== me) return;
                this.relay = null;
                clearInterval(tick);
                clearTimeout(waiting);
                this.relayLinks.forEach((l) => l.drop());
                this.relayLinks.clear();
                if (this._destroyed || ++this.relayFails > 6) return; // chưa có máy chủ / hết hạn mức: thôi, thử lại khi quay về tab
                setTimeout(() => { if (!this.relay) this.hostRelay(); }, Math.min(30000, 1000 * 2 ** this.relayFails));
            };
            const me = {
                ws,
                beat: () => {
                    if (ws.readyState !== 1 || waiting) return;
                    ws.send('ping');
                    waiting = setTimeout(() => { try { ws.close(); } catch (_) {} down(); }, RT_JOIN_TIMEOUT);
                },
                close: () => { this.relay = null; clearInterval(tick); clearTimeout(waiting); try { ws.close(); } catch (_) {} }
            };
            const tick = setInterval(me.beat, RELAY_PING);
            this.relay = me;
            ws.onclose = down;
            ws.onmessage = (e) => {
                if (this.relay !== me || typeof e.data !== 'string') return;
                const msg = e.data, op = msg[0];
                if (msg === 'pong') { clearTimeout(waiting); waiting = 0; this.relayFails = 0; return; }
                if (op === 'm') {
                    const cut = msg.indexOf('|');
                    const l = this.relayLinks.get(msg.slice(1, cut));
                    if (l) l.deliver(msg.slice(cut + 1));
                } else if (op === '+') this.onRelayGuest(ws, msg.slice(1));
                else if (op === '-') { const l = this.relayLinks.get(msg.slice(1)); if (l) { this.relayLinks.delete(msg.slice(1)); l.drop(); } }
            };
        }

        onRelayGuest(ws, gid) {
            const known = this.pjConns.get(gid);
            if (known && known.open) { ws.send('!' + gid); return; } // P2P vừa thông: khách dùng tiếp P2P
            const link = new RelayLink(ws, this.id, (t) => ws.send('m' + gid + '|' + t), () => { this.relayLinks.delete(gid); if (ws.readyState === 1) ws.send('!' + gid); });
            this.relayLinks.set(gid, link);
            this.pjConns.delete(gid);
            ws.send('*' + gid);
            if (known && !known.closedByUser) {
                const old = known.inner;
                known.attach(link, 'relay');
                try { old.close(); } catch (_) {}
            } else {
                const conn = new NetConn(gid, this.id);
                conn.attach(link, 'relay');
                this.emit('connection', conn);
            }
        }

        /** Khách: P2P chưa thông sau RELAY_AFTER (hoặc hỏng sớm) thì xin vào phòng qua Worker. Chủ phòng quyết định đường nào thắng. */
        dialRelay(target, conn) {
            const gid = this.id || 'g-' + randomToken(10);
            const url = relayUrl(target, { role: 'guest', g: gid });
            if (!url) return;
            let ws = null, timer = 0, done = false, gone = false, tries = 0;
            const finish = () => { done = true; clearTimeout(timer); conn.dial = null; if (this.dial === dial) this.dial = null; };
            const ask = () => {
                if (done || ws) return;
                clearTimeout(timer);
                let link = null;
                const sock = ws = new WebSocket(url);
                const slow = setTimeout(() => { if (!link) sock.close(); }, RT_JOIN_TIMEOUT); // treo thì nhả ra để P2P còn cơ hội
                sock.onmessage = (e) => {
                    if (link) { link.deliver(e.data); return; }
                    if (done || e.data !== 'ok') return;
                    finish();
                    clearTimeout(slow);
                    link = new RelayLink(sock, gid, (t) => sock.send(t), () => sock.close());
                    const old = conn.inner;
                    conn.attach(link, 'relay');
                    try { if (old) old.close(); } catch (_) {}
                };
                sock.onclose = () => {
                    clearTimeout(slow);
                    if (link) { link.drop(); return; }
                    ws = null;
                    if (done) return;
                    if (conn.inner && conn.inner.open) { finish(); conn.emit('open'); return; }
                    if (gone && ++tries >= 4) { finish(); this.emit('error', makeError('peer-unavailable')); return; }
                    timer = setTimeout(ask, RELAY_RETRY);
                };
            };
            const dial = {
                asking: () => Boolean(ws),
                /** Sự kiện của đường P2P khi còn đang chọn đường; trả về true nếu cho game biết. */
                onP2p: (ev) => {
                    if (ev === 'open') { if (ws) return false; finish(); return true; }
                    ask();
                    return false;
                },
                p2pGone: () => { gone = true; ask(); },
                cancel: () => { finish(); if (ws) ws.close(); }
            };
            conn.dial = this.dial = dial;
            timer = setTimeout(ask, RELAY_AFTER);
        }

        /** Peer PeerJS để gọi đi: dùng peer chính nếu đang ở PeerJS, không thì tạo peer phụ. */
        outgoingPeerJs(cb, onFail) {
            const ready = (p) => (p.open ? cb(p) : p.on('open', () => cb(p)));
            if (this.transport === 'peerjs' && this.pj && !this.pj.destroyed) { ready(this.pj); return; }
            if (this.pjOut && !this.pjOut.destroyed) { ready(this.pjOut); return; }
            let p = null;
            try { p = this.newPeerJs(null); } catch (_) {}
            if (!p) { onFail(makeError('network', 'Chưa tải được thư viện kết nối')); return; }
            this.pjOut = p;
            p.on('error', (err) => this.emit('error', err));
            ready(p);
        }

        connect(targetId, options) {
            const target = String(targetId || '');
            const conn = new NetConn(target, this.id);
            if (this.opts.relay && !isRealtimeId(target)) this.dialRelay(target, conn);
            const viaPeerJs = (failType) => {
                this.outgoingPeerJs((p) => {
                    if (this._destroyed || conn.closedByUser) return;
                    let inner;
                    try { inner = p.connect(target, options || { reliable: true }); } catch (e) { this.emit('error', makeError(failType || 'peer-unavailable')); return; }
                    if (inner) conn.attach(inner, 'peerjs');
                }, (err) => {
                    if (this._destroyed || conn.closedByUser) return;
                    this.emit('error', err && err.type ? err : makeError(failType || 'peer-unavailable'));
                });
            };
            if (isRealtimeId(target) && realtimeUrl()) {
                this.connectRealtime(target, conn).catch(() => {
                    if (this._destroyed || conn.closedByUser || conn.inner) return;
                    viaPeerJs('peer-unavailable');
                });
            } else {
                setTimeout(() => viaPeerJs('peer-unavailable'));
            }
            return conn;
        }

        /** Khách vào kênh của chủ phòng. Reject nếu không có chủ phòng / Realtime lỗi (để thử PeerJS). */
        connectRealtime(target, conn) {
            const sock = this.rt && !this.rt.closed ? this.rt : new RtSocket(realtimeUrl());
            if (!this.rt || this.rt.closed) this.rt = sock;
            const myKey = 'g-' + randomToken(10);
            return sock.connect().then(() => {
                if (this._destroyed || conn.closedByUser) throw makeError('network');
                const ch = sock.channel(topicOf(target), myKey);
                return ch.join().then(() => this.waitPresence(ch)).then(() => new Promise((resolve, reject) => {
                    if (!ch.has('host')) {
                        const t = setTimeout(() => { ch.leave(); reject(makeError('peer-unavailable')); }, RT_HOST_WAIT);
                        ch.on('presence', () => { if (ch.has('host')) { clearTimeout(t); resolve(ch); } });
                    } else resolve(ch);
                })).then(() => {
                    const link = new RtLink(ch, myKey, target, true);
                    conn.localId = myKey;
                    ch.on('broadcast', (ev, p) => {
                        if (!p || p.f !== target || p.t !== myKey) return;
                        if (ev === 'a') link.markOpen();
                        else if (ev === 'm') link.deliver(p.d);
                        else if (ev === 'x') { link.drop(); ch.leave(); }
                    });
                    ch.on('leave', (k) => { if (k === 'host') { link.drop(); ch.leave(); } });
                    ch.on('closed', () => link.drop());
                    conn.attach(link, 'realtime');
                    // Gõ cửa tới khi chủ phòng trả lời: chủ phòng có thể đang nối lại (vừa quay về từ app khác)
                    const knock = () => { if (!link.open && !link.closed) { ch.send('c', { f: myKey, t: target }); setTimeout(knock, RT_KNOCK_MS); } };
                    return ch.track({ t: Date.now() }).then(knock);
                });
            });
        }

        /** Đăng phòng lên sảnh công khai của game (xem advertiseRoom). Tự gỡ khi có người vào hoặc khi hủy peer. */
        advertise(o) {
            this.unadvertise();
            this._adOpts = o;
            // Trình duyệt điện thoại tạm dừng tab nền → không ai vào được: ẩn phòng khi chủ phòng rời màn hình, hiện lại khi quay về
            if (!(global.document && global.document.hidden)) this._ad = advertiseRoom(o);
            if (!this._adHooked) {
                this._adHooked = true;
                this.on('connection', () => this.unadvertise());
                this._onVis = () => {
                    if (!this._adOpts || this._destroyed) return;
                    if (global.document.hidden) { if (this._ad) { this._ad.stop(); this._ad = null; } }
                    else if (!this._ad) this._ad = advertiseRoom(this._adOpts);
                };
                if (global.document) global.document.addEventListener('visibilitychange', this._onVis);
            }
            return this._ad;
        }

        unadvertise() {
            this._adOpts = null;
            if (this._ad) { this._ad.stop(); this._ad = null; }
        }

        destroy() {
            if (this._destroyed) return;
            this.unadvertise();
            if (this._onVis && global.document) global.document.removeEventListener('visibilitychange', this._onVis);
            this._destroyed = true;
            clearTimeout(this._reviveT);
            if (this.dial) this.dial.cancel();
            if (this.relay) this.relay.close();
            if (global.document) global.document.removeEventListener('visibilitychange', this._onWake);
            this.links.forEach((e) => { try { e.link.close(); } catch (_) {} });
            this.links.clear();
            try { if (this.home) this.home.leave(); } catch (_) {}
            const sock = this.rt;
            if (sock) setTimeout(() => { try { sock.close(); } catch (_) {} }, 150);
            try { if (this.pj && !this.pj.destroyed) this.pj.destroy(); } catch (_) {}
            try { if (this.pjOut && !this.pjOut.destroyed) this.pjOut.destroy(); } catch (_) {}
        }
    }


    /* ───────────── Sảnh phòng chờ công khai (Realtime Presence) ─────────────
     * Mỗi game một kênh "mg-lobby-<game>". Chủ phòng vào kênh với khóa presence "r:<mã>" và track
     * { c: mã, n: tên, i: ghi chú, t: lúc tạo }. Người xem vào kênh với khóa "w:<ngẫu nhiên>" và KHÔNG track,
     * nên chỉ thấy phòng. Presence tự mất khi chủ phòng đóng tab / mất mạng / có khách vào (unadvertise).
     * Dùng chung cho phòng PeerJS lẫn Realtime: sảnh chỉ quảng bá MÃ phòng, việc nối vẫn đi qua createPeer/connect.
     * Dữ liệu từ người khác: game phải kiểm tra mã bằng mẫu của mình và hiển thị bằng textContent. */
    const LOBBY_MAX_ROOMS = 30;
    const LOBBY_RETRY_MS = 5000;
    const lobbyTopic = (game) => 'realtime:mg-lobby-' + String(game || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24);
    // eslint-disable-next-line no-control-regex -- cố ý loại ký tự điều khiển khỏi dữ liệu người khác
    const cleanText = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, n);

    /** Chủ phòng: { game, code, name, info } → { stop() }. Không có cấu hình Realtime thì không làm gì. */
    function advertiseRoom(o) {
        const url = realtimeUrl();
        const code = cleanText(o && o.code, 24);
        let stopped = false, sock = null, ch = null, retry = 0;
        const start = () => {
            if (stopped || !url || !code || !o.game) return;
            sock = new RtSocket(url);
            sock.on('close', () => { if (!stopped) retry = setTimeout(start, LOBBY_RETRY_MS); });
            sock.connect().then(() => {
                if (stopped) return null;
                ch = sock.channel(lobbyTopic(o.game), 'r:' + code);
                return ch.join().then(() => ch.track({ c: code, n: cleanText(o.name, 24), i: cleanText(o.info, 40), t: Date.now() }));
            }).catch(() => { try { if (sock) sock.close(); } catch (_) {} });
        };
        start();
        return {
            stop() {
                if (stopped) return;
                stopped = true;
                clearTimeout(retry);
                try { if (ch) ch.leave(); } catch (_) {}
                const s = sock;
                if (s) setTimeout(() => { try { s.close(); } catch (_) {} }, 150);
            }
        };
    }

    /** Người xem: watchRooms(game, cb) → { stop() }. cb({ status: 'ok' | 'connecting' | 'offline', rooms: [{ code, name, info, since }] }). */
    function watchRooms(game, cb) {
        const url = realtimeUrl();
        let stopped = false, sock = null, ch = null, retry = 0;
        const emit = (status, rooms) => { if (!stopped) { try { cb({ status, rooms: rooms || [] }); } catch (_) {} } };
        const list = () => {
            const out = [];
            Object.keys(ch.presence).forEach((k) => {
                if (k.slice(0, 2) !== 'r:') return;
                const m = ch.presence[k][0] || {};
                const code = cleanText(m.c, 24);
                if (!code || 'r:' + code !== k) return;
                const t = Number(m.t);
                out.push({ code, name: cleanText(m.n, 24), info: cleanText(m.i, 40), since: Number.isFinite(t) ? Math.min(t, Date.now()) : Date.now() });
            });
            out.sort((a, b) => b.since - a.since);
            return out.slice(0, LOBBY_MAX_ROOMS);
        };
        const start = () => {
            if (stopped) return;
            if (!url) { emit('offline'); return; }
            emit('connecting');
            sock = new RtSocket(url);
            sock.on('close', () => { if (!stopped) { emit('offline'); retry = setTimeout(start, LOBBY_RETRY_MS); } });
            sock.connect().then(() => {
                if (stopped) return null;
                ch = sock.channel(lobbyTopic(game), 'w:' + randomToken(10));
                ch.on('presence', () => emit('ok', list()));
                return ch.join().then(() => { if (ch.gotState) emit('ok', list()); else setTimeout(() => { if (ch && !ch.gotState) emit('ok', []); }, 1500); });
            }).catch(() => { try { if (sock) sock.close(); } catch (_) {} });
        };
        start();
        return {
            stop() {
                if (stopped) return;
                stopped = true;
                clearTimeout(retry);
                try { if (ch) ch.leave(); } catch (_) {}
                const s = sock;
                if (s) setTimeout(() => { try { s.close(); } catch (_) {} }, 150);
            }
        };
    }

    /* ───────────── Xác nhận kết quả trận ───────────── */
    const matchCount = new WeakMap();

    async function sha256Hex(text) {
        if (!global.crypto || !global.crypto.subtle) return '';
        const buf = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }

    /**
     * Gửi tóm tắt kết quả (đã băm) lên Portal. Hai phía tính ra cùng matchId và cùng tóm tắt nếu trung thực.
     * @param {{conn: NetConn, isHost: boolean, game: string, winner: 'host'|'guest'|'draw'}} r
     */
    async function reportResult(r) {
        try {
            if (!r || !r.conn || !['host', 'guest', 'draw'].includes(r.winner)) return null;
            const conn = r.conn;
            const local = String(conn.localId || ''), remote = String(conn.peer || '');
            if (!local || !remote) return null;
            const n = (matchCount.get(conn) || 0) + 1;
            matchCount.set(conn, n);
            const hostId = r.isHost ? local : remote;
            const guestId = r.isHost ? remote : local;
            const game = String(r.game || '').slice(0, 32);
            const matchId = await sha256Hex(`${game}|${hostId}|${guestId}|${n}`);
            if (!matchId) return null;
            const summary = JSON.stringify({ g: game, m: matchId, w: r.winner });
            const hash = await sha256Hex(summary);
            const report = { gameId: game, matchId, role: /** @type {'host' | 'guest'} */ (r.isHost ? 'host' : 'guest'), summary, hash };
            if (global.MiniGameBridge && global.MiniGameBridge.reportOnlineResult) global.MiniGameBridge.reportOnlineResult(report);
            return report;
        } catch (_) { return null; }
    }

    /* ───────────── Mời bạn: ?host=1 => tự tạo phòng ───────────── */
    function takeHostIntent() {
        const read = (loc) => { try { return new URLSearchParams(loc.search).get('host') === '1'; } catch (_) { return false; } };
        const strip = (win) => {
            try {
                const u = new URL(win.location.href);
                u.searchParams.delete('host');
                win.history.replaceState(win.history.state, '', u.pathname + (u.search || '') + u.hash);
            } catch (_) {}
        };
        if (read(global.location)) { strip(global); return true; }
        try {
            if (global.parent && global.parent !== global && read(global.parent.location)) { strip(global.parent); return true; }
        } catch (_) {}
        return false;
    }

    global.MiniNet = {
        createPeer: (id, options) => new NetPeer(id, options),
        isAvailable: () => typeof global.Peer !== 'undefined' || Boolean(realtimeUrl()),
        isRealtimeId,
        markId,
        reportResult,
        takeHostIntent,
        sha256Hex,
        advertiseRoom,
        watchRooms,
        lobbyAvailable: () => Boolean(realtimeUrl())
    };
})(window);
