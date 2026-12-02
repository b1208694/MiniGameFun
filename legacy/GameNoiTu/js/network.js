/**
 * network.js – Đấu online 1v1 qua P2P (PeerJS), không cần server riêng.
 *
 * Mô hình: người ĐANG ĐẾN LƯỢT là bên quyết định (gõ từ, hết giờ). Bên kia chỉ nhận và áp dụng.
 * Tin nhắn:
 *   hello        {name}                      guest → host khi vào phòng
 *   match_start  {rule, start, names}        host → guest, bắt đầu ván
 *   move         {word, pts}                 bên đang đến lượt gửi từ vừa nối
 *   timeout      {start}                     bên đang đến lượt hết giờ (mất 1 mạng), start = từ mở vòng mới
 *   rematch_request / leave / ping / pong
 */
const NetworkManager = {
    peer: null,
    conn: null,
    isHost: false,
    isConnected: false,
    roomCode: '',
    guestName: 'Bạn bè',
    pingMs: 0,
    pingTimer: null,
    lastRecv: 0,

    initPeer(onReady) {
        if (this.peer && !this.peer.destroyed) {
            if (onReady) onReady();
            return;
        }
        if (typeof Peer === 'undefined') {
            showToast('⚠️ Đang tải thư viện P2P, vui lòng thử lại sau 2 giây!');
            return;
        }

        const randomId = NOITU_CONFIG.PEER_PREFIX + Math.floor(100000 + Math.random() * 900000);
        this.peer = new Peer(randomId, {
            debug: 1,
            config: {
                iceServers: [
                    { urls: 'stun:stun.l.google.com:19302' },
                    { urls: 'stun:stun1.l.google.com:19302' },
                    { urls: 'stun:stun2.l.google.com:19302' },
                    { urls: 'stun:global.stun.twilio.com:3478' }
                ]
            }
        });

        this.peer.on('open', (id) => {
            this.roomCode = id.replace(NOITU_CONFIG.PEER_PREFIX, '');
            if (onReady) onReady();
        });

        // Host lắng nghe người chơi thứ 2
        this.peer.on('connection', (incoming) => {
            if (this.conn && this.conn.open) { // phòng tối đa 2 người
                incoming.on('open', () => {
                    try { incoming.send({ type: 'room_full' }); } catch (e) {}
                    setTimeout(() => incoming.close(), 200);
                });
                return;
            }
            this.conn = incoming;
            this.isHost = true;
            this.setupConnectionEvents(incoming);
        });

        this.peer.on('error', (err) => {
            console.error('[P2P] Lỗi Peer:', err);
            if (err.type === 'peer-unavailable') {
                showToast('❌ Không tìm thấy phòng! Kiểm tra lại mã 6 số.');
                const el = document.getElementById('join-status-text');
                if (el) el.textContent = '❌ Phòng không tồn tại hoặc chủ phòng đã thoát.';
            } else {
                showToast('⚠️ Lỗi kết nối P2P. Vui lòng thử lại!');
            }
        });
    },

    createRoom() {
        const statusEl = document.getElementById('room-status-text');
        if (statusEl) statusEl.textContent = 'Đang tạo mã phòng...';
        this.initPeer(() => {
            document.getElementById('room-code-display').textContent = this.roomCode;
            document.getElementById('room-created-box')?.classList.remove('hidden');
            if (statusEl) statusEl.textContent = 'Đang chờ bạn bè vào phòng (1/2)...';
        });
    },

    joinRoom(code) {
        const clean = String(code || '').replace(/\D/g, '');
        if (clean.length !== 6) {
            showToast('⚠️ Vui lòng nhập đủ 6 chữ số mã phòng!');
            return;
        }
        const joinStatus = document.getElementById('join-status-text');
        if (joinStatus) joinStatus.textContent = '⏳ Đang kết nối vào phòng...';

        this.initPeer(() => {
            this.isHost = false;
            const conn = this.peer.connect(NOITU_CONFIG.PEER_PREFIX + clean, { reliable: true });
            this.conn = conn;
            this.setupConnectionEvents(conn);
            conn.on('open', () => {
                this.isConnected = true;
                this.startPingLoop();
                conn.send({ type: 'hello', name: State.name });
                if (joinStatus) joinStatus.textContent = '✅ Đã vào phòng (2/2)! Đang chờ chủ phòng bắt đầu...';
            });
        });
    },

    setupConnectionEvents(conn) {
        conn.on('data', (data) => {
            if (!data || !data.type) return;
            this.lastRecv = Date.now();

            switch (data.type) {
                case 'leave':
                    if (conn === this.conn) this.handleOpponentLeft();
                    break;

                case 'room_full':
                    showToast('🚫 Phòng đã đủ 2 người chơi!');
                    {
                        const el = document.getElementById('join-status-text');
                        if (el) el.textContent = '🚫 Phòng này đã đủ 2 người!';
                    }
                    this.disconnect();
                    break;

                case 'hello':
                    if (!this.isHost) break;
                    this.isConnected = true;
                    this.guestName = String(data.name || 'Bạn bè').slice(0, 14);
                    this.startPingLoop();
                    showToast('🎉 Bạn bè đã vào phòng (2/2)! Bắt đầu!');
                    hostStartOnlineMatch();
                    break;

                case 'match_start':
                    if (this.isHost) break;
                    startOnlineMatchAsGuest(data);
                    break;

                case 'move':
                    onNetMove(data);
                    break;

                case 'timeout':
                    onNetTimeout(data);
                    break;

                case 'rematch_request':
                    if (!this.isHost) break;
                    showToast('🔄 Đối thủ muốn đấu lại! Bắt đầu ván mới...');
                    hostStartOnlineMatch();
                    break;

                case 'ping':
                    this.send({ type: 'pong', ts: data.ts });
                    break;

                case 'pong': {
                    this.pingMs = Math.max(1, Date.now() - data.ts);
                    const el = document.getElementById('hud-ping');
                    if (el) {
                        el.textContent = `${this.pingMs}ms`;
                        el.classList.remove('hidden');
                    }
                    break;
                }
            }
        });

        conn.on('close', () => { if (conn === this.conn) this.handleOpponentLeft(); });
        conn.on('error', () => { if (conn === this.conn) this.handleOpponentLeft(); });
    },

    handleOpponentLeft() {
        const wasConnected = this.isConnected;
        this.isConnected = false;
        this.stopPingLoop();
        if (!wasConnected) return;

        const msg = 'Đối thủ đã rời phòng hoặc mất kết nối mạng!';
        showToast('⚠️ ' + msg);
        onOpponentLeft(msg);
    },

    send(payload) {
        if (this.conn && this.conn.open) {
            try { this.conn.send(payload); } catch (e) {}
        }
    },

    startPingLoop() {
        this.stopPingLoop();
        this.lastRecv = Date.now();
        this.pingTimer = setInterval(() => {
            // Không nhận gì > 9 giây → coi như đối thủ đã thoát
            if (Date.now() - this.lastRecv > 9000) {
                this.handleOpponentLeft();
                return;
            }
            this.send({ type: 'ping', ts: Date.now() });
        }, 2500);
    },

    stopPingLoop() {
        if (this.pingTimer) {
            clearInterval(this.pingTimer);
            this.pingTimer = null;
        }
        document.getElementById('hud-ping')?.classList.add('hidden');
    },

    disconnect() {
        this.stopPingLoop();
        this.isConnected = false;
        if (this.conn) {
            const c = this.conn;
            this.conn = null; // gán null trước để handler 'close' bỏ qua
            try { if (c.open) c.send({ type: 'leave' }); } catch (e) {}
            setTimeout(() => { try { c.close(); } catch (e) {} }, 150);
        }
    },

    getShareUrl() {
        const code = this.roomCode;
        const id = NOITU_CONFIG.GAME_ID;
        try {
            if (window.parent && window.parent !== window && window.parent.location) {
                const pLoc = window.parent.location;
                if (pLoc.origin && pLoc.origin !== 'null' && !pLoc.origin.startsWith('file:')) {
                    const pathname = pLoc.pathname || '';
                    if (pathname.includes('/p/')) return `${pLoc.origin}${pathname}?room=${code}`;
                    return `${pLoc.origin}${pathname}?game=${id}&room=${code}#${id}`;
                }
            }
        } catch (e) {}

        try {
            if (window.location.origin && window.location.origin !== 'null' &&
                !window.location.origin.startsWith('file:') && window.location.pathname !== 'srcdoc') {
                return `${window.location.origin}${window.location.pathname}?room=${code}`;
            }
        } catch (e) {}

        return NOITU_CONFIG.PORTAL_FALLBACK_URL + code + '#' + id;
    },

    checkRoomFromUrl() {
        let roomParam = '';
        try { roomParam = new URLSearchParams(window.location.search).get('room') || ''; } catch (e) {}
        if (!roomParam) {
            try {
                if (window.parent && window.parent !== window && window.parent.location) {
                    roomParam = new URLSearchParams(window.parent.location.search).get('room') || '';
                }
            } catch (e) {}
        }

        if (roomParam && /^\d{6}$/.test(roomParam)) {
            State.mode = 'online';
            switchScreen('screen-room');
            document.querySelectorAll('.room-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === 'join'));
            document.getElementById('tab-create')?.classList.add('hidden');
            document.getElementById('tab-join')?.classList.remove('hidden');
            const input = document.getElementById('input-room-code');
            if (input) input.value = roomParam;
            // Không tự vào phòng: để khách nhập tên rồi tự bấm "Vào phòng"
            showToast('🔑 Đã nhận mã phòng – hãy nhập tên rồi bấm vào phòng!');
        }
    }
};
