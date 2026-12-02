/**
 * games-data.js - Danh mục các tựa game có trên Cổng Web Game
 * Sau này muốn thêm Game 3, Game 4... bạn chỉ cần khai báo thêm 1 mục vào mảng này!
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
        // Thay đổi đường dẫn này thành link trang tĩnh trên Blogger:
        url: "/p/sieu-thu-thach-ghep-the.html",
        hash: "ghepthe",
        tags: ["Giải Đố", "Xếp Tầng", "Gây Nghiện"]
    },
    {
        id: "tienganh1v1",
        title: "Đấu Trường Từ Vựng Tiếng Anh 1v1",
        titleEn: "Kids English Duel 1v1",
        category: "kids",
        categoryName: "Giáo Dục & Trẻ Em",
        icon: "🎈",
        rating: "5.0",
        plays: "98.000+ lượt chơi",
        badge: "✨ MỚI RA MẮT",
        badgeColor: "#3B82F6",
        gradient: "linear-gradient(135deg, #4FACFE, #00F2FE)",
        desc: "Vừa chơi vừa học từ vựng tiếng Anh với phát âm giọng đọc bản xứ chuẩn xác và hình ảnh minh họa sinh động. Hỗ trợ đấu 2 người trên cùng màn hình ngang!",
        features: ["Giọng Đọc Web Speech", "Đấu Với Bạn Gấu AI", "Đấu 2 Người Màn Hình Ngang", "11 Chủ Đề & 310+ Từ Vựng"],
        // Thay đổi đường dẫn này thành link trang tĩnh trên Blogger:
        url: "/p/au-truong-tu-vung-tieng-anh-1v1.html",
        hash: "tienganh1v1",
        tags: ["Học Tiếng Anh", "Đối Kháng 1v1", "Trẻ Em", "Số Đếm & Quốc Kỳ"]
    },
    {
        id: "caro1v1",
        title: "Cờ Caro Vui 1v1 Online",
        titleEn: "Caro Vui – Kids & Family Gomoku",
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
        url: "/p/co-caro-vui-1v1-online.html",
        hash: "caro1v1",
        tags: ["Cờ Caro", "Gomoku", "Trẻ Em & Gia Đình", "1v1 Online"]
    },
    {
        id: "hoctoan",
        title: "Bé Học Toán Vui Nhộn (Việt – Anh)",
        titleEn: "Kids Math Arena (VI / EN)",
        category: "kids",
        categoryName: "Giáo Dục & Trẻ Em",
        icon: "🧮",
        rating: "5.0",
        plays: "42.000+ lượt chơi",
        badge: "✨ MỚI RA MẮT",
        badgeColor: "#8B5CF6",
        gradient: "linear-gradient(135deg, #3B82F6, #10B981)",
        desc: "Học cộng trừ nhân chia theo phạm vi tùy chỉnh với giọng đọc Tiếng Việt & Tiếng Anh, hiệu ứng pháo hoa sinh động, đấu Bot AI và chế độ 2 người cùng máy!",
        features: ["Song Ngữ Việt - Anh", "Giọng Đọc Web Speech", "Tùy Chỉnh Phép Tính & Phạm Vi", "Đấu Bot AI & 2 Người"],
        url: "/p/be-hoc-toan-vui-nhon.html",
        hash: "hoctoan",
        tags: ["Học Toán", "Song Ngữ", "Trẻ Em", "Cộng Trừ Nhân Chia"]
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
        url: "/p/ran-san-moi-1v1-online.html",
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
        url: "/p/noi-tu-vui.html",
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
        url: "/p/chem-trai-cay.html",
        hash: "chemtraicay",
        tags: ["Chém Trái Cây", "Hành Động", "Giải Trí", "Vuốt Chạm"]
    }
];

const PORTAL_CATEGORIES = [
    { id: "all", name: "Tất Cả Game", icon: "🎮" },
    { id: "puzzle", name: "Trí Tuệ & Giải Đố", icon: "🧩" },
    { id: "kids", name: "Giáo Dục & Trẻ Em", icon: "👶" },
    { id: "pvp", name: "Đối Kháng 1v1", icon: "⚔️" },
    { id: "action", name: "Hành Động", icon: "🗡️" }
];
