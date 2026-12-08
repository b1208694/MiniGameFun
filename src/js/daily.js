// @ts-check
/**
 * daily.js - Thử thách hằng ngày (6D.2, phiên bản phía client)
 * 3 nhiệm vụ mỗi ngày sinh từ seed theo ngày (cùng ngày = cùng nhiệm vụ), chuỗi ngày liên tiếp.
 * Tiến độ lưu trong localStorage (mg_daily). Thưởng XP chỉ cộng cho hồ sơ Khách (lưu cục bộ);
 * với tài khoản đăng nhập chỉ theo dõi tiến độ + chuỗi vì XP phải do máy chủ cấp (RPC chưa có).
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

    function load() {
        let s = null;
        try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (_) {}
        s = s && typeof s === "object" ? s : {};
        const today = dayKey();
        if (s.date !== today) s = { date: today, progress: [0, 0, 0], done: false, streak: s.streak || 0, last: s.last || null };
        if (s.last && s.last !== today && s.last !== yesterdayKey()) s.streak = 0; // đứt chuỗi
        return s;
    }
    function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {} }

    function onScore(gameId, score) {
        const s = load();
        if (s.done) return;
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
            li.append(mark, lb, pr);
            ul.appendChild(li);
        });
        card.append(head, ul);
        if (s.done) { const f = document.createElement("p"); f.className = "daily-foot"; f.textContent = tr("daily.foot"); card.appendChild(f); }
    }

    function init() {
        render();
        const api = global.MiniGameAPI;
        if (api && api.onChange) api.onChange((evt, data) => { if (evt === "score" && data) onScore(data.gameId, data.score); });
    }
    global.DailyChallenge = { init, render, relocalize: render, _makeTasks: makeTasks, _load: load };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})(window);
