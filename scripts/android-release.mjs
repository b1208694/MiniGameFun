/**
 * android-release.mjs — APK phát hành (ký khóa chính thức). Chạy trong terminal thật vì có hỏi mật khẩu.
 *
 *   npm run android:key       tạo khóa ký (một lần duy nhất; keytool tự hỏi mật khẩu)
 *   npm run android:release   build dist → cap sync → assembleRelease → kiểm chữ ký → release/MiniGameHub.apk
 *
 * Khóa nằm NGOÀI kho mã: ~/.minigamehub/minigamehub-release.jks (đổi bằng biến MINIGAMEHUB_KEYSTORE).
 * Mật khẩu chỉ truyền qua biến môi trường cho tiến trình con, không ghi ra đĩa. Mất khóa/mật khẩu = không cập nhật đè được app đã phát hành.
 * Số phiên bản: android/version.properties (VERSION_CODE phải tăng ở mỗi lần phát hành).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WIN = process.platform === 'win32';
const ALIAS = 'minigamehub';
const KEYSTORE = path.resolve(process.env.MINIGAMEHUB_KEYSTORE || path.join(os.homedir(), '.minigamehub', 'minigamehub-release.jks'));
const die = (msg) => { console.error('\n[android] ' + msg); process.exit(1); };

function findJdk21() {
  const jdks = path.join(os.homedir(), '.jdks');
  const list = [process.env.JAVA_HOME, 'D:\\opt\\jdk-21', ...(fs.existsSync(jdks) ? fs.readdirSync(jdks).map((d) => path.join(jdks, d)) : [])];
  const hit = list.find((d) => {
    try { return /JAVA_VERSION="21\b/.test(fs.readFileSync(path.join(d, 'release'), 'utf8')); } catch (_) { return false; }
  });
  return hit || die('Không tìm thấy JDK 21. Đặt JAVA_HOME trỏ tới JDK 21 rồi chạy lại.');
}
function findSdk() {
  const list = [process.env.ANDROID_HOME, 'D:\\Android\\Sdk', path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk')];
  return list.find((d) => d && fs.existsSync(path.join(d, 'build-tools'))) || die('Không tìm thấy Android SDK. Đặt ANDROID_HOME rồi chạy lại.');
}
/** Hỏi mật khẩu, không hiện ký tự ra màn hình. */
function askPassword(label) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) die('Cần chạy trong terminal để nhập mật khẩu.');
  return new Promise((resolve) => {
    stdout.write(label);
    let v = '';
    stdin.setRawMode(true); stdin.resume(); stdin.setEncoding('utf8');
    const on = (s) => {
      for (const c of s) {
        if (c === '\u0003') { stdout.write('\n'); process.exit(130); }
        if (c === '\r' || c === '\n') { stdin.setRawMode(false); stdin.pause(); stdin.off('data', on); stdout.write('\n'); resolve(v); return; }
        if (c === '\b' || c === '\u007f') v = v.slice(0, -1); else v += c;
      }
    };
    stdin.on('data', on);
  });
}

const jdk = findJdk21();
const keytool = path.join(jdk, 'bin', WIN ? 'keytool.exe' : 'keytool');

if (process.argv.includes('--new-key')) {
  if (fs.existsSync(KEYSTORE)) die(`Đã có khóa ở ${KEYSTORE}. Không tạo đè, vì app đã phát hành phải dùng đúng khóa cũ.`);
  fs.mkdirSync(path.dirname(KEYSTORE), { recursive: true });
  console.log('[android] Đặt mật khẩu cho khóa (ít nhất 6 ký tự, gõ hai lần, màn hình không hiện chữ).\n');
  const r = spawnSync(keytool, ['-genkeypair', '-keystore', KEYSTORE, '-storetype', 'PKCS12', '-alias', ALIAS,
    '-keyalg', 'RSA', '-keysize', '4096', '-validity', '10000', '-dname', 'CN=MiniGame Hub'], { stdio: 'inherit' });
  if (r.status !== 0 || !fs.existsSync(KEYSTORE)) die('Chưa tạo được khóa, hãy chạy lại.');
  console.log(`\n[android] Đã tạo khóa: ${KEYSTORE}`);
  console.log('[android] SAO LƯU NGAY file này (USB hoặc ổ lưu trữ riêng tư) và cất mật khẩu. Không đưa lên GitHub.');
  process.exit(0);
}

