/**
 * stage-3d.js - Hero 3D Stage dùng Three.js có chọn lọc + Adaptive Quality & Fallback
 */
(function (global) {
    const STORAGE_KEY = "mg_fx_3d";

    function shouldUseWebGL() {
        const cfg = global.APP_CONFIG && global.APP_CONFIG.graphics;
        if (cfg && cfg.enableWebGLStage === false) return false;
        if (localStorage.getItem(STORAGE_KEY) === "off") return false;
        if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            return false;
        }
        const cores = navigator.hardwareConcurrency || 4;
        if (cores <= 2) return false;
        // Điện thoại/máy tính bảng: hero dùng bản CSS 3D, không tải Three.js (~136KB nén) để tiết kiệm dữ liệu, pin và CPU.
        if (global.matchMedia && global.matchMedia("(max-width: 1024px), (pointer: coarse)").matches) return false;
        const conn = navigator.connection;
        if (conn && (conn.saveData || /(^|-)2g$|3g/.test(conn.effectiveType || ""))) return false;
        if (navigator.deviceMemory && navigator.deviceMemory <= 2) return false;
        try {
            const c = document.createElement("canvas");
            return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
        } catch (e) {
            return false;
        }
    }

    function whenIdleAfterLoad() {
        return new Promise((resolve) => {
            const idle = () => (global.requestIdleCallback ? global.requestIdleCallback(() => resolve(), { timeout: 3000 }) : setTimeout(resolve, 1500));
            if (document.readyState === "complete") idle();
            else global.addEventListener("load", idle, { once: true });
        });
    }

    class HeroStage3D {
        constructor(canvasId) {
            this.canvas = document.getElementById(canvasId);
            this.rafId = null;
            this.isRunning = false;
            this.renderer = null;
            this.init();
        }

        async init() {
            if (!this.canvas || !shouldUseWebGL()) {
                if (this.canvas) this.canvas.style.display = "none";
                return;
            }

            // Không tranh băng thông/CPU với lần hiển thị đầu: chỉ tải Three.js sau sự kiện load và khi trình duyệt rảnh.
            await whenIdleAfterLoad();
            if (!this.canvas || localStorage.getItem(STORAGE_KEY) === "off") return;
            try {
                const THREE = await import("../vendor/three-0.170.0.module.min.js");
                this.setupScene(THREE);
            } catch (err) {
                // Offline hoặc CDN bị chặn -> fallback tự nhiên về CSS 3D Stage
                this.canvas.style.display = "none";
            }
        }

        setupScene(THREE) {
            const host = this.canvas.parentElement;
            const width = (host && host.clientWidth) || 600;
            const height = (host && host.clientHeight) || 200;

            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 100);
            camera.position.z = 6;

            const renderer = new THREE.WebGLRenderer({
                canvas: this.canvas,
                alpha: true,
                antialias: false,
                powerPreference: "low-power"
            });
            renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 1.5));
            renderer.setSize(width, height, false);
            this.renderer = renderer;

            // Khối đa diện 3D nổi nhẹ
            const geo = new THREE.IcosahedronGeometry(1.15, 0);
            const mat = new THREE.MeshStandardMaterial({
                color: 0xffc93c,
                emissive: 0x7a2a00,
                roughness: 0.25,
                metalness: 0.45,
                wireframe: false
            });
            const gem = new THREE.Mesh(geo, mat);
            gem.position.set(2.2, 0.1, 0);
            scene.add(gem);

            // Hạt không gian nhẹ (giảm số lượng trên thiết bị yếu)
            const cores = navigator.hardwareConcurrency || 4;
            const count = cores <= 4 ? 36 : 70;
            const pGeo = new THREE.BufferGeometry();
            const positions = new Float32Array(count * 3);
            for (let i = 0; i < count; i++) {
                positions[i * 3] = (Math.random() - 0.5) * 12;
                positions[i * 3 + 1] = (Math.random() - 0.5) * 5;
                positions[i * 3 + 2] = (Math.random() - 0.5) * 4;
            }
            pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
            const pMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.1, transparent: true, opacity: 0.75 });
            const particles = new THREE.Points(pGeo, pMat);
            scene.add(particles);

            const light1 = new THREE.DirectionalLight(0xffffff, 1.5);
            light1.position.set(3, 4, 5);
            scene.add(light1, new THREE.AmbientLight(0xffb3d9, 0.9));

            const onResize = () => {
                if (!host || !this.renderer) return;
                const w = host.clientWidth;
                const h = Math.max(host.clientHeight, 1);
                camera.aspect = w / h;
                camera.updateProjectionMatrix();
                this.renderer.setSize(w, h, false);
            };
            global.addEventListener("resize", onResize);

            const animate = () => {
                if (!this.isRunning) return;
                if (!document.body.classList.contains("is-playing")) {
                    gem.rotation.x += 0.008;
                    gem.rotation.y += 0.012;
                    particles.rotation.y += 0.002;
                    renderer.render(scene, camera);
                }
                this.rafId = requestAnimationFrame(animate);
            };

            this.isRunning = true;
            animate();
        }

        setEnabled(enabled) {
            localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
            if (!enabled) {
                this.isRunning = false;
                if (this.rafId) cancelAnimationFrame(this.rafId);
                if (this.canvas) this.canvas.style.display = "none";
            } else if (this.canvas) {
                this.canvas.style.display = "block";
                if (!this.renderer) this.init();
            }
        }
    }

    global.HeroStage3D = HeroStage3D;
})(window);
