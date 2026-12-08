// U.7.5: Sinh mục CHANGELOG.md từ git log kể từ tag gần nhất.
// Dùng:
//   node scripts/changelog.mjs                    in mục mới ra màn hình (chưa ghi file)
//   node scripts/changelog.mjs --version v2.1.0   đặt tiêu đề mục (mặc định: "Chưa phát hành")
//   node scripts/changelog.mjs --write            chèn mục mới vào đầu CHANGELOG.md
//   node scripts/changelog.mjs --from v2.0.0      lấy commit từ tag/commit chỉ định (mặc định: tag gần nhất, không có tag thì toàn bộ)
// Nhóm theo tiền tố trước dấu ":" trong tiêu đề commit ("Offline UI: ..." -> nhóm "Offline UI"); không có thì vào "Khác".
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name) => { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; };
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();

let from = arg('--from');
if (!from) { try { from = git('describe', '--tags', '--abbrev=0'); } catch { from = ''; } }
const range = from ? `${from}..HEAD` : 'HEAD';
const raw = git('log', range, '--no-merges', '--pretty=format:%h%x09%s');
const commits = raw ? raw.split('\n').map((l) => { const [hash, ...s] = l.split('\t'); return { hash, subject: s.join('\t') }; }) : [];

const groups = new Map();
for (const c of commits) {
  const m = c.subject.match(/^([^:/.]{2,24}):\s+(.+)$/);
  const key = m ? m[1].trim() : 'Khác';
  const text = m ? m[2] : c.subject;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(`- ${text} (\`${c.hash}\`)`);
}

const version = arg('--version') || 'Chưa phát hành';
const date = new Date().toISOString().slice(0, 10);
let section = `## ${version} - ${date}\n\n`;
if (!commits.length) section += '_Không có thay đổi mới kể từ ' + (from || 'đầu lịch sử') + '._\n';
for (const [key, lines] of [...groups].sort((a, b) => (a[0] === 'Khác') - (b[0] === 'Khác') || a[0].localeCompare(b[0]))) {
  section += `### ${key}\n${lines.join('\n')}\n\n`;
}
section = section.replace(/\n+$/, '\n');

if (process.argv.includes('--write')) {
  const file = path.join(ROOT, 'CHANGELOG.md');
  const head = '# Changelog\n\nSinh bằng `node scripts/changelog.mjs --write` (xem RELEASE.md). Mục mới nhất ở trên cùng.\n\n';
  const old = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const body = old.startsWith('# Changelog') ? old.replace(/^# Changelog[^\n]*\n(?:\n[^#\n][^\n]*\n)*\n?/, '') : old;
  fs.writeFileSync(file, head + section + '\n' + body);
  console.log(`[changelog] Đã ghi mục "${version}" (${commits.length} commit, từ ${from || 'đầu lịch sử'}) vào CHANGELOG.md`);
} else {
  process.stdout.write(section);
}