if (!fs.existsSync(KEYSTORE)) die(`Chưa có khóa ký (${KEYSTORE}). Chạy trước: npm run android:key`);
const password = process.env.MINIGAMEHUB_KEY_PASSWORD || await askPassword('Mật khẩu khóa ký: ');
const env = { ...process.env, JAVA_HOME: jdk, ANDROID_HOME: findSdk(), MINIGAMEHUB_KEYSTORE: KEYSTORE, MINIGAMEHUB_KEY_ALIAS: ALIAS, MINIGAMEHUB_KEY_PASSWORD: password };
delete env.ANDROID_SDK_ROOT;
const test = spawnSync(keytool, ['-list', '-keystore', KEYSTORE, '-alias', ALIAS, '-storepass:env', 'MINIGAMEHUB_KEY_PASSWORD'], { env, encoding: 'utf8' });
if (test.status !== 0) die('Không mở được khóa: sai mật khẩu hoặc file khóa hỏng.');

const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src', 'public', 'android/version.properties'], { cwd: ROOT, encoding: 'utf8' }).trim();
if (dirty) console.warn('[android] Lưu ý: có thay đổi chưa commit sẽ nằm trong APK:\n' + dirty);

// Bước web không cần biết mật khẩu
const webEnv = { ...env }; delete webEnv.MINIGAMEHUB_KEY_PASSWORD;
const run = (cmd, cwd, e) => { if (spawnSync(cmd, { cwd, env: e, stdio: 'inherit', shell: true }).status !== 0) die('Lỗi ở bước: ' + cmd); };
run('npm run cap:sync', ROOT, webEnv);
// --no-daemon: tiến trình nền của Gradle không giữ lại mật khẩu
run(`${WIN ? '.\\gradlew.bat' : './gradlew'} assembleRelease --no-daemon --console=plain -q`, path.join(ROOT, 'android'), env);

const built = path.join(ROOT, 'android/app/build/outputs/apk/release/app-release.apk');
if (!fs.existsSync(built)) die('Không thấy APK đã ký.');
const tools = path.join(env.ANDROID_HOME, 'build-tools');
const newest = fs.readdirSync(tools).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop();
const sign = spawnSync(path.join(jdk, 'bin', WIN ? 'java.exe' : 'java'), ['-jar', path.join(tools, newest, 'lib', 'apksigner.jar'), 'verify', '--print-certs', built], { encoding: 'utf8' });
if (sign.status !== 0) die('Chữ ký APK không hợp lệ:\n' + sign.stderr);
const out = path.join(ROOT, 'release', 'MiniGameHub.apk');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.copyFileSync(built, out);
const builtAt = new Date().toISOString();
const ver = fs.readFileSync(path.join(ROOT, 'android/version.properties'), 'utf8');
const get = (k) => (ver.match(new RegExp(`^${k}=(.+)$`, 'm')) || [])[1].trim();
console.log(`\n[android] Xong: ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)}MB), phiên bản ${get('VERSION_NAME')} (${get('VERSION_CODE')})`);
// Worker dùng file này để báo bản mới cho app đã cài (worker/app-version.js)
fs.writeFileSync(path.join(ROOT, 'worker/app-release.json'),
  JSON.stringify({ code: Number(get('VERSION_CODE')), name: get('VERSION_NAME'), size: fs.statSync(out).size, builtAt }, null, 2) + '\n');
console.log('[android] Đăng file này lên GitHub Releases, và commit + push worker/app-release.json để app đã cài tự báo có bản mới.');
console.log((sign.stdout.match(/.*certificate SHA-256.*/) || [''])[0]);
