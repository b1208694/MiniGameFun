/**
 * renderer.js – Vẽ Đấu Trường Canvas 2D, Rắn 360°, Thức Ăn, Hiệu Ứng & Minimap
 */

const Renderer = {
    /**
     * Vẽ toàn bộ khung hình đấu trường theo camera bám đầu rắn người chơi
     */
    drawArena(ctx, width, height, gameState) {
        const { worldSize, snakes, foods, particles, floatingTexts, camera, time } = gameState;

        ctx.save();
        // Nền ngoài biên đấu trường
        ctx.fillStyle = '#365314';
        ctx.fillRect(0, 0, width, height);

        // Dịch chuyển theo camera (tâm màn hình = camera.x, camera.y)
        const offsetX = width / 2 - camera.x;
        const offsetY = height / 2 - camera.y;
        ctx.translate(offsetX, offsetY);

        this.drawGrassGrid(ctx, width, height, camera, worldSize);
        this.drawWorldBorder(ctx, worldSize);
        if (gameState.stormActive && gameState.time >= 20) this.drawStormBorder(ctx, gameState);
        this.drawFoods(ctx, foods, camera, width, height, time);
        this.drawPowerups(ctx, gameState.powerups, camera, width, height, time);
        this.drawParticles(ctx, particles);

        // Vẽ từng rắn còn sống
        snakes.forEach((snake) => {
            if (snake.alive) {
                this.drawSnake(ctx, snake, time);
                if (snake.isPlayer && time < gameState.foodPulseUntil) {
                    ctx.save(); ctx.globalAlpha = (gameState.foodPulseUntil - time) / 0.22; ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(snake.segments[0].x, snake.segments[0].y, snake.radius + 8, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
                }
            }
        });

        this.drawFloatingTexts(ctx, floatingTexts);
        ctx.restore();
    },

    drawStormBorder(ctx, gameState) {
        const half = gameState.stormHalfSize || gameState.worldSize * 0.5;
        const reduced = document.documentElement.getAttribute('data-fx-level') === 'off' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        ctx.save();
        ctx.globalAlpha = reduced ? 0.82 : 0.55 + 0.35 * (0.5 + 0.5 * Math.sin(gameState.time * 3));
        ctx.strokeStyle = '#F97316';
        ctx.lineWidth = 8;
        ctx.strokeRect(gameState.worldSize / 2 - half, gameState.worldSize / 2 - half, half * 2, half * 2);
        ctx.restore();
    },

    /**
     * Chỉ vẽ các ô cỏ caro nằm trong vùng nhìn thấy của Camera để đạt 60fps
     */
    drawGrassGrid(ctx, width, height, camera, worldSize) {
        const tile = 48;
        const startX = Math.max(0, Math.floor((camera.x - width / 2) / tile) * tile);
        const endX = Math.min(worldSize, Math.ceil((camera.x + width / 2) / tile) * tile);
        const startY = Math.max(0, Math.floor((camera.y - height / 2) / tile) * tile);
        const endY = Math.min(worldSize, Math.ceil((camera.y + height / 2) / tile) * tile);

        for (let y = startY; y < endY; y += tile) {
            for (let x = startX; x < endX; x += tile) {
                const isEven = (Math.round(x / tile) + Math.round(y / tile)) % 2 === 0;
                ctx.fillStyle = isEven ? '#68B937' : '#5EA830';
                const w = Math.min(tile, worldSize - x);
                const h = Math.min(tile, worldSize - y);
                ctx.fillRect(x, y, w, h);
            }
        }
    },

    /**
     * Viền đỏ cảnh báo biên đấu trường
     */
    drawWorldBorder(ctx, worldSize) {
        ctx.save();
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, worldSize, worldSize);

        ctx.strokeStyle = 'rgba(254, 202, 202, 0.55)';
        ctx.lineWidth = 3;
        ctx.setLineDash([18, 14]);
        ctx.strokeRect(12, 12, worldSize - 24, worldSize - 24);
        ctx.restore();
    },

    /**
     * Vẽ các viên kẹo / thức ăn trong tầm nhìn
     */
    drawPowerups(ctx, powerups, camera, width, height, time) {
        if (!powerups || !powerups.length) return;
        const halfW = width / 2 + 60;
        const halfH = height / 2 + 60;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pu of powerups) {
            if (Math.abs(pu.x - camera.x) > halfW || Math.abs(pu.y - camera.y) > halfH) continue;
            const def = (typeof POWERUP_TYPES !== 'undefined' && POWERUP_TYPES[pu.kind]) || { icon: '⭐', color: '#FDE047' };
            const bob = Math.sin(time * 3 + pu.phase) * 3;
            const pulse = 1 + Math.sin(time * 5 + pu.phase) * 0.12;
            ctx.beginPath();
            ctx.arc(pu.x, pu.y + bob, 26 * pulse, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fill();
            ctx.lineWidth = 3;
            ctx.strokeStyle = def.color;
            ctx.stroke();
            ctx.font = '30px sans-serif';
            ctx.fillText(def.icon, pu.x, pu.y + bob + 1);
        }
    },

    drawFoods(ctx, foods, camera, width, height, time) {
        const halfW = width / 2 + 50;
        const halfH = height / 2 + 50;

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        for (let i = 0; i < foods.length; i++) {
            const f = foods[i];
            if (Math.abs(f.x - camera.x) > halfW || Math.abs(f.y - camera.y) > halfH) {
                continue;
            }

            const bob = Math.sin(time * 4 + f.phase) * 2.2;

            // Hào quang nhẹ cho mồi lớn / mồi rơi khi rắn chết
            if (f.value >= 5) {
                ctx.beginPath();
                ctx.arc(f.x, f.y + bob, f.radius + 6, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
                ctx.fill();
            }

            if (f.icon) {
                ctx.font = `${Math.round(f.radius * 2.1)}px sans-serif`;
                ctx.fillText(f.icon, f.x, f.y + bob);
            } else {
                // Hạt năng lượng nhỏ (rớt khi boost)
                ctx.beginPath();
                ctx.arc(f.x, f.y + bob, f.radius, 0, Math.PI * 2);
                ctx.fillStyle = f.color || '#FDE047';
                ctx.fill();
                ctx.lineWidth = 1.5;
                ctx.strokeStyle = 'rgba(255,255,255,0.8)';
                ctx.stroke();
            }
        }
    },

    /**
     * Vẽ rắn 360 độ với thân nối đốt & đầu có mắt hướng theo góc chạy
     */
    drawSnake(ctx, snake, time) {
        const skin = SKINS[snake.skin] || SKINS.whale;
        const segs = snake.segments;
        if (!segs.length) return;

        // Hiệu ứng vầng sáng khi đang Boost
        if (snake.boosting) {
            ctx.save();
            ctx.strokeStyle = 'rgba(253, 224, 71, 0.35)';
            ctx.lineWidth = snake.radius * 2 + 12;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(segs[0].x, segs[0].y);
            for (let i = 1; i < segs.length; i += 2) {
                ctx.lineTo(segs[i].x, segs[i].y);
            }
            ctx.stroke();
            ctx.restore();
        }

        // Vẽ thân từ đuôi lên đầu
        for (let i = segs.length - 1; i >= 1; i--) {
            const seg = segs[i];
            // Đuôi thu nhỏ nhẹ ở 4 đốt cuối
            const tailRatio = i > segs.length - 5 ? (segs.length - i) / 5 : 1;
            const r = Math.max(8, snake.radius * (0.62 + 0.38 * tailRatio));

            ctx.beginPath();
            ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
            ctx.fillStyle = i % 2 === 0 ? skin.color : skin.body;
            ctx.fill();

            ctx.lineWidth = 2;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            ctx.stroke();
        }

        // Vẽ đầu rắn
        const head = segs[0];
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.rotate(snake.angle);

        // Khối đầu tròn lớn hơn thân một chút
        const headR = snake.radius + 3;
        ctx.beginPath();
        ctx.arc(0, 0, headR, 0, Math.PI * 2);
        ctx.fillStyle = skin.color;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FFFFFF';
        ctx.stroke();

        // Đôi mắt dễ thương hướng về phía trước
        const eyeX = headR * 0.38;
        const eyeY = headR * 0.44;
        const eyeR = Math.max(4.5, headR * 0.28);

        [-eyeY, eyeY].forEach((ey) => {
            ctx.beginPath();
            ctx.arc(eyeX, ey, eyeR, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();

            ctx.beginPath();
            ctx.arc(eyeX + eyeR * 0.28, ey, eyeR * 0.52, 0, Math.PI * 2);
            ctx.fillStyle = '#0F172A';
            ctx.fill();
        });

        // Má hồng nhẹ
        ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
        [-headR * 0.58, headR * 0.58].forEach((cy) => {
            ctx.beginPath();
            ctx.arc(0, cy, 3.6, 0, Math.PI * 2);
            ctx.fill();
        });

        ctx.restore();

        // Tên người chơi phía trên đầu
        ctx.save();
        ctx.font = '800 13px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.fillText(snake.name, head.x + 1, head.y - snake.radius - 13);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(snake.name, head.x, head.y - snake.radius - 14);
        ctx.restore();

        if (snake.magnetUntil && time < snake.magnetUntil) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(head.x, head.y, snake.radius + 16, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(96, 165, 250, 0.85)';
            ctx.setLineDash([6, 6]);
            ctx.lineWidth = 3;
            ctx.stroke();
            ctx.restore();
        }

        // Nhấp nháy nhẹ nếu đang bất tử đầu ván
        if (snake.invulnerable > 0 && Math.floor(time * 10) % 2 === 0) {
            ctx.save();
            ctx.beginPath();
            ctx.arc(head.x, head.y, snake.radius + 10, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
        }
    },

    drawParticles(ctx, particles) {
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            ctx.save();
            ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
            ctx.fillStyle = p.color;
            if (p.speedLine) {
                ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.045, p.y - p.vy * 0.045); ctx.stroke();
            } else {
                ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
            }
            ctx.restore();
        }
    },

    drawFloatingTexts(ctx, texts) {
        ctx.save();
        ctx.font = '900 15px Nunito, sans-serif';
        ctx.textAlign = 'center';
        for (let i = 0; i < texts.length; i++) {
            const t = texts[i];
            ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
            ctx.fillStyle = '#1E293B';
            ctx.fillText(t.text, t.x + 1, t.y + 1);
            ctx.fillStyle = t.color || '#FEF08A';
            ctx.fillText(t.text, t.x, t.y);
        }
        ctx.restore();
    },

    /**
     * Vẽ Minimap góc trên phải
     */
    drawMinimap(mctx, width, height, gameState) {
        const { worldSize, snakes } = gameState;
        mctx.clearRect(0, 0, width, height);

        // Lưới chữ thập mờ
        mctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        mctx.lineWidth = 1;
        mctx.beginPath();
        mctx.moveTo(width / 2, 0);
        mctx.lineTo(width / 2, height);
        mctx.moveTo(0, height / 2);
        mctx.lineTo(width, height / 2);
        mctx.stroke();

        snakes.forEach((snake) => {
            if (!snake.alive || !snake.segments.length) return;
            const head = snake.segments[0];
            const mx = (head.x / worldSize) * width;
            const my = (head.y / worldSize) * height;

            mctx.beginPath();
            mctx.arc(mx, my, snake.isPlayer ? 4.5 : 4, 0, Math.PI * 2);
            mctx.fillStyle = snake.isPlayer ? '#4ADE80' : '#FB7185';
            mctx.fill();
            mctx.lineWidth = 1.5;
            mctx.strokeStyle = '#FFFFFF';
            mctx.stroke();
        });
    }
};
