/**
 * lobby.js - Sảnh Ghép Thẻ: chọn khu (chủ đề) → bản đồ 12 màn → bảng trước màn.
 * Thiết kế: design/ghepthe-lobby-mockup.html. Cần GTWorlds (worlds.js) và engine (game.js).
 * Các màn hình là lớp phủ toàn màn (z-index dưới modal của game, để Cách chơi/Kết quả hiện đè lên).
 */
(function (global) {
    'use strict';

    // Vị trí 12 nút trên bản đồ (% chiều rộng / chiều cao vùng bản đồ), đi từ dưới lên
    var MAP_POINTS = [[23, 90], [51, 96], [77, 86], [64, 73], [33, 68], [26, 56], [62, 47], [81, 38], [54, 29], [24, 22], [44, 11], [76, 8]];
    var DECO_POINTS = [[6, 80], [84, 97], [86, 66], [7, 41], [86, 22], [8, 5]];

    function el(tag, cls, html) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html != null) e.innerHTML = html;
        return e;
    }

    function starsText(n) { return '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n); }

    function fmtTime(sec) {
        var s = Math.max(0, sec | 0);
        return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    }

    function click() { try { global.soundManager && global.soundManager.playClick && global.soundManager.playClick(); } catch (e) {} }

    function GTLobby(engine) {
        this.engine = engine;
        this.selected = 0;
        this.mapWorld = null;
        this.build();
    }

    GTLobby.prototype.build = function () {
        var self = this;

        /* ---------- Sảnh ---------- */
        var lobby = this.lobbyEl = el('div', 'gt-screen gt-lobby hidden');
        lobby.id = 'gt-lobby';
        lobby.setAttribute('role', 'dialog');
        lobby.setAttribute('aria-label', 'Sảnh Ghép Thẻ');
        lobby.innerHTML =
            '<div class="gt-top">' +
            '  <div class="gt-avatar" aria-hidden="true">🙂</div>' +
            '  <div class="gt-pname"><span id="gt-player-name">Bạn</span><small>Người chơi</small></div>' +
            '  <span class="gt-sp"></span>' +
            '  <span class="gt-chip" title="Xu">🪙 <b id="gt-total-xu">0</b></span>' +
            '  <span class="gt-chip" title="Tổng số sao">⭐ <b id="gt-total-stars">0</b></span>' +
            '</div>' +
            '<h1 class="gt-title">Ghép <span>Thẻ</span></h1>' +
            '<p class="gt-tagline">Chọn một chủ đề để bắt đầu hành trình</p>' +
            '<div class="gt-carousel" id="gt-carousel" role="listbox" aria-label="Chọn chủ đề"></div>' +
            '<div class="gt-dots" id="gt-dots" aria-hidden="true"></div>' +
            '<button type="button" class="gt-btn gt-cta" id="gt-cta"><span id="gt-cta-main">▶ CHƠI TIẾP</span><small id="gt-cta-sub"></small></button>' +
            '<button type="button" class="gt-resume hidden" id="gt-resume">↩ Quay lại ván đang chơi</button>' +
            '<div class="gt-modes">' +
            '  <button type="button" class="gt-mode" id="gt-daily"><span class="gt-mi">📅</span>Thử thách ngày<small id="gt-daily-sub">Cùng bàn với mọi người</small></button>' +
            '  <button type="button" class="gt-mode" id="gt-endless"><span class="gt-mi">♾️</span>Vô tận<small id="gt-endless-sub">Vượt càng nhiều vòng càng tốt</small></button>' +
            '</div>' +
            '<div class="gt-bottom">' +
            '  <button type="button" class="gt-icon-btn" id="gt-lobby-coll" aria-label="Bộ sưu tập thẻ">🃏</button>' +
            '  <button type="button" class="gt-icon-btn" id="gt-help" aria-label="Cách chơi">❔</button>' +
            '  <button type="button" class="gt-icon-btn" id="gt-sound" aria-label="Bật hoặc tắt âm thanh">🔊</button>' +
            '</div>';
        document.body.appendChild(lobby);

        /* ---------- Bản đồ ---------- */
        var map = this.mapEl = el('div', 'gt-screen gt-mapscreen hidden');
        map.id = 'gt-map';
        map.setAttribute('role', 'dialog');
        map.innerHTML =
            '<div class="gt-map-head">' +
            '  <button type="button" class="gt-icon-btn" id="gt-map-back" aria-label="Về sảnh">←</button>' +
            '  <div class="gt-map-title"><span id="gt-map-name"></span><small id="gt-map-sub"></small></div>' +
            '  <span class="gt-chip">⭐ <b id="gt-map-stars">0</b></span>' +
            '</div>' +
            '<div class="gt-map" id="gt-map-area"><div class="gt-map-inner" id="gt-map-inner"></div></div>' +
            '<div class="gt-map-foot"><button type="button" class="gt-btn" id="gt-map-play">▶ Chơi</button></div>';
        document.body.appendChild(map);

        /* ---------- Bảng trước màn ---------- */
        var sheet = this.sheetEl = el('div', 'gt-sheet-backdrop hidden');
        sheet.id = 'gt-sheet';
        sheet.innerHTML =
            '<div class="gt-sheet" role="dialog" aria-modal="true" aria-labelledby="gt-sheet-name">' +
            '  <div class="gt-grab" aria-hidden="true"></div>' +
            '  <div class="gt-sheet-title">' +
            '    <div class="gt-sheet-num" id="gt-sheet-num">1</div>' +
            '    <div class="gt-sheet-txt"><h3 id="gt-sheet-name"></h3><small id="gt-sheet-sub"></small></div>' +
            '    <button type="button" class="gt-icon-btn" id="gt-sheet-close" aria-label="Đóng">✕</button>' +
            '  </div>' +
            '  <div class="gt-preview" id="gt-sheet-preview" aria-hidden="true"></div>' +
            '  <div class="gt-newmech hidden" id="gt-sheet-new"></div>' +
            '  <div class="gt-rules" id="gt-sheet-rules"></div>' +
            '  <div class="gt-boss-note hidden" id="gt-sheet-boss">👑 <b>Màn trùm</b> — ít thời gian hơn, nhiều loại thẻ hơn. Qua được là xong một chặng!</div>' +
            '  <div class="gt-goals" id="gt-sheet-goals"></div>' +
            '  <p class="gt-best" id="gt-sheet-best"></p>' +
            '  <div class="gt-carry" id="gt-sheet-carry">' +
            '    <div class="gt-carry-head"><b>🎒 Mang theo</b><span class="gt-chip">🪙 <b id="gt-carry-xu">0</b></span></div>' +
            '    <small id="gt-carry-sub"></small>' +
            '    <div class="gt-carry-list" id="gt-carry-list" role="group" aria-label="Trợ giúp mang theo"></div>' +
            '  </div>' +
            '  <button type="button" class="gt-link" id="gt-sheet-coll">🃏 Bộ sưu tập thẻ <span id="gt-sheet-coll-n"></span></button>' +
            '  <button type="button" class="gt-btn gt-go" id="gt-sheet-go">BẮT ĐẦU</button>' +
            '</div>';
        document.body.appendChild(sheet);

        /* ---------- Bộ sưu tập thẻ ---------- */
        var coll = this.collEl = el('div', 'gt-screen gt-coll hidden');
        coll.id = 'gt-coll';
        coll.setAttribute('role', 'dialog');
        coll.setAttribute('aria-modal', 'true');
        coll.setAttribute('aria-label', 'Bộ sưu tập thẻ');
        coll.innerHTML =
            '<div class="gt-map-head">' +
            '  <button type="button" class="gt-icon-btn" id="gt-coll-back" aria-label="Đóng bộ sưu tập">←</button>' +
            '  <div class="gt-map-title"><span>🃏 Bộ sưu tập thẻ</span><small id="gt-coll-sub"></small></div>' +
            '  <span class="gt-chip">🪙 <b id="gt-coll-xu">0</b></span>' +
            '</div>' +
            '<div class="gt-coll-body" id="gt-coll-body"></div>';
        document.body.appendChild(coll);

        /* ---------- Sự kiện ---------- */
        coll.querySelector('#gt-coll-back').addEventListener('click', function () { click(); self.closeCollection(); });
        lobby.querySelector('#gt-lobby-coll').addEventListener('click', function () { click(); self.openCollection(); });
        sheet.querySelector('#gt-sheet-coll').addEventListener('click', function () { click(); self.openCollection(); });
        lobby.querySelector('#gt-cta').addEventListener('click', function () {
            var w = GTWorlds.list[self.selected];
            if (!GTWorlds.isWorldOpen(w)) {
                global.showToastSafe && global.showToastSafe('🔒 Cần thêm ' + (w.needStars - GTWorlds.totalStars()) + ' sao để mở ' + w.name);
                return;
            }
            click();
            self.play(w.id, GTWorlds.nextStage(w.id));
        });
        lobby.querySelector('#gt-resume').addEventListener('click', function () { click(); self.hideAll(); });
        lobby.querySelector('#gt-daily').addEventListener('click', function () {
            click(); self.hideAll(); self.engine.startDaily();
        });
        lobby.querySelector('#gt-endless').addEventListener('click', function () {
            var w = GTWorlds.list[self.selected];
            if (!GTWorlds.isWorldOpen(w)) w = GTWorlds.list[0];
            click(); self.hideAll(); self.engine.applyTheme(w.themeId); self.engine.startEndless();
        });
        lobby.querySelector('#gt-help').addEventListener('click', function () {
            document.getElementById('help-modal') && document.getElementById('help-modal').classList.remove('hidden');
        });
        var soundBtn = lobby.querySelector('#gt-sound');
        soundBtn.addEventListener('click', function () {
            var on = global.soundManager ? global.soundManager.toggle() : true;
            self.syncSound();
            var hdr = document.getElementById('btn-sound-toggle');
            if (hdr) { hdr.textContent = on ? '🔊' : '🔇'; hdr.classList.toggle('muted', !on); }
        });

        map.querySelector('#gt-map-back').addEventListener('click', function () { click(); self.showLobby(); });
        map.querySelector('#gt-map-play').addEventListener('click', function () {
            if (!self.mapWorld) return;
            click(); self.openSheet(self.mapWorld.id, GTWorlds.nextStage(self.mapWorld.id));
        });

        sheet.querySelector('#gt-sheet-close').addEventListener('click', function () { self.closeSheet(); });
        sheet.addEventListener('click', function (e) { if (e.target === sheet) self.closeSheet(); });
        sheet.querySelector('#gt-sheet-go').addEventListener('click', function () {
            if (!self.sheetStage) return;
            click(); self.play(self.sheetStage.worldId, self.sheetStage.num, self.carry);
        });

        var car = lobby.querySelector('#gt-carousel');
        var t = null;
        car.addEventListener('scroll', function () {
            clearTimeout(t);
            t = setTimeout(function () { self.pickNearest(); }, 90);
        }, { passive: true });

        // Tên tài khoản do Portal gửi đến sau khi sảnh đã mở
        global.addEventListener('portal-user-context', function () {
            try { if (global.PlayerName) lobby.querySelector('#gt-player-name').textContent = global.PlayerName.get(); } catch (e) {}
        });

        // Xoay màn hình khi đang mở bản đồ: vẽ lại theo hướng mới
        var rt = null;
        global.addEventListener('resize', function () {
            clearTimeout(rt);
            rt = setTimeout(function () {
                if (self.mapEl.classList.contains('hidden') || !self.mapWorld) return;
                var a = self.mapEl.querySelector('#gt-map-area');
                if ((a.clientWidth > a.clientHeight * 1.3) !== !!self.mapWide) self.showMap(self.mapWorld.id);
            }, 150);
        });

        document.addEventListener('keydown', function (e) {
            if (e.key !== 'Escape') return;
            if (!self.collEl.classList.contains('hidden')) self.closeCollection();
            else if (!self.sheetEl.classList.contains('hidden')) self.closeSheet();
            else if (!self.mapEl.classList.contains('hidden')) self.showLobby();
        });
    };

    GTLobby.prototype.syncSound = function () {
        var on = !global.soundManager || global.soundManager.enabled !== false;
        try { if (global.soundManager && typeof global.soundManager.isEnabled === 'function') on = global.soundManager.isEnabled(); } catch (e) {}
        var b = this.lobbyEl.querySelector('#gt-sound');
        b.textContent = on ? '🔊' : '🔇';
    };

    GTLobby.prototype.hideAll = function () {
        this.lobbyEl.classList.add('hidden');
        this.mapEl.classList.add('hidden');
        this.sheetEl.classList.add('hidden');
        this.collEl.classList.add('hidden');
        document.documentElement.classList.remove('gt-in-lobby');
    };

    GTLobby.prototype.isOpen = function () {
        return document.documentElement.classList.contains('gt-in-lobby');
    };

    GTLobby.prototype.play = function (worldId, num, carry) {
        this.hideAll();
        GTWorlds.setLastWorld(worldId);
        this.engine.startStage(worldId, num, carry || null);
    };

    /* ---------------- Sảnh ---------------- */
    GTLobby.prototype.showLobby = function () {
        document.documentElement.classList.add('gt-in-lobby');
        this.mapEl.classList.add('hidden');
        this.sheetEl.classList.add('hidden');
        this.lobbyEl.classList.remove('hidden');

        var name = 'Bạn';
        try { if (global.PlayerName) name = global.PlayerName.get(); } catch (e) {}
        this.lobbyEl.querySelector('#gt-player-name').textContent = name;
        this.lobbyEl.querySelector('#gt-total-stars').textContent = GTWorlds.totalStars();
        this.lobbyEl.querySelector('#gt-total-xu').textContent = GTMeta.xu();
        this.lobbyEl.querySelector('#gt-resume').classList.toggle('hidden', !this.engine.isRoundActive());
        this.syncSound();

        var daily = this.engine.readDailyResult(this.engine.getLocalDateKey());
        this.lobbyEl.querySelector('#gt-daily-sub').textContent = daily ? 'Hôm nay: ' + starsText(daily.stars) : 'Cùng bàn với mọi người';
        var best = this.engine.getEndlessBest();
        this.lobbyEl.querySelector('#gt-endless-sub').textContent = best ? 'Kỷ lục ' + best + ' vòng' : 'Vượt càng nhiều vòng càng tốt';

        this.renderCarousel();
    };

    GTLobby.prototype.renderCarousel = function () {
        var self = this;
        var car = this.lobbyEl.querySelector('#gt-carousel');
        var dots = this.lobbyEl.querySelector('#gt-dots');
        var last = GTWorlds.lastWorld();
        var total = GTWorlds.totalStars();
        car.replaceChildren();
        dots.replaceChildren();
        GTWorlds.list.forEach(function (w, i) {
            var open = GTWorlds.isWorldOpen(w);
            var cleared = GTWorlds.worldCleared(w.id);
            var card = el('button', 'gt-world' + (open ? '' : ' is-locked'));
            card.type = 'button';
            card.setAttribute('role', 'option');
            card.style.background = w.bg;
            // Không đặt aria-label: tên truy cập lấy từ chữ hiển thị trên thẻ (WCAG 2.5.3 Label in Name)
            var tag = '';
            if (open && w.id === last.id && cleared > 0) tag = '<span class="gt-tag">Đang chơi</span>';
            else if (open && cleared === 0 && i > 0) tag = '<span class="gt-tag">Mới</span>';
            card.innerHTML = tag +
                '<div class="gt-big" aria-hidden="true">' + w.badge + '</div>' +
                '<div class="gt-wn">' + w.name + '</div><div class="gt-wd">' + w.place + '</div>' +
                (open
                    ? '<div class="gt-prog"><i style="width:' + Math.round(cleared / 12 * 100) + '%"></i></div>' +
                      '<div class="gt-wmeta"><span>' + cleared + '/12 màn</span><span>⭐ ' + GTWorlds.worldStars(w.id) + '/36</span></div>'
                    : '<div class="gt-lock"><span aria-hidden="true">🔒</span><b>Cần ' + w.needStars + ' ⭐</b><small>Còn thiếu ' + (w.needStars - total) + ' sao</small></div>');
            card.addEventListener('click', function () {
                if (self.selected === i) {
                    if (open) { click(); self.showMap(w.id); }
                    else global.showToastSafe && global.showToastSafe('🔒 Thu thêm sao ở các khu khác để mở ' + w.name);
                } else {
                    self.select(i, true);
                }
            });
            car.appendChild(card);
            dots.appendChild(el('i'));
        });
        var idx = Math.max(0, GTWorlds.list.indexOf(last));
        // Đợi bố cục xong mới cuộn tới khu đang chơi
        requestAnimationFrame(function () { self.select(idx, false); });
    };

    GTLobby.prototype.select = function (i, smooth) {
        var car = this.lobbyEl.querySelector('#gt-carousel');
        var card = car.children[i];
        if (!card) return;
        this.selected = i;
        var left = card.offsetLeft + card.offsetWidth / 2 - car.clientWidth / 2;
        try { car.scrollTo({ left: left, behavior: smooth ? 'smooth' : 'auto' }); } catch (e) { car.scrollLeft = left; }
        this.markSelected();
    };

    GTLobby.prototype.pickNearest = function () {
        var car = this.lobbyEl.querySelector('#gt-carousel');
        var mid = car.scrollLeft + car.clientWidth / 2;
        var best = 0, bd = Infinity;
        Array.prototype.forEach.call(car.children, function (c, i) {
            var d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
            if (d < bd) { bd = d; best = i; }
        });
        if (best !== this.selected) { this.selected = best; this.markSelected(); }
    };

    GTLobby.prototype.markSelected = function () {
        var i = this.selected;
        var car = this.lobbyEl.querySelector('#gt-carousel');
        Array.prototype.forEach.call(car.children, function (c, j) {
            c.classList.toggle('is-on', i === j);
            c.setAttribute('aria-selected', i === j ? 'true' : 'false');
        });
        Array.prototype.forEach.call(this.lobbyEl.querySelector('#gt-dots').children, function (d, j) { d.classList.toggle('is-on', i === j); });
        var w = GTWorlds.list[i];
        var cta = this.lobbyEl.querySelector('#gt-cta');
        var main = this.lobbyEl.querySelector('#gt-cta-main');
        var sub = this.lobbyEl.querySelector('#gt-cta-sub');
        if (GTWorlds.isWorldOpen(w)) {
            var n = GTWorlds.nextStage(w.id);
            cta.classList.remove('is-locked');
            main.textContent = GTWorlds.worldCleared(w.id) ? '▶ CHƠI TIẾP' : '▶ BẮT ĐẦU';
            sub.textContent = w.name + ' · Màn ' + n;
        } else {
            cta.classList.add('is-locked');
            main.textContent = '🔒 CHƯA MỞ';
            sub.textContent = 'Cần thêm ' + (w.needStars - GTWorlds.totalStars()) + ' sao';
        }
    };

    /* ---------------- Bản đồ ---------------- */
    GTLobby.prototype.showMap = function (worldId) {
        var self = this;
        var w = GTWorlds.get(worldId) || GTWorlds.list[0];
        this.mapWorld = w;
        GTWorlds.setLastWorld(w.id);
        document.documentElement.classList.add('gt-in-lobby');
        this.lobbyEl.classList.add('hidden');
        this.sheetEl.classList.add('hidden');
        this.mapEl.classList.remove('hidden');

        this.mapEl.querySelector('#gt-map-name').textContent = w.badge + ' ' + w.name;
        this.mapEl.querySelector('#gt-map-sub').textContent = w.place + ' · ' + GTWorlds.worldStars(w.id) + '/36 sao';
        this.mapEl.querySelector('#gt-map-stars').textContent = GTWorlds.totalStars();
        this.mapEl.querySelector('#gt-map-area').style.background = w.mapBg;
        var next = GTWorlds.nextStage(w.id);
        this.mapEl.querySelector('#gt-map-play').textContent = '▶ Chơi màn ' + next;

        var inner = this.mapEl.querySelector('#gt-map-inner');
        inner.replaceChildren();
        // Vùng bản đồ nằm ngang (điện thoại xoay ngang): xoay đường đi sang trái → phải
        var area = this.mapEl.querySelector('#gt-map-area');
        var wide = area.clientWidth > area.clientHeight * 1.3;
        inner.classList.toggle('is-wide', wide);
        this.mapWide = wide;
        var flip = function (p) { return wide ? [100 - p[1], p[0]] : p; };
        var points = MAP_POINTS.map(flip);
        var d = 'M' + points.map(function (p) { return p[0] + ' ' + p[1]; }).join(' L');
        inner.insertAdjacentHTML('beforeend',
            '<svg class="gt-path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
            '<path d="' + d + '" fill="none" stroke="#2A1B5D" stroke-opacity=".18" stroke-width="16" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"/>' +
            '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="7" stroke-dasharray="2 14" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>');
        w.deco.forEach(function (e, i) {
            if (!DECO_POINTS[i]) return;
            var p = flip(DECO_POINTS[i]);
            var dd = el('span', 'gt-deco', e);
            dd.setAttribute('aria-hidden', 'true');
            dd.style.left = p[0] + '%'; dd.style.top = p[1] + '%';
            inner.appendChild(dd);
        });
        points.forEach(function (p, i) {
            var n = i + 1;
            var st = GTWorlds.stars(w.id, n);
            var open = GTWorlds.isStageOpen(w.id, n);
            var boss = GTWorlds.isBoss(n);
            var cur = open && st === 0;
            var b = el('button', 'gt-node' + (boss ? ' is-boss' : '') + (st ? ' is-done' : '') + (cur ? ' is-cur' : '') + (!open ? ' is-lock' : ''));
            b.type = 'button';
            b.style.left = p[0] + '%'; b.style.top = p[1] + '%';
            b.setAttribute('aria-label', 'Màn ' + n + ': ' + w.stages[i] + (st ? ', ' + st + ' sao' : open ? ', chưa qua' : ', chưa mở'));
            b.innerHTML = (boss && !st ? '👑' : String(n)) +
                (st ? '<span class="gt-node-st">' + starsText(st) + '</span>' : '') +
                (boss && st ? '<span class="gt-crown" aria-hidden="true">👑</span>' : '');
            b.addEventListener('click', function () {
                if (!open) { global.showToastSafe && global.showToastSafe('🔒 Qua màn ' + (n - 1) + ' để mở màn này'); return; }
                click(); self.openSheet(w.id, n);
            });
            inner.appendChild(b);
        });
        if (next && GTWorlds.isStageOpen(w.id, next)) {
            var curNode = inner.querySelector('.gt-node.is-cur');
            if (curNode) setTimeout(function () { try { curNode.focus({ preventScroll: true }); } catch (e) {} }, 50);
        }
    };

    /* ---------------- Bảng trước màn ---------------- */
    GTLobby.prototype.openSheet = function (worldId, num) {
        var w = GTWorlds.get(worldId);
        if (!w) return;
        var pv = this.engine.previewStage(worldId, num);
        var info = pv.info;
        this.sheetStage = { worldId: worldId, num: num };
        var s = this.sheetEl;
        var cfg = info.cfg;
        var M = GTWorlds.MECHANICS;
        // Luật mới (lần đầu xuất hiện) + các luật đang có ở màn này
        var nw = s.querySelector('#gt-sheet-new');
        if (cfg.intro && M[cfg.intro]) {
            nw.innerHTML = '<span class="gt-newmech-ico">' + M[cfg.intro].icon + '</span><div><b>Luật mới: ' + M[cfg.intro].name + '</b><p>' + M[cfg.intro].desc + '</p></div>';
            nw.classList.remove('hidden');
        } else nw.classList.add('hidden');
        var chips = (cfg.mechanics || []).filter(function (m) { return m !== cfg.intro && M[m]; })
            .map(function (m) { return '<span class="gt-rule" title="' + M[m].desc + '">' + M[m].icon + ' ' + M[m].name + '</span>'; });
        if (cfg.trayCap === 6 && cfg.intro !== 'tray6') chips.push('<span class="gt-rule">' + M.tray6.icon + ' ' + M.tray6.name + '</span>');
        s.querySelector('#gt-sheet-rules').innerHTML = chips.join('');
        var shapeLabel = cfg.shape ? 'Hình bàn: ' + GTBoard.maskName(cfg.shape) : '';
        s.querySelector('#gt-sheet-num').textContent = GTWorlds.isBoss(num) ? '👑' : String(num);
        s.querySelector('#gt-sheet-num').classList.toggle('is-boss', GTWorlds.isBoss(num));
        s.querySelector('#gt-sheet-name').textContent = 'Màn ' + num + ': ' + w.stages[num - 1];
        s.querySelector('#gt-sheet-sub').textContent = w.badge + ' ' + w.name + ' · ' + pv.tiles.length + ' thẻ · ' + cfg.numTypes + ' loại · ' + fmtTime(cfg.timeLimit);
        s.querySelector('#gt-sheet-boss').classList.toggle('hidden', !GTWorlds.isBoss(num));
        var best = GTWorlds.stars(worldId, num);
        s.querySelector('#gt-sheet-goals').innerHTML =
            '<div class="gt-goal">⭐ <span>Hoàn thành màn</span></div>' +
            '<div class="gt-goal">⭐ <span>Còn ít nhất ' + info.timeGoal + ' giây</span></div>' +
            '<div class="gt-goal">⭐ <span>Không dùng trợ giúp, không hoàn tác</span></div>';
        s.querySelector('#gt-sheet-best').textContent = best ? 'Tốt nhất: ' + starsText(best) : 'Chưa qua màn này';
        s.querySelector('#gt-sheet-go').textContent = best ? 'CHƠI LẠI' : 'BẮT ĐẦU';
        this.carry = [];
        this.renderCarry();
        s.classList.remove('hidden');
        // Ảnh xem trước cần kích thước thật của khung: vẽ sau khi bảng đã hiện
        var self = this;
        requestAnimationFrame(function () { self.renderPreview(s.querySelector('#gt-sheet-preview'), pv, shapeLabel); });
        setTimeout(function () { try { s.querySelector('#gt-sheet-go').focus({ preventScroll: true }); } catch (e) {} }, 30);
    };

    /** Ảnh thu nhỏ của bàn: chỉ hình khối (không lộ hình thẻ), đánh dấu thẻ úp / đóng băng / chồng */
    GTLobby.prototype.renderPreview = function (box, pv, label) {
        box.replaceChildren();
        var tiles = pv.tiles, tw = GTBoard.TILE_W, th = GTBoard.TILE_H;
        if (!tiles.length) return;
        var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        tiles.forEach(function (t) { minX = Math.min(minX, t.x); minY = Math.min(minY, t.y); maxX = Math.max(maxX, t.x + tw); maxY = Math.max(maxY, t.y + th); });
        var bw = box.clientWidth || 320, bh = box.clientHeight || 150;
        var sc = Math.min((bw - 16) / (maxX - minX), (bh - 16) / (maxY - minY), 0.6);
        var ox = (bw - (maxX - minX) * sc) / 2 - minX * sc, oy = (bh - (maxY - minY) * sc) / 2 - minY * sc;
        var blocked = function (a) { return tiles.some(function (b) { return b !== a && GTBoard.covers(b, a, tw, th); }); };
        var stackTop = {}, stackCount = {};
        tiles.forEach(function (t) {
            if (!t.stackId) return;
            stackCount[t.stackId] = (stackCount[t.stackId] || 0) + 1;
            if (!stackTop[t.stackId] || t.layer > stackTop[t.stackId].layer) stackTop[t.stackId] = t;
        });
        tiles.slice().sort(function (a, b) { return a.layer - b.layer; }).forEach(function (t) {
            if (t.stackId && stackTop[t.stackId] !== t) return;
            var d = el('i', 'gt-mini' + (blocked(t) ? ' is-under' : '') + (t.faceDown ? ' is-down' : '') + (t.frozen ? ' is-ice' : ''));
            d.style.left = (ox + t.x * sc) + 'px';
            d.style.top = (oy + t.y * sc) + 'px';
            d.style.width = (tw * sc) + 'px';
            d.style.height = (th * sc) + 'px';
            if (t.stackId) d.setAttribute('data-n', '\u00d7' + stackCount[t.stackId]);
            box.appendChild(d);
        });
        if (label) box.appendChild(el('span', 'gt-preview-lbl', label));
    };

    /** Trợ giúp mang theo: tối đa 2 lượt, mỗi lượt trả bằng xu khi bấm BẮT ĐẦU (6I.3) */
    GTLobby.prototype.renderCarry = function () {
        var self = this, M = GTMeta;
        var xu = M.xu();
        var list = this.sheetEl.querySelector('#gt-carry-list');
        list.replaceChildren();
        this.sheetEl.querySelector('#gt-carry-xu').textContent = xu;
        this.sheetEl.querySelector('#gt-carry-sub').textContent =
            'Thêm 1 lượt cho mỗi mục · ' + M.CARRY_COST + ' xu / lượt · tối đa ' + M.MAX_CARRY + ' lượt';
        M.HELPERS.forEach(function (h) {
            var on = self.carry.indexOf(h.id) !== -1;
            var can = on || (self.carry.length < M.MAX_CARRY && (self.carry.length + 1) * M.CARRY_COST <= xu);
            var b = el('button', 'gt-carry-btn' + (on ? ' is-on' : ''));
            b.type = 'button';
            b.setAttribute('data-helper', h.id);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
            b.disabled = !can;
            b.innerHTML = '<span aria-hidden="true">' + h.icon + '</span><b>' + h.name + '</b><small>' + (on ? 'Đã chọn' : '+1 · ' + M.CARRY_COST + ' xu') + '</small>';
            b.addEventListener('click', function () {
                click();
                var i = self.carry.indexOf(h.id);
                if (i === -1) self.carry.push(h.id); else self.carry.splice(i, 1);
                self.renderCarry();
            });
            list.appendChild(b);
        });
        this.sheetEl.querySelector('#gt-sheet-coll-n').textContent = '(' + M.ownedCount() + '/' + M.CARDS.length + ')';
    };

    /* ---------------- Bộ sưu tập thẻ ---------------- */
    GTLobby.prototype.openCollection = function () {
        var M = GTMeta, c = this.collEl;
        var total = GTWorlds.totalStars();
        c.querySelector('#gt-coll-xu').textContent = M.xu();
        var due = M.chestsDue(total);
        c.querySelector('#gt-coll-sub').textContent = 'Đã có ' + M.ownedCount() + '/' + M.CARDS.length + ' thẻ · ' +
            (due ? due + ' rương chờ mở (thắng một màn để mở)' : 'Rương kế tiếp: còn ' + M.starsToNextChest(total) + ' ⭐');
        var body = c.querySelector('#gt-coll-body');
        body.replaceChildren();
        GTWorlds.list.forEach(function (w) {
            var cards = M.CARDS.filter(function (k) { return k.world === w.id; });
            var have = cards.filter(function (k) { return M.owns(k.id); }).length;
            var sec = el('section', 'gt-coll-sec');
            sec.appendChild(el('h3', null, w.badge + ' ' + w.name + ' <small>' + have + '/' + cards.length + '</small>'));
            var grid = el('div', 'gt-coll-grid');
            cards.forEach(function (k) {
                var own = M.owns(k.id);
                var d = el('div', 'gt-ccard r' + k.r + (own ? ' is-own' : ' is-miss'));
                d.setAttribute('data-card', k.id);
                d.setAttribute('role', 'img');
                d.setAttribute('aria-label', own ? k.n + (M.copies(k.id) > 1 ? ', có ' + M.copies(k.id) + ' thẻ' : '') : 'Thẻ chưa có');
                d.innerHTML = own
                    ? '<span class="gt-ce" aria-hidden="true">' + k.e + '</span><b>' + k.n + '</b>' + (M.copies(k.id) > 1 ? '<i>×' + M.copies(k.id) + '</i>' : '')
                    : '<span class="gt-ce" aria-hidden="true">?</span><b>Chưa có</b>';
                grid.appendChild(d);
            });
            sec.appendChild(grid);
            body.appendChild(sec);
        });
        body.appendChild(el('p', 'gt-coll-note', 'Cứ ' + M.CHEST_EVERY + ' ⭐ thu được mở một rương: +' + M.CHEST_XU + ' xu và 1 thẻ. Thẻ trùng đổi thành +' + M.DUP_XU + ' xu. Xu và thẻ chỉ lưu trên máy này.'));
        c.classList.remove('hidden');
        setTimeout(function () { try { c.querySelector('#gt-coll-back').focus({ preventScroll: true }); } catch (e) {} }, 30);
    };

    GTLobby.prototype.closeCollection = function () {
        this.collEl.classList.add('hidden');
        if (!this.sheetEl.classList.contains('hidden')) this.renderCarry();
    };

    GTLobby.prototype.closeSheet = function () { this.sheetEl.classList.add('hidden'); };

    global.GTLobby = GTLobby;
})(window);
