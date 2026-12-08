// U.1.4: chạy visual regression (opt-in). Dùng:
//   npm run test:visual                          so sánh với ảnh chuẩn đã commit (Windows)
//   npm run test:visual -- --update-snapshots    cập nhật ảnh chuẩn sau khi cố ý đổi giao diện
// Cần dist/ đã build (npm run build). Cổng: E2E_PORT (mặc định 4175).
import { spawnSync } from 'node:child_process';

const args = ['playwright', 'test', 'tests/e2e/visual.spec.mjs', '--project=desktop', '--project=phone', ...process.argv.slice(2)];
const r = spawnSync('npx', args, { stdio: 'inherit', shell: true, env: { ...process.env, VISUAL: '1' } });
process.exit(r.status ?? 1);
