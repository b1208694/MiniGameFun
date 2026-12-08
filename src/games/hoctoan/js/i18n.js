/**
 * i18n.js - Chữ song ngữ Việt - Anh cho Toán Nhanh Trí.
 * Chữ tiếng Việt viết thẳng trong HTML (data-i18n="khóa"); bảng `ui` dưới đây là bản tiếng Anh.
 * Phần praises/encourages/opsSpeech/compareSpeech và buildMathSpeech dùng cho giọng đọc (audio.js).
 */

window.MATH_I18N = {
  vi: {
    praises: ["Chính xác!", "Tuyệt vời!", "Đúng rồi!", "Xuất sắc!", "Nhanh quá!"],
    encourages: ["Suýt đúng rồi, thử lại nhé!", "Chưa đúng, nghĩ thêm chút nữa!", "Gần đúng rồi!"],
    opsSpeech: { "+": "cộng", "-": "trừ", "*": "nhân", "/": "chia" },
    compareSpeech: { "<": "nhỏ hơn", ">": "lớn hơn", "=": "bằng" }
  },
  en: {
    praises: ["Correct!", "Awesome!", "Nice one!", "Brilliant!", "So fast!"],
    encourages: ["Almost! Try again!", "Not quite, think again!", "So close!"],
    opsSpeech: { "+": "plus", "-": "minus", "*": "times", "/": "divided by" },
    compareSpeech: { "<": "is less than", ">": "is greater than", "=": "equals" }
  },
  ui: {
    brand1: "Math", brand2: "Rush", hello: "Hi,", dailyKicker: "Today's challenge", play: "Play",
    journey: "Journey", continue: "Continue", blitz: "60-second rush", versus: "Bot battle",
    versusSub: "4 levels · tug of war", split: "2 players, 1 device", splitSub: "Sit face to face",
    practice: "Free practice", practiceSub: "Pick ops and range", records: "Records", shop: "Shop",
    start: "Start", fever: "FEVER", you: "You", read: "Read", del: "Del", send: "Send",
    vsHint: "First correct answer pulls the rope one notch. Reach your mark to win at once.",
    puFreeze: "Freeze", puFifty: "Drop 2", puSkip: "Swap",
    gsNeed: "TARGET", gsNow: "MERGING",
    gsHelp: "Tap two neighbouring tiles (side by side or above/below), then pick a sign to hit the target. Used tiles drop away and new ones fall in.",
    wrongList: "MISTAKES", replay: "Play again", share: "Share", retryWrong: "Retry mistakes", home: "Lobby",
    paused: "Paused", resume: "Resume", quit: "Quit", pickBot: "Pick an opponent", answerBy: "Answer with",
    byKeypad: "Number pad", byChoice: "Multiple choice", topic: "Topic", names: "Player names",
    ops: "Operations", range: "Number range (+, −)", tables: "Times tables (×, ÷)", allTables: "All",
    qtype: "Question type", kArith: "Solve", kMissing: "Missing number", kCompare: "Compare",
    kSign: "Pick the sign", kTF: "True/False", kWord: "Word problems", kMixed: "Mixed",
    count: "Questions", voice: "Voice", autoSpeak: "Read questions aloud", slowSpeak: "Read slower",
    visual: "Counting pictures (≤ 10)", yourStars: "Your stars:",
    items: "Power-ups (for Journey and Free practice)", buddies: "Buddies"
  }
};

window.buildMathSpeech = function (q, lang, includeAnswer = false) {
  const t = window.MATH_I18N[lang] || window.MATH_I18N.vi;
  const opWord = t.opsSpeech[q.op] || q.op;
  if (q.story && !includeAnswer) return q.story;
  if (q.type === "missing") {
    if (!includeAnswer) return lang === "vi" ? `${q.a} ${opWord} mấy bằng ${q.result}?` : `${q.a} ${opWord} what equals ${q.result}?`;
    return lang === "vi" ? `${q.a} ${opWord} ${q.answer} bằng ${q.result}` : `${q.a} ${opWord} ${q.answer} equals ${q.result}`;
  }
  if (!includeAnswer) return lang === "vi" ? `${q.a} ${opWord} ${q.b}, bằng mấy?` : `What is ${q.a} ${opWord} ${q.b}?`;
  return lang === "vi" ? `${q.a} ${opWord} ${q.b}, bằng ${q.answer}.` : `${q.a} ${opWord} ${q.b}, equals ${q.answer}.`;
};
