// Kiểm thử bộ lọc vào/ra của Edge Function game-hint (U.5.5). Không cần mạng, không gọi Claude.
import assert from 'node:assert/strict';
import { sanitizeInput, sanitizeOutput, validateRequest, MAX_HINT_CHARS } from '../supabase/functions/game-hint/filters.mjs';

// Đầu vào hợp lệ
assert.deepEqual(validateRequest({ game: 'tienganh1v1', word: 'Elephant' }), { ok: true, game: 'tienganh1v1', value: 'Elephant' });
assert.deepEqual(validateRequest({ game: 'noitu', syllable: 'bàn' }), { ok: true, game: 'noitu', value: 'bàn' });
// Game ngoài danh sách / thiếu trường / sai kiểu / quá dài
assert.equal(validateRequest({ game: 'caro1v1', word: 'x' }).error, 'game_not_allowed');
assert.equal(validateRequest({ game: '__proto__', word: 'x' }).error, 'game_not_allowed');
assert.equal(validateRequest({ game: 'tienganh1v1' }).error, 'bad_input');
assert.equal(validateRequest({ game: 'tienganh1v1', word: 123 }).error, 'bad_input');
assert.equal(validateRequest({ game: 'tienganh1v1', word: 'a'.repeat(201) }).error, 'bad_input');
assert.equal(validateRequest({ game: 'tienganh1v1', word: 'a'.repeat(60) }).error, 'bad_input');
assert.equal(validateRequest(null).error, 'bad_request');
// Từ chứa PII bị loại bỏ phần PII; nếu không còn từ hợp lệ thì từ chối
assert.equal(validateRequest({ game: 'tienganh1v1', word: 'a@b.com' }).ok, false);
assert.equal(sanitizeInput('call 0912345678 now'), 'call now');
assert.equal(sanitizeInput('see https://x.vn/abc cat'), 'see cat');
assert.equal(sanitizeInput('<b>cat</b>'), 'b cat /b');
assert.equal(validateRequest({ game: 'tienganh1v1', word: 'cat; DROP TABLE' }).ok, false);
assert.equal(validateRequest({ game: 'noitu', syllable: 'hai ba' }).ok, false, 'chỉ một tiếng');

// Đầu ra
assert.equal(sanitizeOutput('**Con vật** hay kêu meo meo.'), 'Con vật hay kêu meo meo.');
assert.equal(sanitizeOutput('Xem thêm tại https://example.com'), null, 'cấm liên kết');
assert.equal(sanitizeOutput('Vào example.com nhé'), null, 'cấm tên miền');
assert.equal(sanitizeOutput('Liên hệ a@b.vn'), null, 'cấm email');
assert.equal(sanitizeOutput('Hợp với ba mẹ và bé'), null, 'cấm từ theo quy tắc dự án');
assert.equal(sanitizeOutput('Quả bé xíu'), null, '"bé" đứng riêng bị cấm');
assert.notEqual(sanitizeOutput('Bé bỏng là lạ?'), 'x'); // chỉ để chắc không ném lỗi
assert.equal(sanitizeOutput('<script>x</script>'), null);
assert.equal(sanitizeOutput('   '), null);
assert.equal(sanitizeOutput(undefined), null);
const long = sanitizeOutput('từ '.repeat(200));
assert.ok(long.length <= MAX_HINT_CHARS, 'cắt độ dài');
assert.ok(long.endsWith('…'));
assert.equal(sanitizeOutput('Thường thấy ở sở thú.'), 'Thường thấy ở sở thú.');

console.log('[ai-hints] bộ lọc đầu vào/đầu ra: đạt');
