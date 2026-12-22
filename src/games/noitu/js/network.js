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
// TURN credentials go in this array when provisioned; never commit real secrets.
// Example: { urls: 'turn:turn.example.com:3478', username: '', credential: '' }
const NOITU_TURN_SERVERS = [];
const NOITU_ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeNoituRoomCode() {
    let code = '';
    const bytes = new Uint8Array(8);
    try { crypto.getRandomValues(bytes); } catch (e) { for (let i = 0; i < 8; i++) bytes[i] = Math.random() * 256; }
    for (const byte of bytes) code += NOITU_ROOM_ALPHABET[byte % NOITU_ROOM_ALPHABET.length];
    return code;
}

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
    peerAway: false,
    hosting: false,   // true khi đang ở phòng chờ do mình tạo

    initPeer(onReady) {
        if (this.peer && !this.peer.destroyed) {
            if (onReady) onReady();
            return;
        }
        if (typeof MiniNet === 'undefined' || !MiniNet.isAvailable()) {
            showToast('⚠️ Đang tải thư viện P2P, vui lòng thử lại sau 2 giây!');
            return;
        }

        const randomId = NOITU_CONFIG.PEER_PREFIX + makeNoituRoomCode();
        // U.3.3: lớp truyền tin chung (mặc định qua Supabase Realtime, lỗi thì lùi về PeerJS; tắt bằng cờ rooms_via_server)
        this.peer = MiniNet.createPeer(randomId, {
            flag: 'rooms_via_server', flagDefault: true,
            peerjs: {
                debug: 1,
                config: {
                    iceServers: [
                        { urls: 'stun:stun.l.google.com:19302' },
                        { urls: 'stun:stun1.l.google.com:19302' },
                        { urls: 'stun:stun2.l.google.com:19302' },
                        { urls: 'stun:global.stun.twilio.com:3478' },
                        ...NOITU_TURN_SERVERS
                    ]
                }
            }
        });

        this.peer.on('open', (id) => {
            this.roomCode = id.replace(NOITU_CONFIG.PEER_PREFIX, '');
            if (onReady) onReady();
        });

        // Host lắng nghe người chơi thứ 2
        this.peer.on('connection', (incoming) => {
            // Chỉ nhận khi mình đang chủ động tạo phòng và chưa có khách; kết nối thứ 2 bị đóng
            if (!this.hosting || this.conn) {
                incoming.on('open', () => {
                    try { incoming.send({ type: 'room_full' }); } catch (e) {}
                    setTimeout(() => { try { incoming.close(); } catch (e) {} }, 200);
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
                showToast('❌ Không tìm thấy phòng! Kiểm tra lại mã 8 ký tự.');
                const el = document.getElementById('join-status-text');
                if (el) el.textContent = '❌ Phòng không tồn tại hoặc chủ phòng đã thoát.';
            } else {
                showToast('⚠️ Lỗi kết nối P2P. Vui lòng thử lại!');
            }
        });
    },

    /** @param {boolean} [isPrivate] phòng mời riêng (?host=1) thì không hiện ở "Phòng đang chờ" */
    createRoom(isPrivate) {
        const statusEl = document.getElementById('room-status-text');
        if (statusEl) statusEl.textContent = 'Đang tạo mã phòng...';
        this.hosting = true;
        this.initPeer(() => {
            document.getElementById('room-code-display').textContent = this.roomCode;
            document.getElementById('room-created-box')?.classList.remove('hidden');
            if (statusEl) statusEl.textContent = 'Đang chờ bạn bè vào phòng (1/2)... Giữ màn hình này mở, đừng chuyển tab nhé!';
            // Phòng công khai: đăng lên "Phòng đang chờ" để người khác thấy và bấm vào (tự gỡ khi có người vào / rời phòng)
            if (!isPrivate && this.peer && this.peer.advertise) {
                this.peer.advertise({ game: 'noitu', code: this.roomCode, name: State.name || (window.PlayerName ? PlayerName.get() : '') });
            }
        });
    },

    joinRoom(code) {
        const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!(/^[A-HJ-NP-Z2-9]{8}$/.test(clean) || /^\d{6}$/.test(clean))) {
            showToast('⚠️ Vui lòng nhập đủ 8 ký tự mã phòng!');
            return;
        }
        const joinStatus = document.getElementById('join-status-text');
        if (joinStatus) joinStatus.textContent = '⏳ Đang kết nối vào phòng...';
        // Đang mở phòng riêng mà đi vào phòng người khác: thôi chờ, gỡ phòng mình khỏi danh sách
        this.hosting = false;
        if (this.peer && this.peer.unadvertise) this.peer.unadvertise();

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
            // Không mở được kết nối trong 15 giây (chủ phòng ở tab nền / mạng chặn P2P): báo rõ thay vì "Đang kết nối..." mãi
            setTimeout(() => {
                if (this.conn !== conn || conn.open) return;
                try { conn.close(); } catch (e) {}
                this.conn = null;
                this.isConnected = false;
                if (joinStatus) joinStatus.textContent = '❌ Không kết nối được (quá 15 giây). Chủ phòng cần đang mở màn hình phòng chờ trên máy/trình duyệt khác (tab chạy nền sẽ bị tạm dừng), hoặc mạng đang chặn kết nối trực tiếp — thử đổi Wi-Fi/4G.';
                showToast('❌ Không vào được phòng, thử lại nhé!');
            }, 15000);
        });
    },

    setupConnectionEvents(conn) {
        conn.on('data', (data) => {
            // Chỉ nhận từ kết nối hiện tại; dữ liệu phải là object có `type` kiểu chuỗi ngắn
            if (conn !== this.conn) return;
            if (!data || typeof data !== 'object' || typeof data.type !== 'string' || data.type.length > 24) return;
            this.lastRecv = Date.now();

            switch (data.type) {
                case 'leave':
                    if (conn === this.conn) this.handleOpponentLeft();
                    break;

                case 'away':
                    this.peerAway = data.away === true;
                    showToast(this.peerAway ? '\u23f8\ufe0f đ\u1ed1i th\u1ee7 t\u1ea1m v\u1eafng (đang chuy\u1ec3n tab)...' : '\u25b6\ufe0f đ\u1ed1i th\u1ee7 đ\u00e3 quay l\u1ea1i!');
                    break;

                case 'room_full':
                    showToast('🚫 Phòng đã đủ 2 người chơi!');
                    {
                        const el = document.getElementById('join-status-text');
                        if (el) el.textContent = '🚫 Phòng này đã đủ 2 người!';
                    }
                    this.disconnect();
                    break;

                case 'hello': {
                    // Chỉ nhận khi host đang ở phòng chờ online, chưa có khách và chưa có ván
                    const roomVisible = !document.getElementById('screen-room')?.classList.contains('hidden');
                    if (!this.isHost || this.isConnected || !roomVisible || State.mode !== 'online') break;
                    this.isConnected = true;
                    this.guestName = (typeof data.name === 'string' ? data.name : '').replace(/[\x00-\x1f<>]/g, '').trim().slice(0, 14) || 'Bạn bè';
                    this.startPingLoop();
                    showToast('🎉 Bạn bè đã vào phòng (2/2)! Bắt đầu!');
                    hostStartOnlineMatch();
                    break;
                }

                case 'match_start':
                    if (this.isHost || !this.isConnected) break;
                    startOnlineMatchAsGuest(data);
                    break;

                case 'move':
                    onNetMove(data);
                    break;

                case 'timeout':
                    onNetTimeout(data);
                    break;

                case 'rematch_request':
                    // Chỉ host, khi ván đã kết thúc và đang còn kết nối
                    if (!this.isHost || !this.isConnected || !M || !M.over || M.mode !== 'online') break;
                    showToast('🔄 Đối thủ muốn đấu lại! Bắt đầu ván mới...');
                    hostStartOnlineMatch();
                    break;

                case 'ping':
                    this.send({ type: 'pong', ts: Number(data.ts) || 0 });
                    break;

                case 'pong': {
                    this.pingMs = Math.min(9999, Math.max(1, Date.now() - (Number(data.ts) || Date.now())));
                    const el = document.getElementById('hud-ping');
                    if (el) {
                        el.textContent = `${this.pingMs}ms`;
                        el.classList.remove('hidden');
                    }
                    break;
                }
            }
        });

        const onGone = () => {
            if (conn !== this.conn) return;
            this.handleOpponentLeft();
            this.conn = null; // giải phóng chỗ (khách rớt trước khi vào ván không khóa phòng)
        };
        conn.on('close', onGone);
        conn.on('error', onGone);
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
            if (Date.now() - this.lastRecv > (this.peerAway ? 60000 : 9000)) {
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

    notifyAway(away) {
        if (this.isConnected) this.send({ type: 'away', away: !!away });
        if (!away) this.lastRecv = Date.now();
    },

    disconnect() {
        this.stopPingLoop();
        this.peerAway = false;
        this.isConnected = false;
        this.hosting = false;
        this.isHost = false;
        const c = this.conn;
        const p = this.peer;
        this.conn = null; // gán null trước để handler 'close' bỏ qua
        this.peer = null;
        this.roomCode = '';
        document.getElementById('room-created-box')?.classList.add('hidden');
        try { if (c && c.open) c.send({ type: 'leave' }); } catch (e) {}
        // Trì hoãn chút để tin 'leave' kịp gửi, rồi hủy peer để mã phòng không còn sống
        setTimeout(() => {
            try { if (c) c.close(); } catch (e) {}
            try { if (p && !p.destroyed) p.destroy(); } catch (e) {}
        }, 150);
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

        return `${window.location.href.split(/[?#]/)[0]}?room=${code}#${id}`;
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

        if (roomParam && (/^[A-HJ-NP-Z2-9]{8}$/i.test(roomParam) || /^\d{6}$/.test(roomParam))) {
            State.mode = 'online';
            switchScreen('screen-room');
            document.querySelectorAll('.room-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === 'join'));
            document.getElementById('tab-create')?.classList.add('hidden');
            document.getElementById('tab-join')?.classList.remove('hidden');
            const input = document.getElementById('input-room-code');
            if (input) input.value = roomParam.toUpperCase();
            // Không tự vào phòng: để khách nhập tên rồi tự bấm "Vào phòng"
            showToast('🔑 Đã nhận mã phòng – hãy nhập tên rồi bấm vào phòng!');
        } else if (window.MiniNet && MiniNet.takeHostIntent()) {
            // U.6.5 "Mời bạn" từ Portal (?host=1): mở sẵn phòng riêng để gửi link mời
            State.mode = 'online';
            document.querySelectorAll('.mode-card').forEach((c) => c.classList.toggle('active', c.dataset.mode === 'online'));
            switchScreen('screen-room');
            document.querySelectorAll('.room-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === 'create'));
            document.getElementById('tab-create')?.classList.remove('hidden');
            document.getElementById('tab-join')?.classList.add('hidden');
            this.createRoom(true);
        }
    }
};
