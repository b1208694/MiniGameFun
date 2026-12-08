/**
 * achievements-ui.js - Tủ Chiến Tích 3D & Hồ Sơ Người Chơi (Phase 2)
 */
(function (global) {
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const catalog = () => (global.MiniGameAPI ? global.MiniGameAPI.ACHIEVEMENTS : []);

    const AVATARS = ["🧑‍🚀", "🦊", "🐉", "🐱", "🐻", "🐰", "🤖", "🦁"];

    class AchievementsAndProfileUI {
        constructor(stage3d) {
            this.stage3d = stage3d;
            this.trophyGrid = document.getElementById("achievements-grid");
            this.profileBox = document.getElementById("profile-view");
            this.hudName = document.getElementById("hud-player-name");
            this.hudAvatar = document.getElementById("hud-player-avatar");
            this.hudXp = document.getElementById("hud-player-xp");
            this.renderAll();
            global.MiniGameAPI.onChange((evt) => { if (evt === "profile" || evt === "auth") this.renderAll(); });
        }

        getProfile() {
            const p = global.MiniGameAPI.getProfile();
            return { ...p, progress: p.progress || {} };
        }

        saveProfile(patch) {
            global.MiniGameAPI.updateProfile(patch).catch(() => {});
        }

        renderAll() {
            const p = this.getProfile();
            if (this.hudName) this.hudName.textContent = p.displayName;
            if (this.hudAvatar) this.hudAvatar.innerHTML = Emoji3D.render(p.avatar);
            if (this.hudXp) this.hudXp.textContent = `${p.xp} XP`;

            if (this.trophyGrid) {
                this.trophyGrid.innerHTML = catalog().map((ach) => {
                    const cur = Math.min(Number(p.progress[ach.id] || 0), ach.target);
                    const unlocked = cur >= ach.target;
                    const pct = Math.round((cur / ach.target) * 100);
                    return `
                        <div class="trophy-card ${unlocked ? "" : "locked"}">
                            <div style="display:flex;align-items:center;justify-content:space-between;">
                                <div class="trophy-icon-3d">${Emoji3D.render(ach.icon)}</div>
                                <span class="game-tag">${unlocked ? "✅ Đã mở" : `${cur}/${ach.target}`}</span>
                            </div>
                            <h3 style="font-size:1.02rem;font-weight:900;">${esc(ach.title)}</h3>
                            <p style="font-size:0.84rem;color:var(--text-secondary);">${esc(ach.desc)}</p>
                            <div class="trophy-progress-bar">
                                <div class="trophy-progress-fill" style="width:${pct}%"></div>
                            </div>
                        </div>
                    `;
                }).join("");
            }

            if (this.profileBox) {
                const fxEnabled = localStorage.getItem("mg_fx_3d") !== "off";
                const motionLevel = global.Motion ? global.Motion.level() : "full";
                const sfxOn = global.Sfx ? global.Sfx.isEnabled() : true;
                const musicOn = global.Sfx && global.Sfx.isMusicEnabled ? global.Sfx.isMusicEnabled() : true;
                const voiceOn = global.Sfx && global.Sfx.isVoiceEnabled ? global.Sfx.isVoiceEnabled() : true;
                const hapticOn = global.Sfx && global.Sfx.isHapticsEnabled ? global.Sfx.isHapticsEnabled() : true;
                const themePref = global.MGTheme ? global.MGTheme.get() : "auto";
                const fontScale = global.MGTheme ? global.MGTheme.getFontScale() : 100;
                const volPct = global.Sfx && global.Sfx.getVolume ? Math.round(global.Sfx.getVolume() * 100) : 80;
                this.profileBox.innerHTML = `
                    <div class="profile-card-3d">
                        <div class="profile-top">
                            <div class="profile-avatar-big">${Emoji3D.render(p.avatar)}</div>
                            <div style="flex:1;min-width:180px;">
                                <h3 style="font-size:1.3rem;font-weight:900;">${esc(p.displayName)}</h3>
                                <p style="font-size:0.85rem;color:var(--text-muted);">${p.isGuest ? "Chế độ Khách — điểm lưu trên thiết bị này." : "Đã đăng nhập — điểm lưu lên bảng xếp hạng."} · Cấp ${p.level || 1}</p>
                                <button id="btn-rename" class="btn-3d-ghost" style="margin-top:8px;">✏️ Đổi tên</button>
                                ${p.isGuest ? "" : `<button id="btn-change-pw" class="btn-3d-ghost" style="margin-top:8px;">🔒 Đổi mật khẩu</button>`}
                                <button id="btn-auth-action" class="btn-3d-ghost" style="margin-top:8px;">${p.isGuest ? "🔑 Đăng nhập / Đăng ký" : "🚪 Đăng xuất"}</button>
                                <div id="push-settings" style="margin-top:12px;"></div>
                            </div>
                            <div style="display:flex;gap:8px;flex-wrap:wrap;">
                                <button id="btn-toggle-sfx" class="btn-3d-ghost">${sfxOn ? "🔊 Âm thanh: Bật" : "🔇 Âm thanh: Tắt"}</button>
                                <button id="btn-toggle-3d-fx" class="btn-3d-ghost">
                                    ${fxEnabled ? "✨ 3D WebGL: Bật" : "⚡ 3D WebGL: Tắt"}
                                </button>
                            </div>
                            <div class="motion-setting audio-setting">
                                <strong>Âm thanh:</strong>
                                <button type="button" id="btn-toggle-music" class="btn-3d-ghost" aria-pressed="${musicOn}">${musicOn ? "🎵 Nhạc: Bật" : "🎵 Nhạc: Tắt"}</button>
                                <button type="button" id="btn-toggle-voice" class="btn-3d-ghost" aria-pressed="${voiceOn}">${voiceOn ? "🗣️ Giọng đọc: Bật" : "🗣️ Giọng đọc: Tắt"}</button>
                                <button type="button" id="btn-toggle-haptic" class="btn-3d-ghost" aria-pressed="${hapticOn}">${hapticOn ? "📳 Rung: Bật" : "📳 Rung: Tắt"}</button>
                                <label class="audio-vol">🔉 Âm lượng <input type="range" id="rng-volume" min="0" max="100" step="5" value="${volPct}" aria-label="Âm lượng"></label>
                            </div>
                            <div class="motion-setting">
                                <strong>Hiệu ứng:</strong>
                                ${[["full", "Đầy đủ"], ["lite", "Gọn"], ["off", "Tắt"]].map(([level, label]) => `<button type="button" class="btn-3d-ghost motion-level-btn ${motionLevel === level ? "active" : ""}" data-motion-level="${level}" aria-pressed="${motionLevel === level}">${label}</button>`).join("")}
                            </div>
                            <div class="motion-setting" role="group" aria-label="Giao diện">
                                <strong>Giao diện:</strong>
                                ${[["auto", "Tự động"], ["light", "Sáng"], ["dark", "Tối"]].map(([mode, label]) => `<button type="button" class="btn-3d-ghost motion-level-btn ${themePref === mode ? "active" : ""}" data-theme-pref="${mode}" aria-pressed="${themePref === mode}">${label}</button>`).join("")}
                            </div>
                            <div class="motion-setting" role="group" aria-label="Cỡ chữ">
                                <strong>Cỡ chữ:</strong>
                                ${[[100, "100%"], [115, "115%"], [130, "130%"]].map(([size, label]) => `<button type="button" class="btn-3d-ghost motion-level-btn ${fontScale === size ? "active" : ""}" data-font-scale-set="${size}" aria-pressed="${fontScale === size}">${label}</button>`).join("")}
                            </div>
                        </div>

                        <div>
                            <div style="font-weight:800;margin-bottom:8px;font-size:0.88rem;">Chọn Avatar 3D:</div>
                            <div class="avatar-picker">
                                ${AVATARS.map((av) => `
                                    <button class="avatar-choice ${av === p.avatar ? "active" : ""}" data-pick-avatar="${av}" aria-label="Chọn avatar ${esc(av)}" aria-pressed="${av === p.avatar}">${Emoji3D.render(av)}</button>
                                `).join("")}
                            </div>
                        </div>

                        <div class="profile-stats-row">
                            <div class="stat-box-3d">
                                <div class="stat-box-val">${p.xp}</div>
                                <div class="stat-box-lbl">Tổng XP</div>
                            </div>
                            <div class="stat-box-3d">
                                <div class="stat-box-val">${p.wins}</div>
                                <div class="stat-box-lbl">Trận Thắng</div>
                            </div>
                            <div class="stat-box-3d">
                                <div class="stat-box-val">${p.plays}</div>
                                <div class="stat-box-lbl">Lượt Chơi</div>
                            </div>
                        </div>
                    </div>
                `;

                this.profileBox.querySelectorAll("[data-pick-avatar]").forEach((btn) => {
                    btn.addEventListener("click", () => {
                        this.saveProfile({ avatar: btn.getAttribute("data-pick-avatar") });
                    });
                });

                const btnRename = document.getElementById("btn-rename");
                if (btnRename) btnRename.addEventListener("click", () => { if (global.authUI) global.authUI.promptName(false); });

                const btnPw = document.getElementById("btn-change-pw");
                if (btnPw) btnPw.addEventListener("click", () => { if (global.authUI) global.authUI.openChangePassword(false); });

                if (global.PushUI) global.PushUI.mount(document.getElementById("push-settings"));

                const btnAuth = document.getElementById("btn-auth-action");
                if (btnAuth) {
                    btnAuth.addEventListener("click", () => {
                        if (p.isGuest) { if (global.authUI) global.authUI.open("login"); }
                        else global.MiniGameAPI.signOut();
                    });
                }

                const btnSfx = document.getElementById("btn-toggle-sfx");
                if (btnSfx && global.Sfx) {
                    btnSfx.addEventListener("click", () => {
                        const next = !global.Sfx.isEnabled();
                        global.Sfx.setEnabled(next);
                        if (next) global.Sfx.play("confirm");
                        this.renderAll();
                    });
                }

                const btnMusic = document.getElementById("btn-toggle-music");
                if (btnMusic && global.Sfx && global.Sfx.setMusicEnabled) {
                    btnMusic.addEventListener("click", () => { global.Sfx.setMusicEnabled(!global.Sfx.isMusicEnabled()); this.renderAll(); });
                }
                const btnHaptic = document.getElementById("btn-toggle-haptic");
                if (btnHaptic && global.Sfx && global.Sfx.setHapticsEnabled) {
                    btnHaptic.addEventListener("click", () => {
                        const on = !global.Sfx.isHapticsEnabled();
                        global.Sfx.setHapticsEnabled(on);
                        if (on) global.Sfx.vibrate(30);
                        this.renderAll();
                    });
                }
                const btnVoice = document.getElementById("btn-toggle-voice");
                if (btnVoice && global.Sfx && global.Sfx.setVoiceEnabled) {
                    btnVoice.addEventListener("click", () => { global.Sfx.setVoiceEnabled(!global.Sfx.isVoiceEnabled()); this.renderAll(); });
                }
                const rngVol = document.getElementById("rng-volume");
                if (rngVol && global.Sfx && global.Sfx.setVolume) {
                    rngVol.addEventListener("input", () => global.Sfx.setVolume(Number(rngVol.value) / 100));
                    rngVol.addEventListener("change", () => global.Sfx.play("confirm"));
                }

                const btnFx = document.getElementById("btn-toggle-3d-fx");
                if (btnFx && this.stage3d) {
                    btnFx.addEventListener("click", () => {
                        const next = localStorage.getItem("mg_fx_3d") === "off";
                        this.stage3d.setEnabled(next);
                        this.renderAll();
                    });
                }
                // Đổi giao diện / cỡ chữ: vẽ lại hồ sơ rồi trả tiêu điểm bàn phím về đúng nút vừa bấm
                const refocus = (selector) => { this.renderAll(); const el = this.profileBox.querySelector(selector); if (el) el.focus(); };
                this.profileBox.querySelectorAll("[data-theme-pref]").forEach((btn) => btn.addEventListener("click", () => {
                    if (global.MGTheme) global.MGTheme.set(btn.getAttribute("data-theme-pref"));
                    refocus(`[data-theme-pref="${btn.getAttribute("data-theme-pref")}"]`);
                }));
                this.profileBox.querySelectorAll("[data-font-scale-set]").forEach((btn) => btn.addEventListener("click", () => {
                    if (global.MGTheme) global.MGTheme.setFontScale(Number(btn.getAttribute("data-font-scale-set")));
                    refocus(`[data-font-scale-set="${btn.getAttribute("data-font-scale-set")}"]`);
                }));
                this.profileBox.querySelectorAll("[data-motion-level]").forEach((btn) => btn.addEventListener("click", () => {
                    if (global.Motion) global.Motion.set(btn.getAttribute("data-motion-level"));
                    this.renderAll();
                }));
            }
        }
    }

    global.AchievementsAndProfileUI = AchievementsAndProfileUI;
})(window);
