/* admin.js - Trang quản trị: thống kê, bật/tắt game, theme sự kiện, thông báo. Dùng window.SiteConfig. */
window.EventFXForce = true;
(function () {
    "use strict";
    var SC = window.SiteConfig;
    var $ = function (id) { return document.getElementById(id); };
    var draft = null;   // bản cấu hình đang chỉnh (chưa lưu)
    var dirty = false;

    var PRESETS = [
        { effect: "none", label: "Tùy chọn trống", name: "Sự kiện mới", emoji: "🎉", accent: "#FF5C9D", bgTop: "#FFF4DC", bgMid: "#FFEFD0", bgBot: "#FFE7C2", banner: "" },
        { effect: "emoji", label: "Tết Nguyên Đán", name: "Chúc Mừng Năm Mới", emoji: "🧧", accent: "#D6291F", bgTop: "#FFE9D6", bgMid: "#FFD9BD", bgBot: "#FFC9A3", banner: "Xuân sang vui chơi, nhận lộc đầu năm!" },
        { effect: "stars", label: "Trung Thu", name: "Đêm Hội Trăng Rằm", emoji: "🏮", accent: "#E08A00", bgTop: "#FFF1C9", bgMid: "#FFE5A3", bgBot: "#FFD87D", banner: "Rước đèn phá cỗ cùng bạn bè!" },
        { effect: "emoji", label: "Halloween", name: "Halloween", emoji: "🎃", accent: "#7C3AED", bgTop: "#FFE2C2", bgMid: "#F7CDA0", bgBot: "#E9B37E", banner: "Đêm hóa trang vui nhộn!" },
        { effect: "snow", label: "Giáng Sinh", name: "Giáng Sinh Vui Vẻ", emoji: "🎄", accent: "#16A34A", bgTop: "#E4F7EA", bgMid: "#D1F0DB", bgBot: "#BDE8CB", banner: "Mùa lễ hội ấm áp, chơi game thật vui!" },
        { effect: "confetti", label: "Mùa hè", name: "Hè Sôi Động", emoji: "🏖️", accent: "#0EA5E9", bgTop: "#E0F6FF", bgMid: "#CBEEFF", bgBot: "#B5E6FF", banner: "Hè rực rỡ, thử thách bứt phá!" }
    ];

    var EFFECTS = [["none", "Không có"], ["snow", "❄ Tuyết rơi"], ["petals", "🌸 Cánh hoa"], ["hearts", "💖 Trái tim"],
        ["stars", "✨ Sao lấp lánh"], ["confetti", "🎊 Pháo giấy"], ["emoji", "🎯 Emoji tùy chọn (rơi emoji của sự kiện)"]];

    function el(tag, attrs, children) {
        var n = document.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) {
            if (k === "text") n.textContent = attrs[k];
            else if (k === "class") n.className = attrs[k];
            else if (k.indexOf("on") === 0) n.addEventListener(k.slice(2), attrs[k]);
            else n.setAttribute(k, attrs[k]);
        });
        (children || []).forEach(function (c) { if (c) n.appendChild(c); });
        return n;
    }
    function setStatus(msg, kind) { var s = $("ad-status"); s.textContent = msg || ""; s.className = kind || ""; }
    function markDirty() { dirty = true; setStatus("Có thay đổi chưa lưu", ""); }
    function fmt(n) { return Number(n || 0).toLocaleString("vi-VN"); }

    /* ───────────── Cổng đăng nhập ───────────── */
    function showGate(html, linkText, href) {
        var g = $("ad-gate");
        g.hidden = false;
        g.innerHTML = "";
        g.appendChild(el("h2", { text: html.title }));
        g.appendChild(el("p", { text: html.body }));
        if (linkText) g.appendChild(el("a", { class: "ad-btn ad-btn--primary", href: href, text: linkText }));
    }

    function init() {
        $("ad-mode").textContent = SC.isRemote()
            ? "Kết nối Supabase — cấu hình áp dụng cho mọi người chơi."
            : "Chế độ cục bộ (chưa cấu hình Supabase) — dữ liệu chỉ lưu trong trình duyệt này, dùng để thử.";
        SC.checkAdmin().then(function (r) {
            if (!r.ok) {
                if (r.reason === "login") showGate({ title: "Cần đăng nhập", body: "Hãy đăng nhập tài khoản admin ở cổng game, sau đó mở lại trang này." }, "Mở cổng game để đăng nhập", "../index.html");
                else if (r.reason === "forbidden") showGate({ title: "Không có quyền", body: "Tài khoản này chưa được cấp quyền quản trị (bảng app_admins)." }, "Về cổng game", "../index.html");
                else showGate({ title: "Không kiểm tra được quyền", body: "Lỗi kết nối tới máy chủ. Thử tải lại trang." });
                return;
            }
            $("ad-app").hidden = false;
            if (r.local) { $("stats-seed").hidden = false; $("stats-clear").hidden = false; }
            return SC.load().then(function (cfg) {
                draft = SC.normalize(cfg);
                renderAll();
                loadStats();
            });
        });
    }

    function renderAll() { renderGames(); renderEvents(); renderNotice(); renderFlags(); }

    /* ───────────── Thống kê ───────────── */
    function loadStats() {
        var days = Number($("stats-days").value) || 14;
        $("stats-cards").textContent = "Đang tải...";
        SC.stats(days).then(function (s) {
            var t = s.totals || {};
            var cards = $("stats-cards");
            cards.innerHTML = "";
            [["Người truy cập hôm nay", t.visitors_today], ["Lượt chơi hôm nay", t.plays_today],
             ["Tổng người truy cập", t.visitors_total], ["Tổng lượt chơi", t.plays_total]].forEach(function (c) {
                cards.appendChild(el("div", { class: "ad-stat" }, [el("b", { text: fmt(c[1]) }), el("span", { text: c[0] })]));
            });
            drawChart($("chart-visitors"), s.daily || [], "visitors");
            drawChart($("chart-plays"), s.daily || [], "plays");
            var gl = $("stats-games");
            gl.innerHTML = "";
            var list = s.games || [];
            if (!list.length) gl.appendChild(el("p", { class: "ad-sub", text: "Chưa có lượt chơi trong khoảng này." }));
            var max = Math.max.apply(null, list.map(function (g) { return g.plays; }).concat([1]));
            list.forEach(function (g) {
                var info = (typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES : []).filter(function (x) { return x.id === g.game_id; })[0];
                var bar = el("div", { class: "ad-hbar" });
                bar.style.width = Math.max(4, Math.round(g.plays / max * 100)) + "%";
                gl.appendChild(el("div", { class: "ad-game-row" }, [
                    el("div", { class: "icon", text: info ? info.icon : "🎮" }),
                    el("div", {}, [el("strong", { text: info ? info.title : g.game_id }), bar]),
                    el("strong", { text: fmt(g.plays) })
                ]));
            });
        }).catch(function (e) {
            $("stats-cards").textContent = "Không tải được thống kê: " + (e && e.message ? e.message : "lỗi");
        });
    }

    function drawChart(host, daily, key) {
        host.innerHTML = "";
        host.classList.add("ad-chart-wrap");
        var max = Math.max.apply(null, daily.map(function (d) { return Number(d[key]) || 0; }).concat([1]));
        var step = daily.length > 16 ? Math.ceil(daily.length / 10) : 1;
        daily.forEach(function (d, i) {
            var v = Number(d[key]) || 0;
            var bar = el("div", { class: "ad-bar", title: String(d.day).slice(0, 10) + ": " + v });
            bar.style.height = Math.max(v ? 4 : 0, Math.round(v / max * 100)) + "%";
            if (v) bar.appendChild(el("em", { text: String(v) }));
            if (i % step === 0) bar.appendChild(el("small", { text: String(d.day).slice(5, 10) }));
            host.appendChild(bar);
        });
    }

    function seedLocalStats() {
        var st = { days: {}, all: [] };
        var games = (typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES : []).map(function (g) { return g.id; });
        for (var i = 0; i < 30; i++) {
            var dt = new Date(); dt.setDate(dt.getDate() - i);
            var visitors = Math.floor(20 + Math.random() * 120);
            var d = { visits: visitors, visitors: [], plays: {} };
            for (var v = 0; v < visitors; v++) { var id = "seed" + i + "x" + v; d.visitors.push(id); st.all.push(id); }
            games.forEach(function (g) { d.plays[g] = Math.floor(Math.random() * visitors * 1.2); });
            st.days[SC.todayStr(dt)] = d;
        }
        try { localStorage.setItem("mg_site_stats_local", JSON.stringify(st)); } catch (_) {}
        loadStats();
    }

    /* ───────────── Bật/tắt game ───────────── */
    function renderGames() {
        var host = $("games-list");
        host.innerHTML = "";
        (typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES : []).forEach(function (g) {
            var cur = draft.games[g.id] || { enabled: true, note: "" };
            var cb = el("input", { type: "checkbox", "aria-label": "Bật " + g.title });
            cb.checked = cur.enabled !== false;
            var note = el("input", { type: "text", class: "note", maxlength: "120", placeholder: "Ghi chú hiển thị khi bảo trì (tùy chọn)" });
            note.value = cur.note || "";
            note.hidden = cb.checked;
            cb.addEventListener("change", function () {
                draft.games[g.id] = { enabled: cb.checked, note: note.value };
                note.hidden = cb.checked; markDirty();
            });
            note.addEventListener("input", function () {
                draft.games[g.id] = { enabled: cb.checked, note: note.value }; markDirty();
            });
            host.appendChild(el("div", { class: "ad-game-row" }, [
                el("div", { class: "icon", text: g.icon }),
                el("div", {}, [el("strong", { text: g.title }), el("div", { class: "ad-sub", text: g.categoryName })]),
                el("label", { class: "ad-switch" }, [cb, el("i")]),
                note
            ]));
        });
    }

    /* ───────────── Sự kiện ───────────── */
    function renderEvents() {
        var sel = $("ev-preset");
        if (!sel.options.length) PRESETS.forEach(function (p, i) { sel.appendChild(el("option", { value: String(i), text: p.label })); });
        var host = $("events-list");
        host.innerHTML = "";
        if (!draft.events.length) host.appendChild(el("p", { class: "ad-sub", text: "Chưa có sự kiện nào." }));
        draft.events.forEach(function (ev, idx) { host.appendChild(eventCard(ev, idx)); });
    }

    function field(labelText, input) { return el("label", {}, [document.createTextNode(labelText), input]); }

    function eventCard(ev, idx) {
        var preview = el("div", { class: "ad-preview" });
        function paint() {
            preview.style.background = ev.accent;
            preview.style.color = "#fff";
            preview.textContent = (ev.emoji ? ev.emoji + " " : "") + ev.name + (ev.banner ? " — " + ev.banner : "");
        }
        function bind(input, prop, isCheck) {
            input.addEventListener(isCheck ? "change" : "input", function () {
                ev[prop] = isCheck ? input.checked : input.value; paint(); markDirty();
            });
            return input;
        }
        function text(prop, max, ph) { var i = el("input", { type: "text", maxlength: String(max), placeholder: ph || "" }); i.value = ev[prop] || ""; return bind(i, prop); }
        function date(prop) { var i = el("input", { type: "date" }); i.value = ev[prop] || ""; return bind(i, prop); }
        function col(prop, fb) { var i = el("input", { type: "color" }); i.value = /^#[0-9a-fA-F]{6}$/.test(ev[prop]) ? ev[prop] : fb; ev[prop] = i.value; return bind(i, prop); }
        var enabled = el("input", { type: "checkbox" }); enabled.checked = ev.enabled !== false; bind(enabled, "enabled", true);
        var pattern = el("input", { type: "checkbox" }); pattern.checked = ev.pattern !== false; bind(pattern, "pattern", true);
        var inGames = el("input", { type: "checkbox" }); inGames.checked = ev.inGames !== false; bind(inGames, "inGames", true);
        function previewFx() { if (window.EventFX) window.EventFX.apply(ev); }
        var effect = el("select", {}, EFFECTS.map(function (o) { return el("option", { value: o[0], text: o[1] }); }));
        effect.value = ev.effect || "none";
        effect.addEventListener("change", function () { ev.effect = effect.value; markDirty(); previewFx(); });
        var level = el("select", {}, [["1", "Nhẹ"], ["2", "Vừa"], ["3", "Dày"]].map(function (o) { return el("option", { value: o[0], text: o[1] }); }));
        level.value = String(ev.effectLevel || 2);
        level.addEventListener("change", function () { ev.effectLevel = Number(level.value); markDirty(); previewFx(); });
        var fxStop = el("button", { class: "ad-btn ad-btn--ghost", type: "button", text: "⏹ Tắt xem thử", onclick: function () { if (window.EventFX) window.EventFX.stop(); } });

        var del = el("button", { class: "ad-btn ad-btn--ghost", type: "button", text: "🗑 Xóa", onclick: function () {
            if (!window.confirm("Xóa sự kiện \"" + ev.name + "\"?")) return;
            draft.events.splice(idx, 1); renderEvents(); markDirty();
        } });
        var up = el("button", { class: "ad-btn ad-btn--ghost", type: "button", text: "↑ Ưu tiên", onclick: function () {
            if (idx === 0) return; var t = draft.events[idx - 1]; draft.events[idx - 1] = ev; draft.events[idx] = t; renderEvents(); markDirty();
        } });

        paint();
        return el("div", { class: "ad-event" }, [
            el("div", { class: "head" }, [
                el("label", { class: "ad-check" }, [enabled, document.createTextNode(" Bật sự kiện")]),
                el("div", {}, [up, document.createTextNode(" "), del])
            ]),
            el("div", { class: "grid" }, [field("Tên sự kiện", text("name", 60)), field("Emoji họa tiết", text("emoji", 8, "🎃")),
                field("Từ ngày", date("start")), field("Đến ngày", date("end"))]),
            field("Dòng thông báo (tùy chọn)", text("banner", 140, "Hiện trên cùng cổng game")),
            el("div", { class: "colors" }, [field("Nền trên", col("bgTop", "#FFF4DC")), field("Nền giữa", col("bgMid", "#FFEFD0")),
                field("Nền dưới", col("bgBot", "#FFE7C2")), field("Màu nhấn dải thông báo", col("accent", "#FF5C9D"))]),
            el("label", { class: "ad-check" }, [pattern, document.createTextNode(" Phủ họa tiết emoji lên nền")]),
            el("div", { class: "grid" }, [field("Hiệu ứng rơi toàn màn hình", effect), field("Độ dày", level)]),
            el("p", { class: "ad-sub", text: "Chọn \"Emoji tùy chọn\" để rơi đúng emoji ở ô \"Emoji họa tiết\" (ví dụ 🧧 cho Tết, 🎃 cho Halloween). Chọn hiệu ứng là xem thử ngay trên trang này." }),
            el("label", { class: "ad-check" }, [inGames, document.createTextNode(" Áp dụng cả trong các game (hiệu ứng rơi + viền màu sự kiện)")]),
            fxStop,
            preview
        ]);
    }

    function addEvent() {
        var p = PRESETS[Number($("ev-preset").value) || 0];
        var t = SC.todayStr();
        draft.events.unshift({ id: "ev" + Date.now().toString(36), name: p.name, enabled: true, start: t, end: t, emoji: p.emoji,
            banner: p.banner, bgTop: p.bgTop, bgMid: p.bgMid, bgBot: p.bgBot, accent: p.accent, pattern: true, effect: p.effect || "none", effectLevel: 2, inGames: true });
        renderEvents(); markDirty();
    }

    /* ───────────── Thông báo ───────────── */
    function renderNotice() {
        var a = draft.announcement;
        $("an-enabled").checked = a.enabled; $("an-text").value = a.text; $("an-kind").value = a.kind;
    }
    function readNotice() {
        draft.announcement = { enabled: $("an-enabled").checked, text: $("an-text").value, kind: $("an-kind").value };
    }

    /* ───────────── Lưu ───────────── */
    function save() {
        readNotice();
        for (var i = 0; i < draft.events.length; i++) {
            var e = draft.events[i];
            if (e.start && e.end && e.end < e.start) { setStatus("Sự kiện \"" + e.name + "\": ngày kết thúc trước ngày bắt đầu.", "err"); return; }
        }
        $("ad-save").disabled = true;
        setStatus("Đang lưu...", "");
        SC.save(draft).then(function (cfg) {
            draft = SC.normalize(cfg); dirty = false; renderAll();
            setStatus("Đã lưu & áp dụng lúc " + new Date().toLocaleTimeString("vi-VN"), "ok");
        }).catch(function (e) {
            setStatus("Lưu thất bại: " + (e && e.status === 401 ? "phiên đăng nhập hết hạn, hãy đăng nhập lại ở cổng game" : (e && e.message) || "lỗi"), "err");
        }).then(function () { $("ad-save").disabled = false; });
    }

    /* ───────────── Lỗi & tốc độ ───────────── */
    var healthLoaded = false;
    function loadHealth() {
        healthLoaded = true;
        var vHost = $("health-vitals"), eHost = $("health-errors");
        vHost.textContent = "Đang tải…"; eHost.textContent = "";
        SC.telemetry(Number($("health-days").value)).then(function (t) {
            vHost.textContent = ""; eHost.textContent = "";
            if (!t) { vHost.textContent = "Chưa kết nối Supabase: số liệu chỉ có trên bản đã deploy."; return; }
            var rate = function (v, good, poor) { return v == null ? "" : v <= good ? "ad-good" : v <= poor ? "ad-mid" : "ad-bad"; };
            var vit = t.vitals || [];
            if (!vit.length) vHost.textContent = "Chưa có số liệu.";
            else {
                var table = el("table", { class: "ad-table" });
                table.appendChild(el("tr", {}, ["Thiết bị", "Lượt xem", "LCP", "INP", "CLS", "FCP", "TTFB"].map(function (h) { return el("th", { text: h }); })));
                vit.forEach(function (r) {
                    var ms = function (v) { return v == null ? "—" : fmt(Math.round(v)) + "ms"; };
                    table.appendChild(el("tr", {}, [
                        el("td", { text: r.device }), el("td", { text: fmt(r.views) }),
                        el("td", { text: ms(r.lcp_p75), class: rate(r.lcp_p75, 2500, 4000) }),
                        el("td", { text: ms(r.inp_p75), class: rate(r.inp_p75, 200, 500) }),
                        el("td", { text: r.cls_p75 == null ? "—" : Number(r.cls_p75).toFixed(3), class: rate(r.cls_p75, 0.1, 0.25) }),
                        el("td", { text: ms(r.fcp_p75), class: rate(r.fcp_p75, 1800, 3000) }),
                        el("td", { text: ms(r.ttfb_p75), class: rate(r.ttfb_p75, 800, 1800) })
                    ]));
                });
                vHost.appendChild(table);
            }
            var errs = t.errors || [];
            if (!errs.length) { eHost.textContent = "Không có lỗi nào được ghi nhận 🎉"; return; }
            var et = el("table", { class: "ad-table" });
            et.appendChild(el("tr", {}, ["Lần", "Người", "Trang", "Lỗi", "Vị trí", "Thiết bị", "Gần nhất"].map(function (h) { return el("th", { text: h }); })));
            errs.forEach(function (r) {
                et.appendChild(el("tr", {}, [
                    el("td", { text: fmt(r.hits) }), el("td", { text: fmt(r.people) }), el("td", { text: r.page }),
                    el("td", { text: r.message, class: "ad-msg" }),
                    el("td", { text: (r.source || "") + (r.line ? ":" + r.line : "") }),
                    el("td", { text: r.device }),
                    el("td", { text: r.last_seen ? new Date(r.last_seen).toLocaleString("vi-VN") : "" })
                ]));
            });
            eHost.appendChild(et);
        }).catch(function (e) {
            vHost.textContent = "Không tải được: " + ((e && e.message) || "lỗi") + " (đã chạy migration 009 chưa?)";
        });
    }

    /* ───────────── Cờ tính năng (U.7.4) ───────────── */
    function renderFlags() {
        var host = $("flags-list");
        host.innerHTML = "";
        var names = Object.keys(draft.flags || {});
        if (!names.length) host.appendChild(el("p", { class: "ad-sub", text: "Chưa có cờ nào." }));
        names.forEach(function (name) {
            var f = draft.flags[name];
            var cb = el("input", { type: "checkbox", "aria-label": "Bật cờ " + name });
            cb.checked = f.on === true;
            var pct = el("input", { type: "number", min: "0", max: "100", step: "1", "aria-label": "Phần trăm người chơi của cờ " + name });
            pct.value = String(f.pct == null ? 100 : f.pct);
            pct.disabled = !cb.checked;
            function sync() {
                var v = Math.max(0, Math.min(100, Math.round(Number(pct.value))));
                draft.flags[name] = { on: cb.checked, pct: isFinite(v) ? v : 100 };
                pct.disabled = !cb.checked; markDirty();
            }
            cb.addEventListener("change", sync);
            pct.addEventListener("input", sync);
            var del = el("button", { class: "ad-btn ad-btn--ghost", type: "button", text: "🗑 Xóa", onclick: function () {
                if (!window.confirm("Xóa cờ \"" + name + "\"? Code dùng cờ này sẽ quay về giá trị mặc định.")) return;
                delete draft.flags[name]; renderFlags(); markDirty();
            } });
            host.appendChild(el("div", { class: "ad-game-row ad-flag-row" }, [
                el("div", { class: "icon", text: "🚩" }),
                el("div", {}, [el("strong", { text: name }), el("div", { class: "ad-sub", text: cb.checked ? "Bật cho " + (f.pct == null ? 100 : f.pct) + "% người chơi" : "Đang tắt" })]),
                el("label", { class: "ad-switch" }, [cb, el("i")]),
                el("label", { class: "ad-flag-pct" }, [document.createTextNode("% người chơi"), pct]),
                del
            ]));
        });
    }
    function addFlag() {
        var inp = $("flag-new-name");
        var name = String(inp.value || "").trim().toLowerCase();
        if (!/^[a-z][a-z0-9_]{0,39}$/.test(name)) { setStatus("Tên cờ chỉ gồm a-z, 0-9, dấu gạch dưới và bắt đầu bằng chữ cái.", "err"); return; }
        if (draft.flags[name]) { setStatus("Cờ \"" + name + "\" đã có.", "err"); return; }
        draft.flags[name] = { on: false, pct: 100 };
        inp.value = ""; renderFlags(); markDirty();
    }

    /* ───────────── Phễu & retention (U.7.3) ───────────── */
    var STEP_LABELS = { lobby_open: "Mở sảnh", game_open: "Mở game", round_start: "Bắt đầu ván", round_end: "Hoàn thành ván", replay: "Chơi lại" };
    var funnelLoaded = false;
    function pctText(a, b) { return b > 0 ? Math.round(a / b * 100) + "%" : "—"; }
    function loadFunnel() {
        funnelLoaded = true;
        var sHost = $("funnel-steps"), cHost = $("funnel-cohorts");
        sHost.textContent = "Đang tải…"; cHost.textContent = "";
        SC.funnel(Number($("funnel-days").value)).then(function (r) {
            sHost.textContent = ""; cHost.textContent = "";
            if (!r) { sHost.textContent = "Chưa kết nối Supabase: số liệu phễu chỉ có trên bản đã deploy."; return; }
            var steps = r.steps || [];
            var top = Math.max.apply(null, steps.map(function (s) { return s.visitors; }).concat([1]));
            var st = el("table", { class: "ad-table" });
            st.appendChild(el("tr", {}, ["Bước", "Người chơi", "So với bước trước", "So với bước đầu"].map(function (h) { return el("th", { text: h }); })));
            steps.forEach(function (s, i) {
                var prev = i ? steps[i - 1].visitors : null;
                var bar = el("div", { class: "ad-hbar" }); bar.style.width = Math.max(2, Math.round(s.visitors / top * 100)) + "%";
                st.appendChild(el("tr", {}, [
                    el("td", { text: STEP_LABELS[s.step] || s.step }),
                    el("td", {}, [el("strong", { text: fmt(s.visitors) }), bar]),
                    el("td", { text: prev == null ? "—" : pctText(s.visitors, prev) }),
                    el("td", { text: pctText(s.visitors, steps[0] ? steps[0].visitors : 0) })
                ]));
            });
            sHost.appendChild(st);
            var cs = r.cohorts || [];
            if (!cs.length) { cHost.textContent = "Chưa có dữ liệu."; return; }
            var ct = el("table", { class: "ad-table" });
            ct.appendChild(el("tr", {}, ["Tuần (bắt đầu)", "Người mới", "D1", "D7"].map(function (h) { return el("th", { text: h }); })));
            cs.forEach(function (c) {
                ct.appendChild(el("tr", {}, [
                    el("td", { text: c.week }), el("td", { text: fmt(c.size) }),
                    el("td", { text: c.d1_eligible ? pctText(c.d1, c.d1_eligible) + " (" + c.d1 + "/" + c.d1_eligible + ")" : "chưa đủ ngày" }),
                    el("td", { text: c.d7_eligible ? pctText(c.d7, c.d7_eligible) + " (" + c.d7 + "/" + c.d7_eligible + ")" : "chưa đủ ngày" })
                ]));
            });
            cHost.appendChild(ct);
        }).catch(function (e) {
            sHost.textContent = "Không tải được: " + ((e && e.message) || "lỗi") + " (đã chạy migration 013 chưa?)";
        });
    }

    /* ───────────── Điểm cần duyệt (U.5.6) ───────────── */
    var reviewLoaded = false;
    function gameInfo(id) {
        return (typeof PORTAL_GAMES !== "undefined" ? PORTAL_GAMES : []).filter(function (x) { return x.id === id; })[0];
    }
    function loadReview() {
        reviewLoaded = true;
        var host = $("review-list");
        var status = $("review-status").value;
        host.textContent = "Đang tải…";
        SC.rpc("admin_list_flagged_scores", { p_status: status, p_limit: 100 }).then(function (r) {
            host.textContent = "";
            if (!r) { host.textContent = "Chưa kết nối Supabase: hàng chờ duyệt chỉ có trên bản đã deploy."; return; }
            var tab = document.querySelector('.ad-tab[data-tab="review"]');
            if (tab) tab.textContent = "🚩 Điểm cần duyệt" + (r.pending_total ? " (" + r.pending_total + ")" : "");
            var items = r.items || [];
            if (!items.length) { host.textContent = status === "pending" ? "Không có điểm nào chờ duyệt 🎉" : "Chưa có mục nào."; return; }
            var table = el("table", { class: "ad-table" });
            table.appendChild(el("tr", {}, ["Lúc", "Người chơi", "Game", "Chế độ", "Điểm", "Kỷ lục trước", "Lý do", "Phiên", ""].map(function (h) { return el("th", { text: h }); })));
            items.forEach(function (it) {
                var info = gameInfo(it.game_id);
                var actions = el("td", { class: "ad-actions" });
                function decide(approve) {
                    if (!approve && !window.confirm("Từ chối điểm " + fmt(it.score) + " của " + (it.display_name || "?") + "? Điểm sẽ không lên bảng xếp hạng và XP ván này bị trừ.")) return;
                    actions.querySelectorAll("button").forEach(function (b) { b.disabled = true; });
                    SC.rpc("admin_review_score", { p_score_id: it.id, p_approve: approve, p_note: null }).then(function () {
                        setStatus((approve ? "Đã duyệt" : "Đã từ chối") + " điểm #" + it.id, "ok");
                        loadReview();
                    }).catch(function (e) {
                        setStatus("Không cập nhật được: " + ((e && e.message) || "lỗi"), "err");
                        actions.querySelectorAll("button").forEach(function (b) { b.disabled = false; });
                    });
                }
                if (it.status !== "approved") actions.appendChild(el("button", { class: "ad-btn", type: "button", text: "✅ Duyệt", onclick: function () { decide(true); } }));
                if (it.status !== "rejected") actions.appendChild(el("button", { class: "ad-btn ad-btn--ghost", type: "button", text: "⛔ Từ chối", onclick: function () { decide(false); } }));
                table.appendChild(el("tr", {}, [
                    el("td", { text: it.created_at ? new Date(it.created_at).toLocaleString("vi-VN") : "" }),
                    el("td", { text: (it.display_name || "?") + (it.user_rejected ? " (đã bị từ chối " + it.user_rejected + " lần)" : "") }),
                    el("td", { text: info ? info.icon + " " + info.title : it.game_id }),
                    el("td", { text: it.mode }),
                    el("td", { text: fmt(it.score) }),
                    el("td", { text: it.user_prev_best == null ? "—" : fmt(it.user_prev_best) }),
                    el("td", { text: it.reason || "", class: "ad-msg" }),
                    el("td", { text: it.verified ? "Có token" : "Không token" }),
                    actions
                ]));
            });
            host.appendChild(table);
        }).catch(function (e) {
            host.textContent = "Không tải được: " + ((e && e.message) || "lỗi") + " (đã chạy migration 011 chưa?)";
        });
    }
    function awardSeason() {
        var st = $("season-status");
        if (!window.confirm("Trao huy hiệu mùa cho Top 3 mỗi bảng của tuần trước?")) return;
        st.textContent = "Đang trao…";
        SC.rpc("award_weekly_season", { p_week_offset: 1 }).then(function (r) {
            st.textContent = r ? "Đã trao " + fmt(r.awarded) + " huy hiệu mới." : "Chưa kết nối Supabase.";
        }).catch(function (e) {
            st.textContent = "Không trao được: " + ((e && e.message) || "lỗi") + " (đã chạy migration 012 chưa?)";
        });
    }

    /* ───────────── Sự kiện giao diện ───────────── */
    document.querySelectorAll(".ad-tab").forEach(function (b) {
        b.addEventListener("click", function () {
            document.querySelectorAll(".ad-tab").forEach(function (x) { x.classList.toggle("active", x === b); });
            ["stats", "games", "events", "notice", "health", "funnel", "flags", "review"].forEach(function (t) { $("tab-" + t).hidden = t !== b.dataset.tab; });
            if (b.dataset.tab === "health" && !healthLoaded) loadHealth();
            if (b.dataset.tab === "funnel" && !funnelLoaded) loadFunnel();
            if (b.dataset.tab === "review" && !reviewLoaded) loadReview();
        });
    });
    $("stats-refresh").addEventListener("click", loadStats);
    $("health-refresh").addEventListener("click", loadHealth);
    $("funnel-refresh").addEventListener("click", loadFunnel);
    $("funnel-days").addEventListener("change", loadFunnel);
    $("flag-add").addEventListener("click", addFlag);
    $("health-days").addEventListener("change", loadHealth);
    $("review-refresh").addEventListener("click", loadReview);
    $("review-status").addEventListener("change", loadReview);
    $("season-award").addEventListener("click", awardSeason);
    $("stats-days").addEventListener("change", loadStats);
    $("stats-seed").addEventListener("click", seedLocalStats);
    $("stats-clear").addEventListener("click", function () {
        if (!window.confirm("Xóa toàn bộ thống kê cục bộ của trình duyệt này?")) return;
        try { localStorage.removeItem("mg_site_stats_local"); localStorage.removeItem("mg_visit_sent"); } catch (_) {}
        loadStats();
    });
    $("ev-add").addEventListener("click", addEvent);
    ["an-enabled", "an-text", "an-kind"].forEach(function (id) { $(id).addEventListener("input", markDirty); $(id).addEventListener("change", markDirty); });
    $("ad-save").addEventListener("click", save);
    window.addEventListener("beforeunload", function (e) { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

    init();
})();
