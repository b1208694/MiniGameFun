/**
 * stage-3d.js - Lớp hiệu ứng nền của Hero bằng CSS 3D + SVG (không dùng WebGL/Three.js).
 * Viên ngọc đa diện xoay nhẹ + hạt sáng lấp lánh. Chỉ dùng transform/opacity (chạy trên GPU, không tốn CPU vẽ lại).
 * Tắt được trong Hồ Sơ (localStorage `mg_fx_3d` = "off"); đứng yên khi `prefers-reduced-motion` hoặc mức hiệu ứng "off".
 */
(function (global) {
    const STORAGE_KEY = "mg_fx_3d";
    const SPARKS = 14;

    function gemSvg() {
        // Viên ngọc 12 mặt nhìn nghiêng: các mặt tam giác tô sáng/tối khác nhau để giả khối.
        return '<svg class="hero-gem-svg" viewBox="0 0 100 100" focusable="false">' +
            '<polygon points="50,4 86,30 50,40" fill="#FFE08A"/>' +
            '<polygon points="50,4 14,30 50,40" fill="#FFD04D"/>' +
            '<polygon points="14,30 50,40 28,74" fill="#F5A623"/>' +
            '<polygon points="86,30 50,40 72,74" fill="#FFB938"/>' +
            '<polygon points="50,40 28,74 72,74" fill="#FFC93C"/>' +
            '<polygon points="14,30 28,74 6,56" fill="#C9741A"/>' +
            '<polygon points="86,30 72,74 94,56" fill="#E08A1E"/>' +
            '<polygon points="28,74 72,74 50,96" fill="#B8620F"/>' +
            '<polygon points="6,56 28,74 50,96" fill="#9A4E0A"/>' +
            '<polygon points="94,56 72,74 50,96" fill="#A9580D"/>' +
            '<polygon points="50,4 58,18 50,40 42,18" fill="#FFF6D5" opacity="0.7"/>' +
            "</svg>";
    }

    class HeroStage3D {
        constructor(layerId) {
            this.layer = document.getElementById(layerId);
            this.built = false;
            this.apply();
        }

        build() {
            if (this.built || !this.layer) return;
            this.built = true;
            let html = '<div class="hero-gem"><div class="hero-gem-spin">' + gemSvg() + '</div><div class="hero-gem-glow"></div></div>';
            for (let i = 0; i < SPARKS; i++) {
                // Vị trí cố định theo chỉ số (không ngẫu nhiên) để bố cục ổn định giữa các lần tải
                const x = (i * 37 + 11) % 100;
                const y = (i * 53 + 7) % 100;
                const d = ((i * 7) % 10) / 10 * 4;
                const s = 2 + (i % 3);
                html += `<i class="hero-spark" style="left:${x}%;top:${y}%;width:${s}px;height:${s}px;animation-delay:-${d.toFixed(1)}s"></i>`;
            }
            this.layer.innerHTML = html;
        }

        apply() {
            if (!this.layer) return;
            const on = localStorage.getItem(STORAGE_KEY) !== "off";
            if (on) this.build();
            this.layer.hidden = !on;
        }

        setEnabled(enabled) {
            localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
            this.apply();
        }
    }

    global.HeroStage3D = HeroStage3D;
})(window);
