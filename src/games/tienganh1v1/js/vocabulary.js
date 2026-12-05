/**
 * vocabulary.js - Kho từ vựng tiếng Anh phong phú phân loại theo chủ đề cho mọi người học
 * Đầy đủ phát âm chuẩn quốc tế (IPA), dịch nghĩa tiếng Việt và hình ảnh trực quan (SVG & Emoji)
 */

// BỘ VECTOR SVG ĐỒ HỌA CHUẨN XÁC CỦA CÁC QUỐC GIA (Hiển thị 100% hình ảnh trên mọi hệ điều hành Windows, Mac, Android, iOS)
const FLAG_SVGS = {
    vn: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#da251d"/><polygon points="450,150 491,277 625,277 517,356 558,483 450,405 342,483 383,356 275,277 409,277" fill="#ffff00"/></svg>`,
    us: `<svg viewBox="0 0 900 600" width="100%" height="100%"><defs><pattern id="us-stripes" width="900" height="92.3" patternUnits="userSpaceOnUse"><rect width="900" height="46.15" fill="#b22234"/><rect y="46.15" width="900" height="46.15" fill="#ffffff"/></pattern></defs><rect width="900" height="600" fill="url(#us-stripes)"/><rect width="360" height="323" fill="#3c3b6e"/><g fill="#ffffff"><circle cx="60" cy="50" r="12"/><circle cx="120" cy="50" r="12"/><circle cx="180" cy="50" r="12"/><circle cx="240" cy="50" r="12"/><circle cx="300" cy="50" r="12"/><circle cx="90" cy="90" r="12"/><circle cx="150" cy="90" r="12"/><circle cx="210" cy="90" r="12"/><circle cx="270" cy="90" r="12"/><circle cx="60" cy="130" r="12"/><circle cx="120" cy="130" r="12"/><circle cx="180" cy="130" r="12"/><circle cx="240" cy="130" r="12"/><circle cx="300" cy="130" r="12"/><circle cx="90" cy="170" r="12"/><circle cx="150" cy="170" r="12"/><circle cx="210" cy="170" r="12"/><circle cx="270" cy="170" r="12"/><circle cx="60" cy="210" r="12"/><circle cx="120" cy="210" r="12"/><circle cx="180" cy="210" r="12"/><circle cx="240" cy="210" r="12"/><circle cx="300" cy="210" r="12"/><circle cx="90" cy="250" r="12"/><circle cx="150" cy="250" r="12"/><circle cx="210" cy="250" r="12"/><circle cx="270" cy="250" r="12"/></g></svg>`,
    gb: `<svg viewBox="0 0 900 600" width="100%" height="100%"><clipPath id="gb-t"><path d="M0,0 v600 h900 v-600 z"/></clipPath><clipPath id="gb-s"><path d="M0,0 L900,600 M900,0 L0,600"/></clipPath><rect width="900" height="600" fill="#012169"/><path d="M0,0 L900,600 M900,0 L0,600" stroke="#fff" stroke-width="100"/><path d="M0,0 L900,600 M900,0 L0,600" clip-path="url(#gb-s)" stroke="#c8102e" stroke-width="40"/><path d="M450,0 v600 M0,300 h900" stroke="#fff" stroke-width="160"/><path d="M450,0 v600 M0,300 h900" stroke="#c8102e" stroke-width="100"/></svg>`,
    jp: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#ffffff" stroke="#e2e8f0" stroke-width="4"/><circle cx="450" cy="300" r="180" fill="#bc002d"/></svg>`,
    kr: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#ffffff" stroke="#e2e8f0" stroke-width="4"/><g transform="translate(450,300)"><path d="M-150,0 A150,150 0 0,1 150,0 A75,75 0 0,1 0,0 A75,75 0 0,0 -150,0" fill="#cd2e3a"/><path d="M-150,0 A150,150 0 0,0 150,0 A75,75 0 0,0 0,0 A75,75 0 0,1 -150,0" fill="#0047a0"/><g fill="#000000"><rect x="-260" y="-180" width="20" height="60" transform="rotate(-34 -260 -180)"/><rect x="-235" y="-180" width="20" height="60" transform="rotate(-34 -235 -180)"/><rect x="-210" y="-180" width="20" height="60" transform="rotate(-34 -210 -180)"/><rect x="210" y="140" width="20" height="60" transform="rotate(-34 210 140)"/><rect x="235" y="140" width="20" height="60" transform="rotate(-34 235 140)"/><rect x="260" y="140" width="20" height="60" transform="rotate(-34 260 140)"/></g></g></svg>`,
    fr: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="300" height="600" fill="#002654"/><rect x="300" width="300" height="600" fill="#ffffff"/><rect x="600" width="300" height="600" fill="#ed2939"/></svg>`,
    de: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="200" fill="#000000"/><rect y="200" width="900" height="200" fill="#dd0000"/><rect y="400" width="900" height="200" fill="#ffce00"/></svg>`,
    ca: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="225" height="600" fill="#ff0000"/><rect x="225" width="450" height="600" fill="#ffffff"/><rect x="675" width="225" height="600" fill="#ff0000"/><path d="M450,150 L465,230 L520,210 L500,270 L550,290 L480,360 L490,440 L455,410 L455,470 L445,470 L445,410 L410,440 L420,360 L350,290 L400,270 L380,210 L435,230 Z" fill="#ff0000"/></svg>`,
    au: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#00008b"/><path d="M0,0 L450,300 M450,0 L0,300" stroke="#fff" stroke-width="50"/><path d="M0,0 L450,300 M450,0 L0,300" stroke="#c8102e" stroke-width="20"/><path d="M225,0 v300 M0,150 h450" stroke="#fff" stroke-width="80"/><path d="M225,0 v300 M0,150 h450" stroke="#c8102e" stroke-width="50"/><circle cx="225" cy="450" r="45" fill="#fff"/><circle cx="675" cy="150" r="16" fill="#fff"/><circle cx="780" cy="240" r="16" fill="#fff"/><circle cx="780" cy="380" r="16" fill="#fff"/><circle cx="675" cy="460" r="16" fill="#fff"/><circle cx="600" cy="300" r="12" fill="#fff"/></svg>`,
    br: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#009c3b"/><polygon points="450,80 820,300 450,520 80,300" fill="#ffdf00"/><circle cx="450" cy="300" r="130" fill="#002776"/><path d="M330,340 A150,150 0 0,1 570,260" stroke="#ffffff" stroke-width="16" fill="none"/></svg>`,
    it: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="300" height="600" fill="#009246"/><rect x="300" width="300" height="600" fill="#ffffff"/><rect x="600" width="300" height="600" fill="#ce2b37"/></svg>`,
    es: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="150" fill="#aa151b"/><rect y="150" width="900" height="300" fill="#f1bf00"/><rect y="450" width="900" height="150" fill="#aa151b"/><circle cx="280" cy="300" r="45" fill="#aa151b"/></svg>`,
    sg: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="300" fill="#ed2939"/><rect y="300" width="900" height="300" fill="#ffffff"/><circle cx="180" cy="150" r="85" fill="#ffffff"/><circle cx="215" cy="150" r="80" fill="#ed2939"/><g fill="#ffffff"><circle cx="220" cy="100" r="12"/><circle cx="255" cy="125" r="12"/><circle cx="255" cy="175" r="12"/><circle cx="220" cy="200" r="12"/><circle cx="195" cy="150" r="12"/></g></svg>`,
    th: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#a51931"/><rect y="100" width="900" height="400" fill="#f4f5f8"/><rect y="200" width="900" height="200" fill="#2d2a4a"/></svg>`,
    cn: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#de2910"/><polygon points="150,110 162,148 202,148 170,171 182,209 150,186 118,209 130,171 98,148 138,148" fill="#ffde00"/><polygon points="300,60 304,72 316,72 306,79 310,91 300,84 290,91 294,79 284,72 296,72" fill="#ffde00"/><polygon points="360,120 364,132 376,132 366,139 370,151 360,144 350,151 354,139 344,132 356,132" fill="#ffde00"/><polygon points="360,200 364,212 376,212 366,219 370,231 360,224 350,231 354,219 344,212 356,212" fill="#ffde00"/><polygon points="300,260 304,272 316,272 306,279 310,291 300,284 290,291 294,279 284,272 296,272" fill="#ffde00"/></svg>`,
    in: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="200" fill="#ff9933"/><rect y="200" width="900" height="200" fill="#ffffff"/><rect y="400" width="900" height="200" fill="#138808"/><circle cx="450" cy="300" r="75" stroke="#000080" stroke-width="8" fill="none"/><circle cx="450" cy="300" r="16" fill="#000080"/></svg>`,
    ru: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="200" fill="#ffffff" stroke="#e2e8f0" stroke-width="4"/><rect y="200" width="900" height="200" fill="#0039a6"/><rect y="400" width="900" height="200" fill="#d52b1e"/></svg>`,
    ar: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="200" fill="#75aadb"/><rect y="200" width="900" height="200" fill="#ffffff"/><rect y="400" width="900" height="200" fill="#75aadb"/><circle cx="450" cy="300" r="45" fill="#f6b40e"/><circle cx="450" cy="300" r="48" stroke="#85340a" stroke-width="3" fill="none"/></svg>`,
    mx: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="300" height="600" fill="#006847"/><rect x="300" width="300" height="600" fill="#ffffff"/><rect x="600" width="300" height="600" fill="#ce1126"/><circle cx="450" cy="300" r="50" fill="#9c7c38"/></svg>`,
    ch: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#d52b1e"/><rect x="390" y="150" width="120" height="300" fill="#ffffff"/><rect x="300" y="240" width="300" height="120" fill="#ffffff"/></svg>`,
    se: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#006aa7"/><rect x="270" width="120" height="600" fill="#fecc00"/><rect y="240" width="900" height="120" fill="#fecc00"/></svg>`,
    nl: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="200" fill="#ae1c28"/><rect y="200" width="900" height="200" fill="#ffffff"/><rect y="400" width="900" height="200" fill="#21468b"/></svg>`,
    eg: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="200" fill="#ce1126"/><rect y="200" width="900" height="200" fill="#ffffff"/><rect y="400" width="900" height="200" fill="#000000"/><circle cx="450" cy="300" r="40" fill="#c09338"/></svg>`,
    gr: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="600" fill="#0d5eaf"/><rect y="66.6" width="900" height="66.6" fill="#fff"/><rect y="200" width="900" height="66.6" fill="#fff"/><rect y="333.3" width="900" height="66.6" fill="#fff"/><rect y="466.6" width="900" height="66.6" fill="#fff"/><rect width="333" height="333" fill="#0d5eaf"/><rect x="133" width="67" height="333" fill="#fff"/><rect y="133" width="333" height="67" fill="#fff"/></svg>`,
    la: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="150" fill="#ce1126"/><rect y="150" width="900" height="300" fill="#002868"/><rect y="450" width="900" height="150" fill="#ce1126"/><circle cx="450" cy="300" r="120" fill="#ffffff"/></svg>`,
    ph: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="300" fill="#0038a8"/><rect y="300" width="900" height="300" fill="#ce1126"/><polygon points="0,0 520,300 0,600" fill="#ffffff"/><circle cx="170" cy="300" r="45" fill="#fcd116"/><circle cx="80" cy="110" r="16" fill="#fcd116"/><circle cx="80" cy="490" r="16" fill="#fcd116"/><circle cx="400" cy="300" r="16" fill="#fcd116"/></svg>`,
    id_flag: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="300" fill="#ce1126"/><rect y="300" width="900" height="300" fill="#ffffff" stroke="#e2e8f0" stroke-width="4"/></svg>`,
    my: `<svg viewBox="0 0 900 600" width="100%" height="100%"><rect width="900" height="42.8" fill="#cc0000"/><rect y="42.8" width="900" height="42.8" fill="#ffffff"/><rect y="85.7" width="900" height="42.8" fill="#cc0000"/><rect y="128.5" width="900" height="42.8" fill="#ffffff"/><rect y="171.4" width="900" height="42.8" fill="#cc0000"/><rect y="214.2" width="900" height="42.8" fill="#ffffff"/><rect y="257.1" width="900" height="42.8" fill="#cc0000"/><rect y="300" width="900" height="42.8" fill="#ffffff"/><rect y="342.8" width="900" height="42.8" fill="#cc0000"/><rect y="385.7" width="900" height="42.8" fill="#ffffff"/><rect y="428.5" width="900" height="42.8" fill="#cc0000"/><rect y="471.4" width="900" height="42.8" fill="#ffffff"/><rect y="514.2" width="900" height="42.8" fill="#cc0000"/><rect y="557.1" width="900" height="42.8" fill="#ffffff"/><rect width="450" height="342.8" fill="#000066"/><circle cx="210" cy="171.4" r="105" fill="#ffcc00"/><circle cx="240" cy="171.4" r="95" fill="#000066"/><polygon points="310,171.4 280,185 295,155 265,160 290,135 265,120 295,125 285,95 310,115 325,90 325,120 355,115 335,135 360,150 335,155 350,185 320,175" fill="#ffcc00"/></svg>`
};

