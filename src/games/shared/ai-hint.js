// Optional signed-in hint button. Reads the existing Supabase browser session; never stores credentials.
(function (global) {
  "use strict";
  function token() {
    try {
      const own = JSON.parse(global.localStorage.getItem("mg_sb_session") || "null");
      if (own && own.access_token) return own.access_token;
      for (let i = 0; i < global.localStorage.length; i++) {
        const key = global.localStorage.key(i);
        if (!key || !/^sb-.+-auth-token$/.test(key)) continue;
        const data = JSON.parse(global.localStorage.getItem(key) || "{}");
        if (data.access_token) return data.access_token;
      }
    } catch (_) {}
    return null;
  }
  function init(game) {
    if (!global.MiniFlags || !global.MiniFlags.isOn("ai_hints", false)) return;
    const bearer = token();
    if (!bearer) return;
    const host = document.querySelector("#screen-game") || document.querySelector("#screen-arena") || document.body;
    const button = document.createElement("button"); button.type = "button"; button.textContent = "Show hint"; button.hidden = false;
    const output = document.createElement("p"); output.setAttribute("aria-live", "polite");
    button.addEventListener("click", async function () {
      const value = typeof global.getAIHintContext === "function" ? global.getAIHintContext() : "";
      if (!value) { output.textContent = "No hint is available right now."; return; }
      button.disabled = true;
      try {
        const cfg = global.APP_CONFIG && global.APP_CONFIG.supabase || {};
        const response = await fetch(String(cfg.url || "").replace(/\/$/, "") + "/functions/v1/game-hint", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + bearer, apikey: cfg.anonKey || cfg.anon_key || "" }, body: JSON.stringify(game === "noitu" ? { game, syllable: value } : { game, word: value }) });
        const data = await response.json(); output.textContent = response.ok ? data.hint : "Hint unavailable.";
      } catch (_) { output.textContent = "Hint unavailable."; } finally { button.disabled = false; }
    });
    host.append(button, output);
  }
  global.MiniAIHint = { init };
})(window);
