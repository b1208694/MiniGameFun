// Parse JavaScript files in src/ and scripts/ without spawning a child process.
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'espree';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', 'data', 'dist', '.git']);
const files = [];

function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(js|mjs)$/.test(e.name)) files.push(p);
  }
}
['src', 'scripts'].forEach((d) => fs.existsSync(path.join(ROOT, d)) && walk(path.join(ROOT, d)));

let failed = 0;
for (const f of files) {
  try {
    parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', loc: true });
  } catch (error) {
    failed++;
    console.error('Syntax error:', path.relative(ROOT, f) + '\n' + error.message);
  }
}
console.log(`[check] ${files.length} JavaScript files, ${failed} errors`);
process.exit(failed ? 1 : 0);