const VOCABULARY_THEMES = {
    animals: {
        id: "animals",
        name: "Động Vật",
        nameEn: "Animals",
        icon: "🦁",
        color: "#FF9800",
        bgGradient: "linear-gradient(135deg, #FFF3E0, #FFE0B2)",
        items: [
            { id: "dog", word: "Dog", vi: "Con Chó", phonetic: "/dɒɡ/", emoji: "🐶", color: "#FFB74D" },
            { id: "cat", word: "Cat", vi: "Con Mèo", phonetic: "/kæt/", emoji: "🐱", color: "#FF8A65" },
            { id: "lion", word: "Lion", vi: "Sư Tử", phonetic: "/ˈlaɪ.ən/", emoji: "🦁", color: "#FFD54F" },
            { id: "elephant", word: "Elephant", vi: "Con Voi", phonetic: "/ˈel.ɪ.fənt/", emoji: "🐘", color: "#90A4AE" },
            { id: "monkey", word: "Monkey", vi: "Con Khỉ", phonetic: "/ˈmʌŋ.ki/", emoji: "🐵", color: "#BCAAA4" },
            { id: "duck", word: "Duck", vi: "Con Vịt", phonetic: "/dʌk/", emoji: "🦆", color: "#81C784" },
            { id: "bird", word: "Bird", vi: "Con Chim", phonetic: "/bɜːd/", emoji: "🐦", color: "#64B5F6" },
            { id: "fish", word: "Fish", vi: "Con Cá", phonetic: "/fɪʃ/", emoji: "🐟", color: "#4FC3F7" },
            { id: "tiger", word: "Tiger", vi: "Con Hổ", phonetic: "/ˈtaɪ.ɡər/", emoji: "🐯", color: "#FFB74D" },
            { id: "rabbit", word: "Rabbit", vi: "Con Thỏ", phonetic: "/ˈræb.ɪt/", emoji: "🐰", color: "#F06292" },
            { id: "cow", word: "Cow", vi: "Con Bò", phonetic: "/kaʊ/", emoji: "🐮", color: "#E0E0E0" },
            { id: "bear", word: "Bear", vi: "Con Gấu", phonetic: "/beər/", emoji: "🐻", color: "#A1887F" },
            { id: "panda", word: "Panda", vi: "Gấu Trúc", phonetic: "/ˈpæn.də/", emoji: "🐼", color: "#CFD8DC" },
            { id: "frog", word: "Frog", vi: "Con Ếch", phonetic: "/frɒɡ/", emoji: "🐸", color: "#AED581" },
            { id: "pig", word: "Pig", vi: "Con Heo", phonetic: "/pɪɡ/", emoji: "🐷", color: "#F8BBD0" },
            { id: "dolphin", word: "Dolphin", vi: "Cá Heo", phonetic: "/ˈdɒl.fɪn/", emoji: "🐬", color: "#80DEEA" },
            { id: "giraffe", word: "Giraffe", vi: "Hươu Cao Cổ", phonetic: "/dʒɪˈrɑːf/", emoji: "🦒", color: "#FFB300" },
            { id: "zebra", word: "Zebra", vi: "Ngựa Vằn", phonetic: "/ˈzeb.rə/", emoji: "🦓", color: "#B0BEC5" },
            { id: "horse", word: "Horse", vi: "Con Ngựa", phonetic: "/hɔːs/", emoji: "🐴", color: "#8D6E63" },
            { id: "sheep", word: "Sheep", vi: "Con Cừu", phonetic: "/ʃiːp/", emoji: "🐑", color: "#ECEFF1" },
            { id: "goat", word: "Goat", vi: "Con Dê", phonetic: "/ɡəʊt/", emoji: "🐐", color: "#D7CCC8" },
            { id: "chicken", word: "Chicken", vi: "Con Gà", phonetic: "/ˈtʃɪk.ɪn/", emoji: "🐔", color: "#FFCC80" },
            { id: "turtle", word: "Turtle", vi: "Con Rùa", phonetic: "/ˈtɜː.təl/", emoji: "🐢", color: "#81C784" },
            { id: "snake", word: "Snake", vi: "Con Rắn", phonetic: "/sneɪk/", emoji: "🐍", color: "#A5D6A7" },
            { id: "whale", word: "Whale", vi: "Cá Voi", phonetic: "/weɪl/", emoji: "🐋", color: "#4FC3F7" },
            { id: "shark", word: "Shark", vi: "Cá Mập", phonetic: "/ʃɑːk/", emoji: "🦈", color: "#78909C" },
            { id: "octopus", word: "Octopus", vi: "Bạch Tuộc", phonetic: "/ˈɒk.tə.pəs/", emoji: "🐙", color: "#FF8A80" },
            { id: "crab", word: "Crab", vi: "Con Cua", phonetic: "/kræb/", emoji: "🦀", color: "#EF5350" },
            { id: "butterfly", word: "Butterfly", vi: "Bươm Bướm", phonetic: "/ˈbʌt.ə.flaɪ/", emoji: "🦋", color: "#42A5F5" },
            { id: "bee", word: "Bee", vi: "Con Ong", phonetic: "/biː/", emoji: "🐝", color: "#FDD835" },
            { id: "spider", word: "Spider", vi: "Con Nhện", phonetic: "/ˈspaɪ.dər/", emoji: "🕷️", color: "#757575" },
            { id: "penguin", word: "Penguin", vi: "Chim Cánh Cụt", phonetic: "/ˈpeŋ.ɡwɪn/", emoji: "🐧", color: "#90A4AE" },
            { id: "kangaroo", word: "Kangaroo", vi: "Chuột Túi", phonetic: "/ˌkæŋ.ɡərˈuː/", emoji: "🦘", color: "#BCAAA4" },
            { id: "crocodile", word: "Crocodile", vi: "Cá Sấu", phonetic: "/ˈkrɒk.ə.daɪl/", emoji: "🐊", color: "#66BB6A" },
            { id: "owl", word: "Owl", vi: "Chim Cú Mèo", phonetic: "/aʊl/", emoji: "🦉", color: "#A1887F" },
            { id: "mouse", word: "Mouse", vi: "Con Chuột", phonetic: "/maʊs/", emoji: "🐭", color: "#B0BEC5" },
            { id: "fox", word: "Fox", vi: "Con Cáo", phonetic: "/fɒks/", emoji: "🦊", color: "#FF7043" },
            { id: "deer", word: "Deer", vi: "Con Hươu / Nai", phonetic: "/dɪər/", emoji: "🦌", color: "#D7CCC8" },
            { id: "hamster", word: "Hamster", vi: "Chuột Hamster", phonetic: "/ˈhæm.stər/", emoji: "🐹", color: "#FFE082" },
            { id: "eagle", word: "Eagle", vi: "Đại Bàng", phonetic: "/ˈiː.ɡəl/", emoji: "🦅", color: "#8D6E63" }
        ]
    },
    fruits: {
        id: "fruits",
        name: "Trái Cây & Đồ Ăn",
        nameEn: "Fruits & Food",
        icon: "🍎",
        color: "#E91E63",
        bgGradient: "linear-gradient(135deg, #FCE4EC, #F8BBD0)",
        items: [
            { id: "apple", word: "Apple", vi: "Quả Táo", phonetic: "/ˈæp.əl/", emoji: "🍎", color: "#EF5350" },
            { id: "banana", word: "Banana", vi: "Quả Chuối", phonetic: "/bəˈnɑː.nə/", emoji: "🍌", color: "#FFEE58" },
            { id: "orange", word: "Orange", vi: "Quả Cam", phonetic: "/ˈɒr.ɪndʒ/", emoji: "🍊", color: "#FFA726" },
            { id: "strawberry", word: "Strawberry", vi: "Dâu Tây", phonetic: "/ˈstrɔː.bər.i/", emoji: "🍓", color: "#E57373" },
            { id: "watermelon", word: "Watermelon", vi: "Dưa Hấu", phonetic: "/ˈwɔː.təˌmel.ən/", emoji: "🍉", color: "#81C784" },
            { id: "grape", word: "Grape", vi: "Quả Nho", phonetic: "/ɡreɪp/", emoji: "🍇", color: "#BA68C8" },
            { id: "pizza", word: "Pizza", vi: "Bánh Pizza", phonetic: "/ˈpiːt.sə/", emoji: "🍕", color: "#FFB74D" },
            { id: "cake", word: "Cake", vi: "Bánh Kem", phonetic: "/keɪk/", emoji: "🎂", color: "#F06292" },
            { id: "milk", word: "Milk", vi: "Sữa Tươi", phonetic: "/mɪlk/", emoji: "🥛", color: "#E0E0E0" },
            { id: "ice_cream", word: "Ice Cream", vi: "Kem Que", phonetic: "/ˈaɪs ˌkriːm/", emoji: "🍦", color: "#FFF59D" },
            { id: "donut", word: "Donut", vi: "Bánh Donut", phonetic: "/ˈdəʊ.nʌt/", emoji: "🍩", color: "#BCAAA4" },
            { id: "burger", word: "Burger", vi: "Bánh Mì Kẹp", phonetic: "/ˈbɜː.ɡər/", emoji: "🍔", color: "#FFD54F" },
            { id: "cookie", word: "Cookie", vi: "Bánh Quy", phonetic: "/ˈkʊk.i/", emoji: "🍪", color: "#D7CCC8" },
            { id: "cheese", word: "Cheese", vi: "Phô Mai", phonetic: "/tʃiːz/", emoji: "🧀", color: "#FFE082" },
            { id: "mango", word: "Mango", vi: "Quả Xoài", phonetic: "/ˈmæŋ.ɡəʊ/", emoji: "🥭", color: "#FFB300" },
            { id: "pineapple", word: "Pineapple", vi: "Quả Dứa (Thơm)", phonetic: "/ˈpaɪnˌæp.əl/", emoji: "🍍", color: "#FDD835" },
            { id: "peach", word: "Peach", vi: "Quả Đào", phonetic: "/piːtʃ/", emoji: "🍑", color: "#FFAB91" },
            { id: "cherry", word: "Cherry", vi: "Quả Anh Đào", phonetic: "/ˈtʃer.i/", emoji: "🍒", color: "#E53935" },
            { id: "lemon", word: "Lemon", vi: "Quả Chanh Vàng", phonetic: "/ˈlem.ən/", emoji: "🍋", color: "#FFEE58" },
            { id: "coconut", word: "Coconut", vi: "Quả Dừa", phonetic: "/ˈkəʊ.kə.nʌt/", emoji: "🥥", color: "#8D6E63" },
            { id: "tomato", word: "Tomato", vi: "Cà Chua", phonetic: "/təˈmɑː.təʊ/", emoji: "🍅", color: "#EF5350" },
            { id: "potato", word: "Potato", vi: "Khoai Tây", phonetic: "/pəˈteɪ.təʊ/", emoji: "🥔", color: "#BCAAA4" },
            { id: "carrot", word: "Carrot", vi: "Củ Cà Rốt", phonetic: "/ˈkær.ət/", emoji: "🥕", color: "#FF7043" },
            { id: "corn", word: "Corn", vi: "Bắp Ngô", phonetic: "/kɔːn/", emoji: "🌽", color: "#FDD835" },
            { id: "egg", word: "Egg", vi: "Quả Trứng", phonetic: "/eɡ/", emoji: "🥚", color: "#FFF9C4" },
            { id: "bread", word: "Bread", vi: "Bánh Mì", phonetic: "/bred/", emoji: "🍞", color: "#FFE082" },
            { id: "rice", word: "Rice", vi: "Cơm / Bát Cơm", phonetic: "/raɪs/", emoji: "🍚", color: "#F5F5F5" },
            { id: "noodles", word: "Noodles", vi: "Mì / Phở", phonetic: "/ˈnuː.dəl/", emoji: "🍜", color: "#FFE082" },
            { id: "chocolate", word: "Chocolate", vi: "Sô-cô-la", phonetic: "/ˈtʃɒk.lət/", emoji: "🍫", color: "#6D4C41" },
            { id: "candy", word: "Candy", vi: "Kẹo Ngọt", phonetic: "/ˈkæn.di/", emoji: "🍬", color: "#F48FB1" },
            { id: "popcorn", word: "Popcorn", vi: "Bắp Rang Bơ", phonetic: "/ˈpɒp.kɔːn/", emoji: "🍿", color: "#FFF59D" },
            { id: "sandwich", word: "Sandwich", vi: "Bánh Sandwich", phonetic: "/ˈsæn.wɪdʒ/", emoji: "🥪", color: "#FFE082" },
            { id: "juice", word: "Juice", vi: "Nước Ép Trái Cây", phonetic: "/dʒuːs/", emoji: "🧃", color: "#FFAB40" },
            { id: "hot_dog", word: "Hot Dog", vi: "Bánh Xúc Xích", phonetic: "/ˈhɒt ˌdɒɡ/", emoji: "🌭", color: "#FF8A65" },
            { id: "salad", word: "Salad", vi: "Món Rau Trộn", phonetic: "/ˈsæl.əd/", emoji: "🥗", color: "#81C784" },
            { id: "water", word: "Water", vi: "Nước Uống", phonetic: "/ˈwɔː.tər/", emoji: "💧", color: "#4FC3F7" },
            { id: "honey", word: "Honey", vi: "Mật Ong", phonetic: "/ˈhʌn.i/", emoji: "🍯", color: "#FFCA28" }
        ]
    },
    numbers: {
        id: "numbers",
        name: "Số Đếm",
        nameEn: "Numbers",
        icon: "🔢",
        color: "#00BCD4",
        bgGradient: "linear-gradient(135deg, #E0F7FA, #B2EBF2)",
        items: [
            { id: "zero", word: "Zero", vi: "Số Không (0)", phonetic: "/ˈzɪə.rəʊ/", numberVal: 0, color: "#78909C" },
            { id: "one", word: "One", vi: "Số Một (1)", phonetic: "/wʌn/", numberVal: 1, color: "#FF5252" },
            { id: "two", word: "Two", vi: "Số Hai (2)", phonetic: "/tuː/", numberVal: 2, color: "#FF7A00" },
            { id: "three", word: "Three", vi: "Số Ba (3)", phonetic: "/θriː/", numberVal: 3, color: "#FFD600" },
            { id: "four", word: "Four", vi: "Số Bốn (4)", phonetic: "/fɔːr/", numberVal: 4, color: "#00E676" },
            { id: "five", word: "Five", vi: "Số Năm (5)", phonetic: "/faɪv/", numberVal: 5, color: "#00B0FF" },
            { id: "six", word: "Six", vi: "Số Sáu (6)", phonetic: "/sɪks/", numberVal: 6, color: "#651FFF" },
            { id: "seven", word: "Seven", vi: "Số Bảy (7)", phonetic: "/ˈsev.ən/", numberVal: 7, color: "#D500F9" },
            { id: "eight", word: "Eight", vi: "Số Tám (8)", phonetic: "/eɪt/", numberVal: 8, color: "#FF1744" },
            { id: "nine", word: "Nine", vi: "Số Chín (9)", phonetic: "/naɪn/", numberVal: 9, color: "#00C853" },
            { id: "ten", word: "Ten", vi: "Số Mười (10)", phonetic: "/ten/", numberVal: 10, color: "#2979FF" },
            { id: "eleven", word: "Eleven", vi: "Số Mười Một (11)", phonetic: "/ɪˈlev.ən/", numberVal: 11, color: "#FF6D00" },
            { id: "twelve", word: "Twelve", vi: "Số Mười Hai (12)", phonetic: "/twelv/", numberVal: 12, color: "#AA00FF" },
            { id: "thirteen", word: "Thirteen", vi: "Số Mười Ba (13)", phonetic: "/ˌθɜːˈtiːn/", numberVal: 13, color: "#00BFA5" },
            { id: "fourteen", word: "Fourteen", vi: "Số Mười Bốn (14)", phonetic: "/ˌfɔːˈtiːn/", numberVal: 14, color: "#FF3D00" },
            { id: "fifteen", word: "Fifteen", vi: "Số Mười Lăm (15)", phonetic: "/ˌfɪfˈtiːn/", numberVal: 15, color: "#2979FF" },
            { id: "sixteen", word: "Sixteen", vi: "Số Mười Sáu (16)", phonetic: "/ˌsɪkˈstiːn/", numberVal: 16, color: "#C51162" },
            { id: "seventeen", word: "Seventeen", vi: "Số Mười Bảy (17)", phonetic: "/ˌsev.ənˈtiːn/", numberVal: 17, color: "#00C853" },
            { id: "eighteen", word: "Eighteen", vi: "Số Mười Tám (18)", phonetic: "/ˌeɪˈtiːn/", numberVal: 18, color: "#6200EA" },
            { id: "nineteen", word: "Nineteen", vi: "Số Mười Chín (19)", phonetic: "/ˌnaɪnˈtiːn/", numberVal: 19, color: "#FF6D00" },
            { id: "twenty", word: "Twenty", vi: "Số Hai Mươi (20)", phonetic: "/ˈtwen.ti/", numberVal: 20, color: "#0091EA" },
            { id: "twenty_five", word: "Twenty-five", vi: "Số Hai Mươi Lăm (25)", phonetic: "/ˌtwen.ti ˈfaɪv/", numberVal: 25, color: "#FF9100" },
            { id: "thirty", word: "Thirty", vi: "Số Ba Mươi (30)", phonetic: "/ˈθɜː.ti/", numberVal: 30, color: "#00BFA5" },
            { id: "forty", word: "Forty", vi: "Số Bốn Mươi (40)", phonetic: "/ˈfɔː.ti/", numberVal: 40, color: "#536DFE" },
            { id: "fifty", word: "Fifty", vi: "Số Năm Mươi (50)", phonetic: "/ˈfɪf.ti/", numberVal: 50, color: "#E040FB" },
            { id: "sixty", word: "Sixty", vi: "Số Sáu Mươi (60)", phonetic: "/ˈsɪk.sti/", numberVal: 60, color: "#00E5FF" },
            { id: "seventy", word: "Seventy", vi: "Số Bảy Mươi (70)", phonetic: "/ˈsev.ən.ti/", numberVal: 70, color: "#76FF03" },
            { id: "eighty", word: "Eighty", vi: "Số Tám Mươi (80)", phonetic: "/ˈeɪ.ti/", numberVal: 80, color: "#FFD600" },
            { id: "ninety", word: "Ninety", vi: "Số Chín Mươi (90)", phonetic: "/ˈnaɪn.ti/", numberVal: 90, color: "#FF6E40" },
            { id: "one_hundred", word: "One Hundred", vi: "Số Một Trăm (100)", phonetic: "/wʌn ˈhʌn.drəd/", numberVal: 100, color: "#FF1744" }
        ]
    },
    flags: {
        id: "flags",
        name: "Lá Cờ Quốc Gia",
        nameEn: "World Flags",
        icon: "🌍",
        color: "#3F51B5",
        bgGradient: "linear-gradient(135deg, #E8EAF6, #C5CAE9)",
        items: [
            { id: "vietnam", word: "Vietnam", vi: "Việt Nam", phonetic: "/ˌvjetˈnæm/", flagSvg: "vn", color: "#E53935" },
            { id: "united_states", word: "United States", vi: "Nước Mỹ (Hoa Kỳ)", phonetic: "/juːˌnaɪ.tɪd ˈsteɪts/", flagSvg: "us", color: "#1E88E5" },
            { id: "united_kingdom", word: "United Kingdom", vi: "Nước Anh", phonetic: "/juːˌnaɪ.tɪd ˈkɪŋ.dəm/", flagSvg: "gb", color: "#3949AB" },
            { id: "japan", word: "Japan", vi: "Nhật Bản", phonetic: "/dʒəˈpæn/", flagSvg: "jp", color: "#E53935" },
            { id: "south_korea", word: "South Korea", vi: "Hàn Quốc", phonetic: "/ˌsaʊθ kəˈriː.ə/", flagSvg: "kr", color: "#00ACC1" },
            { id: "france", word: "France", vi: "Nước Pháp", phonetic: "/frɑːns/", flagSvg: "fr", color: "#1976D2" },
            { id: "germany", word: "Germany", vi: "Nước Đức", phonetic: "/ˈdʒɜː.mə.ni/", flagSvg: "de", color: "#FFA000" },
            { id: "canada", word: "Canada", vi: "Ca-na-đa", phonetic: "/ˈkæn.ə.də/", flagSvg: "ca", color: "#D32F2F" },
            { id: "australia", word: "Australia", vi: "Nước Úc", phonetic: "/ɒsˈtreɪ.li.ə/", flagSvg: "au", color: "#1565C0" },
            { id: "brazil", word: "Brazil", vi: "Bra-xin", phonetic: "/brəˈzɪl/", flagSvg: "br", color: "#43A047" },
            { id: "italy", word: "Italy", vi: "Nước Ý", phonetic: "/ˈɪt.əl.i/", flagSvg: "it", color: "#388E3C" },
            { id: "spain", word: "Spain", vi: "Tây Ban Nha", phonetic: "/speɪn/", flagSvg: "es", color: "#FBC02D" },
            { id: "singapore", word: "Singapore", vi: "Xin-ga-po", phonetic: "/ˌsɪŋ.əˈpɔːr/", flagSvg: "sg", color: "#E53935" },
            { id: "thailand", word: "Thailand", vi: "Thái Lan", phonetic: "/ˈtaɪ.lænd/", flagSvg: "th", color: "#5C6BC0" },
            { id: "china", word: "China", vi: "Trung Quốc", phonetic: "/ˈtʃaɪ.nə/", flagSvg: "cn", color: "#DE2910" },
            { id: "india", word: "India", vi: "Ấn Độ", phonetic: "/ˈɪn.di.ə/", flagSvg: "in", color: "#FF9933" },
            { id: "russia", word: "Russia", vi: "Nước Nga", phonetic: "/ˈrʌʃ.ə/", flagSvg: "ru", color: "#0039A6" },
            { id: "argentina", word: "Argentina", vi: "Ác-hen-ti-na", phonetic: "/ˌɑː.dʒənˈtiː.nə/", flagSvg: "ar", color: "#75AADB" },
            { id: "mexico", word: "Mexico", vi: "Mê-hi-cô", phonetic: "/ˈmek.sɪ.kəʊ/", flagSvg: "mx", color: "#006847" },
            { id: "switzerland", word: "Switzerland", vi: "Thụy Sĩ", phonetic: "/ˈswɪt.sə.lənd/", flagSvg: "ch", color: "#D52B1E" },
            { id: "sweden", word: "Sweden", vi: "Thụy Điển", phonetic: "/ˈswiː.dən/", flagSvg: "se", color: "#006AA7" },
            { id: "netherlands", word: "Netherlands", vi: "Hà Lan", phonetic: "/ˈneð.ə.ləndz/", flagSvg: "nl", color: "#AE1C28" },
            { id: "egypt", word: "Egypt", vi: "Ai Cập", phonetic: "/ˈiː.dʒɪpt/", flagSvg: "eg", color: "#CE1126" },
            { id: "greece", word: "Greece", vi: "Hy Lạp", phonetic: "/ɡriːs/", flagSvg: "gr", color: "#0D5EAF" },
            { id: "laos", word: "Laos", vi: "Nước Lào", phonetic: "/laʊs/", flagSvg: "la", color: "#002868" },
            { id: "philippines", word: "Philippines", vi: "Phi-líp-pin", phonetic: "/ˈfɪl.ɪ.piːnz/", flagSvg: "ph", color: "#0038A8" },
            { id: "indonesia", word: "Indonesia", vi: "In-đô-nê-xi-a", phonetic: "/ˌɪn.dəˈniː.ʒə/", flagSvg: "id_flag", color: "#CE1126" },
            { id: "malaysia", word: "Malaysia", vi: "Ma-lay-xi-a", phonetic: "/məˈleɪ.ʒə/", flagSvg: "my", color: "#000066" }
        ]
    },
    vehicles: {
        id: "vehicles",
        name: "Phương Tiện",
        nameEn: "Vehicles",
        icon: "🚗",
        color: "#2196F3",
        bgGradient: "linear-gradient(135deg, #E3F2FD, #BBDEFB)",
        items: [
            { id: "car", word: "Car", vi: "Xe Ô Tô", phonetic: "/kɑːr/", emoji: "🚗", color: "#EF5350" },
            { id: "bus", word: "Bus", vi: "Xe Buýt", phonetic: "/bʌs/", emoji: "🚌", color: "#FFEE58" },
            { id: "airplane", word: "Airplane", vi: "Máy Bay", phonetic: "/ˈeə.pleɪn/", emoji: "✈️", color: "#42A5F5" },
            { id: "train", word: "Train", vi: "Tàu Hỏa", phonetic: "/treɪn/", emoji: "🚂", color: "#78909C" },
            { id: "bicycle", word: "Bicycle", vi: "Xe Đạp", phonetic: "/ˈbaɪ.sɪ.kəl/", emoji: "🚲", color: "#66BB6A" },
            { id: "boat", word: "Boat", vi: "Thuyền Buồm", phonetic: "/bəʊt/", emoji: "⛵", color: "#29B6F6" },
            { id: "helicopter", word: "Helicopter", vi: "Trực Thăng", phonetic: "/ˈhel.ɪˌkɒp.tər/", emoji: "🚁", color: "#AB47BC" },
            { id: "rocket", word: "Rocket", vi: "Tên Lửa", phonetic: "/ˈrɒk.ɪt/", emoji: "🚀", color: "#FF7043" },
            { id: "truck", word: "Truck", vi: "Xe Tải", phonetic: "/trʌk/", emoji: "🚚", color: "#26A69A" },
            { id: "fire_truck", word: "Fire Truck", vi: "Xe Cứu Hỏa", phonetic: "/ˈfaɪə ˌtrʌk/", emoji: "🚒", color: "#E53935" },
            { id: "motorcycle", word: "Motorcycle", vi: "Xe Mô Tô", phonetic: "/ˈməʊ.təˌsaɪ.kəl/", emoji: "🏍️", color: "#5C6BC0" },
            { id: "ambulance", word: "Ambulance", vi: "Xe Cấp Cứu", phonetic: "/ˈæm.bjə.ləns/", emoji: "🚑", color: "#ECEFF1" },
            { id: "police_car", word: "Police Car", vi: "Xe Cảnh Sát", phonetic: "/pəˈliːs ˌkɑːr/", emoji: "🚓", color: "#1976D2" },
            { id: "taxi", word: "Taxi", vi: "Xe Tắc-xi", phonetic: "/ˈtæk.si/", emoji: "🚕", color: "#FBC02D" },
            { id: "scooter", word: "Scooter", vi: "Xe Trượt Scooter", phonetic: "/ˈskuː.tər/", emoji: "🛴", color: "#00ACC1" },
            { id: "skateboard", word: "Skateboard", vi: "Ván Trượt", phonetic: "/ˈskeɪt.bɔːd/", emoji: "🛹", color: "#FF7043" },
            { id: "tractor", word: "Tractor", vi: "Máy Cày", phonetic: "/ˈtræk.tər/", emoji: "🚜", color: "#43A047" },
            { id: "speedboat", word: "Speedboat", vi: "Tàu Cao Tốc", phonetic: "/ˈspiːd.bəʊt/", emoji: "🚤", color: "#00BCD4" },
            { id: "ship", word: "Ship", vi: "Tàu Thủy Lớn", phonetic: "/ʃɪp/", emoji: "🚢", color: "#3F51B5" },
            { id: "van", word: "Van", vi: "Xe Bán Tải / Xe Van", phonetic: "/væn/", emoji: "🚐", color: "#78909C" },
            { id: "submarine", word: "Submarine", vi: "Tàu Ngầm", phonetic: "/ˌsʌb.məˈriːn/", emoji: "🤿", color: "#00838F" },
            { id: "tram", word: "Tram", vi: "Tàu Điện Phố", phonetic: "/træm/", emoji: "🚊", color: "#FB8C00" },
            { id: "cable_car", word: "Cable Car", vi: "Cáp Treo", phonetic: "/ˈkeɪ.bəl ˌkɑːr/", emoji: "🚡", color: "#E91E63" },
            { id: "hot_air_balloon", word: "Hot Air Balloon", vi: "Khinh Khí Cầu", phonetic: "/ˌhɒt ˈeə bəˌluːn/", emoji: "🎈", color: "#EC407A" },
            { id: "ufo", word: "UFO", vi: "Đĩa Bay / Tàu Vũ Trụ", phonetic: "/ˌjuː.efˈəʊ/", emoji: "🛸", color: "#7E57C2" },
        ]
    },
    colors_shapes: {
        id: "colors_shapes",
        name: "Màu Sắc & Hình Khối",
        nameEn: "Colors & Shapes",
        icon: "⭐",
        color: "#9C27B0",
        bgGradient: "linear-gradient(135deg, #F3E5F5, #E1BEE7)",
        items: [
            { id: "red", word: "Red", vi: "Màu Đỏ", phonetic: "/red/", emoji: "🔴", color: "#E53935" },
            { id: "blue", word: "Blue", vi: "Màu Xanh Dương", phonetic: "/bluː/", emoji: "🔵", color: "#1E88E5" },
            { id: "yellow", word: "Yellow", vi: "Màu Vàng", phonetic: "/ˈjel.əʊ/", emoji: "🟡", color: "#FDD835" },
            { id: "green", word: "Green", vi: "Màu Xanh Lá", phonetic: "/ɡriːn/", emoji: "🟢", color: "#43A047" },
            { id: "pink", word: "Pink", vi: "Màu Hồng", phonetic: "/pɪŋk/", emoji: "🌸", color: "#F06292" },
            { id: "purple", word: "Purple", vi: "Màu Tím", phonetic: "/ˈpɜː.pəl/", emoji: "🟣", color: "#8E24AA" },
            { id: "orange_color", word: "Orange", vi: "Màu Cam", phonetic: "/ˈɒr.ɪndʒ/", emoji: "🟠", color: "#FB8C00" },
            { id: "black", word: "Black", vi: "Màu Đen", phonetic: "/blæk/", emoji: "⚫", color: "#212121" },
            { id: "white", word: "White", vi: "Màu Trắng", phonetic: "/waɪt/", emoji: "⚪", color: "#F5F5F5" },
            { id: "brown", word: "Brown", vi: "Màu Nâu", phonetic: "/braʊn/", emoji: "🟤", color: "#795548" },
            { id: "gray", word: "Gray", vi: "Màu Xám", phonetic: "/ɡreɪ/", emoji: "🔘", color: "#9E9E9E" },
            { id: "gold", word: "Gold", vi: "Màu Vàng Kim", phonetic: "/ɡəʊld/", emoji: "🪙", color: "#FFD700" },
            { id: "rainbow", word: "Rainbow", vi: "Cầu Vồng Bảy Màu", phonetic: "/ˈreɪn.bəʊ/", emoji: "🌈", color: "#FF4081" },
            { id: "star", word: "Star", vi: "Ngôi Sao", phonetic: "/stɑːr/", emoji: "⭐", color: "#FBC02D" },
            { id: "heart", word: "Heart", vi: "Trái Tim", phonetic: "/hɑːt/", emoji: "❤️", color: "#E53935" },
            { id: "circle", word: "Circle", vi: "Hình Tròn", phonetic: "/ˈsɜː.kəl/", emoji: "⭕", color: "#42A5F5" },
            { id: "square", word: "Square", vi: "Hình Vuông", phonetic: "/skweər/", emoji: "🟧", color: "#FFA726" },
            { id: "triangle", word: "Triangle", vi: "Hình Tam Giác", phonetic: "/ˈtraɪ.æŋ.ɡəl/", emoji: "🔺", color: "#E53935" },
            { id: "rectangle", word: "Rectangle", vi: "Hình Chữ Nhật", phonetic: "/ˈrek.tæŋ.ɡəl/", emoji: "🟨", color: "#FDD835" },
            { id: "diamond", word: "Diamond", vi: "Hình Thoi / Kim Cương", phonetic: "/ˈdaɪə.mənd/", emoji: "💎", color: "#26C6DA" },
            { id: "oval", word: "Oval", vi: "Hình Bầu Dục", phonetic: "/ˈəʊ.vəl/", emoji: "🥚", color: "#FFF9C4" },
            { id: "moon", word: "Moon", vi: "Hình Trăng Khuyết", phonetic: "/muːn/", emoji: "🌙", color: "#FFD54F" },
            { id: "cloud", word: "Cloud", vi: "Hình Đám Mây", phonetic: "/klaʊd/", emoji: "☁️", color: "#90CAF9" },
            { id: "sun", word: "Sun", vi: "Hình Mặt Trời", phonetic: "/sʌn/", emoji: "☀️", color: "#FFA726" },
            { id: "cross_shape", word: "Cross", vi: "Hình Chữ Thập", phonetic: "/krɒs/", emoji: "➕", color: "#4CAF50" }
        ]
    },
    school_toys: {
        id: "school_toys",
        name: "Trường Học & Đồ Chơi",
        nameEn: "School & Toys",
        icon: "🎒",
        color: "#4CAF50",
        bgGradient: "linear-gradient(135deg, #E8F5E9, #C8E6C9)",
        items: [
            { id: "pen", word: "Pen", vi: "Bút Mực", phonetic: "/pen/", emoji: "🖊️", color: "#42A5F5" },
            { id: "book", word: "Book", vi: "Quyển Sách", phonetic: "/bʊk/", emoji: "📖", color: "#FF7043" },
            { id: "ruler", word: "Ruler", vi: "Thước Kẻ", phonetic: "/ˈruː.lər/", emoji: "📏", color: "#FFD54F" },
            { id: "backpack", word: "Backpack", vi: "Ba Lô Đi Học", phonetic: "/ˈbæk.pæk/", emoji: "🎒", color: "#EF5350" },
            { id: "ball", word: "Ball", vi: "Quả Bóng", phonetic: "/bɔːl/", emoji: "⚽", color: "#BDBDBD" },
            { id: "doll", word: "Doll", vi: "Búp Bê", phonetic: "/dɒl/", emoji: "🪆", color: "#F48FB1" },
            { id: "robot", word: "Robot", vi: "Người Máy", phonetic: "/ˈrəʊ.bɒt/", emoji: "🤖", color: "#90A4AE" },
            { id: "teddy_bear", word: "Teddy Bear", vi: "Gấu Bông", phonetic: "/ˈted.i ˌbeər/", emoji: "🧸", color: "#A1887F" },
            { id: "guitar", word: "Guitar", vi: "Đàn Ghi-ta", phonetic: "/ɡɪˈtɑːr/", emoji: "🎸", color: "#FFA726" },
            { id: "scissors", word: "Scissors", vi: "Cây Kéo", phonetic: "/ˈsɪz.əz/", emoji: "✂️", color: "#78909C" },
            { id: "clock", word: "Clock", vi: "Đồng Hồ", phonetic: "/klɒk/", emoji: "⏰", color: "#E53935" },
            { id: "balloon", word: "Balloon", vi: "Bong Bóng", phonetic: "/bəˈluːn/", emoji: "🎈", color: "#EC407A" },
            { id: "pencil", word: "Pencil", vi: "Bút Chì", phonetic: "/ˈpen.səl/", emoji: "✏️", color: "#FFB300" },
            { id: "notebook", word: "Notebook", vi: "Quyển Vở", phonetic: "/ˈnəʊt.bʊk/", emoji: "📓", color: "#42A5F5" },
            { id: "crayon", word: "Crayon", vi: "Bút Sáp Màu", phonetic: "/ˈkreɪ.ɒn/", emoji: "🖍️", color: "#E53935" },
            { id: "paintbrush", word: "Paintbrush", vi: "Cọ Vẽ", phonetic: "/ˈpeɪnt.brʌʃ/", emoji: "🖌️", color: "#AB47BC" },
            { id: "chair", word: "Chair", vi: "Cái Ghế", phonetic: "/tʃeər/", emoji: "🪑", color: "#A1887F" },
            { id: "kite", word: "Kite", vi: "Con Diều", phonetic: "/kaɪt/", emoji: "🪁", color: "#FF7043" },
            { id: "puzzle", word: "Puzzle", vi: "Tranh Ghép Hình", phonetic: "/ˈpʌz.əl/", emoji: "🧩", color: "#66BB6A" },
            { id: "blocks", word: "Blocks", vi: "Khối Xếp Hình", phonetic: "/blɒks/", emoji: "🧱", color: "#FFA726" },
            { id: "yo_yo", word: "Yo-yo", vi: "Con Quay Yo-yo", phonetic: "/ˈjəʊ.jəʊ/", emoji: "🪀", color: "#26A69A" },
            { id: "drum", word: "Drum", vi: "Cái Trống", phonetic: "/drʌm/", emoji: "🥁", color: "#EF5350" },
            { id: "piano", word: "Piano", vi: "Đàn Dương Cầm", phonetic: "/piˈæn.əʊ/", emoji: "🎹", color: "#212121" },
            { id: "trumpet", word: "Trumpet", vi: "Kèn Tây", phonetic: "/ˈtrʌm.pɪt/", emoji: "🎺", color: "#FBC02D" },
            { id: "microscope", word: "Microscope", vi: "Kính Hiển Vi", phonetic: "/ˈmaɪ.krə.skəʊp/", emoji: "🔬", color: "#5C6BC0" }
        ]
    },
    family_body: {
        id: "family_body",
        name: "Gia Đình & Cơ Thể",
        nameEn: "Family & Body",
        icon: "👨‍👩‍👧",
        color: "#E91E63",
        bgGradient: "linear-gradient(135deg, #FCE4EC, #F48FB1)",
        items: [
            { id: "father", word: "Father", vi: "Bố / Cha", phonetic: "/ˈfɑː.ðər/", emoji: "👨", color: "#1E88E5" },
            { id: "mother", word: "Mother", vi: "Mẹ", phonetic: "/ˈmʌð.ər/", emoji: "👩", color: "#E91E63" },
            { id: "baby", word: "Baby", vi: "Em Bé", phonetic: "/ˈbeɪ.bi/", emoji: "👶", color: "#FFD54F" },
            { id: "brother", word: "Brother", vi: "Anh / Em Trai", phonetic: "/ˈbrʌð.ər/", emoji: "👦", color: "#42A5F5" },
            { id: "sister", word: "Sister", vi: "Chị / Em Gái", phonetic: "/ˈsɪs.tər/", emoji: "👧", color: "#F06292" },
            { id: "grandfather", word: "Grandfather", vi: "Ông Nội / Ông Ngoại", phonetic: "/ˈɡræn.fɑː.ðər/", emoji: "👴", color: "#78909C" },
            { id: "grandmother", word: "Grandmother", vi: "Bà Nội / Bà Ngoại", phonetic: "/ˈɡræn.mʌð.ər/", emoji: "👵", color: "#BA68C8" },
            { id: "eyes", word: "Eyes", vi: "Đôi Mắt", phonetic: "/aɪz/", emoji: "👀", color: "#29B6F6" },
            { id: "nose", word: "Nose", vi: "Chiếc Mũi", phonetic: "/nəʊz/", emoji: "👃", color: "#FFB74D" },
            { id: "mouth", word: "Mouth", vi: "Cái Miệng", phonetic: "/maʊθ/", emoji: "👄", color: "#EF5350" },
            { id: "ears", word: "Ears", vi: "Đôi Tai", phonetic: "/ɪəz/", emoji: "👂", color: "#FFE082" },
            { id: "hands", word: "Hands", vi: "Đôi Bàn Tay", phonetic: "/hændz/", emoji: "👐", color: "#FFCC80" },
            { id: "feet", word: "Feet", vi: "Đôi Bàn Chân", phonetic: "/fiːt/", emoji: "🦶", color: "#FFAB91" },
            { id: "teeth", word: "Teeth", vi: "Hàm Răng", phonetic: "/tiːθ/", emoji: "🦷", color: "#ECEFF1" },
            { id: "hair", word: "Hair", vi: "Mái Tóc", phonetic: "/heər/", emoji: "💇", color: "#8D6E63" },
            { id: "head", word: "Head", vi: "Cái Đầu", phonetic: "/hed/", emoji: "🗣️", color: "#FFB300" },
            { id: "arm", word: "Arm", vi: "Cánh Tay", phonetic: "/ɑːm/", emoji: "💪", color: "#FFA726" },
            { id: "leg", word: "Leg", vi: "Cẳng Chân", phonetic: "/leɡ/", emoji: "🦵", color: "#FFCC80" },
            { id: "heart_body", word: "Heart", vi: "Trái Tim", phonetic: "/hɑːt/", emoji: "🫀", color: "#E53935" },
            { id: "finger", word: "Finger", vi: "Ngón Tay", phonetic: "/ˈfɪŋ.ɡər/", emoji: "☝️", color: "#FFE082" },
            { id: "face", word: "Face", vi: "Khuôn Mặt", phonetic: "/feɪs/", emoji: "😊", color: "#FFD54F" },
            { id: "shoulder", word: "Shoulder", vi: "Bờ Vai", phonetic: "/ˈʃəʊl.dər/", emoji: "🤷", color: "#42A5F5" },
            { id: "knee", word: "Knee", vi: "Đầu Gối", phonetic: "/niː/", emoji: "🧎", color: "#66BB6A" },
            { id: "stomach", word: "Stomach", vi: "Cái Bụng", phonetic: "/ˈstʌm.ək/", emoji: "🧍", color: "#FF8A65" },
            { id: "family", word: "Family", vi: "Gia Đình", phonetic: "/ˈfæm.əl.i/", emoji: "👨‍👩‍👧‍👦", color: "#AB47BC" },
            { id: "brain", word: "Brain", vi: "Bộ Não", phonetic: "/breɪn/", emoji: "🧠", color: "#F48FB1" }
        ]
    },
    nature_weather: {
        id: "nature_weather",
        name: "Thiên Nhiên & Thời Tiết",
        nameEn: "Nature & Weather",
        icon: "⛅",
        color: "#009688",
        bgGradient: "linear-gradient(135deg, #E0F2F1, #B2DFDB)",
        items: [
            { id: "sun_nature", word: "Sun", vi: "Mặt Trời", phonetic: "/sʌn/", emoji: "☀️", color: "#FFA726" },
            { id: "moon_nature", word: "Moon", vi: "Mặt Trăng", phonetic: "/muːn/", emoji: "🌙", color: "#FDD835" },
            { id: "star_nature", word: "Star", vi: "Ngôi Sao", phonetic: "/stɑːr/", emoji: "⭐", color: "#FFD54F" },
            { id: "cloud_nature", word: "Cloud", vi: "Đám Mây", phonetic: "/klaʊd/", emoji: "☁️", color: "#90CAF9" },
            { id: "rain", word: "Rain", vi: "Cơn Mưa", phonetic: "/reɪn/", emoji: "🌧️", color: "#42A5F5" },
            { id: "snow", word: "Snow", vi: "Bông Tuyết", phonetic: "/snəʊ/", emoji: "❄️", color: "#80DEEA" },
            { id: "wind", word: "Wind", vi: "Cơn Gió", phonetic: "/wɪnd/", emoji: "💨", color: "#B0BEC5" },
            { id: "rainbow_nature", word: "Rainbow", vi: "Cầu Vồng", phonetic: "/ˈreɪn.bəʊ/", emoji: "🌈", color: "#FF4081" },
            { id: "flower", word: "Flower", vi: "Bông Hoa", phonetic: "/flaʊər/", emoji: "🌸", color: "#F06292" },
            { id: "tree", word: "Tree", vi: "Cây Xanh", phonetic: "/triː/", emoji: "🌳", color: "#4CAF50" },
            { id: "leaf", word: "Leaf", vi: "Chiếc Lá", phonetic: "/liːf/", emoji: "🍃", color: "#81C784" },
            { id: "grass", word: "Grass", vi: "Bãi Cỏ", phonetic: "/ɡrɑːs/", emoji: "🌱", color: "#66BB6A" },
            { id: "mountain", word: "Mountain", vi: "Ngọn Núi", phonetic: "/ˈmaʊn.tɪn/", emoji: "⛰️", color: "#78909C" },
            { id: "sea", word: "Sea", vi: "Biển Cả", phonetic: "/siː/", emoji: "🌊", color: "#00ACC1" },
            { id: "river", word: "River", vi: "Dòng Sông", phonetic: "/ˈrɪv.ər/", emoji: "🏞️", color: "#29B6F6" },
            { id: "fire_nature", word: "Fire", vi: "Ngọn Lửa", phonetic: "/faɪər/", emoji: "🔥", color: "#FF5722" },
            { id: "beach", word: "Beach", vi: "Bãi Biển", phonetic: "/biːtʃ/", emoji: "🏖️", color: "#FFE082" },
            { id: "lightning", word: "Lightning", vi: "Tia Sét", phonetic: "/ˈlaɪt.nɪŋ/", emoji: "⚡", color: "#FDD835" },
            { id: "rock", word: "Rock", vi: "Hòn Đá", phonetic: "/rɒk/", emoji: "🪨", color: "#9E9E9E" },
            { id: "island", word: "Island", vi: "Hòn Đảo", phonetic: "/ˈaɪ.lənd/", emoji: "🏝️", color: "#4DB6AC" },
            { id: "forest", word: "Forest", vi: "Khu Rừng", phonetic: "/ˈfɒr.ɪst/", emoji: "🌲", color: "#2E7D32" },
            { id: "waterfall", word: "Waterfall", vi: "Thác Nước", phonetic: "/ˈwɔː.tə.fɔːl/", emoji: "🏞️", color: "#00BCD4" },
            { id: "desert", word: "Desert", vi: "Sa Mạc", phonetic: "/ˈdez.ət/", emoji: "🏜️", color: "#FFB74D" },
            { id: "earth", word: "Earth", vi: "Trái Đất", phonetic: "/ɜːθ/", emoji: "🌍", color: "#1E88E5" },
            { id: "volcano", word: "Volcano", vi: "Núi Lửa", phonetic: "/vɒlˈkeɪ.nəʊ/", emoji: "🌋", color: "#D84315" }
        ]
    },
    jobs: {
        id: "jobs",
        name: "Nghề Nghiệp",
        nameEn: "Jobs & Careers",
        icon: "👩‍⚕️",
        color: "#673AB7",
        bgGradient: "linear-gradient(135deg, #EDE7F6, #D1C4E9)",
        items: [
            { id: "doctor", word: "Doctor", vi: "Bác Sĩ", phonetic: "/ˈdɒk.tər/", emoji: "👨‍⚕️", color: "#00ACC1" },
            { id: "nurse", word: "Nurse", vi: "Y Tá", phonetic: "/nɜːs/", emoji: "👩‍⚕️", color: "#26A69A" },
            { id: "teacher", word: "Teacher", vi: "Thầy / Cô Giáo", phonetic: "/ˈtiː.tʃər/", emoji: "👩‍🏫", color: "#FF7043" },
            { id: "police_officer", word: "Police Officer", vi: "Cảnh Sát", phonetic: "/pəˈliːs ˌɒf.ɪ.sər/", emoji: "👮", color: "#1976D2" },
            { id: "firefighter", word: "Firefighter", vi: "Lính Cứu Hỏa", phonetic: "/ˈfaɪəˌfaɪ.tər/", emoji: "👨‍🚒", color: "#E53935" },
            { id: "pilot", word: "Pilot", vi: "Phi Công", phonetic: "/ˈpaɪ.lət/", emoji: "👨‍✈️", color: "#3949AB" },
            { id: "chef", word: "Chef", vi: "Đầu Bếp", phonetic: "/ʃef/", emoji: "👨‍🍳", color: "#FFA726" },
            { id: "farmer", word: "Farmer", vi: "Bác Nông Dân", phonetic: "/ˈfɑː.mər/", emoji: "👨‍🌾", color: "#689F38" },
            { id: "singer", word: "Singer", vi: "Ca Sĩ", phonetic: "/ˈsɪŋ.ər/", emoji: "👨‍🎤", color: "#AB47BC" },
            { id: "artist", word: "Artist", vi: "Họa Sĩ", phonetic: "/ˈɑː.tɪst/", emoji: "👨‍🎨", color: "#EC407A" },
            { id: "astronaut", word: "Astronaut", vi: "Phi Hành Gia", phonetic: "/ˈæs.trə.nɔːt/", emoji: "👨‍🚀", color: "#5C6BC0" },
            { id: "driver", word: "Driver", vi: "Tài Xế", phonetic: "/ˈdraɪ.vər/", emoji: "🚗", color: "#78909C" },
            { id: "dentist", word: "Dentist", vi: "Nha Sĩ", phonetic: "/ˈden.tɪst/", emoji: "🦷", color: "#00BCD4" },
            { id: "engineer", word: "Engineer", vi: "Kỹ Sư", phonetic: "/ˌen.dʒɪˈnɪər/", emoji: "👷", color: "#FBC02D" },
            { id: "soldier", word: "Soldier", vi: "Bộ Đội / Quân Nhân", phonetic: "/ˈsəʊl.dʒər/", emoji: "💂", color: "#33691E" },
            { id: "sailor", word: "Sailor", vi: "Thủy Thủ", phonetic: "/ˈseɪ.lər/", emoji: "🧑‍✈️", color: "#0277BD" },
            { id: "scientist", word: "Scientist", vi: "Nhà Khoa Học", phonetic: "/ˈsaɪən.tɪst/", emoji: "🧑‍🔬", color: "#7E57C2" },
            { id: "photographer", word: "Photographer", vi: "Nhiếp Ảnh Gia", phonetic: "/fəˈtɒɡ.rə.fər/", emoji: "📷", color: "#455A64" },
            { id: "veterinarian", word: "Vet", vi: "Bác Sĩ Thú Y", phonetic: "/vet/", emoji: "🐶", color: "#26A69A" },
            { id: "athlete", word: "Athlete", vi: "Vận Động Viên", phonetic: "/ˈæθ.liːt/", emoji: "🏃", color: "#FF7043" },
            { id: "magician", word: "Magician", vi: "Ảo Thuật Gia", phonetic: "/məˈdʒɪʃ.ən/", emoji: "🎩", color: "#4A148C" },
            { id: "detective", word: "Detective", vi: "Thám Tử", phonetic: "/dɪˈtek.tɪv/", emoji: "🕵️", color: "#546E7A" }
        ]
    },
    clothes: {
        id: "clothes",
        name: "Quần Áo & Phụ Kiện",
        nameEn: "Clothes & Wear",
        icon: "👕",
        color: "#00BCD4",
        bgGradient: "linear-gradient(135deg, #E0F7FA, #80DEEA)",
        items: [
            { id: "shirt", word: "Shirt", vi: "Áo Sơ Mi", phonetic: "/ʃɜːt/", emoji: "👔", color: "#42A5F5" },
            { id: "t_shirt", word: "T-Shirt", vi: "Áo Phông / Áo Thun", phonetic: "/ˈtiː.ʃɜːt/", emoji: "👕", color: "#66BB6A" },
            { id: "dress", word: "Dress", vi: "Váy Liền Thân", phonetic: "/dres/", emoji: "👗", color: "#EC407A" },
            { id: "pants", word: "Pants", vi: "Quần Dài", phonetic: "/pænts/", emoji: "👖", color: "#1E88E5" },
            { id: "shorts", word: "Shorts", vi: "Quần Ngắn / Quần Đùi", phonetic: "/ʃɔːts/", emoji: "🩳", color: "#FFA726" },
            { id: "hat", word: "Hat", vi: "Mũ Vành / Nón", phonetic: "/hæt/", emoji: "👒", color: "#FFE082" },
            { id: "cap", word: "Cap", vi: "Mũ Lưỡi Trai", phonetic: "/kæp/", emoji: "🧢", color: "#1976D2" },
            { id: "shoes", word: "Shoes", vi: "Đôi Giày", phonetic: "/ʃuːz/", emoji: "👟", color: "#EF5350" },
            { id: "socks", word: "Socks", vi: "Đôi Tất / Vớ", phonetic: "/sɒks/", emoji: "🧦", color: "#FF7043" },
            { id: "boots", word: "Boots", vi: "Đôi Bốt / Ủng", phonetic: "/buːts/", emoji: "👢", color: "#8D6E63" },
            { id: "glasses", word: "Glasses", vi: "Kính Mắt", phonetic: "/ˈɡlɑː.sɪz/", emoji: "👓", color: "#78909C" },
            { id: "watch_cloth", word: "Watch", vi: "Đồng Hồ Đeo Tay", phonetic: "/wɒtʃ/", emoji: "⌚", color: "#546E7A" },
            { id: "jacket", word: "Jacket", vi: "Áo Khoác", phonetic: "/ˈdʒæk.ɪt/", emoji: "🧥", color: "#5C6BC0" },
            { id: "scarf", word: "Scarf", vi: "Khăn Quàng Cổ", phonetic: "/skɑːf/", emoji: "🧣", color: "#E53935" },
            { id: "gloves", word: "Gloves", vi: "Găng Tay", phonetic: "/ɡlʌvz/", emoji: "🧤", color: "#26A69A" },
            { id: "ring_cloth", word: "Ring", vi: "Chiếc Nhẫn", phonetic: "/rɪŋ/", emoji: "💍", color: "#26C6DA" },
            { id: "umbrella", word: "Umbrella", vi: "Cây Dù / Ô", phonetic: "/ʌmˈbrel.ə/", emoji: "☂️", color: "#9C27B0" },
            { id: "belt", word: "Belt", vi: "Thắt Lưng", phonetic: "/belt/", emoji: "🪢", color: "#795548" },
            { id: "pajamas", word: "Pajamas", vi: "Bộ Đồ Ngủ", phonetic: "/pəˈdʒɑː.məz/", emoji: "🛌", color: "#80CBC4" },
            { id: "swimsuit", word: "Swimsuit", vi: "Bộ Đồ Bơi", phonetic: "/ˈswɪm.suːt/", emoji: "🩱", color: "#FF4081" }
        ]
    }
};

