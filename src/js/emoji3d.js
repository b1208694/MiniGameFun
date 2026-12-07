/**
 * emoji3d.js - Thay emoji bằng bộ emoji 3D cục bộ (Fluent Emoji 3D, MIT; xem public/ASSETS.md).
 * Emoji không có trong bảng sẽ giữ nguyên là chữ (đã escape). Ảnh lỗi tải sẽ tự quay về emoji gốc.
 * API: Emoji3D.render(emoji) -> chuỗi HTML an toàn; Emoji3D.element(emoji) -> Node; Emoji3D.upgradeAll(root).
 */
(function (global) {
    "use strict";

    const BASE = "assets/emoji3d/";
    // Khóa: emoji (đã bỏ ký tự chọn biểu tượng FE0F) -> tên file webp
    const MAP = {
        "🐑": "ewe", "🎈": "balloon", "❌": "cross_mark", "⭕": "hollow_red_circle", "🧮": "abacus", "🐍": "snake",
        "🔗": "link", "🍉": "watermelon", "🎮": "video_game", "🏆": "trophy", "🎖": "1st_place_medal",
        "🥇": "1st_place_medal", "🥈": "2nd_place_medal", "🥉": "3rd_place_medal", "⚔": "crossed_swords",
        "🧑‍🚀": "astronaut", "🦊": "fox", "🐉": "dragon", "🐱": "cat_face", "🐻": "bear", "🐰": "rabbit_face",
        "🤖": "robot", "🦁": "lion", "🔥": "fire", "⭐": "star", "🎉": "party_popper", "👑": "crown", "💎": "gem_stone",
        "🚀": "rocket", "✨": "sparkles", "❤": "red_heart", "⏳": "hourglass_done", "🕹": "joystick", "📚": "books",
        "🧠": "brain", "🎲": "game_die", "🔒": "locked", "🌈": "rainbow", "🍭": "lollipop", "🍬": "candy", "💣": "bomb",
        "🐼": "panda", "🦄": "unicorn", "🐢": "turtle", "🐌": "snail", "🐯": "tiger_face", "🐨": "koala", "🐧": "penguin",
        "🐸": "frog", "🦉": "owl", "🎯": "bullseye", "🔊": "speaker_high_volume", "🔇": "muted_speaker", "🍌": "banana",
        "🍎": "red_apple", "☀": "sun"
    };

    function esc(t) {
        return String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    }
    const norm = (e) => String(e).replace(/️/g, "");
    const fileOf = (e) => MAP[norm(e)] || MAP[String(e)] || null;

    function render(emoji, cls) {
        const f = fileOf(emoji);
        if (!f) return esc(emoji);
        const alt = esc(emoji);
        return '<img class="emoji3d' + (cls ? " " + esc(cls) : "") + '" src="' + BASE + f + '.webp" alt="' + alt + '" draggable="false" decoding="async">';
    }

    function element(emoji, cls) {
        const f = fileOf(emoji);
        if (!f) return document.createTextNode(String(emoji));
        const img = document.createElement("img");
        img.className = "emoji3d" + (cls ? " " + cls : "");
        img.src = BASE + f + ".webp";
        img.alt = String(emoji);
        img.draggable = false;
        img.decoding = "async";
        img.onerror = () => img.replaceWith(document.createTextNode(img.alt));
        return img;
    }

    // Nâng cấp các phần tử tĩnh có thuộc tính data-e3d="<emoji>"
    function upgradeAll(root) {
        (root || document).querySelectorAll("[data-e3d]").forEach((el) => {
            el.innerHTML = render(el.getAttribute("data-e3d"));
        });
    }

    // Ảnh lỗi tải -> quay về emoji gốc. Sự kiện error không nổi bọt nên bắt ở pha capture (không cần onerror inline, hợp CSP).
    document.addEventListener("error", (ev) => {
        const t = ev.target;
        if (t && t.tagName === "IMG" && t.classList.contains("emoji3d")) t.replaceWith(document.createTextNode(t.alt));
    }, true);

    global.Emoji3D = { render, element, upgradeAll, has: (e) => !!fileOf(e) };
})(window);
