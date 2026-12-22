// Máy chủ trung chuyển cho E2E: chạy ĐÚNG lớp RoomRelay của Worker (worker/relay.js) trên thư viện ws,
// chỉ giả phần nền Durable Object (acceptWebSocket / getWebSockets / attachment).
import { WebSocketServer } from 'ws';
import { RoomRelay, ROOM_RE } from '../../worker/relay.js';

export async function startRelayMock() {
  const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await new Promise((r) => wss.once('listening', r));
  const rooms = new Map();
  const stats = { host: 0, guest: 0, messages: 0 };
  wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://x');
    const id = url.pathname.split('/').pop();
    if (!ROOM_RE.test(id)) { ws.close(4400); return; }
    if (!rooms.has(id)) {
      const socks = [];
      rooms.set(id, new RoomRelay({
        acceptWebSocket: (s, tags) => socks.push({ s, tags }),
        getWebSockets: (tag) => socks.filter((x) => x.tags.includes(tag)).map((x) => x.s),
      }));
    }
    const room = rooms.get(id);
    let att = null;
    ws.serializeAttachment = (a) => { att = structuredClone(a); };
    ws.deserializeAttachment = () => structuredClone(att);
    const q = url.searchParams;
    stats[q.get('role')]++;
    ws.on('message', (raw) => { const m = String(raw); if (m === 'ping') { ws.send('pong'); return; } stats.messages++; room.webSocketMessage(ws, m); });
    ws.on('close', () => room.webSocketClose(ws));
    room.accept(ws, { role: q.get('role'), key: q.get('k'), gid: q.get('g') });
  });
  return {
    url: `ws://127.0.0.1:${wss.address().port}`,
    stats,
    dropAll: () => { for (const c of wss.clients) c.terminate(); },
    close: () => new Promise((r) => { for (const c of wss.clients) c.terminate(); wss.close(() => r()); }),
  };
}
