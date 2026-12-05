/**
 * question-bank.js - Các dạng câu hỏi của Toán Nhanh Trí.
 *
 * Mọi câu hỏi trả về cùng một dạng:
 *   { kind, display, answer (chuỗi), choices (mảng chuỗi), keypad (true nếu đáp án là số nguyên),
 *     say: {vi, en}, sayAnswer: {vi, en}, explain: {vi, en}, canVisual?, visualIcon?, a?, b?, op? }
 * Dùng window.mathEngine cho các phép tính cơ bản (giữ nguyên bộ sinh câu cũ).
 */
(function (global) {
  "use strict";

  const SYM = { "+": "+", "-": "−", "*": "×", "/": "÷" };
  const WORD = {
    vi: { "+": "cộng", "-": "trừ", "*": "nhân", "/": "chia" },
    en: { "+": "plus", "-": "minus", "*": "times", "/": "divided by" }
  };
  const CMP = { vi: { "<": "nhỏ hơn", ">": "lớn hơn", "=": "bằng" }, en: { "<": "is less than", ">": "is greater than", "=": "equals" } };

  const rnd = () => Math.random();
  const int = (lo, hi) => Math.floor(rnd() * (hi - lo + 1)) + lo;
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));

  /** Định dạng số thập phân theo ngôn ngữ: 1,5 (vi) / 1.5 (en). value tính bằng phần mười hoặc phần trăm. */
  function dec(value, places, lang) {
    const s = value.toFixed(places).replace(/\.?0+$/, (m) => (m.startsWith(".") ? "" : m));
    return lang === "en" ? s : s.replace(".", ",");
  }

  /** 4 lựa chọn số khác nhau, không âm, chứa đáp án đúng. extra: các phương án nhiễu ưu tiên (lỗi hay gặp). */
  function numChoices(correct, extra) {
    const set = new Set([correct]);
    (extra || []).forEach((v) => { if (Number.isInteger(v) && v >= 0 && set.size < 4) set.add(v); });
    const step = Math.max(1, Math.round(Math.abs(correct) / 20));
    const offsets = shuffle([1, -1, 2, -2, 10, -10, 3, -3]).map((o) => o * (Math.abs(o) >= 10 ? 1 : step));
    for (const o of offsets) { if (set.size >= 4) break; const c = correct + o; if (c >= 0) set.add(c); }
    let k = 4;
    while (set.size < 4) set.add(correct + k++);
    return shuffle(Array.from(set)).map(String);
  }

  function base(kind, display, answer, extra) {
    return Object.assign({
      kind, display, answer: String(answer), choices: [], keypad: false,
      say: { vi: display, en: display }, sayAnswer: { vi: "", en: "" }, explain: { vi: "", en: "" }
    }, extra || {});
  }

  /** Câu số nguyên: tự gắn lựa chọn + cho phép bàn phím. */
  function numeric(kind, display, answer, extra, distractors) {
    const q = base(kind, display, answer, extra);
    q.keypad = true;
    q.choices = numChoices(answer, distractors);
    return q;
  }

  function explainArith(a, b, op, r) {
    if (op === "+") return { vi: `Bắt đầu từ ${a}, đếm thêm ${b}: ${a} + ${b} = ${r}.`, en: `Start at ${a}, count up ${b}: ${a} + ${b} = ${r}.` };
    if (op === "-") return { vi: `Có ${a}, bớt đi ${b}: ${a} − ${b} = ${r}.`, en: `Start at ${a}, take away ${b}: ${a} − ${b} = ${r}.` };
    if (op === "*") {
      if (b > 5 && b < 10) {
        const p1 = a * 5, p2 = a * (b - 5);
        return { vi: `Mẹo: ${a} × ${b} = ${a} × 5 + ${a} × ${b - 5} = ${p1} + ${p2}.`, en: `Tip: ${a} × ${b} = ${a} × 5 + ${a} × ${b - 5} = ${p1} + ${p2}.` };
      }
      return { vi: `${a} nhóm, mỗi nhóm ${b}: ${a} × ${b} = ${r}.`, en: `${a} groups of ${b}: ${a} × ${b} = ${r}.` };
    }
    return { vi: `${a} ÷ ${b} = ${r} vì ${r} × ${b} = ${a}.`, en: `${a} ÷ ${b} = ${r} because ${r} × ${b} = ${a}.` };
  }

  function sayArith(a, b, op, r) {
    return {
      say: { vi: `${a} ${WORD.vi[op]} ${b}, bằng mấy?`, en: `What is ${a} ${WORD.en[op]} ${b}?` },
      sayAnswer: { vi: `${a} ${WORD.vi[op]} ${b}, bằng ${r}.`, en: `${a} ${WORD.en[op]} ${b} equals ${r}.` }
    };
  }

  /* ---------------- Sinh hai số theo phép tính ---------------- */
  function pair(p) {
    const ops = p.ops || ["+"];
    const op = pick(ops);
    const max = p.max || 10;
    const min = p.min || 0;
    let a, b, r;
    if (op === "+") { a = int(min, max); b = int(min, Math.max(min, max - a)); if (max > 20 && rnd() < 0.5) b = int(min, max); r = a + b; }
    else if (op === "-") { a = int(min, max); b = int(min, a); r = a - b; }
    else if (op === "*") { const lo = p.lo || 2, hi = p.hi || 9; a = int(lo, hi); b = int(p.bLo || 1, p.bHi || 10); if (rnd() < 0.5) [a, b] = [b, a]; r = a * b; }
    else { const lo = p.lo || 2, hi = p.hi || 9; b = int(lo, hi); r = int(p.bLo || 1, p.bHi || 10); a = b * r; }
    return { a, b, op, r };
  }

  /* ---------------- Các dạng câu ---------------- */
  const G = {};

  /** Phép tính thường a ○ b = ? */
  G.arith = function (p) {
    const { a, b, op, r } = pair(p);
    const canVisual = Boolean(p.visual) && (op === "+" || op === "-") && a <= 10 && b <= 10;
    const distract = op === "*" ? [a * (b + 1), a * Math.max(1, b - 1), a + b] : op === "/" ? [r + 1, Math.max(0, r - 1), a - b] : [];
    return numeric("arith", `${a} ${SYM[op]} ${b} = ?`, r, Object.assign({ a, b, op, canVisual, visualIcon: pick(["🍎", "🍓", "⭐", "🎈", "🍪", "🦋"]), explain: explainArith(a, b, op, r) }, sayArith(a, b, op, r)), distract);
  };

  /** Tìm số còn thiếu a ○ ? = c */
  G.missing = function (p) {
    const { a, b, op, r } = pair(p);
    return numeric("missing", `${a} ${SYM[op]} ? = ${r}`, b, {
      a, b, op,
      say: { vi: `${a} ${WORD.vi[op]} mấy bằng ${r}?`, en: `${a} ${WORD.en[op]} what equals ${r}?` },
      sayAnswer: { vi: `${a} ${WORD.vi[op]} ${b} bằng ${r}.`, en: `${a} ${WORD.en[op]} ${b} equals ${r}.` },
      explain: { vi: `Nghĩ ngược lại: ${a} ${SYM[op]} ? = ${r}, nên số còn thiếu là ${b}.`, en: `Think backwards: ${a} ${SYM[op]} ? = ${r}, so the missing number is ${b}.` }
    });
  };

  /** So sánh a ○ b ☐ c, chọn < = > */
  G.compare = function (p) {
    const { a, b, op, r } = pair(p);
    const spread = Math.max(2, Math.round(r * 0.1));
    const right = Math.max(0, r + pick([-spread, -1, 0, 0, 1, spread]));
    const ans = r < right ? "<" : r > right ? ">" : "=";
    const q = base("compare", `${a} ${SYM[op]} ${b}  ☐  ${right}`, ans, {
      a, b, op,
      say: { vi: `${a} ${WORD.vi[op]} ${b} so với ${right} như thế nào?`, en: `Compare ${a} ${WORD.en[op]} ${b} with ${right}.` },
      sayAnswer: { vi: `${r} ${CMP.vi[ans]} ${right}.`, en: `${r} ${CMP.en[ans]} ${right}.` },
      explain: { vi: `Tính vế trái trước: ${a} ${SYM[op]} ${b} = ${r}. Rồi so sánh ${r} với ${right}.`, en: `Work out the left side first: ${a} ${SYM[op]} ${b} = ${r}. Then compare ${r} with ${right}.` }
    });
    q.choices = ["<", "=", ">"];
    return q;
  };

  /** Điền phép tính còn thiếu a ☐ b = c (chỉ một phép đúng) */
  G.sign = function (p) {
    const ops = p.ops || ["+", "-"];
    for (let t = 0; t < 20; t++) {
      const { a, b, op, r } = pair(Object.assign({}, p, { ops: ops }));
      const fits = ["+", "-", "*", "/"].filter((o) => {
        if (o === "+") return a + b === r;
        if (o === "-") return a - b === r;
        if (o === "*") return a * b === r;
        return b !== 0 && a / b === r;
      });
      if (fits.length !== 1) continue;
      const q = base("sign", `${a} ☐ ${b} = ${r}`, SYM[op], {
        a, b, op,
        say: { vi: `${a} mấy ${b} bằng ${r}?`, en: `Which sign makes ${a}, ${b}, equal ${r}?` },
        sayAnswer: { vi: `${a} ${WORD.vi[op]} ${b} bằng ${r}.`, en: `${a} ${WORD.en[op]} ${b} equals ${r}.` },
        explain: { vi: `Thử từng dấu: ${a} ${SYM[op]} ${b} = ${r}.`, en: `Try each sign: ${a} ${SYM[op]} ${b} = ${r}.` }
      });
      q.choices = (p.signChoices || (ops.length > 2 ? ["+", "-", "*", "/"] : ["+", "-"])).map((o) => SYM[o]);
      return q;
    }
    return G.arith(p);
  };

  /** Biến một câu có đáp án số thành câu Đúng/Sai */
  G.truefalse = function (p, lang) {
    const inner = G[p.from || "arith"](p, lang);
    const right = inner.answer;
    const isTrue = rnd() < 0.5;
    let shown = right;
    if (!isTrue) {
      const others = inner.choices.filter((c) => c !== right);
      shown = others.length ? pick(others) : String(Number(right) + 1);
    }
    const stem = inner.display.replace(/= \?$/, "").replace(/\?$/, "").trim();
    const display = inner.display.includes("= ?") ? `${stem} = ${shown}` : `${stem} = ${shown}`;
    const T = lang === "en" ? ["True", "False"] : ["Đúng", "Sai"];
    const q = base("truefalse", display, isTrue ? T[0] : T[1], {
      say: { vi: `${display.replace("×", "nhân").replace("÷", "chia").replace("−", "trừ")}, đúng hay sai?`, en: `${display}, true or false?` },
      sayAnswer: inner.sayAnswer,
      explain: { vi: `Đáp án đúng: ${stem} = ${right}.`, en: `Correct answer: ${stem} = ${right}.` }
    });
    q.choices = T.slice();
    q.tf = true;
    return q;
  };

  /** Cân thăng bằng: c = a + ?   hoặc   a + b = c + ?   hoặc   a × b = c + ? */
  G.balance = function (p) {
    const form = pick(p.forms || ["sum", "two"]);
    const max = p.max || 30;
    let display, ans, e;
    if (form === "sum") {
      const c = int(5, max), a = int(1, c - 1);
      ans = c - a; display = `${c} = ${a} + ?`;
      e = { vi: `Vế phải cần bằng ${c}: ${c} − ${a} = ${ans}.`, en: `The right side must make ${c}: ${c} − ${a} = ${ans}.` };
    } else if (form === "two") {
      const a = int(2, Math.floor(max / 2)), b = int(2, Math.floor(max / 2)), c = int(1, a + b - 1);
      ans = a + b - c; display = `${a} + ${b} = ${c} + ?`;
      e = { vi: `Vế trái bằng ${a + b}, nên ? = ${a + b} − ${c} = ${ans}.`, en: `Left side is ${a + b}, so ? = ${a + b} − ${c} = ${ans}.` };
    } else {
      const a = int(2, 9), b = int(2, 9), c = int(1, a * b - 1);
      ans = a * b - c; display = `${a} × ${b} = ${c} + ?`;
      e = { vi: `${a} × ${b} = ${a * b}, nên ? = ${a * b} − ${c} = ${ans}.`, en: `${a} × ${b} = ${a * b}, so ? = ${a * b} − ${c} = ${ans}.` };
    }
    return numeric("balance", display, ans, { explain: e, say: { vi: `${display.replace("×", "nhân")}. Số nào để hai bên bằng nhau?`, en: `${display}. Which number balances it?` } });
  };

  /** Toán đố (dùng bộ sinh cũ của mathEngine) */
  G.word = function (p, lang) {
    const eng = global.mathEngine;
    const q0 = eng.generateQuestion({ operations: p.ops || ["+", "-"], min: 1, max: p.max || 20, noNegative: true, exactDiv: true, questionType: "word", inputType: "choice", lang });
    return numeric("word", q0.display, q0.answer, {
      story: true, a: q0.a, b: q0.b, op: q0.op,
      say: { vi: q0.display, en: q0.display },
      sayAnswer: { vi: `Đáp án là ${q0.answer}.`, en: `The answer is ${q0.answer}.` },
      explain: explainArith(q0.a, q0.b, q0.op, q0.answer)
    });
  };

  /** Phân số của một số: 3/4 của 20 */
  G.fracOf = function (p, lang) {
    const d = pick(p.dens || [2, 4]);
    const n = int(1, d - 1);
    const k = int(2, p.kMax || 10);
    const whole = d * k, ans = n * k;
    const of = lang === "en" ? "of" : "của";
    return numeric("fracOf", `${n}/${d} ${of} ${whole} = ?`, ans, {
      say: { vi: `${n} phần ${d} của ${whole} là bao nhiêu?`, en: `What is ${n} over ${d} of ${whole}?` },
      sayAnswer: { vi: `${n} phần ${d} của ${whole} là ${ans}.`, en: `${n} over ${d} of ${whole} is ${ans}.` },
      explain: { vi: `Chia ${whole} thành ${d} phần, mỗi phần ${k}; lấy ${n} phần: ${n} × ${k} = ${ans}.`, en: `Split ${whole} into ${d} parts of ${k}; take ${n}: ${n} × ${k} = ${ans}.` }
    }, [k, whole - ans, ans + k]);
  };

  /** Cộng/trừ phân số cùng mẫu */
  G.fracAdd = function (p) {
    const d = pick(p.dens || [5, 6, 7, 8, 9, 10]);
    const op = pick(p.ops || ["+"]);
    let a = int(1, d - 1), b = int(1, d - 1);
    if (op === "+" && a + b > d) b = int(1, d - a);
    if (op === "-" && b > a) [a, b] = [b, a];
    if (op === "-" && a === b) a = Math.min(d, a + 1);
    const n = op === "+" ? a + b : a - b;
    const ans = `${n}/${d}`;
    const set = new Set([ans, `${n}/${d * 2}`, `${n + 1}/${d}`, `${Math.max(1, n - 1)}/${d}`, `${a * b}/${d}`]);
    set.delete(ans);
    const q = base("fracAdd", `${a}/${d} ${SYM[op]} ${b}/${d} = ?`, ans, {
      say: { vi: `${a} phần ${d} ${WORD.vi[op]} ${b} phần ${d} bằng mấy?`, en: `${a} over ${d} ${WORD.en[op]} ${b} over ${d}?` },
      sayAnswer: { vi: `Bằng ${n} phần ${d}.`, en: `It is ${n} over ${d}.` },
      explain: { vi: `Cùng mẫu ${d}: giữ mẫu, ${op === "+" ? "cộng" : "trừ"} tử số ${a} ${SYM[op]} ${b} = ${n}.`, en: `Same denominator ${d}: keep it and ${op === "+" ? "add" : "subtract"} the tops: ${a} ${SYM[op]} ${b} = ${n}.` }
    });
    q.choices = shuffle([ans].concat(Array.from(set).slice(0, 3)));
    return q;
  };

  /** So sánh hai phân số */
  G.fracCompare = function (p) {
    let n1, d1, n2, d2;
    if (p.same) { d1 = d2 = int(3, 12); n1 = int(1, d1 - 1); n2 = int(1, d2 - 1); }
    else if (rnd() < 0.25) { d1 = pick([2, 3, 4, 5]); n1 = int(1, d1 - 1); const m = int(2, 3); d2 = d1 * m; n2 = n1 * m; }
    else { d1 = int(2, 9); d2 = int(2, 9); n1 = int(1, d1 - 1); n2 = int(1, d2 - 1); }
    const l = n1 * d2, r = n2 * d1;
    const ans = l < r ? "<" : l > r ? ">" : "=";
    const q = base("fracCompare", `${n1}/${d1}  ☐  ${n2}/${d2}`, ans, {
      say: { vi: `So sánh ${n1} phần ${d1} và ${n2} phần ${d2}.`, en: `Compare ${n1} over ${d1} and ${n2} over ${d2}.` },
      sayAnswer: { vi: `${n1} phần ${d1} ${CMP.vi[ans]} ${n2} phần ${d2}.`, en: `${n1} over ${d1} ${CMP.en[ans]} ${n2} over ${d2}.` },
      explain: p.same || d1 === d2
        ? { vi: `Cùng mẫu thì so sánh tử số: ${n1} và ${n2}.`, en: `Same denominator: compare the tops ${n1} and ${n2}.` }
        : { vi: `Nhân chéo: ${n1} × ${d2} = ${l} và ${n2} × ${d1} = ${r}.`, en: `Cross-multiply: ${n1} × ${d2} = ${l} and ${n2} × ${d1} = ${r}.` }
    });
    q.choices = ["<", "=", ">"];
    return q;
  };

  /** Phân số bằng nhau: 2/3 = ?/12 */
  G.fracEq = function () {
    const d = int(2, 6), n = int(1, d - 1), m = int(2, 5);
    if (gcd(n, d) !== 1) return G.fracEq();
    return numeric("fracEq", `${n}/${d} = ?/${d * m}`, n * m, {
      say: { vi: `${n} phần ${d} bằng mấy phần ${d * m}?`, en: `${n} over ${d} equals what over ${d * m}?` },
      explain: { vi: `Mẫu nhân ${m} (${d} × ${m} = ${d * m}) thì tử cũng nhân ${m}: ${n} × ${m} = ${n * m}.`, en: `The bottom was multiplied by ${m}, so the top too: ${n} × ${m} = ${n * m}.` }
    }, [n + m, d * m - n]);
  };

  /** Phần trăm của một số */
  G.percent = function (p, lang) {
    const pc = pick(p.pcts || [10, 50]);
    const unit = { 10: 10, 20: 5, 25: 4, 50: 2, 75: 4, 5: 20 }[pc] || 10;
    const whole = unit * int(2, p.kMax || 30);
    const ans = (whole * pc) / 100;
    const of = lang === "en" ? "of" : "của";
    return numeric("percent", `${pc}% ${of} ${whole} = ?`, ans, {
      say: { vi: `${pc} phần trăm của ${whole} là bao nhiêu?`, en: `What is ${pc} percent of ${whole}?` },
      sayAnswer: { vi: `${pc} phần trăm của ${whole} là ${ans}.`, en: `${pc} percent of ${whole} is ${ans}.` },
      explain: pc === 10 ? { vi: `10% là chia cho 10: ${whole} ÷ 10 = ${ans}.`, en: `10% means divide by 10: ${whole} ÷ 10 = ${ans}.` }
        : pc === 50 ? { vi: `50% là một nửa: ${whole} ÷ 2 = ${ans}.`, en: `50% is half: ${whole} ÷ 2 = ${ans}.` }
        : pc === 25 ? { vi: `25% là một phần tư: ${whole} ÷ 4 = ${ans}.`, en: `25% is a quarter: ${whole} ÷ 4 = ${ans}.` }
        : { vi: `${whole} × ${pc} ÷ 100 = ${ans}.`, en: `${whole} × ${pc} ÷ 100 = ${ans}.` }
    }, [whole - ans, ans * 2, ans + unit]);
  };

  /** Cộng trừ số thập phân một chữ số sau dấu phẩy */
  G.decimal = function (p, lang) {
    const op = pick(p.ops || ["+"]);
    let a = int(1, 99), b = int(1, 99);
    if (op === "-" && b > a) [a, b] = [b, a];
    const r = op === "+" ? a + b : a - b;
    const f = (x) => dec(x / 10, 1, lang);
    const ans = f(r);
    const set = new Set([f(r + 1), f(Math.max(0, r - 1)), f(r + 10), f(Math.max(0, r - 10))]);
    set.delete(ans);
    const q = base("decimal", `${f(a)} ${SYM[op]} ${f(b)} = ?`, ans, {
      say: { vi: `${f(a)} ${WORD.vi[op]} ${f(b)} bằng mấy?`, en: `What is ${f(a)} ${WORD.en[op]} ${f(b)}?` },
      sayAnswer: { vi: `Bằng ${ans}.`, en: `It is ${ans}.` },
      explain: { vi: `Đặt thẳng dấu phẩy rồi tính như số tự nhiên: ${a} ${SYM[op]} ${b} = ${r}, kết quả ${ans}.`, en: `Line up the decimal points: ${a} ${SYM[op]} ${b} = ${r}, so ${ans}.` }
    });
    q.choices = shuffle([ans].concat(Array.from(set).slice(0, 3)));
    return q;
  };

  /** So sánh số thập phân: 0,5 ☐ 0,45 */
  G.decCompare = function (p, lang) {
    const a = int(1, 99) / 100, b = rnd() < 0.5 ? Math.round(a * 10) / 10 : int(1, 99) / 100;
    const fa = dec(a, 2, lang), fb = dec(b, rnd() < 0.5 ? 1 : 2, lang);
    const va = Number(fa.replace(",", ".")), vb = Number(fb.replace(",", "."));
    const ans = va < vb ? "<" : va > vb ? ">" : "=";
    const q = base("decCompare", `${fa}  ☐  ${fb}`, ans, {
      say: { vi: `So sánh ${fa} và ${fb}.`, en: `Compare ${fa} and ${fb}.` },
      explain: { vi: `Viết cùng số chữ số sau dấu phẩy rồi so sánh: ${dec(va, 2, lang)} và ${dec(vb, 2, lang)}.`, en: `Use the same number of decimal places: ${dec(va, 2, "en")} and ${dec(vb, 2, "en")}.` }
    });
    q.choices = ["<", "=", ">"];
    return q;
  };

  /** Nhân/chia số thập phân với 10, 100 */
  G.decShift = function (p, lang) {
    const x = int(1, 999) / 100;
    const m = pick([10, 100]);
    const mul = rnd() < 0.6;
    const r = mul ? x * m : x / m;
    const places = (v) => { const s = String(Math.round(v * 10000) / 10000); return s.includes(".") ? s.split(".")[1].length : 0; };
    const fx = dec(x, places(x), lang), ans = dec(Math.round(r * 10000) / 10000, places(r), lang);
    const wrong = [mul ? x * (m === 10 ? 100 : 10) : x / (m === 10 ? 100 : 10), mul ? x / m : x * m, mul ? x + m : Math.max(0.01, x - 0.1)]
      .map((v) => dec(Math.round(v * 10000) / 10000, places(Math.round(v * 10000) / 10000), lang)).filter((v) => v !== ans);
    const q = base("decShift", `${fx} ${mul ? "×" : "÷"} ${m} = ?`, ans, {
      say: { vi: `${fx} ${mul ? "nhân" : "chia"} ${m} bằng mấy?`, en: `What is ${fx} ${mul ? "times" : "divided by"} ${m}?` },
      explain: { vi: `${mul ? "Nhân" : "Chia"} với ${m}: dời dấu phẩy sang ${mul ? "phải" : "trái"} ${m === 10 ? 1 : 2} chữ số.`, en: `${mul ? "Multiplying" : "Dividing"} by ${m}: move the decimal point ${m === 10 ? 1 : 2} place(s) to the ${mul ? "right" : "left"}.` }
    });
    q.choices = shuffle([ans].concat(Array.from(new Set(wrong)).slice(0, 3)));
    return q;
  };

  /** Tính nhẩm có mẹo */
  G.mental = function (p) {
    const form = pick(p.forms || ["x11", "x5", "sq", "order", "big", "x25", "half"]);
    let display, ans, e, distract = [];
    if (form === "x11") {
      const n = int(12, 81); ans = n * 11; display = `${n} × 11 = ?`;
      const t = Math.floor(n / 10), u = n % 10;
      e = { vi: `Mẹo ×11: tách ${t}_${u}, ở giữa là ${t} + ${u} = ${t + u}${t + u > 9 ? " (nhớ 1 sang hàng trăm)" : ""} → ${ans}.`, en: `×11 tip: split ${t}_${u}, put ${t} + ${u} = ${t + u} in the middle${t + u > 9 ? " (carry 1)" : ""} → ${ans}.` };
      distract = [n * 10, ans + 10, ans - 100];
    } else if (form === "x5") {
      const n = int(6, 48) * 2; ans = n * 5; display = `${n} × 5 = ?`;
      e = { vi: `×5 = ×10 rồi chia 2: ${n * 10} ÷ 2 = ${ans}.`, en: `×5 = ×10 then halve: ${n * 10} ÷ 2 = ${ans}.` };
      distract = [n * 10, ans + 5, ans - 10];
    } else if (form === "sq") {
      const n = int(11, 20); ans = n * n; display = `${n} × ${n} = ?`;
      e = { vi: `${n} × ${n} = ${n} × 10 + ${n} × ${n - 10} = ${n * 10} + ${n * (n - 10)}.`, en: `${n} × ${n} = ${n} × 10 + ${n} × ${n - 10} = ${n * 10} + ${n * (n - 10)}.` };
      distract = [ans + n, ans - n, n * 2];
    } else if (form === "order") {
      const a = int(2, 20), b = int(2, 9), c = int(2, 9); ans = a + b * c; display = `${a} + ${b} × ${c} = ?`;
      e = { vi: `Nhân chia trước, cộng trừ sau: ${b} × ${c} = ${b * c}, rồi ${a} + ${b * c} = ${ans}.`, en: `Multiply first: ${b} × ${c} = ${b * c}, then ${a} + ${b * c} = ${ans}.` };
      distract = [(a + b) * c, ans + 1, ans - b];
    } else if (form === "big") {
      const a = int(12, 98), b = int(2, 9); ans = a * b; display = `${a} × ${b} = ?`;
      e = { vi: `Tách: ${Math.floor(a / 10) * 10} × ${b} + ${a % 10} × ${b} = ${Math.floor(a / 10) * 10 * b} + ${(a % 10) * b}.`, en: `Split: ${Math.floor(a / 10) * 10} × ${b} + ${a % 10} × ${b} = ${Math.floor(a / 10) * 10 * b} + ${(a % 10) * b}.` };
      distract = [ans + b, ans - 10, ans + 10];
    } else if (form === "x25") {
      const n = int(2, 39) * 4; ans = n * 25; display = `${n} × 25 = ?`;
      e = { vi: `×25 = ×100 rồi chia 4: ${n * 100} ÷ 4 = ${ans}.`, en: `×25 = ×100 then divide by 4: ${n * 100} ÷ 4 = ${ans}.` };
      distract = [ans + 25, ans - 100, n * 20];
    } else if (form === "addsub") {
      const a = int(25, 199), b = int(11, 99), op = rnd() < 0.5 ? "+" : "-";
      const x = op === "-" && b > a ? b : a, y = op === "-" && b > a ? a : b;
      ans = op === "+" ? x + y : x - y; display = `${x} ${SYM[op]} ${y} = ?`;
      e = { vi: `Tính hàng chục trước rồi hàng đơn vị.`, en: `Do the tens first, then the ones.` };
      distract = [ans + 10, Math.max(0, ans - 10), ans + 1];
    } else {
      const n = int(6, 99) * 2, dbl = rnd() < 0.5;
      ans = dbl ? n * 2 : n / 2; display = dbl ? `${n} × 2 = ?` : `${n} ÷ 2 = ?`;
      e = dbl ? { vi: `Gấp đôi từng phần: ${Math.floor(n / 10) * 10} × 2 + ${n % 10} × 2.`, en: `Double each part: ${Math.floor(n / 10) * 10} × 2 + ${n % 10} × 2.` }
        : { vi: `Chia đôi từng phần: ${Math.floor(n / 10) * 10} ÷ 2 + ${n % 10} ÷ 2.`, en: `Halve each part: ${Math.floor(n / 10) * 10} ÷ 2 + ${n % 10} ÷ 2.` };
      distract = [ans + 2, ans - 2, ans + 10];
    }
    return numeric("mental", display, ans, { explain: e, say: { vi: display.replace("= ?", "bằng mấy?").replace(/×/g, "nhân").replace(/÷/g, "chia").replace(/\+/g, "cộng").replace(/−/g, "trừ"), en: display.replace("= ?", "").replace(/×/g, "times").replace(/÷/g, "divided by").replace(/−/g, "minus").replace(/\+/g, "plus") } }, distract);
  };

  /* ---------------- API ---------------- */
  const QB = {
    SYM,
    kinds: Object.keys(G),
    /** spec: {k: tên dạng, p: tham số} ; lang: 'vi' | 'en' */
    make(spec, lang) {
      const fn = G[spec.k] || G.arith;
      const q = fn(spec.p || {}, lang || "vi");
      q.spec = spec;
      return q;
    },
    /** Chọn ngẫu nhiên một spec trong danh sách (có trọng số w) rồi sinh câu, tránh trùng câu trước */
    fromList(list, lang, lastDisplay) {
      let q = null;
      for (let t = 0; t < 8; t++) {
        const total = list.reduce((s, x) => s + (x.w || 1), 0);
        let roll = rnd() * total, spec = list[0];
        for (const x of list) { roll -= x.w || 1; if (roll <= 0) { spec = x; break; } }
        q = QB.make(spec, lang);
        if (q.display !== lastDisplay) break;
      }
      return q;
    },
    /** Chạy fn với Math.random được thay bằng bộ sinh có hạt giống (đề giống nhau cho mọi người) */
    withSeed(seed, fn) {
      let s = seed >>> 0;
      const seeded = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const orig = Math.random;
      Math.random = seeded;
      try { return fn(); } finally { Math.random = orig; }
    },
    shuffle,
    int,
    pick
  };

  global.QuestionBank = QB;
})(window);
