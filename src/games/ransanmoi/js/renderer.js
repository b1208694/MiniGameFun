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
        const skinKey = SKINS[snake.skin] ? snake.skin : 'whale';
        const n = segs.length;
        const radiusAt = (i) => {
            const tailRatio = i > n - 5 ? (n - i) / 5 : 1;
            let rr = Math.max(8, snake.radius * (0.62 + 0.38 * tailRatio));
            // Cá voi / gấu trúc: thân thon dần về đuôi cho giống thú thật, không giống rắn
            if (skinKey === 'whale' || skinKey === 'panda') rr = Math.max(7, rr * (1 - 0.38 * (i / n)));
            return rr;
        };
        const smooth = skinKey === 'whale' || skinKey === 'panda';
        if (smooth) {
            // Viền trắng liền mạch phía dưới (không có vân đốt)
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            for (let i = n - 1; i >= 1; i--) {
                ctx.beginPath();
                ctx.arc(segs[i].x, segs[i].y, radiusAt(i) + 2.5, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        for (let i = n - 1; i >= 1; i--) {
            const seg = segs[i];
            const r = radiusAt(i);
            const prev = segs[i - 1];
            const dirA = Math.atan2(prev.y - seg.y, prev.x - seg.x);   // hướng về phía đầu

            if (i === n - 1) this._drawTail(ctx, skinKey, skin, seg, prev, r);

            // Gai lưng của Rồng (vẽ dưới thân để chỉ lộ phần nhô ra hai bên)
            if (skinKey === 'dragon' && i % 2 === 0) {
                ctx.save();
                ctx.translate(seg.x, seg.y);
                ctx.rotate(dirA);
                ctx.fillStyle = '#FDE047';
                ctx.strokeStyle = 'rgba(255,255,255,0.7)';
                ctx.lineWidth = 1.5;
                [-1, 1].forEach((side) => {
                    ctx.beginPath();
                    ctx.moveTo(-r * 0.35, side * r * 0.75);
                    ctx.lineTo(-r * 0.95, side * (r + 7));
                    ctx.lineTo(r * 0.25, side * r * 0.8);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                });
                ctx.restore();
            }

            ctx.beginPath();
            ctx.arc(seg.x, seg.y, r, 0, Math.PI * 2);
            ctx.fillStyle = skinKey === 'whale' ? skin.body : (i % 2 === 0 ? skin.color : skin.body);
            ctx.fill();
            if (!smooth) {
                ctx.lineWidth = 2;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
                ctx.stroke();
            }

            // Chi tiết riêng từng skin trên thân
            if (skinKey === 'dragon') {
                ctx.fillStyle = 'rgba(253, 224, 71, 0.8)';
                ctx.beginPath();
                ctx.arc(seg.x, seg.y, r * 0.38, 0, Math.PI * 2);
                ctx.fill();
            } else if (skinKey === 'candy' && i % 2 === 0) {
                ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
                ctx.beginPath();
                ctx.arc(seg.x, seg.y, r * 0.3, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Cá voi: dải bụng sáng liền mạch chạy dọc thân; Gấu trúc: dải lưng đen
        if (skinKey === 'whale' && n > 3) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.9)';
            ctx.lineWidth = snake.radius * 0.45;
            ctx.beginPath();
            ctx.moveTo(segs[1].x, segs[1].y);
            const lim = Math.max(3, Math.floor(n * 0.6));
            for (let i = 2; i < lim; i++) ctx.lineTo(segs[i].x, segs[i].y);
            ctx.stroke();
            ctx.restore();
        }

        // Vẽ đầu
        const head = segs[0];
        ctx.save();
        ctx.translate(head.x, head.y);
        ctx.rotate(snake.angle);
        this._drawHead(ctx, skinKey, skin, (snake.radius + 3) * (smooth ? 1.3 : 1), snake.boosting, time);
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


    /** Đuôi riêng của từng skin (seg = đốt cuối, prev = đốt liền trước) */
    _drawTail(ctx, key, skin, seg, prev, r) {
        const a = Math.atan2(seg.y - prev.y, seg.x - prev.x); // hướng ra phía sau
        ctx.save();
        ctx.translate(seg.x, seg.y);
        ctx.rotate(a);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        if (key === 'whale') {
            // Vây đuôi hình chữ V
            ctx.fillStyle = skin.body;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(r * 0.9, -r * 0.4, r * 1.9, -r * 1.5);
            ctx.quadraticCurveTo(r * 1.2, -r * 0.2, r * 1.05, 0);
            ctx.quadraticCurveTo(r * 1.2, r * 0.2, r * 1.9, r * 1.5);
            ctx.quadraticCurveTo(r * 0.9, r * 0.4, 0, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (key === 'dragon') {
            ctx.fillStyle = '#FDE047';
            ctx.beginPath();
            ctx.moveTo(0, -r * 0.5);
            ctx.lineTo(r * 2.1, 0);
            ctx.lineTo(0, r * 0.5);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else if (key === 'panda') {
            ctx.fillStyle = skin.body;
            ctx.beginPath();
            ctx.arc(r * 0.7, 0, r * 0.45, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillStyle = skin.color;
            ctx.beginPath();
            ctx.arc(r * 0.85, 0, r * 0.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    },

    /** Đầu riêng của từng skin; hệ trục: +x là hướng đi, gốc tại tâm đầu */
    _drawHead(ctx, key, skin, hr, boosting, time) {
        const eye = (x, y, r, pupil) => {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = '#FFFFFF';
            ctx.fill();
            ctx.beginPath();
            ctx.arc(x + r * 0.3, y, r * pupil, 0, Math.PI * 2);
            ctx.fillStyle = '#0F172A';
            ctx.fill();
        };
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#FFFFFF';

        if (key === 'whale') {
            // Vây ngực hai bên
            ctx.fillStyle = skin.body;
            [-1, 1].forEach((sd) => {
                ctx.beginPath();
                ctx.ellipse(-hr * 0.1, sd * hr * 1.05, hr * 0.6, hr * 0.28, sd * 0.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
            // Thân đầu thuôn dài
            ctx.fillStyle = skin.color;
            ctx.beginPath();
            ctx.ellipse(hr * 0.15, 0, hr * 1.3, hr * 1.02, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Vạch họng
            ctx.strokeStyle = 'rgba(2, 132, 199, 0.35)';
            ctx.lineWidth = 1.5;
            for (let k = -2; k <= 2; k += 2) {
                ctx.beginPath();
                ctx.moveTo(-hr * 0.4, k * hr * 0.14);
                ctx.lineTo(hr * 0.5, k * hr * 0.22);
                ctx.stroke();
            }
            eye(hr * 0.5, -hr * 0.55, hr * 0.26, 0.55);
            eye(hr * 0.5, hr * 0.55, hr * 0.26, 0.55);
            // Lỗ thở + tia nước
            ctx.fillStyle = 'rgba(2, 132, 199, 0.8)';
            ctx.beginPath();
            ctx.arc(-hr * 0.15, 0, hr * 0.1, 0, Math.PI * 2);
            ctx.fill();
            if (boosting || Math.floor(time * 1.6) % 3 === 0) {
                ctx.strokeStyle = 'rgba(186, 230, 253, 0.95)';
                ctx.lineWidth = 2.2;
                [-0.5, 0, 0.5].forEach((ang) => {
                    ctx.beginPath();
                    ctx.moveTo(-hr * 0.15, 0);
                    ctx.lineTo(-hr * 0.15 - Math.cos(ang) * hr * 0.55, Math.sin(ang) * hr * 0.55);
                    ctx.stroke();
                });
            }
        } else if (key === 'panda') {
            ctx.fillStyle = skin.body;
            [-1, 1].forEach((sd) => {
                ctx.beginPath();
                ctx.arc(-hr * 0.2, sd * hr * 0.88, hr * 0.38, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
            });
            ctx.fillStyle = skin.color;
            ctx.beginPath();
            ctx.arc(0, 0, hr * 1.08, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = skin.body;
            [-1, 1].forEach((sd) => {
                ctx.beginPath();
                ctx.ellipse(hr * 0.4, sd * hr * 0.42, hr * 0.3, hr * 0.22, sd * 0.5, 0, Math.PI * 2);
                ctx.fill();
            });
            eye(hr * 0.42, -hr * 0.4, hr * 0.14, 0.6);
            eye(hr * 0.42, hr * 0.4, hr * 0.14, 0.6);
            ctx.fillStyle = '#0F172A';
            ctx.beginPath();
            ctx.ellipse(hr * 0.95, 0, hr * 0.17, hr * 0.12, 0, 0, Math.PI * 2);
            ctx.fill();
        } else if (key === 'dragon') {
            // Sừng
            ctx.fillStyle = '#FDE047';
            [-1, 1].forEach((sd) => {
                ctx.beginPath();
                ctx.moveTo(-hr * 0.1, sd * hr * 0.45);
                ctx.lineTo(-hr * 1.1, sd * hr * 1.0);
                ctx.lineTo(hr * 0.2, sd * hr * 0.85);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            });
            // Đầu nhọn có mõm
            ctx.fillStyle = skin.color;
            ctx.beginPath();
            ctx.moveTo(hr * 1.45, 0);
            ctx.quadraticCurveTo(hr * 1.0, -hr * 0.9, -hr * 0.3, -hr * 0.95);
            ctx.quadraticCurveTo(-hr * 0.9, 0, -hr * 0.3, hr * 0.95);
            ctx.quadraticCurveTo(hr * 1.0, hr * 0.9, hr * 1.45, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = skin.body;
            [-1, 1].forEach((sd) => {
                ctx.beginPath();
                ctx.arc(hr * 1.05, sd * hr * 0.2, hr * 0.07, 0, Math.PI * 2);
                ctx.fill();
            });
            [-1, 1].forEach((sd) => {
                ctx.beginPath();
                ctx.ellipse(hr * 0.4, sd * hr * 0.5, hr * 0.22, hr * 0.17, sd * -0.3, 0, Math.PI * 2);
                ctx.fillStyle = '#FEF08A';
                ctx.fill();
                ctx.beginPath();
                ctx.ellipse(hr * 0.45, sd * hr * 0.5, hr * 0.06, hr * 0.14, 0, 0, Math.PI * 2);
                ctx.fillStyle = '#0F172A';
                ctx.fill();
            });
            if (boosting) {
                // Phun lửa nhỏ khi tăng tốc
                const fl = hr * (0.7 + 0.3 * Math.sin(time * 40));
                ctx.fillStyle = 'rgba(251, 146, 60, 0.9)';
                ctx.beginPath();
                ctx.moveTo(hr * 1.4, -hr * 0.18);
                ctx.lineTo(hr * 1.4 + fl, 0);
                ctx.lineTo(hr * 1.4, hr * 0.18);
                ctx.closePath();
                ctx.fill();
            }
        } else {
            // Sâu kẹo: đầu tròn + hai râu
            ctx.strokeStyle = skin.body;
            ctx.lineWidth = 2.5;
            [-1, 1].forEach((sd) => {
                ctx.beginPath();
                ctx.moveTo(hr * 0.6, sd * hr * 0.4);
                ctx.quadraticCurveTo(hr * 1.2, sd * hr * 0.7, hr * 1.55, sd * hr * 0.95);
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(hr * 1.55, sd * hr * 0.95, hr * 0.17, 0, Math.PI * 2);
                ctx.fillStyle = '#FB7185';
                ctx.fill();
            });
            ctx.strokeStyle = '#FFFFFF';
            ctx.fillStyle = skin.color;
            ctx.beginPath();
            ctx.arc(0, 0, hr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            eye(hr * 0.4, -hr * 0.42, hr * 0.28, 0.52);
            eye(hr * 0.4, hr * 0.42, hr * 0.28, 0.52);
            ctx.fillStyle = 'rgba(251, 113, 133, 0.6)';
            [-hr * 0.62, hr * 0.62].forEach((cy) => {
                ctx.beginPath();
                ctx.arc(-hr * 0.05, cy, 3.4, 0, Math.PI * 2);
                ctx.fill();
            });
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
