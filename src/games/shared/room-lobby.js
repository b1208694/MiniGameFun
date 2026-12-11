/**
 * room-lobby.js - Danh sách "Phòng đang chờ" cho game đấu online 2 người (Caro, Rắn, Nối Từ).
 * Cần net-room.js (MiniNet.watchRooms) nạp trước.
 *
 *   RoomLobby.mount(el, { game, onJoin(code), valid(code)?, exclude()? })  → { stop(), refresh() }
 *     - Chỉ mở kết nối khi `el` đang hiện trên màn hình (ẩn tab / đổi màn → tự ngắt).
 *     - valid(code): mã từ người khác phải khớp mẫu mã của game, không khớp thì bỏ qua.
 *     - exclude(): mã phòng của chính mình (không hiện).
 *   RoomLobby.ago(ms) → "vừa tạo" | "2 phút trước"...
 * Phía chủ phòng: peer.advertise({ game, code, name, info }) trong net-room.js.
 */
(function (global) {
    'use strict';

    const CSS = '.rl{margin:0 0 14px;padding:12px;border:2px solid var(--cp-edge,rgba(42,27,93,.25));border-radius:16px;background:var(--cp-paper,rgba(255,255,255,.7));color:var(--cp-ink,inherit);text-align:left}'
        + '.rl-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px}'
        + '.rl-title{margin:0;font:800 1rem/1.2 var(--cp-font-display,system-ui,sans-serif)}'
        + '.rl-status{font-size:.8rem;font-weight:700;opacity:.75}'
        + '.rl-dot{display:inline-block;width:8px;height:8px;margin-right:6px;border-radius:50%;background:#9CA3AF;vertical-align:middle}'
        + '.rl.is-live .rl-dot{background:#22C55E;box-shadow:0 0 0 3px rgba(34,197,94,.25)}'
        + '.rl-list{display:grid;gap:6px;max-height:min(46vh,320px);margin:0;padding:0;overflow:auto;list-style:none}'
        + '.rl-item{display:flex;align-items:center;gap:10px;padding:6px 6px 6px 10px;border-radius:12px;background:rgba(124,92,255,.08)}'
        + '.rl-who{flex:1;min-width:0}'
        + '.rl-name{display:block;overflow:hidden;font-weight:800;text-overflow:ellipsis;white-space:nowrap}'
        + '.rl-meta{display:block;overflow:hidden;font-size:.78rem;opacity:.75;text-overflow:ellipsis;white-space:nowrap}'
        + '.rl-join{flex:none;min-width:72px;min-height:44px;padding:0 14px;border:2px solid var(--cp-edge,#2A1B5D);border-radius:999px;background:var(--cp-mint,#22C55E);color:var(--ink-fixed,#1B1240);font:800 .95rem var(--cp-font-display,system-ui,sans-serif);cursor:pointer}'
        + '.rl-join:disabled{opacity:.6;cursor:default}'
        + '.rl-join:focus-visible{outline:3px solid var(--cp-violet,#7C5CFF);outline-offset:2px}'
        + '.rl-empty{margin:4px 0 0;font-size:.88rem;opacity:.8}'
        + '.rl-empty[hidden],.rl-list[hidden]{display:none}';

    function injectCss() {
        if (document.getElementById('rl-style')) return;
        const st = document.createElement('style');
        st.id = 'rl-style';
        st.textContent = CSS;
        document.head.appendChild(st);
    }

    function ago(since) {
        const s = Math.max(0, Math.round((Date.now() - since) / 1000));
        if (s < 45) return 'vừa tạo';
        const m = Math.round(s / 60);
        if (m < 60) return 'chờ ' + m + ' phút';
        return 'chờ ' + Math.round(m / 60) + ' giờ';
    }

    function mount(el, opts) {
        if (!el || !global.MiniNet || !global.MiniNet.watchRooms) return { stop() {}, refresh() {} };
        opts = opts || {};
        injectCss();
        el.classList.add('rl');
        el.innerHTML = '<div class="rl-head"><h3 class="rl-title"><span class="rl-dot" aria-hidden="true"></span>Phòng đang chờ</h3><span class="rl-status" aria-live="polite"></span></div>'
            + '<ul class="rl-list" hidden></ul><p class="rl-empty"></p>';
        const statusEl = el.querySelector('.rl-status');
        const listEl = el.querySelector('.rl-list');
        const emptyEl = el.querySelector('.rl-empty');
        let watcher = null, last = { status: 'connecting', rooms: [] }, tick = 0, visible = false;

        function render() {
            const own = typeof opts.exclude === 'function' ? String(opts.exclude() || '') : '';
            const rooms = last.rooms.filter((r) => r.code !== own && (!opts.valid || opts.valid(r.code)));
            el.classList.toggle('is-live', last.status === 'ok');
            statusEl.textContent = last.status === 'ok' ? (rooms.length ? rooms.length + ' phòng' : '') : last.status === 'connecting' ? 'Đang tải…' : '';
            listEl.textContent = '';
            rooms.forEach((r) => {
                const li = document.createElement('li');
                li.className = 'rl-item';
                const who = document.createElement('span');
                who.className = 'rl-who';
                const name = document.createElement('span');
                name.className = 'rl-name';
                name.textContent = '👤 ' + (r.name || 'Người chơi');
                const meta = document.createElement('span');
                meta.className = 'rl-meta';
                meta.textContent = [ago(r.since), r.info, 'Mã ' + r.code].filter(Boolean).join(' · ');
                who.append(name, meta);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'rl-join';
                btn.textContent = 'Vào';
                btn.setAttribute('aria-label', 'Vào phòng của ' + (r.name || 'người chơi') + ', mã ' + r.code);
                btn.addEventListener('click', () => {
                    listEl.querySelectorAll('.rl-join').forEach((b) => { b.disabled = true; });
                    btn.textContent = '…';
                    setTimeout(() => { listEl.querySelectorAll('.rl-join').forEach((b) => { b.disabled = false; }); btn.textContent = 'Vào'; }, 4000);
                    try { opts.onJoin && opts.onJoin(r.code); } catch (e) { setTimeout(() => { throw e; }); }
                });
                li.append(who, btn);
                listEl.appendChild(li);
            });
            listEl.hidden = !rooms.length;
            emptyEl.hidden = Boolean(rooms.length);
            emptyEl.textContent = last.status === 'offline'
                ? 'Chưa tải được danh sách phòng (kiểm tra mạng). Bạn vẫn có thể nhập mã phòng bên dưới.'
                : last.status === 'connecting' ? 'Đang tìm phòng…' : 'Chưa có phòng nào đang chờ. Hãy tạo phòng mới để người khác vào cùng chơi!';
        }

        function start() {
            if (watcher) return;
            watcher = global.MiniNet.watchRooms(opts.game, (st) => { last = st; render(); });
            tick = setInterval(render, 20000);
        }
        function stop() {
            if (watcher) { watcher.stop(); watcher = null; }
            clearInterval(tick);
            last = { status: 'connecting', rooms: [] };
        }

        render();
        // Chỉ giữ kết nối khi danh sách đang hiện; tab bị ẩn (display:none) thì ngắt
        if ('IntersectionObserver' in global) {
            new IntersectionObserver((entries) => {
                visible = entries.some((e) => e.isIntersecting);
                if (visible && !document.hidden) start(); else stop();
                render();
            }).observe(el);
        } else start();
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) { stop(); render(); } else if (visible) start();
        });

        return { stop() { stop(); render(); }, refresh: render };
    }

    global.RoomLobby = { mount, ago };
})(window);
