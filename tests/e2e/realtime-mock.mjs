// Máy chủ giả Supabase Realtime (giao thức kênh Phoenix, JSON vsn 1.0.0) chỉ dùng cho E2E (U.3.3).
// Hỗ trợ đủ phần MiniNet dùng: phx_join/phx_leave, heartbeat, broadcast (self:false), presence track/untrack
// với presence_state / presence_diff. Không kiểm tra apikey; KHÔNG dùng cho môi trường thật.
import { WebSocketServer } from 'ws';

export async function startRealtimeMock() {
  const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
  await new Promise((resolve) => wss.once('listening', resolve));
  const topics = new Map(); // topic -> Map(ws -> { key, joinRef, metas: [] })
  const stats = { joins: 0, broadcasts: 0, events: [] };
  let refSeq = 0;

  const send = (ws, msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); };
  const reply = (ws, msg, response = {}, status = 'ok') =>
    send(ws, { topic: msg.topic, event: 'phx_reply', payload: { status, response }, ref: msg.ref, join_ref: msg.join_ref ?? null });

  function presenceState(topic) {
    const out = {};
    for (const m of (topics.get(topic) || new Map()).values()) {
      if (!m.metas.length) continue;
      out[m.key] = { metas: (out[m.key]?.metas || []).concat(m.metas) };
    }
    return out;
  }
  function fanout(topic, msg, except) {
    for (const ws of (topics.get(topic) || new Map()).keys()) if (ws !== except) send(ws, msg);
  }
  function untrack(topic, ws) {
    const members = topics.get(topic);
    const m = members && members.get(ws);
    if (!m || !m.metas.length) return;
    const leaves = { [m.key]: { metas: m.metas } };
    m.metas = [];
    fanout(topic, { topic, event: 'presence_diff', payload: { joins: {}, leaves }, ref: null });
  }
  function leave(topic, ws) {
    untrack(topic, ws);
    const members = topics.get(topic);
    if (members) { members.delete(ws); if (!members.size) topics.delete(topic); }
  }

  wss.on('connection', (ws) => {
    const joined = new Set();
    ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      const { topic, event, payload } = msg;
      stats.events.push(event);
      if (topic === 'phoenix' && event === 'heartbeat') { reply(ws, msg); return; }
      if (event === 'phx_join') {
        stats.joins++;
        const key = payload?.config?.presence?.key || ('anon-' + (++refSeq));
        if (!topics.has(topic)) topics.set(topic, new Map());
        // Giống máy chủ thật: thiếu join_ref thì mọi tin sau bị bỏ qua, thiếu presence.enabled thì không có presence_state
        const strictOk = msg.join_ref != null && msg.join_ref === msg.ref;
        topics.get(topic).set(ws, { key, joinRef: msg.join_ref || msg.ref, metas: [], strictOk });
        joined.add(topic);
        reply(ws, msg, { postgres_changes: [] });
        if (payload?.config?.presence?.enabled === true) send(ws, { topic, event: 'presence_state', payload: presenceState(topic), ref: null });
        return;
      }
      if (!joined.has(topic)) { reply(ws, msg, { reason: 'unmatched topic' }, 'error'); return; }
      if (event === 'phx_leave') { joined.delete(topic); leave(topic, ws); reply(ws, msg); return; }
      if (!topics.get(topic).get(ws).strictOk) return;
      if (event === 'broadcast') {
        stats.broadcasts++;
        fanout(topic, { topic, event: 'broadcast', payload, ref: null }, ws); // self: false
        return;
      }
      if (event === 'presence') {
        const m = topics.get(topic).get(ws);
        if (payload?.event === 'track') {
          untrack(topic, ws);
          const meta = { ...(payload.payload || {}), phx_ref: 'ref' + (++refSeq) };
          m.metas = [meta];
          fanout(topic, { topic, event: 'presence_diff', payload: { joins: { [m.key]: { metas: [meta] } }, leaves: {} }, ref: null });
        } else if (payload?.event === 'untrack') {
          untrack(topic, ws);
        }
        reply(ws, msg);
      }
    });
    ws.on('close', () => { for (const t of joined) leave(t, ws); joined.clear(); });
  });

  const { port } = wss.address();
  return {
    url: `ws://127.0.0.1:${port}/realtime/v1/websocket?apikey=test&vsn=1.0.0`,
    stats,
    topics,
    /** Cắt mọi kết nối (giả điện thoại chuyển app / rớt mạng); máy khách phải tự nối lại. */
    dropAll: () => { for (const c of wss.clients) c.terminate(); },
    close: () => new Promise((resolve) => { for (const c of wss.clients) c.terminate(); wss.close(() => resolve()); }),
  };
}
