/**
 * ai-bot.js - Trí tuệ nhân tạo Bạn Gấu AI mô phỏng đối thủ 1v1 cho bé
 */

class AIBot {
    constructor(difficulty = "medium") {
        this.difficulty = difficulty;
        this.timer = null;
        this.config = {
            easy: {
                name: "Rùa Chậm Rãi",
                avatar: "🐢",
                color: "#81C784",
                minDelay: 2800,
                maxDelay: 4200,
                accuracy: 0.65 // 65% chọn đúng, 35% chọn nhầm
            },
            medium: {
                name: "Mèo Vui Vẻ",
                avatar: "🐱",
                color: "#FFB74D",
                minDelay: 1800,
                maxDelay: 2600,
                accuracy: 0.85 // 85% chọn đúng
            },
            hard: {
                name: "Thỏ Siêu Tốc",
                avatar: "🐰",
                color: "#F06292",
                minDelay: 1100,
                maxDelay: 1600,
                accuracy: 0.95 // 95% chọn đúng cực nhanh
            }
        };
    }

    setDifficulty(diff) {
        if (this.config[diff]) {
            this.difficulty = diff;
        }
    }

    getInfo() {
        return this.config[this.difficulty];
    }

    /**
     * Lên lịch để Bot chọn thẻ
     * @param {string} correctId - ID của đáp án đúng
     * @param {Array} options - Danh sách các thẻ đang hiển thị
     * @param {Function} callback - Hàm gọi lại khi Bot chọn xong
     */
    scheduleMove(correctId, options, callback) {
        this.cancel();

        const cfg = this.getInfo();
        // Tính toán độ trễ ngẫu nhiên
        const delay = Math.floor(Math.random() * (cfg.maxDelay - cfg.minDelay)) + cfg.minDelay;

        this.timer = setTimeout(() => {
            const isCorrect = Math.random() < cfg.accuracy;
            let chosenId = correctId;

            if (!isCorrect && options.length > 1) {
                // Chọn một đáp án sai ngẫu nhiên
                const wrongOptions = options.filter(opt => opt.id !== correctId);
                chosenId = wrongOptions[Math.floor(Math.random() * wrongOptions.length)].id;
            }

            callback({
                chosenId: chosenId,
                isCorrect: chosenId === correctId,
                botName: cfg.name,
                avatar: cfg.avatar
            });
        }, delay);
    }

    /**
     * Hủy nước đi nếu người chơi đã nhanh tay bấm trước
     */
    cancel() {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
    }
}

window.AIBot = AIBot;
