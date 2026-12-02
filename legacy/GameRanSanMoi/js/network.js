/**
 * network.js – Kết nối Online 1v1 P2P (PeerJS) & Đồng bộ Host-Authoritative
 * Giới hạn cứng tối đa 2 người chơi / 1 phòng.
 */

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

    initPeer(onReady) {
        if (this.peer && !this.peer.destroyed) {
            if (onReady) onReady();
            return;
        }
        if (typeof Peer === 'undefined') {
            showToast('⚠️ Đang tải thư viện P2P, vui lòng thử lại sau 2 giây!');
            return;
        }

        const randomId = 'snake-vui-' + Math.floor(100000 + Math.random() * 900000);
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
            this.roomCode = id.replace('snake-vui-', '');
            if (onReady) onReady();
        });

        // Host lắng nghe người chơi thứ 2 kết nối vào
        this.peer.on('connection', (incomingConn) => {
            // Ràng buộc cứng: 1 phòng chỉ tối đa 2 người
            if (this.conn && this.conn.open) {
                incomingConn.on('open', () => {
                    try {
                        incomingConn.send({ type: 'room_full' });
                    } catch (e) {}
                    setTimeout(() => incomingConn.close(), 200);
                });
                return;
            }

            this.conn = incomingConn;
            this.isHost = true;
            this.setupConnectionEvents(incomingConn);
        });

        this.peer.on('error', (err) => {
            console.error('[P2P] Lỗi Peer:', err);
            if (err.type === 'peer-unavailable') {
                showToast('❌ Không tìm thấy phòng! Kiểm tra lại mã 6 số.');
                const joinStatus = document.getElementById('join-status-text');
                if (joinStatus) joinStatus.textContent = '❌ Phòng không tồn tại hoặc chủ phòng đã thoát.';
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
        const cleanCode = String(code || '').replace(/\D/g, '');
        if (cleanCode.length !== 6) {
            showToast('⚠️ Vui lòng nhập đủ 6 chữ số mã phòng!');
            return;
        }

        const joinStatus = document.getElementById('join-status-text');
        if (joinStatus) joinStatus.textContent = '⏳ Đang kết nối vào phòng...';

        this.initPeer(() => {
            const targetId = 'snake-vui-' + cleanCode;
            this.isHost = false;
            const conn = this.peer.connect(targetId, { reliable: false });
            this.conn = conn;
            this.setupConnectionEvents(conn);

            conn.on('open', () => {
                this.isConnected = true;
                this.startPingLoop();
                conn.send({ type: 'hello', skin: State.skin, name: State.name });
                if (joinStatus) joinStatus.textContent = '✅ Đã vào phòng (2/2)! Đang bắt đầu...';
            });
        });
    },

    setupConnectionEvents(conn) {
        conn.on('data', (data) => {
            if (!data || !data.type) return;
            this.lastRecv = Date.now();

            if (data.type === 'leave') {
                if (conn === this.conn) this.handleOpponentLeft();
                return;
            }

            if (data.type === 'room_full') {
                showToast('🚫 Phòng đã đủ 2 người chơi!');
                const joinStatus = document.getElementById('join-status-text');
                if (joinStatus) joinStatus.textContent = '🚫 Phòng này đã đủ 2 người!';
                this.disconnect();
                return;
            }

            if (data.type === 'hello' && this.isHost) {
                this.isConnected = true;
                this.guestSkin = data.skin || 'dragon';
                State.oppName = String(data.name || '').slice(0, 14);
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

            if (data.type === 'match_start' && !this.isHost) {
                State.oppName = String(data.hostName || '').slice(0, 14);
                State.mode = 'online_p2p';
                State.rule = data.rule || 'survival';
                startOnlineMatchAsGuest(data.hostSkin, data.guestSkin);
                return;
            }

            if (data.type === 'input' && this.isHost) {
                this.guestInput.angle = data.angle;
                this.guestInput.boosting = !!data.boosting;
                return;
            }

            if (data.type === 'state' && !this.isHost) {
                applyHostStateSnapshot(data);
                return;
            }

            if (data.type === 'game_over' && !this.isHost) {
                const isGuestWin = data.winner === 'guest' ? true : data.winner === 'draw' ? 'draw' : false;
                if (GameLoop.snakes[0]) GameLoop.snakes[0].score = data.s1;
                if (GameLoop.snakes[1]) GameLoop.snakes[1].score = data.s2;
                endMatch(isGuestWin, data.reason, true);
                return;
            }

            if (data.type === 'rematch_request' && this.isHost) {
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
                this.send({ type: 'pong', ts: data.ts });
                return;
            }

            if (data.type === 'pong') {
                this.pingMs = Math.max(1, Date.now() - data.ts);
                const pingEl = document.getElementById('hud-ping');
                if (pingEl) {
                    pingEl.textContent = `${this.pingMs}ms`;
                    pingEl.classList.remove('hidden');
                }
            }
        });

        conn.on('close', () => {
            if (conn !== this.conn) return; // kết nối cũ, bỏ qua
            this.handleOpponentLeft();
        });
        conn.on('error', () => {
            if (conn !== this.conn) return;
            this.handleOpponentLeft();
        });
    },

    // Xử lý khi đối thủ rời phòng / mất kết nối (đang chơi, đang xem kết quả hoặc đang ở phòng chờ)
    handleOpponentLeft() {
        const wasConnected = this.isConnected;
        this.isConnected = false;
        this.stopPingLoop();
        if (!wasConnected) return;

        const msg = 'Đối thủ đã rời phòng hoặc mất kết nối mạng!';
        showToast('⚠️ ' + msg);

        if (GameLoop.running) {
            endMatch(true, msg, true);
            this.markResultOpponentLeft(msg);
            return;
        }

        const modal = document.getElementById('modal-result');
        if (modal && !modal.classList.contains('hidden')) {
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
    },

    send(payload) {
        if (this.conn && this.conn.open) {
            try {
                this.conn.send(payload);
            } catch (e) {}
        }
    },

    startPingLoop() {
        this.stopPingLoop();
        this.lastRecv = Date.now();
        this.pingTimer = setInterval(() => {
            // Không nhận được gì >7s → coi như đối thủ đã thoát (close event có thể không bắn)
            if (Date.now() - this.lastRecv > 7000) {
                this.handleOpponentLeft();
                return;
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

        return `https://minigamehubvn.blogspot.com/?game=ransanmoi&room=${code}#ransanmoi`;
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

        if (roomParam && /^\d{6}$/.test(roomParam)) {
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
            if (input) input.value = roomParam;
            // Không tự vào phòng: để khách nhập tên rồi tự bấm "Vào phòng"
            showToast('🔑 Đã nhận mã phòng – hãy nhập tên rồi bấm vào phòng!');
        }
    }
};
