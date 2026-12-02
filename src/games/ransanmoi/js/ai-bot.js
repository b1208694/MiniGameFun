/**
 * ai-bot.js – Trí tuệ nhân tạo Bot AI 3 cấp độ cho Game Rắn Săn Mồi 1v1
 * - easy (Ốc Sên): Tìm mồi gần nhất, né biên cơ bản, ít boost.
 * - medium (Cáo Ranh): Ưu tiên mồi điểm cao, né thân đối thủ an toàn.
 * - hard (Rồng Lửa): Né xa, biết bật Boost cắt đầu đối thủ khi có cơ hội.
 */

const BotAI = {
    /**
     * Tính góc lái và trạng thái Boost cho rắn Bot ở mỗi frame
     */
    update(bot, opponent, foods, worldSize, difficulty, dt) {
        if (!bot || !bot.alive || !bot.segments.length) return;

        const head = bot.segments[0];
        const cfg = this.getConfig(difficulty);
        bot.boosting = false;

        // 1. Ưu tiên cao nhất: Né tường biên đấu trường
        const wallMargin = cfg.wallMargin;
        if (
            head.x < wallMargin ||
            head.x > worldSize - wallMargin ||
            head.y < wallMargin ||
            head.y > worldSize - wallMargin
        ) {
            const centerAngle = Math.atan2(worldSize / 2 - head.y, worldSize / 2 - head.x);
            bot.targetAngle = centerAngle;
            return;
        }

        // 2. Né thân và đầu đối thủ trong bán kính nguy hiểm
        if (opponent && opponent.alive && opponent.segments.length) {
            let closestDanger = null;
            let minDistSq = cfg.avoidRadius * cfg.avoidRadius;

            for (let i = 0; i < opponent.segments.length; i++) {
                const seg = opponent.segments[i];
                const dx = seg.x - head.x;
                const dy = seg.y - head.y;
                const dSq = dx * dx + dy * dy;
                if (dSq < minDistSq) {
                    minDistSq = dSq;
                    closestDanger = seg;
                }
            }

            if (closestDanger) {
                const awayAngle = Math.atan2(head.y - closestDanger.y, head.x - closestDanger.x);
                bot.targetAngle = awayAngle;
                if (difficulty === 'hard' && minDistSq < 110 * 110 && bot.segments.length > 16) {
                    bot.boosting = true;
                }
                return;
            }
        }

        // 3. Chiến thuật cấp Khó: Cắt đầu đối thủ khi ở khoảng cách thuận lợi
        if (
            difficulty === 'hard' &&
            opponent &&
            opponent.alive &&
            opponent.invulnerable <= 0 &&
            bot.segments.length >= 20
        ) {
            const oppHead = opponent.segments[0];
            const distToOpp = Math.hypot(oppHead.x - head.x, oppHead.y - head.y);
            if (distToOpp > 130 && distToOpp < 310) {
                // Đón trước đầu đối thủ ~110px theo hướng di chuyển của họ
                const interceptX = oppHead.x + Math.cos(opponent.angle) * 110;
                const interceptY = oppHead.y + Math.sin(opponent.angle) * 110;
                bot.targetAngle = Math.atan2(interceptY - head.y, interceptX - head.x);
                bot.boosting = true;
                return;
            }
        }

        // 4. Tìm viên mồi tốt nhất
        let bestFood = null;
        let bestScore = -Infinity;

        for (let i = 0; i < foods.length; i++) {
            const f = foods[i];
            if (f.owner === bot.id) continue; // kẹo do chính bot rơi ra không ăn được → đừng nhắm tới
            const dist = Math.hypot(f.x - head.x, f.y - head.y);
            if (dist > 650) continue;

            // Điểm ưu tiên = giá trị mồi * trọng số - khoảng cách
            const score = f.value * cfg.foodValueWeight - dist;
            if (score > bestScore) {
                bestScore = score;
                bestFood = f;
            }
        }

        if (bestFood) {
            const foodAngle = Math.atan2(bestFood.y - head.y, bestFood.x - head.x);
            const jitter = difficulty === 'easy' ? Math.sin(performance.now() * 0.004) * 0.25 : 0;
            bot.targetAngle = foodAngle + jitter;

            if (
                cfg.canBoostForFood &&
                bestFood.value >= 5 &&
                bot.segments.length > 18 &&
                Math.hypot(bestFood.x - head.x, bestFood.y - head.y) < 220
            ) {
                bot.boosting = true;
            }
        } else {
            // Lượn nhẹ quanh khu vực giữa bản đồ nếu chưa thấy mồi gần
            bot.aiWanderTimer = (bot.aiWanderTimer || 0) - dt;
            if (bot.aiWanderTimer <= 0) {
                bot.aiWanderTimer = 1.2 + Math.random() * 1.2;
                bot.targetAngle = Math.atan2(worldSize / 2 - head.y, worldSize / 2 - head.x) + (Math.random() - 0.5) * 1.4;
            }
        }
    },

    getConfig(difficulty) {
        if (difficulty === 'easy') {
            return {
                wallMargin: 140,
                avoidRadius: 95,
                foodValueWeight: 20,
                canBoostForFood: false
            };
        }
        if (difficulty === 'hard') {
            return {
                wallMargin: 210,
                avoidRadius: 225,
                foodValueWeight: 75,
                canBoostForFood: true
            };
        }
        // medium
        return {
            wallMargin: 180,
            avoidRadius: 165,
            foodValueWeight: 50,
            canBoostForFood: true
        };
    }
};
