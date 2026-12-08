/**
 * test-android.mjs — Kiểm tra trên thiết bị Android thật/máy ảo qua ADB (Chrome trên máy).
 *
 * Cần: adb thấy thiết bị (`adb devices`), Chrome trên máy, bản build đang chạy ở máy tính:
 *   PORT=4200 node scripts/dev.mjs --dist      (cửa sổ khác)
 *   adb reverse tcp:4200 tcp:4200              (máy truy cập localhost:4200 của máy tính)
 *   node scripts/test-android.mjs [--serial=<id>] [--port=4200] [--out=test-results/android]
 * Script tự mở Chrome trên máy bằng adb, nối vào DevTools (adb forward tcp:9333 localabstract:chrome_devtools_remote).
 * Cần adb trong PATH, hoặc đặt biến ADB=<đường dẫn adb>.
 * Chế độ APK: `node scripts/test-android.mjs --apk` — mở app Capacitor đã cài (bản debug, WebView cho gỡ lỗi),
 * nối vào WebView (localabstract:webview_devtools_remote_<pid>), nội dung chạy từ https://localhost trong APK, không cần máy chủ.
 *
 * Kiểm: sảnh tải không lỗi JS, không cuộn ngang; mở từng game (dọc + ngang): GAME_READY, khung game phủ ≥ 96% vùng an toàn của màn hình
 * khi đang chơi, không lỗi JS trong iframe; chạm thật (tap) vào thẻ game; Service Worker đăng ký được. Chụp ảnh từng bước.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from '@playwright/test';

const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const PORT = Number(arg('port', 4200));
const OUT = arg('out', 'test-results/android');
const SERIAL = arg('serial', '');
const APK = process.argv.includes('--apk');
const APP_ID = 'asia.jienielab.minigamehub';
const BASE = APK ? 'https://localhost' : `http://localhost:${PORT}`;
const GAMES = ['ghepthe', 'tienganh1v1', 'caro1v1', 'hoctoan', 'ransanmoi', 'noitu', 'chemtraicay'];

fs.mkdirSync(OUT, { recursive: true });
const ADB = process.env.ADB || 'adb';
const adb = (...a) => execFileSync(ADB, [...(SERIAL ? ['-s', SERIAL] : []), ...a], { encoding: 'utf8' }).trim();
const shell = (cmd) => adb('shell', cmd);
let model = '';
try { model = shell('getprop ro.product.model') + ' / Android ' + shell('getprop ro.build.version.release'); } catch (_) {
  console.error('Không thấy thiết bị Android nào (adb devices).'); process.exit(2);
}
console.log(`[android] ${model}`);
if (APK) {
  shell(`am force-stop ${APP_ID}`);
  shell(`am start -n ${APP_ID}/.MainActivity`);
  await new Promise((r) => setTimeout(r, 6000));
  const pid = shell(`pidof ${APP_ID}`);
  if (!pid) { console.error('App chưa chạy: cài APK trước (adb install -r android/app/build/outputs/apk/debug/app-debug.apk)'); process.exit(2); }
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
} else {
  adb('reverse', `tcp:${PORT}`, `tcp:${PORT}`);
  shell("echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line");
  shell('am force-stop com.android.chrome');
  shell(`am start -n com.android.chrome/com.google.android.apps.chrome.Main -a android.intent.action.VIEW -d ${BASE}/`);
  await new Promise((r) => setTimeout(r, 6000));
  adb('forward', 'tcp:9333', 'localabstract:chrome_devtools_remote');
}

const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); };

async function setRotation(landscape) {
  shell('settings put system accelerometer_rotation 0');
  shell(`settings put system user_rotation ${landscape ? 1 : 0}`);
  await new Promise((r) => setTimeout(r, 1500));
}

const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const context = browser.contexts()[0];
const page = context.pages()[0] || await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
// Tài nguyên cùng máy chủ bị lỗi (404/500) — ghi rõ đường dẫn
page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) errors.push(`HTTP ${r.status()} ${r.url().slice(BASE.length)}`); });
// Hồ sơ khách sẵn tên, bỏ màn chào để đi thẳng vào kiểm tra
await page.addInitScript(() => {
  try {
    if (!localStorage.getItem('mg_onboarded')) localStorage.setItem('mg_onboarded', '1');
    const gp = JSON.parse(localStorage.getItem('mg_guest_profile') || '{}');
    if (!gp.nameSet) localStorage.setItem('mg_guest_profile', JSON.stringify(Object.assign(gp, { displayName: 'Máy Android', nameSet: true })));
  } catch (_) {}
  window.__bridge = [];
  window.addEventListener('message', (e) => { if (e.data && e.data.type) window.__bridge.push(e.data); });
});

for (const landscape of [false, true]) {
  const tag = landscape ? 'ngang' : 'doc';
  await setRotation(landscape);
  errors.length = 0;
  await page.goto(BASE + '/', { waitUntil: 'load' });
  await page.waitForSelector('.game-portal-card', { timeout: 20000 });
  const lobby = await page.evaluate(() => ({
    w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth,
    cards: document.querySelectorAll('.game-portal-card').length,
  }));
  await page.screenshot({ path: path.join(OUT, `sanh-${tag}.png`) });
  check(`[${tag}] sảnh: 7 thẻ game`, lobby.cards >= 7, `${lobby.cards} thẻ, viewport ${lobby.w}x${lobby.h}`);
  check(`[${tag}] sảnh: không cuộn ngang`, lobby.sw <= lobby.w + 1, `scrollWidth ${lobby.sw}`);

  for (const id of GAMES) {
    errors.length = 0;
    await page.goto(BASE + '/', { waitUntil: 'load' });
    await page.evaluate(() => { window.__bridge = []; });
    // Thẻ có thể được vẽ lại khi SW/cấu hình trả trạng thái: đợi yên rồi chạm, hụt thì thử lại
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.waitForTimeout(1200);
    const card = page.locator(`.game-portal-card[data-game-id="${id}"]`).first();
    for (let k = 0; k < 4; k++) {
      try {
        await card.scrollIntoViewIfNeeded({ timeout: 5000 });
        // Chạm như ngón tay: sự kiện touch qua CDP (đi đúng đường xử lý chạm của Chrome), không phải click chuột
        // Dải "Đã có bản mới" (nếu có) che nội dung: đóng trước. Đưa thẻ vào giữa và chọn điểm thực sự nằm trên thẻ.
        const pt = await page.evaluate((gid) => {
          const bar = document.getElementById('sw-update-bar'); if (bar) bar.remove();
          const card = document.querySelector(`.game-portal-card[data-game-id="${gid}"]`);
          // Chỉ nút "Chơi Ngay" và ảnh đầu thẻ mở game
          for (const el of [card.querySelector('.btn-play-game'), card.querySelector('.card-hero')]) {
            if (!el) continue;
            el.scrollIntoView({ block: 'center' });
            const r = el.getBoundingClientRect();
            const x = r.left + r.width / 2, y = r.top + r.height / 2;
            const hit = document.elementFromPoint(x, y);
            if (hit && el.contains(hit)) return { x, y };
          }
          return null;
        }, id);
        if (!pt) throw new Error('thẻ bị che, không có điểm chạm');
        const cdp = await context.newCDPSession(page);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [pt] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
        break;
      } catch (e) { if (k === 3) throw e; await page.waitForTimeout(800); }
    }
    let ready = false;
    try {
      await page.waitForFunction((gid) => (window.__bridge || []).some((m) => m.type === 'GAME_READY' && m.payload && m.payload.gameId === gid), id, { timeout: 25000 });
      ready = true;
    } catch (_) {}
    await page.waitForTimeout(800);
    const m = await page.evaluate(() => {
      const f = document.querySelector('iframe');
      const r = f ? f.getBoundingClientRect() : { width: 0, height: 0 };
      // Vùng an toàn (thanh cử chỉ / tai thỏ) được chừa có chủ đích: so với phần còn lại
      const p = document.createElement('div');
      p.style.cssText = 'position:fixed;inset:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);visibility:hidden';
      document.body.appendChild(p);
      const cs = getComputedStyle(p);
      const sw = innerWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const sh = innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      p.remove();
      return { playing: document.body.classList.contains('is-playing'), fw: r.width, fh: r.height, w: sw, h: sh };
    });
    const frame = page.frames().find((f) => f.url().includes(`/games/${id}/`));
    let inner = { sw: 0, w: 0 };
    if (frame) inner = await frame.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth })).catch(() => inner);
    await page.screenshot({ path: path.join(OUT, `${id}-${tag}.png`) });
    check(`[${tag}] ${id}: GAME_READY`, ready);
    check(`[${tag}] ${id}: khung game toàn màn hình`, m.playing && m.fw * m.fh >= 0.96 * m.w * m.h, `${Math.round(m.fw)}x${Math.round(m.fh)} / ${m.w}x${m.h}`);
    check(`[${tag}] ${id}: game không cuộn ngang`, inner.sw <= inner.w + 1, `scrollWidth ${inner.sw} / ${inner.w}`);
    check(`[${tag}] ${id}: không lỗi JS`, errors.length === 0, errors.slice(0, 3).join(' | '));
  }
}

const sw = APK ? '' : await page.evaluate(async () => {
  if (!('serviceWorker' in navigator)) return 'không hỗ trợ';
  const reg = await navigator.serviceWorker.ready;
  return reg && reg.active ? 'đang chạy' : 'chưa chạy';
});
if (APK) {
  // Trong app: không đăng ký SW; xác nhận đang chạy dưới Capacitor native và có plugin Haptics
  const nat = await page.evaluate(() => ({ native: !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()), haptics: !!(window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics), sw: navigator.serviceWorker ? !!navigator.serviceWorker.controller : false }));
  check('Chạy trong app Capacitor (native)', nat.native, JSON.stringify(nat));
  check('Plugin Haptics có sẵn', nat.haptics);
  check('Không dùng Service Worker trong app', !nat.sw);
} else check('Service Worker', sw === 'đang chạy', sw);

await setRotation(false);
shell('settings put system accelerometer_rotation 1');
await browser.close().catch(() => {});
fs.writeFileSync(path.join(OUT, 'ket-qua.json'), JSON.stringify(results, null, 2));
const failed = results.filter((r) => !r.ok);
console.log(`\n[android] ${results.length - failed.length}/${results.length} đạt. Ảnh chụp: ${OUT}`);
process.exit(failed.length ? 1 : 0);
