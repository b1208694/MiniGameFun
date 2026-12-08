/**
 * dict-worker.js – xử lý nặng của từ điển Nối Từ ngoài luồng giao diện (U.2.7).
 * Nhận { id, text } (nội dung một shard words_<chữ>.txt) → trả { id, list, tones, keys } hoặc { id, bad:true }.
 *   list : từ đã chuẩn hóa NFC, chỉ giữ dòng hợp lệ;  tones: tiếng đầu bỏ dấu thanh;  keys: từ bỏ hết dấu.
 * Luồng chính chỉ còn việc nhét vào Map (rất nhẹ) thay vì normalize/regex/NFD cho ~56.000 từ.
 */
function stripTone(s) { return s.normalize('NFD').replace(/[̣̀́̃̉]/g, '').normalize('NFC'); }
function stripAll(s) { return s.replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
self.onmessage = (e) => {
    const { id, text } = e.data || {};
    try {
        const lines = String(text).normalize('NFC').split('\n').map((s) => s.trim()).filter(Boolean);
        const list = lines.filter((s) => /^[\p{L} ]+$/u.test(s));
        if (list.length < 5 || list.length < lines.length * 0.95) { self.postMessage({ id, bad: true }); return; }
        const tones = new Array(list.length), keys = new Array(list.length);
        for (let i = 0; i < list.length; i++) {
            const w = list[i];
            const sp = w.indexOf(' ');
            tones[i] = stripTone(sp < 0 ? w : w.slice(0, sp));
            keys[i] = stripAll(w);
        }
        self.postMessage({ id, list, tones, keys });
    } catch (err) { self.postMessage({ id, error: String(err) }); }
};
