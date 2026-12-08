// E2E (U.1.4): chạy trên bản dist/ đã build, dùng Chrome cài sẵn trên máy (channel "chrome"), không tải trình duyệt riêng.
// Chạy: npm run test:e2e   (build rồi test)  ·  npx playwright test --ui  (xem trực quan)
import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT || 4175); // mỗi worktree/agent dùng cổng riêng

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    channel: process.env.PW_CHANNEL || 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
    { name: 'phone-landscape', use: { ...devices['Pixel 7'], viewport: { width: 800, height: 360 } } },
    { name: 'tablet', use: { viewport: { width: 1024, height: 768 }, hasTouch: true } },
    { name: 'desktop', use: { viewport: { width: 1366, height: 800 } } },
  ],
  webServer: {
    command: 'node scripts/dev.mjs --dist',
    env: { PORT: String(PORT), E2E_ALLOW_LOCAL_WS: '1' }, // online.spec: WebSocket tới máy chủ Realtime giả
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 20_000,
  },
});
