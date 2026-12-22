/**
 * RoomRelay - trung chuyển tin nhắn cho phòng Rắn khi hai máy không nối thẳng (P2P) được. Mỗi phòng một Durable Object.
 *
 * GET /api/relay/<id phòng>?role=host&k=<token>   chủ phòng (k: giữ chỗ, cùng token thì được nối lại)
 * GET /api/relay/<id phòng>?role=guest&g=<mã khách>
 *
 * Khung tin (chữ), không giải mã JSON của game để nhẹ CPU:
 *   khách → chủ:  "<dữ liệu>"          chủ nhận "m<mã khách>|<dữ liệu>"
 *   chủ → khách:  "m<mã khách>|<dữ liệu>"   khách nhận "<dữ liệu>"
 *   chủ nhận "+<mã khách>" khi khách tới, "-<mã khách>" khi khách đi; chủ gửi "*<mã khách>" nhận khách (khách nhận "ok"),
 *   "!<mã khách>" từ chối. "ping" → "pong" tự động (không đánh thức object).
 * Dùng WebSocket Hibernation nên phòng đang chờ gần như không tốn hạn mức. Không lưu gì vào storage.
 * Mã đóng: 4000 chủ phòng đi, 4001 bị từ chối, 4003 mã phòng đã có chủ, 4004 chưa có chủ phòng, 4008 gửi quá nhanh, 4009 đủ khách, 4010 chủ nối lại.
 */
export const ROOM_RE = /^snake-vui-[A-Z0-9]{6,8}$/;
const ID_RE = /^[\w-]{4,40}$/;
const MAX_GUESTS = 3;        // game tự báo "phòng đã đủ" cho người thứ 3
const MAX_CHARS = 32768;     // gói state của Rắn khoảng 3KB
const MAX_PER_SEC = 90;      // Rắn: chủ ≤25, khách ≤30 gói/giây

export class RoomRelay {
    constructor(state) {
        this.state = state;
        this.rate = new WeakMap();
        if (typeof WebSocketRequestResponsePair !== 'undefined') {
            state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
        }
    }

    async fetch(request) {
        const q = new URL(request.url).searchParams;
        const { 0: client, 1: server } = new WebSocketPair();
        this.accept(server, { role: q.get('role'), key: q.get('k'), gid: q.get('g') });
        return new Response(null, { status: 101, webSocket: client });
    }

    host() { return this.state.getWebSockets('host').find((ws) => ws.readyState === 1); }
    guests() { return this.state.getWebSockets('guest').filter((ws) => ws.readyState === 1); }
    guest(gid) { return this.guests().find((ws) => ws.deserializeAttachment().gid === gid); }

    accept(ws, { role, key, gid }) {
        const isHost = role === 'host';
        const id = isHost ? key : gid;
        const valid = (isHost || role === 'guest') && ID_RE.test(id || '');
        const host = this.host();
        const same = !isHost && valid ? this.guest(gid) : null;
        this.state.acceptWebSocket(ws, [valid ? role : 'none']);
        ws.serializeAttachment(isHost ? { role, key } : { role, gid });
        const refuse = (code, why) => { ws.serializeAttachment({ role: 'none' }); this.close(ws, code, why); };
        if (!valid) return refuse(4400, 'bad request');
        if (isHost) {
            if (host && host.deserializeAttachment().key !== key) return refuse(4003, 'room taken');
            if (host) { host.serializeAttachment({ role: 'none' }); this.close(host, 4010, 'replaced'); }
            this.dropGuests();
            return undefined;
        }
        if (!host) return refuse(4004, 'no host');
        if (same) { same.serializeAttachment({ role: 'none' }); this.close(same, 4010, 'replaced'); this.send(host, '-' + gid); }
        if (this.guests().filter((g) => g !== ws && g !== same).length >= MAX_GUESTS) return refuse(4009, 'full');
        this.send(host, '+' + gid);
        return undefined;
    }

    webSocketMessage(ws, msg) {
        const me = ws.deserializeAttachment();
        if (!me || me.role === 'none') return;
        if (typeof msg !== 'string' || msg.length > MAX_CHARS) { this.close(ws, 1009, 'too big'); return; }
        if (!this.allow(ws)) { this.close(ws, 4008, 'too fast'); return; }
        if (me.role === 'guest') {
            const host = this.host();
            if (host) this.send(host, 'm' + me.gid + '|' + msg);
            return;
        }
        const op = msg[0];
        if (op === 'm') {
            const cut = msg.indexOf('|');
            const g = cut > 0 && this.guest(msg.slice(1, cut));
            if (g) this.send(g, msg.slice(cut + 1));
        } else if (op === '*' || op === '!') {
            const g = this.guest(msg.slice(1));
            if (g && op === '*') this.send(g, 'ok');
            else if (g) { g.serializeAttachment({ role: 'none' }); this.close(g, 4001, 'refused'); }
        }
    }

    webSocketClose(ws) {
        const me = ws.deserializeAttachment();
        if (!me || me.role === 'none') return;
        ws.serializeAttachment({ role: 'none' });
        if (me.role === 'host') this.dropGuests();
        else { const host = this.host(); if (host) this.send(host, '-' + me.gid); }
        this.close(ws, 1000, 'bye');
    }

    webSocketError(ws) { this.webSocketClose(ws); }

    dropGuests() { for (const g of this.guests()) { g.serializeAttachment({ role: 'none' }); this.close(g, 4000, 'host left'); } }

    allow(ws) {
        const now = Date.now();
        const r = this.rate.get(ws);
        if (!r || now - r.at >= 1000) { this.rate.set(ws, { at: now, n: 1 }); return true; }
        return ++r.n <= MAX_PER_SEC;
    }

    send(ws, msg) { try { ws.send(msg); } catch (_) { /* đã đóng */ } }
    close(ws, code, why) { try { ws.close(code, why); } catch (_) { /* đã đóng */ } }
}
