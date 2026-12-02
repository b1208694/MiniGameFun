/**
 * test_logic.js – Kiểm thử nhanh luật nối từ + bot bằng Node (không cần trình duyệt).
 * Chạy: node tools/test_logic.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const sandbox = {
    console, setTimeout, clearTimeout, Math, Set, Map, Promise,
    fetch: async (url) => {
        const file = path.join(root, url);
        if (!fs.existsSync(file)) return { ok: false, status: 404, text: async () => '' };
        return { ok: true, text: async () => fs.readFileSync(file, 'utf8') };
    }
};
vm.createContext(sandbox);
// const/class khai báo ở top-level không thành thuộc tính global → gộp thành 1 script và xuất ra sandbox
const code = ['js/config.js', 'js/dict-fallback.js', 'js/dictionary.js', 'js/ai-bot.js'].map(read).join('\n') +
    '\n;this.Dict = Dict; this.BotAI = BotAI; this.NOITU_CONFIG = NOITU_CONFIG; this.DICT_START_WORDS = DICT_START_WORDS;';
vm.runInContext(code, sandbox);
const { Dict, BotAI } = sandbox;

let fail = 0;
function check(name, cond, extra) {
    console.log((cond ? '  ✔ ' : '  ✘ ') + name + (extra ? '  → ' + extra : ''));
    if (!cond) fail++;
}

(async () => {
    const t0 = Date.now();
    await Dict.loadAll();
    console.log(`Nạp từ điển: ${Dict.set.size} từ trong ${Date.now() - t0} ms, fallback=${Dict.usingFallback}`);
    check('từ điển nạp đủ (>50.000 từ)', Dict.set.size > 50000);
    check('không dùng fallback', !Dict.usingFallback);

    console.log('Chuẩn hóa & tra cứu:');
    const used = new Set();
    let r = Dict.resolve('học sinh', 'học', 'easy', used);
    check('"học sinh" nối sau "học"', r.ok && r.word === 'học sinh', JSON.stringify(r));
    r = Dict.resolve('hoc sinh', 'học', 'easy', used);
    check('gõ không dấu "hoc sinh" → "học sinh"', r.ok && r.word === 'học sinh', JSON.stringify(r));
    r = Dict.resolve('sinh', 'học', 'easy', used);
    check('gõ 1 tiếng "sinh" tự ghép sau "học"', r.ok && r.word === 'học sinh', JSON.stringify(r));
    r = Dict.resolve('sinh nhật', 'học', 'easy', used);
    check('"sinh nhật" không nối được sau "học"', !r.ok && r.reason === 'nochain', r.reason);
    r = Dict.resolve('xyz abc', 'học', 'easy', used);
    check('từ vô nghĩa bị từ chối', !r.ok && r.reason === 'notfound', r.reason);
    r = Dict.resolve('học', 'học', 'easy', used);
    check('chỉ nhập lại tiếng cần nối → không đủ từ', !r.ok, r.reason);
    used.add('học sinh');
    r = Dict.resolve('học sinh', 'học', 'easy', used);
    check('từ đã dùng bị từ chối', !r.ok && r.reason === 'used', r.reason);

    console.log('Luật dấu thanh:');
    const e = Dict.continuations('sinh', 'easy', null).length;
    const h = Dict.continuations('sinh', 'hard', null).length;
    check('luật dễ có nhiều đường nối hơn luật khó', e > h && h > 0, `dễ=${e}, khó=${h}`);
    check('khớp dễ: "sính" nối "sinh"', Dict.matches('sinh', 'sính', 'easy'));
    check('khớp khó: "sính" KHÔNG nối "sinh"', !Dict.matches('sinh', 'sính', 'hard'));
    check('luôn phân biệt â/ă: "an" ≠ "ân"', !Dict.matches('an', 'ân', 'easy'));

    console.log('Unicode NFD → NFC:');
    const nfd = 'hoc sinh'.normalize('NFD').replace('o', 'ọ'); // cố tình gõ "ọ" dạng tổ hợp
    r = Dict.resolve(nfd, 'học', 'easy', new Set());
    check('chuỗi NFD vẫn nhận dạng đúng', r.ok && r.word === 'học sinh', JSON.stringify(r));

    console.log('Từ khởi đầu & bot:');
    const startOk = sandbox.DICT_START_WORDS.slice(0, 300).every((w) => Dict.continuations(Dict.lastSyl(w), 'easy', null).length > 0);
    check('300 từ khởi đầu đầu tiên đều còn đường nối', startOk);
    check('pickStart trả về từ có ≥ 8 đường nối', Dict.continuations(Dict.lastSyl(Dict.pickStart('easy', new Set())), 'easy', null).length >= 8);

    for (const diff of ['easy', 'medium', 'hard']) {
        const usedBot = new Set();
        let word = Dict.pickStart('easy', usedBot);
        usedBot.add(word);
        let ok = 0, dead = 0;
        const t = Date.now();
        for (let i = 0; i < 60; i++) {
            const w = BotAI.chooseWord(Dict.lastSyl(word), 'easy', usedBot, diff);
            if (!w) break;
            if (!Dict.matches(Dict.lastSyl(word), Dict.firstSyl(w), 'easy') || usedBot.has(w)) { dead = -999; break; }
            usedBot.add(w);
            word = w; ok++;
        }
        // Bot hard tự tạo thế bí cho chính mình khi đánh một mình nên chuỗi ngắn hơn là bình thường
        const need = diff === 'hard' ? 8 : 40;
        check(`bot ${diff} tự đánh chuỗi ${ok} từ hợp lệ, không trùng (cần ≥ ${need})`, ok >= need && dead >= 0, `${Date.now() - t} ms`);
    }

    const usedD = new Set(['ăn uống']);
    const w = BotAI.chooseWord('uống', 'easy', usedD, 'hard');
    check('bot "hard" không chọn từ bí đường', w && !Dict.isDeadEnd(w, 'easy', usedD), w);

    console.log(fail ? `\n❌ ${fail} kiểm thử lỗi` : '\n✅ Tất cả kiểm thử đạt');
    process.exit(fail ? 1 : 0);
})();
