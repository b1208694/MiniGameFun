/**
 * worlds.js - Khu (chủ đề) và màn của Ghép Thẻ + tiến độ người chơi.
 * Mỗi khu dùng một chủ đề trong themes.js và có 12 màn; màn 6 và 12 là màn trùm.
 * Mỗi màn chơi trên một "cấp độ khó" 1..7 (LEVEL_CONFIGS trong game.js) để giữ nguyên
 * bố cục bàn và trần điểm server (`level1..7`).
 * Nạp SAU themes.js, TRƯỚC game.js.
 */
(function (global) {
    'use strict';

    var STAGES_PER_WORLD = 12;
    var BOSS_STAGES = [6, 12];
    // Độ khó lên xuống kiểu răng cưa: dễ, dễ, khó, nghỉ, khó hơn, trùm...
    var STAGE_TIERS = [1, 2, 3, 2, 4, 5, 3, 4, 5, 4, 6, 7];

    var WORLDS = [
        {
            id: 'food', themeId: 'vietnam_food', name: 'Ẩm thực Việt', badge: '🍜', place: 'Phố chợ đêm',
            needStars: 0, extraTypes: 0, mechanics: [], intro: null, shape: 'bowl',
            bg: 'linear-gradient(160deg,#FFD08A,#FF9F5A)', mapBg: 'linear-gradient(180deg,#FFE3C4 0%,#FFF4DC 55%,#FFE9D6 100%)',
            deco: ['🏮', '🛵', '🌳', '🏮', '🍢', '🌙'],
            stages: ['Gánh xôi sáng', 'Bánh mì góc phố', 'Ly cà phê phin', 'Quán chè đầu hẻm', 'Nồi lẩu cuối tuần', 'Bát phở nóng hổi',
                'Xe bánh xèo', 'Hàng ốc chợ đêm', 'Mâm cơm nhà', 'Trà đá vỉa hè', 'Tiệc nướng ngoài trời', 'Vua ẩm thực']
        },
        {
            id: 'pets', themeId: 'cute_pets', name: 'Thú cưng cute', badge: '🐶', place: 'Công viên thú cưng',
            needStars: 0, extraTypes: 0, mechanics: ['facedown'], intro: 'facedown', shape: 'paw',
            bg: 'linear-gradient(160deg,#FFC2D6,#A9E3FF)', mapBg: 'linear-gradient(180deg,#D9F2FF 0%,#FFF4DC 55%,#FFE1EC 100%)',
            deco: ['🌼', '🦴', '🌳', '🎾', '🐾', '☁️'],
            stages: ['Ổ mèo lười', 'Sân cún con', 'Chuồng thỏ trắng', 'Tổ hamster', 'Đàn vịt vàng', 'Gấu trúc ăn tre',
                'Ao ếch cốm', 'Nhà cáo con', 'Đảo cánh cụt', 'Rừng koala', 'Trại heo hồng', 'Chúa sơn lâm']
        },
        {
            id: 'fruit', themeId: 'fresh_fruits', name: 'Trái cây tươi', badge: '🍉', place: 'Nông trại nhiệt đới',
            needStars: 20, extraTypes: 1, mechanics: ['facedown', 'ice'], intro: 'ice', shape: 'strawberry',
            bg: 'linear-gradient(160deg,#C6F7A6,#FFE07A)', mapBg: 'linear-gradient(180deg,#E3FBD0 0%,#FFF4DC 55%,#FFF0B8 100%)',
            deco: ['🌴', '🧺', '🌻', '🚜', '🐝', '☀️'],
            stages: ['Vườn dâu', 'Rẫy dưa hấu', 'Vườn chuối', 'Giỏ táo đỏ', 'Giàn nho tím', 'Vua trái cây',
                'Vườn xoài', 'Vườn cam sành', 'Chanh vàng', 'Hàng dừa xiêm', 'Sạp trái cây', 'Nông trại khổng lồ']
        },
        {
            id: 'bakery', themeId: 'sweet_bakery', name: 'Tiệm bánh ngọt', badge: '🧁', place: 'Tiệm bánh trên phố',
            needStars: 45, extraTypes: 1, mechanics: ['facedown', 'ice', 'stack'], intro: 'stack', shape: 'cake',
            bg: 'linear-gradient(160deg,#FFE0F0,#E2D4FF)', mapBg: 'linear-gradient(180deg,#F1E8FF 0%,#FFF4DC 55%,#FFE0F0 100%)',
            deco: ['🎀', '☕', '🍬', '🎂', '🧈', '✨'],
            stages: ['Mẻ bánh quy', 'Tiệm donut', 'Cupcake hồng', 'Bánh sừng bò', 'Bánh waffle sáng', 'Bánh kem sinh nhật',
                'Kẹo mút cầu vồng', 'Pudding mềm', 'Sô-cô-la nóng', 'Bánh pie táo', 'Bỏng ngô rạp phim', 'Siêu bánh cưới']
        },
        {
            id: 'tet', themeId: 'tet_festival', name: 'Tết & Lễ hội', badge: '🧧', place: 'Phố hoa Tết',
            needStars: 70, extraTypes: 1, mechanics: ['facedown', 'ice', 'stack'], intro: null, shape: 'lantern',
            bg: 'linear-gradient(160deg,#FFB3A7,#FF6B6B)', mapBg: 'linear-gradient(180deg,#FFD9D0 0%,#FFF4DC 55%,#FFC9C9 100%)',
            deco: ['🏮', '🌸', '🧨', '🎋', '🎆', '✨'],
            stages: ['Dọn nhà đón Tết', 'Chợ hoa xuân', 'Mâm ngũ quả', 'Bao lì xì đỏ', 'Nồi bánh chưng', 'Đêm giao thừa',
                'Múa lân sư rồng', 'Phố đi bộ rực rỡ', 'Hội xuân làng quê', 'Rằm trăng sáng', 'Lễ hội đèn lồng', 'Pháo hoa bất tận']
        },
        {
            id: 'sea', themeId: 'blue_sea', name: 'Biển xanh', badge: '🐠', place: 'Rạn san hô',
            needStars: 100, extraTypes: 1, mechanics: ['facedown', 'ice', 'stack'], intro: null, shape: 'fish',
            bg: 'linear-gradient(160deg,#9BF0E0,#4FB3F6)', mapBg: 'linear-gradient(180deg,#CDEFFF 0%,#EAFBFF 55%,#BFE8F7 100%)',
            deco: ['🌊', '🐚', '🌿', '🦀', '⚓', '☀️'],
            stages: ['Bãi cát trắng', 'Rạn san hô', 'Hang sò ngọc', 'Đàn cá nhiệt đới', 'Rừng tảo biển', 'Cá mập tuần tra',
                'Vịnh rùa biển', 'Hầm tàu đắm', 'Đảo cua đỏ', 'Vực sâu xanh thẳm', 'Bầy cá heo', 'Cung điện đại dương']
        },
        {
            id: 'space', themeId: 'outer_space', name: 'Vũ trụ', badge: '🚀', place: 'Trạm vũ trụ',
            needStars: 130, extraTypes: 2, mechanics: ['facedown', 'ice', 'stack'], intro: null, shape: 'rocket',
            bg: 'linear-gradient(160deg,#B8A9FF,#3C4BB5)', mapBg: 'linear-gradient(180deg,#D9D3FF 0%,#EEF0FF 55%,#C9CCF5 100%)',
            deco: ['⭐', '🌙', '🪐', '☄️', '🛰️', '✨'],
            stages: ['Bệ phóng tên lửa', 'Quỹ đạo Trái Đất', 'Trạm vũ trụ', 'Mặt trăng im lặng', 'Bão sao chổi', 'Cánh đồng thiên thạch',
                'Sao Hỏa đỏ rực', 'Vành đai sao Thổ', 'Tàu người ngoài hành tinh', 'Hố đen xa xôi', 'Dải Ngân Hà', 'Tận cùng vũ trụ']
        },
        {
            id: 'sports', themeId: 'sports_arena', name: 'Thể thao', badge: '⚽', place: 'Sân đấu',
            needStars: 160, extraTypes: 2, mechanics: ['facedown', 'ice', 'stack'], intro: null, shape: 'ball',
            bg: 'linear-gradient(160deg,#C9F28A,#4FD08F)', mapBg: 'linear-gradient(180deg,#DDF8C6 0%,#F4FFE8 55%,#C8F0D8 100%)',
            deco: ['🏟️', '📣', '🥅', '🚩', '🏅', '☀️'],
            stages: ['Khởi động sân cỏ', 'Sân bóng rổ', 'Sân tennis', 'Bể bơi trong nhà', 'Sân bóng chuyền', 'Trận chung kết',
                'Võ đài quyền anh', 'Sân gôn xanh', 'Sân cầu lông', 'Đường đua điền kinh', 'Lễ trao huy chương', 'Đấu trường vô địch']
        }
    ];

    // Luật đặc biệt: luật mới của khu xuất hiện từ màn 2 (màn 1 để làm quen), luật của khu trước có từ màn 1
    var MECHANICS = {
        facedown: { icon: '❓', name: 'Thẻ úp', desc: 'Thẻ bị đè có thể bị úp, chỉ lộ hình khi không còn thẻ nào đè lên.' },
        ice: { icon: '🧊', name: 'Thẻ đóng băng', desc: 'Chưa chọn được. Mỗi lần ghép xong một bộ 3, băng trên các thẻ đang lộ ra sẽ tan.' },
        stack: { icon: '🗂️', name: 'Chồng thẻ', desc: 'Nhiều thẻ xếp chồng một chỗ (×N). Lấy thẻ trên cùng thì thẻ bên dưới hiện ra.' },
        tray6: { icon: '📥', name: 'Khay 6 ô', desc: 'Màn trùm cuối khu: khay chỉ còn 6 ô thay vì 7.' }
    };
    // Màn có bàn hình theo chủ đề; màn 12 là vương miện
    var SHAPE_STAGES = [6, 9];
    var FINAL_SHAPE = 'crown';

    var KEY_PROGRESS = 'ghepthe_progress';
    var KEY_LAST_WORLD = 'ghepthe_last_world';

    function getWorld(id) {
        for (var i = 0; i < WORLDS.length; i++) if (WORLDS[i].id === id) return WORLDS[i];
        return null;
    }

    function isBoss(num) { return BOSS_STAGES.indexOf(num) !== -1; }
    function tierOf(num) { return STAGE_TIERS[Math.min(Math.max(1, num), STAGES_PER_WORLD) - 1]; }

    function readRaw() {
        try {
            var v = JSON.parse(global.localStorage.getItem(KEY_PROGRESS) || 'null');
            return v && typeof v === 'object' ? v : null;
        } catch (e) { return null; }
    }

    function write(p) {
        try { global.localStorage.setItem(KEY_PROGRESS, JSON.stringify(p)); } catch (e) {}
    }

    /** Lần đầu: chuyển tiến độ 7 màn cũ sang khu Ẩm thực Việt (màn đã qua giữ số sao cũ). */
    function migrate() {
        var p = { food: {} };
        try {
            var unlocked = parseInt(global.localStorage.getItem('sheep_unlocked') || '1', 10) || 1;
            var oldStars = JSON.parse(global.localStorage.getItem('ghepthe_stars') || '{}') || {};
            var cleared = Math.min(7, Math.max(0, unlocked - 1));
            Object.keys(oldStars).forEach(function (k) {
                var n = parseInt(k, 10);
                if (n >= 1 && n <= 7 && (oldStars[k] | 0) > 0) cleared = Math.max(cleared, n);
            });
            for (var n = 1; n <= cleared; n++) {
                p.food[n] = Math.max(1, Math.min(3, oldStars[n] | 0));
            }
        } catch (e) {}
        write(p);
        return p;
    }

    var cache = null;
    function progress() {
        if (!cache) cache = readRaw() || migrate();
        return cache;
    }

    function stars(worldId, num) {
        var w = progress()[worldId];
        var s = w ? (w[num] | 0) : 0;
        return Math.max(0, Math.min(3, s));
    }

    function save(worldId, num, value) {
        var p = progress();
        if (!p[worldId] || typeof p[worldId] !== 'object') p[worldId] = {};
        var v = Math.max(1, Math.min(3, value | 0));
        if (!((p[worldId][num] | 0) >= v)) {
            p[worldId][num] = v;
            write(p);
            return true; // kỷ lục sao mới
        }
        return false;
    }

    function worldStars(worldId) {
        var sum = 0;
        for (var n = 1; n <= STAGES_PER_WORLD; n++) sum += stars(worldId, n);
        return sum;
    }

    function worldCleared(worldId) {
        var c = 0;
        for (var n = 1; n <= STAGES_PER_WORLD; n++) if (stars(worldId, n) > 0) c++;
        return c;
    }

    function totalStars() {
        return WORLDS.reduce(function (a, w) { return a + worldStars(w.id); }, 0);
    }

    function isWorldOpen(world) { return totalStars() >= (world.needStars || 0); }

    function isStageOpen(worldId, num) {
        return num === 1 || stars(worldId, num - 1) > 0;
    }

    /** Màn kế tiếp nên chơi: màn đầu tiên chưa qua; qua hết thì màn 12. */
    function nextStage(worldId) {
        for (var n = 1; n <= STAGES_PER_WORLD; n++) if (stars(worldId, n) === 0) return n;
        return STAGES_PER_WORLD;
    }

    function lastWorld() {
        var id = '';
        try { id = global.localStorage.getItem(KEY_LAST_WORLD) || ''; } catch (e) {}
        var w = getWorld(id);
        return w && isWorldOpen(w) ? w : WORLDS[0];
    }

    function setLastWorld(id) {
        try { global.localStorage.setItem(KEY_LAST_WORLD, id); } catch (e) {}
    }

    /** Luật và hình bàn của một màn */
    function stageRules(worldId, num) {
        var w = getWorld(worldId);
        if (!w) return { mechanics: [], intro: null, shape: null, trayCap: 7 };
        var mechanics = num >= 2 ? w.mechanics.slice() : w.mechanics.filter(function (m) { return m !== w.intro; });
        var shape = num === STAGES_PER_WORLD ? FINAL_SHAPE : (SHAPE_STAGES.indexOf(num) !== -1 ? w.shape : null);
        var trayCap = num === STAGES_PER_WORLD ? 6 : 7;
        var intro = num === 2 && w.intro ? w.intro : (num === STAGES_PER_WORLD ? 'tray6' : null);
        return { mechanics: mechanics, intro: intro, shape: shape, trayCap: trayCap };
    }

    global.GT_WORLDS = WORLDS;
    global.GTWorlds = {
        STAGES_PER_WORLD: STAGES_PER_WORLD,
        list: WORLDS,
        get: getWorld,
        isBoss: isBoss,
        tierOf: tierOf,
        MECHANICS: MECHANICS,
        stageRules: stageRules,
        stageName: function (worldId, num) { var w = getWorld(worldId); return w ? w.stages[num - 1] : ''; },
        stars: stars,
        save: save,
        worldStars: worldStars,
        worldCleared: worldCleared,
        totalStars: totalStars,
        isWorldOpen: isWorldOpen,
        isStageOpen: isStageOpen,
        nextStage: nextStage,
        lastWorld: lastWorld,
        setLastWorld: setLastWorld
    };
})(window);
