/**
 * math-engine.js - Bộ sinh câu hỏi toán học thông minh cho trẻ em
 */

class MathEngine {
  constructor() {
    this.lastSignature = "";
    this.visualIcons = ["🍎", "🍓", "⭐", "🐥", "🎈", "🍪", "🚗", "🦋"];
  }

  randInt(min, max) {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (hi <= lo) return lo;
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
  }

  pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  opSymbol(op) {
    return { "+": "+", "-": "−", "*": "×", "/": "÷" }[op] || op;
  }

  generateBase(config) {
    const ops = config.operations && config.operations.length ? config.operations : ["+"];
    const min = Math.max(0, Number(config.min) || 0);
    const max = Math.max(min + 1, Number(config.max) || 10);
    const op = this.pickRandom(ops);

    let a = 0;
    let b = 0;
    let result = 0;

    if (op === "+") {
      a = this.randInt(min, max);
      b = this.randInt(min, max);
      // Nếu phạm vi nhỏ (<= 20) giữ tổng hợp lý trong khoảng dễ đếm
      if (max <= 20 && a + b > max && Math.random() < 0.7) {
        b = this.randInt(0, Math.max(0, max - a));
      }
      result = a + b;
    } else if (op === "-") {
      a = this.randInt(min, max);
      b = this.randInt(min, max);
      if (config.noNegative && a < b) {
        const tmp = a;
        a = b;
        b = tmp;
      }
      result = a - b;
    } else if (op === "*") {
      if (config.timesTable && config.timesTable !== "all") {
        const tableNum = Number(config.timesTable);
        a = tableNum;
        b = this.randInt(1, 10);
      } else {
        const mulMax = max <= 20 ? 10 : Math.min(12, Math.floor(Math.sqrt(max)) + 2);
        a = this.randInt(Math.max(1, Math.min(min, mulMax)), mulMax);
        // min áp dụng cho cả hai thừa số (tối thiểu 1)
        b = this.randInt(Math.max(1, Math.min(min, mulMax)), mulMax);
      }
      result = a * b;
    } else if (op === "/") {
      const divMax = max <= 20 ? 10 : Math.min(12, Math.floor(Math.sqrt(max)) + 2);
      const divLo = Math.max(1, Math.min(min, divMax));
      if (config.timesTable && config.timesTable !== "all") {
        b = Number(config.timesTable);
        result = this.randInt(1, 10);
        a = b * result;
      } else if (config.exactDiv) {
        b = this.randInt(1, Math.max(2, divMax));
        result = this.randInt(divLo, Math.max(2, divMax));
        a = b * result;
      } else {
        b = this.randInt(1, Math.max(2, divMax));
        result = this.randInt(divLo, Math.max(2, divMax));
        a = b * result;
      }
    }

    return { a, b, op, result };
  }

