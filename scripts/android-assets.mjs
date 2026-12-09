// Sinh icon (thường, tròn, adaptive) và ảnh splash cho dự án Android từ public/assets/icons/icon-512.png.
// Chạy: node scripts/android-assets.mjs (sau `npx cap add android`).
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const res = path.join(root, 'android/app/src/main/res');
const src = path.join(root, 'public/assets/icons/icon-512.png');
const BG = '#0B1021';
if (!fs.existsSync(res)) throw new Error('Chưa có android/: chạy `npx cap add android` trước');

const dens = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };

for (const [d, k] of Object.entries(dens)) {
  const dir = path.join(res, `mipmap-${d}`);
  const legacy = Math.round(48 * k);
  await sharp(src).resize(legacy, legacy).png().toFile(path.join(dir, 'ic_launcher.png'));
  const circle = Buffer.from(`<svg width="${legacy}" height="${legacy}"><circle cx="${legacy / 2}" cy="${legacy / 2}" r="${legacy / 2}"/></svg>`);
  await sharp(src).resize(legacy, legacy).composite([{ input: circle, blend: 'dest-in' }]).png().toFile(path.join(dir, 'ic_launcher_round.png'));
  // Adaptive: lớp trước 108dp; ảnh phủ kín lớp, launcher chỉ cắt phần giữa 72dp (khối tay cầm vẫn nằm trọn)
  const fg = Math.round(108 * k);
  await sharp(src).resize(fg, fg).png().toFile(path.join(dir, 'ic_launcher_foreground.png'));
}

// Themed icon (Android 13+): lớp đơn sắc là hình tay cầm tự vẽ, nền trong suốt; hệ thống tự nhuộm màu theo hình nền người dùng.
// Hình nằm trong vùng an toàn 66dp ở giữa ô 108dp.
const MONO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><path fill="#000" fill-rule="evenodd" d="
  M30 48 c0-7 5-12 12-12 h24 c7 0 12 5 12 12 l4 19 c1.2 6.5-3.5 10.5-8.5 8.5 c-4-1.6-6.5-6-10-6 H44.5 c-3.5 0-6 4.4-10 6 c-5 2-9.700-2-8.500-8.500 z
  M39 45 h3 v3.500 h3.500 v3 H42 v3.500 h-3 V51.500 h-3.500 v-3 H39 z
  M66 47 a3 3 0 1 0 0.010 0 z
  M72.500 53 a3 3 0 1 0 0.010 0 z"/></svg>`;
for (const [d, k] of Object.entries(dens)) {
  const fg = Math.round(108 * k);
  await sharp(Buffer.from(MONO_SVG), { density: 72 * k }).resize(fg, fg).png().toFile(path.join(res, `mipmap-${d}`, 'ic_launcher_monochrome.png'));
}
for (const name of ['ic_launcher', 'ic_launcher_round']) {
  fs.writeFileSync(path.join(res, 'mipmap-anydpi-v26', `${name}.xml`),
    `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>
</adaptive-icon>
`);
}

// Nền adaptive: cùng màu tối với splash
fs.writeFileSync(path.join(res, 'values/ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);

// Splash: nền tối, icon ở giữa (~28% cạnh ngắn)
for (const dir of fs.readdirSync(res).filter((d) => d === 'drawable' || /^drawable-(port|land)-/.test(d))) {
  const file = path.join(res, dir, 'splash.png');
  if (!fs.existsSync(file)) continue;
  const { width, height } = await sharp(file).metadata();
  const size = Math.round(Math.min(width, height) * 0.28);
  const icon = await sharp(src).resize(size, size).png().toBuffer();
  await sharp({ create: { width, height, channels: 4, background: BG } })
    .composite([{ input: icon, gravity: 'center' }]).png({ compressionLevel: 9, palette: true }).toFile(file + '.tmp');
  fs.renameSync(file + '.tmp', file);
}
console.log('[android-assets] Đã sinh icon + splash');