/**
 * Hàm sinh biểu tượng số Vector SVG sắc nét, dạng ô vuông bo tròn màu xanh như số 10
 * Hỗ trợ từ 0 đến 100 chữ số, căn chỉnh kích thước phông chữ tự động
 */
function generateNumberSvg(num) {
    const isThreeDigits = num >= 100;
    const isTwoDigits = num >= 10 && num < 100;
    const fontSize = isThreeDigits ? 34 : (isTwoDigits ? (num >= 13 ? 46 : 50) : 60);
    const yPos = isThreeDigits ? 64 : (isTwoDigits ? 67 : 71);
    const letterSpacing = isThreeDigits ? "-3" : (isTwoDigits ? "-2" : "0");
    return `<svg class="number-keycap-svg" viewBox="0 0 100 100" width="1em" height="1em" style="vertical-align: -0.1em; display: inline-block;">
      <defs>
        <linearGradient id="numKeycapGrad-${num}" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#42A5F5"/>
          <stop offset="100%" stop-color="#1976D2"/>
        </linearGradient>
      </defs>
      <rect x="5" y="5" width="90" height="90" rx="22" ry="22" fill="url(#numKeycapGrad-${num})" stroke="#90CAF9" stroke-width="2"/>
      <rect x="7" y="7" width="86" height="40" rx="20" ry="20" fill="rgba(255,255,255,0.2)"/>
      <text x="50" y="${yPos}" text-anchor="middle" fill="#FFFFFF" font-family="'Nunito', 'Segoe UI', Arial, sans-serif" font-weight="900" font-size="${fontSize}" letter-spacing="${letterSpacing}">${num}</text>
    </svg>`;
}

/**
 * Hàm lấy hình ảnh hiển thị cho thẻ bài
 * Nếu là lá cờ quốc gia hoặc số đếm, luôn render hình ảnh Vector SVG đầy đủ màu sắc
 */
function getCardVisualHtml(item) {
    if (item.flagSvg && FLAG_SVGS[item.flagSvg]) {
        return `<div class="flag-svg-card">${FLAG_SVGS[item.flagSvg]}</div>`;
    }
    if (item.numberVal !== undefined) {
        return generateNumberSvg(item.numberVal);
    }
    return item.emoji || "❓";
}

/**
 * Xác định cấp độ từ vựng (1: Cơ bản, 2: Trung bình, 3: Nâng cao)
 * giúp phân tầng độ khó Dễ / Vừa / Khó hợp lý hơn.
 */
function getWordLevel(item) {
    if (item && item.level) return item.level;
    const clean = String((item && item.word) || "").replace(/[^a-zA-Z0-9]/g, "");
    if (item && item.numberVal !== undefined) {
        return item.numberVal <= 20 ? 1 : item.numberVal <= 100 ? 2 : 3;
    }
    if (clean.length <= 5) return 1;
    if (clean.length <= 8) return 2;
    return 3;
}
