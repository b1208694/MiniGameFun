/**
 * games-data.js - Danh mục các tựa game trên MiniGame Hub (Đường dẫn tĩnh chuẩn)
 */

const PORTAL_GAMES = [
    {
        id: "ghepthe",
        title: "Siêu Thử Thách Ghép Thẻ",
        titleEn: "Sheep & Sheep Match-3",
        category: "puzzle",
        categoryName: "Trí Tuệ & Giải Đố",
        icon: "🐑",
        rating: "4.9",
        plays: "152.000+ lượt chơi",
        badge: "🔥 HOT NHẤT",
        badgeColor: "#EF4444",
        gradient: "linear-gradient(135deg, #FF6B6B, #FFA07A)",
        desc: "Trò chơi ghép thẻ 3 tầng gây nghiện đỉnh cao! Chọn 3 thẻ đồng loại để dọn sạch khay 7 ô thần thánh. Vượt qua Màn 2 để chứng minh trí tuệ siêu phàm!",
        features: ["7 Màn Thử Thách", "4 Bộ Chủ Đề Ẩm Thực & Thú Cưng", "3 Quyền Trợ Giúp", "Âm Thanh Web Audio"],
        howTo: ["Chạm vào thẻ không bị che để đưa xuống khay 7 ô.","Gom đủ 3 thẻ giống nhau trong khay để chúng biến mất.","Khay đầy 7 ô mà chưa ghép được là thua; dọn sạch bàn là thắng.","Dùng quyền trợ giúp (hoàn tác, xáo trộn, lấy thẻ ra) khi bí."],
        en: {
            title: "Super Challenge Tile Match",
            categoryName: "Puzzle & Brain",
            plays: "152,000+ plays",
            badge: "🔥 MOST POPULAR",
            desc: "The addictive 3-layer tile-matching game! Pick 3 matching tiles to clear the 7-slot tray. Get past Level 2 to prove your brainpower!",
            features: ["7 Challenge Levels", "4 Themes: Food & Pets", "3 Power-ups", "Web Audio Sound"],
            howTo: ["Tap a tile that isn't covered to drop it into the 7-slot tray.", "Collect 3 identical tiles in the tray to make them vanish.", "If the tray fills up with no match you lose; clear the whole board to win.", "Use the power-ups (undo, shuffle, take a tile out) when you get stuck."],
            tags: ["Puzzle", "Stacked Tiles", "Addictive"]
        },
        url: "./games/ghepthe/index.html",
        hash: "ghepthe",
        tags: ["Giải Đố", "Xếp Tầng", "Gây Nghiện"]
    },
    {
        id: "tienganh1v1",
        title: "Đấu Trường Từ Vựng Tiếng Anh 1v1",
        titleEn: "English Vocabulary Duel 1v1",
        category: "kids",
        categoryName: "Học Tập & Giáo Dục",
        icon: "🎈",
        rating: "5.0",
        plays: "98.000+ lượt chơi",
        badge: "✨ MỚI RA MẮT",
        badgeColor: "#3B82F6",
        gradient: "linear-gradient(135deg, #4FACFE, #00F2FE)",
        desc: "Vừa chơi vừa học từ vựng tiếng Anh với phát âm giọng đọc bản xứ chuẩn xác và hình ảnh minh họa sinh động. Hỗ trợ đấu 2 người trên cùng màn hình ngang!",
        features: ["Giọng Đọc Web Speech", "Đấu Với Bạn Gấu AI", "Đấu 2 Người Màn Hình Ngang", "11 Chủ Đề & 310+ Từ Vựng"],
        howTo: ["Chọn chủ đề từ vựng và đối thủ (Gấu AI hoặc bạn cùng màn hình).","Nghe phát âm, nhìn hình rồi chọn đáp án đúng nhanh nhất.","Trả lời đúng để ghi điểm, đúng liên tiếp để có thêm thưởng.","Hết lượt, bên nhiều điểm hơn thắng."],
        en: {
            title: "English Vocabulary Duel 1v1",
            categoryName: "Learning & Education",
            plays: "98,000+ plays",
            badge: "✨ NEW",
            desc: "Learn English vocabulary while you play, with clear native-style pronunciation and lively pictures. Supports 2-player duels on the same landscape screen!",
            features: ["Web Speech Voice", "Duel the Bear Bot", "2 Players, Landscape Screen", "11 Topics & 310+ Words"],
            howTo: ["Pick a vocabulary topic and an opponent (the Bear bot or a friend on the same screen).", "Listen to the pronunciation, look at the picture and pick the right answer fastest.", "Answer correctly to score; consecutive correct answers earn a bonus.", "When the rounds end, the side with more points wins."],
            tags: ["Learn English", "1v1 Duel", "All Ages", "Numbers & Flags"]
        },
        url: "./games/tienganh1v1/index.html",
        hash: "tienganh1v1",
        tags: ["Học Tiếng Anh", "Đối Kháng 1v1", "Mọi Lứa Tuổi", "Số Đếm & Quốc Kỳ"]
    },
    {
        id: "caro1v1",
        title: "Cờ Caro Vui 1v1 Online",
        titleEn: "Caro Vui – Family Gomoku",
        category: "pvp",
        categoryName: "Đối Kháng 1v1",
        icon: "❌⭕",
        rating: "5.0",
        plays: "65.000+ lượt chơi",
        badge: "✨ MỚI RA MẮT",
        badgeColor: "#10B981",
        gradient: "linear-gradient(135deg, #FF6B6B, #FFD93D)",
        desc: "Nối 5 quân liên tiếp chiến thắng ngay! Đấu với Bot AI 3 cấp độ (Ốc Sên, Cáo Ranh, Rồng Lửa) hoặc tạo phòng thách đấu bạn bè qua mạng P2P miễn phí.",
        features: ["Bàn Cờ 15x15", "Bot AI Kiện Tướng", "Đấu Online P2P", "Skin Quân Cờ Đa Dạng"],
        howTo: ["Chọn đấu với Bot (3 cấp độ) hoặc tạo phòng mời bạn qua đường liên kết.","Hai bên lần lượt đặt quân X và O lên bàn 15x15.","Ai nối được 5 quân liên tiếp theo hàng, cột hoặc đường chéo thì thắng.","Chặn đầu đối thủ khi họ có 4 quân thẳng hàng."],
        en: {
            title: "Caro Vui 1v1 Online",
            categoryName: "1v1 Duel",
            plays: "65,000+ plays",
            badge: "✨ NEW",
            desc: "Connect 5 in a row to win instantly! Play a 3-level Bot AI (Snail, Fox, Fire Dragon) or create a room and challenge friends online over free P2P.",
            features: ["15x15 Board", "Grandmaster Bot AI", "Online P2P Duels", "Many Piece Skins"],
            howTo: ["Play the Bot (3 levels) or create a room and invite a friend with a link.", "Take turns placing X and O on the 15x15 board.", "Connect 5 pieces in a row, column or diagonal to win.", "Block your opponent when they have 4 in a line."],
            tags: ["Caro", "Gomoku", "Family", "1v1 Online"]
        },
        url: "./games/caro1v1/index.html",
        hash: "caro1v1",
        tags: ["Cờ Caro", "Gomoku", "Gia Đình", "1v1 Online"]
    },
    {
        id: "hoctoan",
        title: "Toán Nhanh Trí (Việt – Anh)",
        titleEn: "Math Rush (VI / EN)",
        category: "kids",
        categoryName: "Học Tập & Giáo Dục",
        icon: "🧮",
        rating: "5.0",
        plays: "42.000+ lượt chơi",
        badge: "✨ MỚI RA MẮT",
        badgeColor: "#8B5CF6",
        gradient: "linear-gradient(135deg, #3B82F6, #10B981)",
        desc: "Phiêu lưu 5 hòn đảo số với 60 màn và 5 Boss: cộng trừ, nhân chia, phân số, thập phân, tính nhẩm. Chạy 60 giây, thử thách mỗi ngày, đấu Bot kéo co và 2 người 1 máy, có giọng đọc Việt – Anh!",
        features: ["Hành Trình 5 Đảo · 60 Màn", "Gom Số & Đánh Boss", "Chạy 60 Giây & Thử Thách Ngày", "Đấu Bot Kéo Co & 2 Người"],
        howTo: ["Chọn chế độ: Hành trình 5 đảo, Chạy 60 giây, Thử thách ngày, Đấu Bot hoặc 2 người 1 máy.","Giải phép tính hiện trên màn hình bằng cách chọn hoặc gõ đáp án.","Trả lời đúng và nhanh để tăng combo và điểm.","Đổi ngôn ngữ Việt – Anh bất cứ lúc nào, có giọng đọc."],
        en: {
            title: "Math Rush (VI / EN)",
            categoryName: "Learning & Education",
            plays: "42,000+ plays",
            badge: "✨ NEW",
            desc: "An adventure across 5 number islands with 60 levels and 5 Bosses: addition, subtraction, multiplication, division, fractions, decimals and mental math. 60-second runs, a daily challenge, tug-of-war vs. a Bot and 2 players on one device, with Vietnamese and English voice!",
            features: ["5-Island Journey · 60 Levels", "Collect Numbers & Beat Bosses", "60-Second Run & Daily Challenge", "Bot Tug-of-War & 2 Players"],
            howTo: ["Pick a mode: 5-island journey, 60-second run, daily challenge, Bot duel or 2 players on one device.", "Solve the sums on screen by choosing or typing the answer.", "Answer correctly and quickly to build combo and score.", "Switch between Vietnamese and English any time, with voice."],
            tags: ["Math", "Bilingual", "All Ages", "Mental Math"]
        },
        url: "./games/hoctoan/index.html",
        hash: "hoctoan",
        tags: ["Toán", "Song Ngữ", "Mọi Lứa Tuổi", "Tính Nhẩm"]
    },
    {
        id: "ransanmoi",
        title: "Rắn Săn Mồi 1v1 Online",
        titleEn: "Sweet Snake Arena 1v1",
        category: "pvp",
        categoryName: "Đối Kháng 1v1",
        icon: "🐍",
        rating: "5.0",
        plays: "25.000+ lượt chơi",
        badge: "🆕 GAME MỚI",
        badgeColor: "#16A34A",
        gradient: "linear-gradient(135deg, #22C55E, #84CC16)",
        desc: "Đấu trường Rắn Săn Mồi 2 người siêu vui nhộn! Tạo phòng mời bạn bè qua link hoặc thách đấu Bot AI 3 cấp độ, ăn kẹo ngọt và cắt đầu đối thủ!",
        features: ["1 Phòng 2 Người", "Tạo Room Mời Bạn P2P", "Bot AI 3 Cấp Độ", "Joystick & Chuột 360°"],
        howTo: ["Tạo phòng và gửi liên kết cho bạn, hoặc đấu với Bot ở 3 cấp độ.","Điều khiển rắn bằng joystick hoặc chuột để ăn kẹo và dài ra.","Dùng thân rắn mình chặn đầu đối thủ để loại họ khỏi sân.","Rắn còn sống cuối cùng hoặc dài nhất khi hết giờ thắng."],
        en: {
            title: "Snake Hunt 1v1 Online",
            categoryName: "1v1 Duel",
            plays: "25,000+ plays",
            badge: "🆕 NEW GAME",
            desc: "A hilarious 2-player Snake arena! Create a room and invite friends with a link, or take on a 3-level Bot AI, eat candy and cut off your opponent's head!",
            features: ["1 Room, 2 Players", "Create a Room for P2P Friends", "3-Level Bot AI", "Joystick & 360° Mouse"],
            howTo: ["Create a room and send the link to a friend, or play the Bot at 3 levels.", "Steer your snake with the joystick or mouse to eat candy and grow.", "Use your body to block your opponent's head and knock them out of the arena.", "The last snake alive, or the longest when time runs out, wins."],
            tags: ["Snake Hunt", "1v1 Online", "Duel", "Fun"]
        },
        url: "./games/ransanmoi/index.html",
        hash: "ransanmoi",
        tags: ["Rắn Săn Mồi", "1v1 Online", "Đối Kháng", "Giải Trí"]
    },
    {
        id: "noitu",
        title: "Nối Từ Vui – Nối Từ Tiếng Việt Online",
        titleEn: "Vietnamese Word Chain",
        category: "pvp",
        categoryName: "Đối Kháng 1v1",
        icon: "🔗",
        rating: "5.0",
        plays: "1.000+ lượt chơi",
        badge: "🆕 GAME MỚI",
        badgeColor: "#7C3AED",
        gradient: "linear-gradient(135deg, #7C3AED, #F59E0B)",
        desc: "Nối tiếng cuối thành tiếng đầu: học sinh → sinh nhật → nhật ký... Giữ 3 mạng, hết giờ là mất mạng! Đấu Bot AI 3 cấp độ, 2 người cùng máy hoặc thách đấu bạn bè online.",
        features: ["Từ Điển 56.000+ Từ", "Gõ Không Dấu Vẫn Nhận", "Bot AI Biết Khóa Từ", "Đấu Online P2P"],
        howTo: ["Chọn đấu Bot, 2 người cùng máy hoặc thách đấu bạn bè online.","Nối tiếng cuối của từ trước thành tiếng đầu của từ mới, ví dụ học sinh rồi sinh nhật.","Gõ có dấu hay không dấu đều được nhận, từ phải có trong từ điển.","Mỗi người có 3 mạng, hết giờ hoặc nối sai là mất mạng."],
        en: {
            title: "Vietnamese Word Chain Online",
            categoryName: "1v1 Duel",
            plays: "1,000+ plays",
            badge: "🆕 NEW GAME",
            desc: "Turn the last syllable into the next word's first syllable: học sinh → sinh nhật → nhật ký... Keep 3 lives and lose one when time runs out! Play a 3-level Bot AI, 2 players on one device or challenge friends online. (Vietnamese words)",
            features: ["56,000+ Word Dictionary", "Accepts Typing Without Accents", "Bot AI Can Lock Words", "Online P2P Duels"],
            howTo: ["Play the Bot, 2 players on one device or challenge a friend online.", "Chain the last syllable of the previous word into the first syllable of your word, e.g. học sinh then sinh nhật.", "With or without accents both work, but the word must be in the dictionary.", "Each player has 3 lives; run out of time or chain wrongly and you lose one."],
            tags: ["Word Chain", "Vietnamese", "1v1 Online", "Brain Game"]
        },
        url: "./games/noitu/index.html",
        hash: "noitu",
        tags: ["Nối Từ", "Tiếng Việt", "1v1 Online", "Trí Tuệ"]
    },
    {
        id: "chemtraicay",
        title: "Chém Trái Cây Vui – Vuốt Chém Hoa Quả",
        titleEn: "Fruit Slice",
        category: "action",
        categoryName: "Hành Động",
        icon: "🍉",
        rating: "5.0",
        plays: "1.000+ lượt chơi",
        badge: "🆕 GAME MỚI",
        badgeColor: "#16A34A",
        gradient: "linear-gradient(135deg, #16A34A, #F97316)",
        desc: "Vuốt ngón tay để chém dưa hấu, cam, dâu... Né bom 💣, ăn combo liên hoàn! Chơi chế độ 3 mạng hoặc đua điểm 60 giây, 3 mức độ khó.",
        features: ["Vuốt Chém Mượt Mà", "Combo Liên Hoàn", "2 Chế Độ Chơi", "Lưu Kỷ Lục"],
        howTo: ["Chọn chế độ 3 mạng hoặc đua điểm 60 giây, cùng mức độ khó.","Vuốt ngón tay (hoặc kéo chuột) qua trái cây để chém.","Chém liên tiếp nhiều quả để có combo, né bom kẻo mất mạng.","Chia sẻ điểm để thách bạn bè chơi đúng ván của bạn."],
        en: {
            title: "Fruit Slice Fun",
            categoryName: "Action",
            plays: "1,000+ plays",
            badge: "🆕 NEW GAME",
            desc: "Swipe to slice watermelons, oranges, strawberries... Dodge the bombs 💣 and chain big combos! Play the 3-lives mode or a 60-second score race, with 3 difficulty levels.",
            features: ["Smooth Slicing", "Chain Combos", "2 Game Modes", "Saved Records"],
            howTo: ["Pick the 3-lives mode or the 60-second score race, plus a difficulty level.", "Swipe your finger (or drag the mouse) across the fruit to slice it.", "Slice several fruits in a row for a combo and dodge bombs so you don't lose a life.", "Share your score to challenge friends to play exactly your round."],
            tags: ["Fruit Slice", "Action", "Fun", "Swipe & Touch"]
        },
        url: "./games/chemtraicay/index.html",
        hash: "chemtraicay",
        tags: ["Chém Trái Cây", "Hành Động", "Giải Trí", "Vuốt Chạm"]
    }
];

const PORTAL_CATEGORIES = [
    { id: "all", name: "Tất Cả Game", nameEn: "All Games", icon: "🎮" },
    { id: "puzzle", name: "Trí Tuệ & Giải Đố", nameEn: "Puzzle & Brain", icon: "🧩" },
    { id: "kids", name: "Học Tập & Giáo Dục", nameEn: "Learning & Education", icon: "👶" },
    { id: "pvp", name: "Đối Kháng 1v1", nameEn: "1v1 Duel", icon: "⚔️" },
    { id: "action", name: "Hành Động", nameEn: "Action", icon: "🗡️" }
];

/** Bản đã chọn theo ngôn ngữ hiện tại (U.4.6): trả game với các trường tiếng Anh ghi đè khi đang ở EN; không đổi dữ liệu gốc. */
function portalGameText(game) {
    const en = typeof window !== "undefined" && window.MiniI18n && window.MiniI18n.lang() === "en" && game.en;
    return en ? Object.assign({}, game, game.en) : game;
}
function portalCategoryName(cat) {
    return typeof window !== "undefined" && window.MiniI18n && window.MiniI18n.lang() === "en" && cat.nameEn ? cat.nameEn : cat.name;
}
