/**
 * ai-bot.js - Bot đối thủ 4 mức cho chế độ Đấu Bot (kéo co).
 * Bot trả lời sau một khoảng thời gian ngẫu nhiên, đúng với xác suất accuracy.
 */

class MathAIBot {
  constructor() {
    this.timer = null;
    this.profiles = {
      easy: { nameVi: "Sóc Nâu", nameEn: "Brown Squirrel", labelVi: "Dễ", labelEn: "Easy", minMs: 3600, maxMs: 5200, accuracy: 0.72 },
      medium: { nameVi: "Cáo Lanh", nameEn: "Swift Fox", labelVi: "Vừa", labelEn: "Medium", minMs: 2400, maxMs: 3800, accuracy: 0.84 },
      hard: { nameVi: "Cú Mèo", nameEn: "Wise Owl", labelVi: "Khó", labelEn: "Hard", minMs: 1600, maxMs: 2700, accuracy: 0.92 },
      expert: { nameVi: "Rồng Lửa", nameEn: "Fire Dragon", labelVi: "Siêu khó", labelEn: "Expert", minMs: 1100, maxMs: 2000, accuracy: 0.96 }
    };
  }

  getProfile(level = "easy", lang = "vi") {
    const p = this.profiles[level] || this.profiles.easy;
    return {
      name: lang === "en" ? p.nameEn : p.nameVi,
      label: lang === "en" ? p.labelEn : p.labelVi,
      minMs: p.minMs,
      maxMs: p.maxMs,
      accuracy: p.accuracy
    };
  }

  /** Hẹn giờ bot trả lời; slow (0..1) làm bot chậm hơn với câu dài (toán đố, số lớn). */
  scheduleAnswer(level, onBotAnswer, slow = 0) {
    this.cancel();
    const p = this.profiles[level] || this.profiles.easy;
    const delay = Math.floor((Math.random() * (p.maxMs - p.minMs + 1) + p.minMs) * (1 + slow));
    this.timer = setTimeout(() => {
      this.timer = null;
      onBotAnswer(Math.random() <= p.accuracy);
    }, delay);
  }

  cancel() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

window.mathBot = new MathAIBot();
