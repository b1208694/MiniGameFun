/**
 * network.js – Kết nối Online 1v1 P2P (PeerJS) & Đồng bộ Host-Authoritative
 * Giới hạn cứng tối đa 2 người chơi / 1 phòng.
 */

// TURN credentials are configured here when provisioned; never commit real secrets.
// Example: { urls: 'turn:turn.example.com:3478', username: '', credential: '' }
const SNAKE_TURN_SERVERS = [];
const SNAKE_ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeSnakeRoomCode() {
    let code = '';
    const bytes = new Uint8Array(8);
    try { crypto.getRandomValues(bytes); } catch (e) { for (let i = 0; i < 8; i++) bytes[i] = Math.random() * 256; }
    for (const byte of bytes) code += SNAKE_ROOM_ALPHABET[byte % SNAKE_ROOM_ALPHABET.length];
    return code;
}

const NetworkManager = {
    peer: null,
    conn: null,
    isHost: false,
    isConnected: false,
    roomCode: '',
    guestSkin: 'dragon',
    guestInput: { angle: Math.PI, boosting: false },
    pingMs: 0,
    pingTimer: null,
    stateSyncAccum: 0,
    inputSyncAccum: 0,
    connDead: true,        // host: kết nối guest hiện tại đã chết/chưa có → cho phép nhận kết nối mới
    guestReady: false,     // host: đã nhận 'hello' hợp lệ từ guest
    peerAway: false,       // đối thủ báo "tạm vắng" (tab bị ẩn)
    warnedLag: false,
    stateSeq: 0,           // host: số thứ tự gói state gửi đi
    lastStateSeq: -1,      // guest: số thứ tự gói state mới nhất đã nhận
    inputSeq: 0,           // guest: số thứ tự gói input
    lastInputSeq: -1,      // host: số thứ tự input mới nhất đã nhận
    lastRecv: 0,

    initPeer(onReady) {
        if (this.peer && !this.peer.destroyed) {
            if (onReady) onReady();
            return;
        }
        if (typeof MiniNet === 'undefined' || !MiniNet.isAvailable()) {
            showToast('⚠️ Đang tải thư viện P2P, vui lòng thử lại sau 2 giây!');
            return;
        }

        const randomId = 'snake-vui-' + makeSnakeRoomCode();
        // U.3.3: lớp truyền tin chung (PeerJS mặc định; Supabase Realtime khi bật cờ)
        // Rắn gửi ~55 gói/giây: dùng cờ riêng realtime_rooms_snake để không vượt hạn mức tin nhắn Realtime khi bật cờ chung
        this.peer = MiniNet.createPeer(randomId, {
            flag: 'realtime_rooms_snake',
            relay: true, // không nối thẳng được thì đi vòng qua Worker (/api/relay), không cần TURN
            peerjs: {
                debug: 1,
                config: {
                    iceServers: [
                        { urls: 'stun:stun.l.google.com:19302' },
                        { urls: 'stun:stun1.l.google.com:19302' },
                        { urls: 'stun:stun2.l.google.com:19302' },
                        { urls: 'stun:global.stun.twilio.com:3478' },
                        ...SNAKE_TURN_SERVERS
                    ]
                }
            }
        });

        this.peer.on('open', (id) => {
            this.roomCode = id.replace('snake-vui-', '');
            if (onReady) onReady();
        });

        // Host lắng nghe người chơi thứ 2 kết nối vào
        this.peer.on('connection', (incomingConn) => {
            // Ràng buộc cứng: 1 phòng chỉ nhận 1 guest. Kết nối thứ hai (kể cả khi kết nối đầu chưa mở) bị đóng.
            if (this.conn && !this.connDead) {
                incomingConn.on('open', () => {
                    try {
                        incomingConn.send({ type: 'room_full' });
                    } catch (e) {}
                    setTimeout(() => { try { incomingConn.close(); } catch (e) {} }, 200);
                });
                return;
            }

            this.conn = incomingConn;
            this.connDead = false;
            this.guestReady = false;
            this.isHost = true;
            this.setupConnectionEvents(incomingConn);

            // Guest không gửi 'hello' hợp lệ trong 10s → đóng để giải phóng chỗ
            setTimeout(() => {
                if (this.conn === incomingConn && !this.guestReady) {
                    this.connDead = true;
                    try { incomingConn.close(); } catch (e) {}
                }
            }, 10000);
        });

        this.peer.on('error', (err) => {
            console.error('[P2P] Lỗi Peer:', err);
            if (err.type === 'peer-unavailable') {
                showToast('❌ Không tìm thấy phòng! Kiểm tra lại mã 8 ký tự.');
                const joinStatus = document.getElementById('join-status-text');
                if (joinStatus) joinStatus.textContent = '❌ Phòng không tồn tại hoặc chủ phòng đã thoát.';
            } else {
                showToast('⚠️ Lỗi kết nối P2P. Vui lòng thử lại!');
            }
        });
    },

    /** @param {boolean} [isPrivate] phòng mời riêng (?host=1) thì không hiện ở "Phòng đang chờ" */
    createRoom(isPrivate) {
        const statusEl = document.getElementById('room-status-text');
        if (statusEl) statusEl.textContent = 'Đang tạo mã phòng...';

        this.initPeer(() => {
            document.getElementById('room-code-display').textContent = this.roomCode;
            document.getElementById('room-created-box')?.classList.remove('hidden');
            if (statusEl) statusEl.textContent = 'Đang chờ bạn bè vào phòng (1/2)... Giữ màn hình này mở, đừng chuyển tab nhé!';
            // Phòng công khai: đăng lên "Phòng đang chờ" để người khác thấy và bấm vào (tự gỡ khi có người vào / rời phòng)
            if (!isPrivate && this.peer && this.peer.advertise) {
                this.peer.advertise({ game: 'ransanmoi', code: this.roomCode, name: State.name || (window.PlayerName ? PlayerName.get() : '') });
            }
        });
    },

    joinRoom(code) {
        const cleanCode = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!(/^[A-HJ-NP-Z2-9]{8}$/.test(cleanCode) || /^\d{6}$/.test(cleanCode))) {
            showToast('⚠️ Vui lòng nhập đủ 8 ký tự mã phòng!');
            return;
        }

        const joinStatus = document.getElementById('join-status-text');
        if (joinStatus) joinStatus.textContent = '⏳ Đang kết nối vào phòng...';
        if (this.peer && this.peer.unadvertise) this.peer.unadvertise(); // đi vào phòng người khác: gỡ phòng mình khỏi danh sách

        this.initPeer(() => {
            const targetId = 'snake-vui-' + cleanCode;
            this.isHost = false;
            const conn = this.peer.connect(targetId, { reliable: true }); // kênh tin cậy: không mất match_start/game_over
            this.conn = conn;
            this.connDead = false;
            this.setupConnectionEvents(conn);

            conn.on('open', () => {
                this.isConnected = true;
                this.startPingLoop();
                conn.send({ type: 'hello', skin: State.skin, name: State.name });
                if (joinStatus) joinStatus.textContent = '✅ Đã vào phòng (2/2)! Đang bắt đầu...';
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
            // Bỏ qua gói không đúng dạng / không phải từ kết nối hiện tại
            if (conn !== this.conn) return;
            if (!data || typeof data !== 'object' || Array.isArray(data) || typeof data.type !== 'string') return;
            this.lastRecv = Date.now();
            this.warnedLag = false;

            if (data.type === 'leave') {
                this.handleOpponentLeft('left');
                return;
            }

            if (data.type === 'away') {
                // Đối thủ tạm vắng (tab bị ẩn) → nới timeout, báo người chơi
                this.peerAway = data.away === true;
                if (this.peerAway) showToast('⏸️ Đối thủ tạm vắng (đang chuyển tab)... chờ một chút!');
                else showToast('▶️ Đối thủ đã quay lại!');
                return;
            }

            if (data.type === 'room_full') {
                showToast('🚫 Phòng đã đủ 2 người chơi!');
                const joinStatus = document.getElementById('join-status-text');
                if (joinStatus) joinStatus.textContent = '🚫 Phòng này đã đủ 2 người!';
                this.disconnect();
                return;
            }

            if (data.type === 'hello') {
                // Chỉ host, chỉ nhận 1 lần, và chỉ khi đang ở phòng chờ (không đang chơi)
                if (!this.isHost || this.guestReady || GameLoop.running) return;
                this.guestReady = true;
                this.isConnected = true;
                this.guestSkin = isValidSkinKey(data.skin) ? data.skin : 'dragon';
                State.oppName = typeof data.name === 'string' ? data.name.slice(0, 14) : '';
                if (this.guestSkin === State.skin) {
                    this.guestSkin = Object.keys(SKINS).find((k) => k !== State.skin) || 'dragon';
                }
                this.startPingLoop();
                showToast('🎉 Bạn bè đã vào phòng (2/2)! Bắt đầu!');

                // Gửi lệnh bắt đầu cho Guest
                this.send({
                    type: 'match_start',
                    rule: State.rule,
                    hostSkin: State.skin,
                    guestSkin: this.guestSkin,
                    hostName: State.name
                });
                startOnlineMatchAsHost(this.guestSkin);
                return;
            }

            if (data.type === 'match_start') {
                // Guest chỉ nhận khi chưa có ván đang chạy; dữ liệu phải hợp lệ
                if (this.isHost || GameLoop.running) return;
                if (!isValidSkinKey(data.hostSkin) || !isValidSkinKey(data.guestSkin)) return;
                if (data.rule !== 'survival' && data.rule !== 'timed') return;
                State.oppName = typeof data.hostName === 'string' ? data.hostName.slice(0, 14) : '';
                State.mode = 'online_p2p';
                State.rule = data.rule;
                this.lastStateSeq = -1;
                startOnlineMatchAsGuest(data.hostSkin, data.guestSkin);
                return;
            }

            if (data.type === 'input') {
                if (!this.isHost) return;
                // angle phải là số hữu hạn; sai thì bỏ cả gói (tránh Infinity/NaN làm treo/bất tử)
                if (typeof data.angle !== 'number' || !Number.isFinite(data.angle)) return;
                if (Number.isFinite(data.seq)) {
                    if (data.seq <= this.lastInputSeq) return; // gói cũ đến muộn
                    this.lastInputSeq = data.seq;
                }
                this.guestInput.angle = normalizeAngle(data.angle);
                this.guestInput.boosting = data.boosting === true;
                return;
            }

            if (data.type === 'state') {
                if (this.isHost) return;
                if (Number.isFinite(data.seq)) {
                    if (data.seq <= this.lastStateSeq) return;
                    this.lastStateSeq = data.seq;
                }
                applyHostStateSnapshot(data);
                return;
            }

            if (data.type === 'game_over') {
                if (this.isHost || !GameLoop.running) return;
                if (!REASON_CODES.includes(data.code)) return;
                const who = data.who === 'p1' || data.who === 'p2' ? data.who : null;
                const isGuestWin = data.winner === 'guest' ? true : data.winner === 'draw' ? 'draw' : false;
                if (GameLoop.snakes[0]) GameLoop.snakes[0].score = safeNum(data.s1, 0, 100000, 0) | 0;
                if (GameLoop.snakes[1]) GameLoop.snakes[1].score = safeNum(data.s2, 0, 100000, 0) | 0;
                endMatch(isGuestWin, { code: data.code, who }, true);
                return;
            }

            if (data.type === 'rematch_request') {
                // Host chỉ nhận khi ván đã kết thúc và guest còn kết nối
                if (!this.isHost || !this.isConnected || !GameLoop.matchEnded || GameLoop.running) return;
                showToast('🔄 Đối thủ muốn đấu lại! Bắt đầu ván mới...');
                document.getElementById('modal-result')?.classList.add('hidden');
                this.send({
                    type: 'match_start',
                    rule: State.rule,
                    hostSkin: State.skin,
                    guestSkin: this.guestSkin,
                    hostName: State.name
                });
                startOnlineMatchAsHost(this.guestSkin);
                return;
            }

            if (data.type === 'ping') {
                if (Number.isFinite(data.ts)) this.send({ type: 'pong', ts: data.ts });
                return;
            }

            if (data.type === 'pong') {
                if (!Number.isFinite(data.ts)) return;
                this.pingMs = Math.min(9999, Math.max(1, Date.now() - data.ts));
                const pingEl = document.getElementById('hud-ping');
                if (pingEl) {
                    pingEl.textContent = `${this.pingMs}ms`;
                    pingEl.classList.remove('hidden');
                }
            }
        });

        conn.on('close', () => {
            if (conn !== this.conn) return; // kết nối cũ, bỏ qua
            this.connDead = true;
            this.handleOpponentLeft('left');
        });
        conn.on('error', () => {
            if (conn !== this.conn) return;
            this.connDead = true;
            this.handleOpponentLeft('left');
        });
    },

    // Xử lý khi đối thủ rời phòng / mất kết nối (đang chơi, đang xem kết quả hoặc đang ở phòng chờ)
    // code: 'left' (rời/đóng kết nối) | 'net' (quá thời gian chờ). Thắng kiểu này KHÔNG gửi điểm lên Portal.
    handleOpponentLeft(code = 'left') {
        const wasConnected = this.isConnected;
        this.isConnected = false;
        this.guestReady = false;
        this.peerAway = false;
        this.stopPingLoop();
        if (!wasConnected) return;

        const msg = reasonText({ code }, true);
        showToast('⚠️ ' + msg);

        if (GameLoop.running) {
            endMatch(true, { code }, true, { noScore: true });
            this.markResultOpponentLeft(msg);
            return;
        }

        const modal = document.getElementById('modal-result');
        if (typeof ResultScreen !== 'undefined' && ResultScreen.isOpen()) {
            this.markResultOpponentLeft(msg);
        } else if (modal && !modal.classList.contains('hidden')) {
            this.markResultOpponentLeft(msg);
        } else if (!document.getElementById('screen-game')?.classList.contains('hidden')) {
            // Đang ở màn game nhưng không có modal (vd: đang đếm ngược) → về menu
            stopMatch();
            document.getElementById('countdown-overlay')?.classList.add('hidden');
            this.disconnect();
            switchScreen('screen-menu');
        }
    },

    // Vô hiệu hóa nút "Đấu lại" vì không còn đối thủ trong phòng
    markResultOpponentLeft(msg) {
        const sub = document.getElementById('result-subtitle');
        if (sub) sub.textContent = msg;
        const btn = document.getElementById('btn-play-again');
        if (btn) {
            btn.disabled = true;
            btn.style.opacity = '0.45';
            btn.style.pointerEvents = 'none';
        }
        const sharedReplay = document.querySelector('.rs-replay');
        if (sharedReplay && typeof ResultScreen !== 'undefined' && ResultScreen.isOpen()) {
            sharedReplay.disabled = true;
            sharedReplay.textContent = '\u0110\u1ed1i th\u1ee7 \u0111\u00e3 r\u1eddi';
        }
    },

    send(payload) {
        if (this.conn && this.conn.open) {
            try {
                // Tin nhẹ (state/input) bỏ qua nếu hàng đợi gửi đang dồn ứ → tránh trễ tích lũy
                if (payload.type === 'state' || payload.type === 'input') {
                    const dc = this.conn.dataChannel;
                    if (dc && dc.bufferedAmount > 65536) return;
                }
                this.conn.send(payload);
            } catch (e) {}
        }
    },

    startPingLoop() {
        this.stopPingLoop();
        this.lastRecv = Date.now();
        this.warnedLag = false;
        this.pingTimer = setInterval(() => {
            const silent = Date.now() - this.lastRecv;
            // Đối thủ báo tạm vắng → chờ tối đa 60s; bình thường 15s (cảnh báo từ 8s)
            const limit = this.peerAway ? 60000 : 15000;
            if (silent > limit) {
                this.handleOpponentLeft('net');
                return;
            }
            if (!this.peerAway && silent > 8000 && !this.warnedLag) {
                this.warnedLag = true;
                showToast('📶 Mất tín hiệu từ đối thủ... đang chờ kết nối lại!');
            }
            this.send({ type: 'ping', ts: Date.now() });
        }, 2000);
    },

    stopPingLoop() {
        if (this.pingTimer) {
            clearInterval(this.pingTimer);
            this.pingTimer = null;
        }
        const pingEl = document.getElementById('hud-ping');
        if (pingEl) pingEl.classList.add('hidden');
    },

    // Tab của mình bị ẩn/hiện: báo "tạm vắng" cho đối thủ
    notifyAway(away) {
        if (!this.isConnected) return;
        this.send({ type: 'away', away: !!away });
        if (!away) {
            // Vừa quay lại: timer bị trình duyệt làm chậm khi ẩn nên không tính là mất tín hiệu
            this.lastRecv = Date.now();
            this.warnedLag = false;
        }
    },

    disconnect() {
        this.stopPingLoop();
        this.isConnected = false;
        this.guestReady = false;
        this.peerAway = false;
        this.connDead = true;
        if (this.conn) {
            const c = this.conn;
            this.conn = null; // gán null trước để handler 'close' bỏ qua
            try { if (c.open) c.send({ type: 'leave' }); } catch (e) {}
            setTimeout(() => { try { c.close(); } catch (e) {} }, 150);
        }
        // Rời phòng: hủy peer để giải phóng mã phòng/ICE (đợi chút cho gói 'leave' kịp gửi)
        if (this.peer) {
            const p = this.peer;
            this.peer = null;
            this.roomCode = '';
            setTimeout(() => { try { p.destroy(); } catch (e) {} }, 300);
        }
    },

    getShareUrl() {
        const code = this.roomCode;
        try {
            if (window.parent && window.parent !== window && window.parent.location) {
                const pLoc = window.parent.location;
                if (pLoc.origin && pLoc.origin !== 'null' && !pLoc.origin.startsWith('file:')) {
                    const pathname = pLoc.pathname || '';
                    if (pathname.includes('/p/')) {
                        return `${pLoc.origin}${pathname}?room=${code}`;
                    }
                    return `${pLoc.origin}${pathname}?game=ransanmoi&room=${code}#ransanmoi`;
                }
            }
        } catch (e) {}

        try {
            if (window.location.origin && window.location.origin !== 'null' && !window.location.origin.startsWith('file:') && window.location.pathname !== 'srcdoc') {
                return `${window.location.origin}${window.location.pathname}?room=${code}`;
            }
        } catch (e) {}

        return `${window.location.href.split(/[?#]/)[0]}?room=${code}`;
    },

    checkRoomFromUrl() {
        let roomParam = '';
        try {
            const urlParams = new URLSearchParams(window.location.search);
            roomParam = urlParams.get('room') || '';
        } catch (e) {}

        if (!roomParam) {
            try {
                if (window.parent && window.parent !== window && window.parent.location) {
                    const pParams = new URLSearchParams(window.parent.location.search);
                    roomParam = pParams.get('room') || '';
                }
            } catch (e) {}
        }

        if (roomParam && (/^[A-HJ-NP-Z2-9]{8}$/i.test(roomParam) || /^\d{6}$/.test(roomParam))) {
            State.mode = 'online_p2p';
            document.querySelectorAll('.mode-card').forEach((c) => {
                c.classList.toggle('active', c.dataset.mode === 'online_p2p');
            });
            document.getElementById('difficulty-section')?.classList.add('hidden');
            switchScreen('screen-room');

            // Chuyển sang tab Nhập Mã Phòng & tự kết nối
            document.querySelectorAll('.room-tab').forEach((t) => {
                t.classList.toggle('active', t.dataset.tab === 'join');
            });
            document.getElementById('tab-create')?.classList.add('hidden');
            document.getElementById('tab-join')?.classList.remove('hidden');

            const input = document.getElementById('input-room-code');
            if (input) input.value = roomParam.toUpperCase();
            // Không tự vào phòng: để khách nhập tên rồi tự bấm "Vào phòng"
            showToast('🔑 Đã nhận mã phòng – hãy nhập tên rồi bấm vào phòng!');
        } else if (window.MiniNet && MiniNet.takeHostIntent()) {
            // U.6.5 "Mời bạn" từ Portal (?host=1): mở sẵn phòng riêng để gửi link mời
            State.mode = 'online_p2p';
            document.querySelectorAll('.mode-card').forEach((c) => c.classList.toggle('active', c.dataset.mode === 'online_p2p'));
            document.getElementById('difficulty-section')?.classList.add('hidden');
            switchScreen('screen-room');
            document.querySelectorAll('.room-tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === 'create'));
            document.getElementById('tab-create')?.classList.remove('hidden');
            document.getElementById('tab-join')?.classList.add('hidden');
            this.createRoom(true);
        }
    }
};
