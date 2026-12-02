/**
 * ai-bot.js - Bot AI đối kháng 3 cấp độ cho chế độ Đấu Trí 1v1
 */

class MathAIBot {
  constructor() {
    this.timer = null;
    this.profiles = {
      easy: { avatar: "🐢", nameVi: "Thỏ Con", nameEn: "Bunny", minMs: 3200, maxMs: 4800, accuracy: 0.72 },
      medium: { avatar: "🦊", nameVi: "Cáo Lanh", nameEn: "Fox", minMs: 2000, maxMs: 3200, accuracy: 0.86 },
      hard: { avatar: "🦁", nameVi: "Sư Tử", nameEn: "Lion", minMs: 1100, maxMs: 2100, accuracy: 0.95 }
    };
  }

  getProfile(level = "easy", lang = "vi") {
    const p = this.profiles[level] || this.profiles.easy;
    return {
      avatar: p.avatar,
      name: lang === "en" ? p.nameEn : p.nameVi,
      minMs: p.minMs,
      maxMs: p.maxMs,
      accuracy: p.accuracy
    };
  }

  scheduleAnswer(level, onBotAnswer) {
    this.cancel();
    const p = this.profiles[level] || this.profiles.easy;
    const delay = Math.floor(Math.random() * (p.maxMs - p.minMs + 1)) + p.minMs;
    this.timer = setTimeout(() => {
      const isCorrect = Math.random() <= p.accuracy;
      onBotAnswer(isCorrect);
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
