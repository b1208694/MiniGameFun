// Bộ lọc đầu vào/đầu ra của Edge Function game-hint (U.5.5). JavaScript thuần (không phụ thuộc Deno)
// để chạy được cả trong Deno lẫn kiểm thử Node (tests/ai-hints-filters.test.mjs).

/** Game được phép + cách đọc đầu vào. Thêm game mới = thêm một mục (và cập nhật prompt trong index.ts). */
export const ALLOWED_GAMES = {
  // Tiếng Anh: gợi ý nhớ một từ tiếng Anh đang hiển thị trong ván
  tienganh1v1: { field: "word", pattern: /^[A-Za-z][A-Za-z '\-/.]{0,39}$/ },
  // Nối Từ: gợi ý các từ bắt đầu bằng một tiếng
  noitu: { field: "syllable", pattern: /^[\p{L}]{1,8}$/u },
};

export const MAX_INPUT_CHARS = 40;
export const MAX_HINT_CHARS = 160;
const TOKEN_CHARS = /[^\p{L}\p{N} '\-/.]/gu;

// Mẫu giống thông tin cá nhân: email, số điện thoại, đường dẫn, chuỗi số dài, @tên
const PII_PATTERNS = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
  /(?:https?:\/\/|www\.)\S+/gi,
  /(?:\+?\d[\s.-]?){8,}/g,
  /\b\d{5,}\b/g,
  /@\w{2,}/g,
];

/** Cắt ký tự lạ, che thông tin giống PII, giới hạn độ dài. Trả chuỗi đã làm sạch (có thể rỗng). */
export function sanitizeInput(raw) {
  let s = String(raw ?? "").normalize("NFC");
  for (const re of PII_PATTERNS) s = s.replace(re, " ");
  s = s.replace(TOKEN_CHARS, " ").replace(/\s+/g, " ").trim();
  return s.slice(0, MAX_INPUT_CHARS).trim();
}

/** Kiểm tra yêu cầu thô → { ok:true, game, value } hoặc { ok:false, error }. */
export function validateRequest(body) {
  if (!body || typeof body !== "object") return { ok: false, error: "bad_request" };
  const game = String(body.game ?? "");
  const spec = Object.prototype.hasOwnProperty.call(ALLOWED_GAMES, game) ? ALLOWED_GAMES[game] : null;
  if (!spec) return { ok: false, error: "game_not_allowed" };
  const raw = body[spec.field];
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_INPUT_CHARS) return { ok: false, error: "bad_input" };
  if (/;|\b(?:drop|insert|delete|script|ignore)\b/i.test(raw)) return { ok: false, error: "bad_input" };
  const value = sanitizeInput(raw);
  if (!value || !spec.pattern.test(value)) return { ok: false, error: "bad_input" };
  return { ok: true, game, value };
}

// Từ không được xuất hiện trong gợi ý (quy tắc dự án: không nhắm riêng trẻ em + từ thô tục phổ biến)
const BANNED_OUTPUT = [
  "bé", "ba mẹ", "phụ huynh", "trẻ em", "đm", "vcl", "địt", "lồn", "cặc", "đéo", "fuck", "shit", "bitch", "porn",
];
const banRe = new RegExp(`(?<![\\p{L}])(?:${BANNED_OUTPUT.join("|")})(?![\\p{L}])`, "iu");

/** Làm sạch đầu ra của mô hình: bỏ định dạng, cấm liên kết, cắt độ dài. Trả null nếu phải loại bỏ. */
export function sanitizeOutput(text) {
  let s = String(text ?? "").normalize("NFC");
  if (/[<>]/.test(s)) return null;
  s = s.replace(/[*_`#>~]+/g, "").replace(/\s+/g, " ").trim();
  if (!s) return null;
  if (/(?:https?:|www\.|\w\.(?:com|net|org|vn|io|app|me|co)\b|@\w)/i.test(s)) return null; // không có liên kết/địa chỉ
  if (/<[^>]*>/.test(s)) return null;
  if (banRe.test(s)) return null;
  if (s.length > MAX_HINT_CHARS) {
    s = s.slice(0, MAX_HINT_CHARS - 1);
    const sp = s.lastIndexOf(" ");
    if (sp > MAX_HINT_CHARS * 0.6) s = s.slice(0, sp);
    s = s.replace(/[,;:\-–\s]+$/, "") + "…";
  }
  return s;
}
