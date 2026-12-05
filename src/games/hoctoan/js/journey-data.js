/**
 * journey-data.js - 5 đảo Hành trình, mỗi đảo 11 màn thường + 1 màn Boss.
 * Mỗi màn: { title:{vi,en}, kinds:[{k,p,w}], n: số câu, t: số giây để có sao thứ 3,
 *            input: 'choice' | 'keypad', type: 'quiz' | 'gomso' | 'boss' }
 * Màn Gom số: { type:'gomso', ops:[...], targets: số lần gom, t, tileMax }
 */
(function (global) {
  "use strict";

  const L = (vi, en, kinds, n, t, extra) => Object.assign({ title: { vi, en }, kinds, n, t, input: "choice", type: "quiz" }, extra || {});
  const K = (k, p, w) => ({ k, p: p || {}, w: w || 1 });

  const ISLANDS = [
    {
      id: 1, name: { vi: "Đảo Cộng Trừ", en: "Plus & Minus Isle" }, short: { vi: "Cộng Trừ", en: "Plus/Minus" },
      color: "#2FE0A0", tint: "#DFFBEF", diff: "easy",
      boss: { vi: "Thủy Quái Số", en: "Number Kraken" },
      levels: [
        L("Cộng trong 10", "Adding to 10", [K("arith", { ops: ["+"], max: 10, visual: true })], 10, 40),
        L("Trừ trong 10", "Subtracting in 10", [K("arith", { ops: ["-"], max: 10, visual: true })], 10, 40),
        L("Cộng trừ trong 20", "Plus/minus to 20", [K("arith", { ops: ["+", "-"], max: 20 })], 12, 50),
        L("Tìm số còn thiếu", "Missing number", [K("missing", { ops: ["+", "-"], max: 20 })], 12, 60),
        L("So sánh", "Compare", [K("compare", { ops: ["+", "-"], max: 20 })], 12, 50),
        { title: { vi: "Gom số", en: "Number Merge" }, type: "gomso", ops: ["+"], targets: 8, t: 90, tileMax: 9 },
        L("Cộng trừ trong 50", "Plus/minus to 50", [K("arith", { ops: ["+", "-"], max: 50 })], 12, 70, { input: "keypad" }),
        L("Điền dấu", "Pick the sign", [K("sign", { ops: ["+", "-"], max: 20 })], 12, 50),
        L("Đúng hay sai", "True or false", [K("truefalse", { ops: ["+", "-"], max: 100 })], 15, 45),
        L("Toán đố", "Word problems", [K("word", { ops: ["+", "-"], max: 20 })], 8, 90),
        L("Cân thăng bằng", "Balance", [K("balance", { forms: ["sum", "two"], max: 30 })], 12, 75),
        L("Boss", "Boss", [K("arith", { ops: ["+", "-"], max: 100 }, 3), K("missing", { ops: ["+", "-"], max: 50 }), K("compare", { ops: ["+", "-"], max: 50 }), K("sign", { ops: ["+", "-"], max: 50 }), K("truefalse", { ops: ["+", "-"], max: 100 })], 20, 110, { type: "boss" })
      ]
    },
    {
      id: 2, name: { vi: "Đảo Nhân Chia", en: "Times & Divide Isle" }, short: { vi: "Nhân Chia", en: "Times/Divide" },
      color: "#7C5CFF", tint: "#EEE9FF", diff: "medium",
      boss: { vi: "Rồng Bảng Cửu Chương", en: "Times-Table Dragon" },
      levels: [
        L("Bảng nhân 2–5", "Times tables 2–5", [K("arith", { ops: ["*"], lo: 2, hi: 5 })], 12, 45),
        L("Bảng chia 2–5", "Division 2–5", [K("arith", { ops: ["/"], lo: 2, hi: 5 })], 12, 50),
        L("Bảng nhân 6–9", "Times tables 6–9", [K("arith", { ops: ["*"], lo: 6, hi: 9 })], 12, 50),
        L("Bảng chia 6–9", "Division 6–9", [K("arith", { ops: ["/"], lo: 6, hi: 9 })], 12, 55),
        L("So sánh", "Compare", [K("compare", { ops: ["*", "/"], lo: 2, hi: 9 })], 12, 55),
        { title: { vi: "Gom số", en: "Number Merge" }, type: "gomso", ops: ["+", "*"], targets: 8, t: 100, tileMax: 9 },
        L("Tìm thừa số", "Missing factor", [K("missing", { ops: ["*"], lo: 2, hi: 9 })], 12, 60, { input: "keypad" }),
        L("Điền dấu", "Pick the sign", [K("sign", { ops: ["+", "-", "*", "/"], max: 30, lo: 2, hi: 9 })], 12, 55),
        L("Đúng hay sai", "True or false", [K("truefalse", { ops: ["*", "/"], lo: 2, hi: 9 })], 15, 45),
        L("Toán đố", "Word problems", [K("word", { ops: ["*", "/"], max: 50 })], 8, 100),
        L("Cân thăng bằng", "Balance", [K("balance", { forms: ["mul"] })], 12, 80),
        L("Boss", "Boss", [K("arith", { ops: ["*", "/"], lo: 2, hi: 9 }, 3), K("missing", { ops: ["*"], lo: 2, hi: 9 }), K("compare", { ops: ["*"], lo: 2, hi: 9 }), K("sign", { ops: ["+", "-", "*", "/"], max: 30, lo: 2, hi: 9 }), K("truefalse", { ops: ["*", "/"], lo: 2, hi: 9 })], 20, 120, { type: "boss" })
      ]
    },
    {
      id: 3, name: { vi: "Đảo Phân Số", en: "Fraction Isle" }, short: { vi: "Phân số", en: "Fractions" },
      color: "#FF5C9D", tint: "#FFE6F0", diff: "medium",
      boss: { vi: "Phù Thủy Phân Số", en: "Fraction Wizard" },
      levels: [
        L("Một nửa, một phần tư", "Halves and quarters", [K("fracOf", { dens: [2, 4] })], 10, 60),
        L("Phần ba, phần năm", "Thirds and fifths", [K("fracOf", { dens: [3, 5, 10] })], 10, 60),
        L("So sánh cùng mẫu", "Compare, same bottom", [K("fracCompare", { same: true })], 12, 50),
        L("Cộng cùng mẫu", "Add, same bottom", [K("fracAdd", { ops: ["+"] })], 12, 60),
        L("Cộng trừ cùng mẫu", "Add & subtract", [K("fracAdd", { ops: ["+", "-"] })], 12, 60),
        L("Phân số bằng nhau", "Equal fractions", [K("fracEq")], 12, 70, { input: "keypad" }),
        L("So sánh khác mẫu", "Compare, different bottoms", [K("fracCompare")], 12, 75),
        L("Phân số của một số", "Fraction of a number", [K("fracOf", { dens: [2, 3, 4, 5, 6, 8, 10] })], 12, 70, { input: "keypad" }),
        L("Đúng hay sai", "True or false", [K("truefalse", { from: "fracOf", dens: [2, 3, 4, 5, 10] })], 15, 50),
        L("Tổng hợp", "Mixed", [K("fracEq"), K("fracOf", { dens: [2, 3, 4, 5] }), K("fracAdd", { ops: ["+", "-"] })], 12, 75),
        L("So sánh nhanh", "Quick compare", [K("fracCompare")], 15, 70),
        L("Boss", "Boss", [K("fracOf", { dens: [2, 3, 4, 5, 10] }, 2), K("fracAdd", { ops: ["+", "-"] }), K("fracCompare"), K("fracEq"), K("truefalse", { from: "fracOf", dens: [2, 4, 5] })], 20, 140, { type: "boss" })
      ]
    },
    {
      id: 4, name: { vi: "Đảo Thập Phân", en: "Decimal Isle" }, short: { vi: "Thập phân", en: "Decimals" },
      color: "#34C3FF", tint: "#DDF3FF", diff: "hard",
      boss: { vi: "Robot Thập Phân", en: "Decimal Robot" },
      levels: [
        L("Cộng thập phân", "Adding decimals", [K("decimal", { ops: ["+"] })], 10, 60),
        L("Trừ thập phân", "Subtracting decimals", [K("decimal", { ops: ["-"] })], 10, 60),
        L("So sánh thập phân", "Compare decimals", [K("decCompare")], 12, 50),
        L("10% và 50%", "10% and 50%", [K("percent", { pcts: [10, 50] })], 12, 60),
        L("25%, 75%, 20%", "25%, 75%, 20%", [K("percent", { pcts: [20, 25, 75] })], 12, 70),
        L("Nhân chia 10, 100", "× and ÷ by 10, 100", [K("decShift")], 12, 55),
        L("Đúng hay sai", "True or false", [K("truefalse", { from: "percent", pcts: [10, 25, 50] })], 15, 50),
        L("Phần trăm nhẩm", "Mental percent", [K("percent", { pcts: [5, 10, 20, 25, 50, 75] })], 12, 70, { input: "keypad" }),
        L("Cộng trừ hỗn hợp", "Mixed plus/minus", [K("decimal", { ops: ["+", "-"] })], 12, 70),
        L("Tổng hợp", "Mixed", [K("percent", { pcts: [10, 25, 50] }), K("decimal", { ops: ["+", "-"] }), K("decShift")], 12, 75),
        L("So sánh và dời dấu", "Compare & shift", [K("decCompare"), K("decShift")], 15, 70),
        L("Boss", "Boss", [K("decimal", { ops: ["+", "-"] }, 2), K("decCompare"), K("decShift"), K("percent", { pcts: [10, 20, 25, 50] }, 2)], 20, 140, { type: "boss" })
      ]
    },
    {
      id: 5, name: { vi: "Đảo Tính Nhẩm", en: "Mental Math Isle" }, short: { vi: "Tính nhẩm", en: "Mental" },
      color: "#FF8A3D", tint: "#FFEBDD", diff: "hard",
      boss: { vi: "Đại Vương Tính Nhẩm", en: "Mental Math King" },
      levels: [
        L("Nhân với 11", "Times 11", [K("mental", { forms: ["x11"] })], 10, 60, { input: "keypad" }),
        L("Nhân với 5", "Times 5", [K("mental", { forms: ["x5"] })], 12, 55, { input: "keypad" }),
        L("Bình phương 11–20", "Squares 11–20", [K("mental", { forms: ["sq"] })], 12, 70),
        L("Thứ tự phép tính", "Order of operations", [K("mental", { forms: ["order"] })], 12, 70),
        L("Cộng trừ hai chữ số", "Two-digit plus/minus", [K("mental", { forms: ["addsub"] })], 12, 60, { input: "keypad" }),
        { title: { vi: "Gom số", en: "Number Merge" }, type: "gomso", ops: ["+", "-", "*"], targets: 10, t: 110, tileMax: 12 },
        L("Nhân số lớn", "Bigger products", [K("mental", { forms: ["big"] })], 12, 80, { input: "keypad" }),
        L("Đúng hay sai", "True or false", [K("truefalse", { from: "mental", forms: ["order", "x11", "x5"] })], 15, 50),
        L("Nhân với 25", "Times 25", [K("mental", { forms: ["x25"] })], 12, 60),
        L("Gấp đôi, chia đôi", "Double & halve", [K("mental", { forms: ["half"] })], 12, 55, { input: "keypad" }),
        L("Tổng hợp", "Mixed", [K("mental", { forms: ["x11", "x5", "sq", "order", "big", "x25", "half"] })], 15, 80),
        L("Boss", "Boss", [K("mental", { forms: ["x11", "x5", "sq", "order", "big", "x25", "half", "addsub"] }, 4), K("truefalse", { from: "mental", forms: ["order", "x5"] })], 20, 150, { type: "boss" })
      ]
    }
  ];

  /** Các nhóm câu dùng cho chế độ khác (Chạy 60 giây, Đấu Bot, 2 người, Thử thách ngày) */
  const POOLS = {
    blitz: [
      [K("arith", { ops: ["+", "-"], max: 20 })],
      [K("arith", { ops: ["+", "-"], max: 100 }), K("arith", { ops: ["*"], lo: 2, hi: 5 })],
      [K("arith", { ops: ["*", "/"], lo: 2, hi: 9 }), K("missing", { ops: ["+", "-"], max: 50 }), K("compare", { ops: ["*"], lo: 2, hi: 9 })],
      [K("mental", { forms: ["x11", "x5", "order", "half"] }), K("arith", { ops: ["*", "/"], lo: 6, hi: 9 }), K("percent", { pcts: [10, 50] })]
    ],
    bot: {
      easy: [K("arith", { ops: ["+", "-"], max: 20 })],
      medium: [K("arith", { ops: ["*", "/"], lo: 2, hi: 9 })],
      hard: [K("arith", { ops: ["+", "-"], max: 100 }), K("arith", { ops: ["*", "/"], lo: 2, hi: 9 }), K("missing", { ops: ["+", "*"], max: 50, lo: 2, hi: 9 })],
      expert: [K("mental", { forms: ["x11", "x5", "order", "half", "addsub", "big"] })]
    }
  };

  global.JOURNEY = { ISLANDS, POOLS, K };
})(window);