  generateQuestion(config) {
    let q = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const base = this.generateBase(config);
      let qType = config.questionType || "standard";
      if (qType === "mixed") {
        qType = this.pickRandom(["standard", "standard", "missing", "compare"]);
      }
      // Bàn phím tự nhập chỉ dùng cho standard hoặc missing
      if (config.inputType === "keypad" && qType === "compare") {
        qType = "standard";
      }

      const sym = this.opSymbol(base.op);

      if (qType === "word") {
        q = this.buildWordQuestion(base, config);
      } else if (qType === "compare") {
        const delta = this.pickRandom([-2, -1, 0, 0, 1, 2]);
        const right = Math.max(0, base.result + delta);
        const answer = base.result < right ? "<" : base.result > right ? ">" : "=";
        q = {
          type: "compare",
          op: base.op,
          leftVal: base.result,
          leftText: `${base.a} ${sym} ${base.b}`,
          right,
          display: `${base.a} ${sym} ${base.b}  [ ? ]  ${right}`,
          answer,
          choices: ["<", "=", ">"],
          canVisual: false
        };
      } else if (qType === "missing") {
        q = {
          type: "missing",
          a: base.a,
          b: base.b,
          op: base.op,
          result: base.result,
          display: `${base.a} ${sym} ? = ${base.result}`,
          answer: base.b,
          choices: this.buildNumericChoices(base.b, config.noNegative),
          canVisual: false
        };
      } else {
        const canVisual =
          Boolean(config.visualCount) &&
          (base.op === "+" || base.op === "-") &&
          base.a <= 10 &&
          base.b <= 10 &&
          base.result <= 20;

        q = {
          type: "standard",
          a: base.a,
          b: base.b,
          op: base.op,
          result: base.result,
          display: `${base.a} ${sym} ${base.b} = ?`,
          answer: base.result,
          choices: this.buildNumericChoices(base.result, config.noNegative),
          canVisual,
          visualIcon: this.pickRandom(this.visualIcons)
        };
      }

      if (q.display !== this.lastSignature) {
        this.lastSignature = q.display;
        break;
      }
    }
    return q;
  }

  /** Toán đố song ngữ: biến phép tính thành câu chuyện ngắn (vi/en), đáp án vẫn là một số. */
  buildWordQuestion(base, config) {
    const en = config.lang === "en";
    let { a, b, op, result } = base;
    // Câu chuyện không nên có "thêm 0" hay "còn lại 0": giữ các số >= 1 và kết quả trừ >= 1
    if (op === "+") { a = Math.max(1, a); b = Math.max(1, b); result = a + b; }
    if (op === "-") {
      if (a < b) { const t = a; a = b; b = t; }
      b = Math.max(1, b);
      if (a <= b) a = b + 1;
      result = a - b;
    }
    const names = en ? ["Amy", "Tom", "Mia", "Ben", "Lily", "Sam"] : ["Lan", "Minh", "Nam", "Hoa", "Bình", "An"];
    const objs = en
      ? ["apples", "candies", "marbles", "flowers", "notebooks", "pens"]
      : ["quả táo", "cái kẹo", "viên bi", "bông hoa", "quyển vở", "cây bút"];
    const n1 = this.pickRandom(names);
    const n2 = this.pickRandom(names.filter((x) => x !== n1));
    const o = this.pickRandom(objs);
    let story;
    if (op === "+") {
      story = en
        ? `${n1} has ${a} ${o}. ${n2} gives ${n1} ${b} more. How many ${o} does ${n1} have now?`
        : `${n1} có ${a} ${o}, ${n2} cho thêm ${b} ${o}. Hỏi ${n1} có tất cả bao nhiêu ${o}?`;
    } else if (op === "-") {
      story = en
        ? `${n1} has ${a} ${o} and gives ${b} to ${n2}. How many ${o} does ${n1} have left?`
        : `${n1} có ${a} ${o}, cho ${n2} ${b} ${o}. Hỏi ${n1} còn lại bao nhiêu ${o}?`;
    } else if (op === "*") {
      story = en
        ? `Each box holds ${b} ${o}. How many ${o} are in ${a} boxes?`
        : `Mỗi hộp có ${b} ${o}. Hỏi ${a} hộp như vậy có tất cả bao nhiêu ${o}?`;
    } else {
      story = en
        ? `${a} ${o} are shared equally among ${b} friends. How many ${o} does each friend get?`
        : `Có ${a} ${o} chia đều cho ${b} bạn. Hỏi mỗi bạn được bao nhiêu ${o}?`;
    }
    return {
      type: "standard",
      story,
      a, b, op, result,
      display: story,
      answer: result,
      choices: this.buildNumericChoices(result, config.noNegative),
      canVisual: false
    };
  }

  buildNumericChoices(correct, noNegative = true) {
    const set = new Set([correct]);
    const offsets = [-1, 1, -2, 2, -3, 3, 10, -10, 4, -4];

    let guard = 0;
    while (set.size < 4 && guard < 40) {
      guard++;
      const off = this.pickRandom(offsets);
      let candidate = correct + off;
      if (noNegative && candidate < 0) {
        candidate = Math.abs(candidate) + this.randInt(1, 3);
      }
      set.add(candidate);
    }

    while (set.size < 4) {
      set.add(correct + set.size + 1);
    }

    const arr = Array.from(set);
    // Shuffle Fisher-Yates
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

window.mathEngine = new MathEngine();
