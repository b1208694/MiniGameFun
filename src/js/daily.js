// @ts-check
/**
 * daily.js - Thử thách hằng ngày (6D.2, phiên bản phía client)
 * 3 nhiệm vụ mỗi ngày sinh từ seed theo ngày (cùng ngày = cùng nhiệm vụ), chuỗi ngày liên tiếp.
 * Tiến độ lưu trong localStorage (mg_daily). Khách: thưởng XP cộng cục bộ. Tài khoản đăng nhập: mỗi nhiệm vụ xong
 * gọi RPC claim_daily_mission (018), máy chủ tự kiểm điểm thật rồi mới cộng XP; lỗi/offline thì im lặng và thử lại
 * ở lần mở sau (s.claimed ghi các nhiệm vụ đã được máy chủ xác nhận).
 */
(function (global) {
    "use strict";
    const KEY = "mg_daily";
    const IDS = ["ghepthe", "tienganh1v1", "caro1v1", "hoctoan", "ransanmoi", "noitu", "chemtraicay"];
    const tr = (key, vars) => global.MiniI18n.t(key, vars);
    const gameName = (id) => tr("daily.game." + id);
    // Ngưỡng điểm "vừa sức" cho nhiệm vụ đạt điểm (khoảng 30% điểm tối đa, Caro tính số nước)
    const SCORE_GOAL = { ghepthe: 800, tienganh1v1: 400, caro1v1: 20, hoctoan: 300, ransanmoi: 300, noitu: 30, chemtraicay: 400 };

    const dayKey = (d) => { d = d || new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
    function rng(seedStr) {
        let h = 2166136261;
        for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
        return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }

    function makeTasks(day) {
        const r = rng(day);
        const g1 = IDS[Math.floor(r() * IDS.length)];
        let g2 = IDS[Math.floor(r() * IDS.length)];
        if (g2 === g1) g2 = IDS[(IDS.indexOf(g1) + 1 + Math.floor(r() * (IDS.length - 1))) % IDS.length];
        const plays = 2 + Math.floor(r() * 3);
        return [
            { id: "plays", kind: "plays", target: plays, label: tr("daily.task.plays", { n: plays }) },
            { id: "play_" + g1, kind: "playGame", gameId: g1, target: 1, label: tr("daily.task.playGame", { game: gameName(g1) }) },
            { id: "score_" + g2, kind: "score", gameId: g2, target: 1, goal: SCORE_GOAL[g2], label: tr("daily.task.score", { goal: SCORE_GOAL[g2], game: gameName(g2) }) }
        ];
    }

    const missionKey = (t) => t.kind === "plays" ? "plays_" + t.target : t.id;
    // Ngày theo giờ Việt Nam (khớp máy chủ), không phụ thuộc múi giờ thiết bị
    const vnDay = () => { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()); } catch (_) { return dayKey(); } };
    let syncing = false;
    /** Nhận XP từ máy chủ cho các nhiệm vụ đã xong mà chưa được xác nhận. Không bao giờ ném lỗi. */
    async function syncClaims() {
        const api = global.MiniGameAPI;
        if (syncing || !api || !api.isSignedIn() || !api.rpcSigned) return;
        syncing = true;
        try {
            const s = load();
            const tasks = makeTasks(s.date);
            let changed = false;
            for (let i = 0; i < tasks.length; i++) {
                const key = missionKey(tasks[i]);
                if (s.progress[i] < tasks[i].target || (s.claimed && s.claimed[key] != null)) continue;
                try {
                    const r = await api.rpcSigned("claim_daily_mission", { p_day: vnDay(), p_mission: key });
                    s.claimed = s.claimed || {};
                    s.claimed[key] = Number(r && r.xp_granted) || 0;
                    changed = true;
                    if (s.claimed[key] > 0 && global.Toast3D) global.Toast3D.show({ icon: "📅", kind: "gold", title: tr("daily.claim.title"), text: "+" + s.claimed[key] + " XP" });
                } catch (_) { /* lỗi mạng / máy chủ chưa có RPC / chưa đủ điểm: thử lại lần sau */ }
            }
            if (changed) { const cur = load(); if (cur.date === s.date) { cur.claimed = s.claimed; save(cur); } render(); }
        } catch (_) {} finally { syncing = false; }
    }

    function load() {
        let s = null;
        try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) {}
        s = s && typeof s === "object" ? s : {};
        const today = dayKey();
        if (s.date !== today) s = { date: today, progress: [0, 0, 0], done: false, streak: s.streak || 0, last: s.last || null, claimed: {} };
        if (!s.claimed || typeof s.claimed !== "object") s.claimed = {};
        if (s.last && s.last !== today && s.last !== yesterdayKey()) s.streak = 0; // đứt chuỗi
        return s;
    }
    function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {} }

    function onScore(gameId, score) {
        const s = load();
        if (s.done) { syncClaims(); return; }
        const tasks = makeTasks(s.date);
        tasks.forEach((t, i) => {
            if (s.progress[i] >= t.target) return;
            if (t.kind === "plays") s.progress[i] += 1;
            else if (t.kind === "playGame" && gameId === t.gameId) s.progress[i] = t.target;
            else if (t.kind === "score" && gameId === t.gameId && Number(score) >= t.goal) s.progress[i] = t.target;
        });
        if (tasks.every((t, i) => s.progress[i] >= t.target)) {
            s.done = true;
            s.streak = (s.last === yesterdayKey() ? s.streak : 0) + 1;
            s.last = s.date;
            const xp = 50 + Math.min(s.streak, 7) * 10;
            const api = global.MiniGameAPI;
            let rewarded = false;
            try {
                if (api && !api.isSignedIn()) { api.updateProfile({ xp: (api.getProfile().xp || 0) + xp }); rewarded = true; }
            } catch (_) {}
            if (global.Toast3D) global.Toast3D.show({ icon: "📅", kind: "gold", title: tr("daily.done.title"), text: tr("daily.done.text", { n: s.streak }) + (rewarded ? ` · +${xp} XP` : "") });
            if (global.Sfx) { try { global.Sfx.play("level"); } catch (_) {} }
        }
        save(s);
        render();
        syncClaims();
    }

    function render() {
        const lobby = document.getElementById("screen-lobby");
        if (!lobby) return;
        let card = document.getElementById("daily-card");
        if (!card) {
            card = document.createElement("section");
            card.id = "daily-card";
            card.className = "daily-card";
            card.setAttribute("aria-label", tr("daily.aria"));
            const header = lobby.querySelector(".section-header");
            lobby.insertBefore(card, header || null);
        }
        const s = load();
        const tasks = makeTasks(s.date);
        card.replaceChildren();
        const head = document.createElement("div");
        head.className = "daily-head";
        const h = document.createElement("h2"); h.className = "daily-title"; h.textContent = tr("daily.title");
        const st = document.createElement("span"); st.className = "daily-streak"; st.textContent = tr("daily.streak", { n: s.streak });
        head.append(h, st);
        const ul = document.createElement("ul"); ul.className = "daily-list";
        tasks.forEach((t, i) => {
            const li = document.createElement("li");
            const ok = s.progress[i] >= t.target;
            li.className = ok ? "is-done" : "";
            const mark = document.createElement("span"); mark.className = "daily-mark"; mark.textContent = ok ? "✅" : "⬜"; mark.setAttribute("aria-hidden", "true");
            const lb = document.createElement("span"); lb.className = "daily-label"; lb.textContent = t.label;
            const pr = document.createElement("span"); pr.className = "daily-prog";
            pr.textContent = t.target > 1 ? Math.min(s.progress[i], t.target) + "/" + t.target : (ok ? tr("daily.done") : tr("daily.todo"));
            const got = s.claimed[missionKey(t)];
            if (ok && got > 0) pr.textContent += " · +" + got + " XP";
            li.append(mark, lb, pr);
            ul.appendChild(li);
        });
        card.append(head, ul);
        if (s.done) { const f = document.createElement("p"); f.className = "daily-foot"; f.textContent = tr("daily.foot"); card.appendChild(f); }
    }

    function init() {
        render();
        const api = global.MiniGameAPI;
        if (api && api.onChange) api.onChange((evt, data) => {
            if (evt === "score" && data) onScore(data.gameId, data.score);
            else if (evt === "auth" && data) syncClaims();
        });
        setTimeout(syncClaims, 1500); // thử lại các nhiệm vụ chưa được xác nhận từ lần trước (sau khi phiên đăng nhập sẵn sàng)
    }
    global.DailyChallenge = { init, render, relocalize: render, _makeTasks: makeTasks, _load: load };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(window);
