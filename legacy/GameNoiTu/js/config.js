/**
 * config.js – Cấu hình chung cho game Nối Từ Vui.
 *
 * DICT_BASE_URLS: danh sách nơi nạp các file từ điển words_<chữ>.txt, thử lần lượt từ trên xuống.
 *  - '' (chuỗi rỗng)  → đường dẫn tương đối 'data/' (chạy local, GitHub Pages, Vercel...).
 *  - Link jsDelivr    → dùng khi chạy trong Blogger / Cổng Game (iframe srcdoc không có đường dẫn tương đối).
 *
 * Cách dùng cho Blogger: đẩy NỘI DUNG thư mục data/ lên một repo GitHub công khai (file nằm ở gốc repo),
 * tạo tag v1.0, rồi ghi link gốc vào file GameNoiTu/cdn_url.txt, ví dụ:
 *   https://cdn.jsdelivr.net/gh/<tài-khoản>/noitu-data@v1.0/
 * Các script build sẽ tự chèn link đó vào ĐẦU mảng bên dưới (không cần sửa tay file này).
 */
const NOITU_CONFIG = {
    DICT_BASE_URLS: [
        'data/'
    ],
    FETCH_TIMEOUT_MS: 9000,

    LIVES: 3,
    BASE_TIME: 20,      // giây cho mỗi lượt lúc đầu
    MIN_TIME: 8,        // thời gian tối thiểu mỗi lượt
    SHRINK_EVERY: 4,    // cứ sau N từ nối thành công thì rút 1 giây
    HINTS_PER_MATCH: 2,
    HINT_PENALTY: 5,

    PEER_PREFIX: 'noitu-vui-',
    GAME_ID: 'noitu',
    PORTAL_FALLBACK_URL: 'https://minigamehubvn.blogspot.com/?game=noitu&room='
};
