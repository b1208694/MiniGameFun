// 6C.10: kiểm tra bố cục tự động cho 7 game × 4 cỡ màn × các màn (menu, đang chơi, kết quả, modal, phòng chờ).
// Chạy trong Portal (`/#<id>`) để có cả HUD nổi của Portal; ảnh lưu ở test-results/layout-audit/ (không commit).
// Chỉ chạy ở project "phone" (cảm ứng); tự đặt lại kích thước màn cho từng ca.
import fs from 'node:fs';
import { test, expect, GAMES } from './helpers.mjs';

const VIEWPORTS = [
  { name: '390x844', width: 390, height: 844 },
  { name: '800x360', width: 800, height: 360 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
];

// Phần tử được phép nhỏ hơn 44px (selector, lý do)
const SMALL_ALLOW = {
  '*': [
    ['.cell', 'ô cờ Caro: bàn 15x15, đã có chạm 2 lần để ngắm trước khi đặt'],
  ],
};

// Các màn "cưỡng bức": ẩn mọi màn cùng nhóm rồi hiện màn đích (không cần nối mạng/P2P)
const screen = (group, sel) => ({ force: { group, sel } });
const modal = (sel) => ({ modal: sel });
const SCREENS = {
  ghepthe: [
    { name: 'menu' }, { name: 'playing', play: (f) => f.locator('#gt-cta').click() },
    ...['level-select-modal', 'theme-modal', 'help-modal', 'privacy-modal', 'game-over-modal', 'win-modal', 'rewarded-ad-modal', 'share-modal']
      .map((id) => ({ name: id, ...modal('#' + id) })),
  ],
  tienganh1v1: [
    { name: 'menu' }, { name: 'playing', play: (f) => f.locator('#btn-play-bot').click() },
    { name: 'gameover', ...screen('.game-screen', '#screen-gameover') },
    { name: 'flashcard', ...screen('.game-screen', '#screen-flashcard') },
    ...['p2-setup-modal', 'skill-lab-modal', 'review-words-modal'].map((id) => ({ name: id, ...modal('#' + id) })),
  ],
  caro1v1: [
    { name: 'menu' },
    { name: 'playing', play: async (f) => { await f.locator('.mode-card[data-mode="vs_bot"]').click(); await f.locator('#btn-start-game').click(); } },
    { name: 'online-panel', ...modal('#online-panel') },
    { name: 'gameover', ...screen('.game-screen', '#screen-gameover') },
  ],
  hoctoan: [
    { name: 'menu' }, { name: 'playing', play: (f) => f.locator('#btn-blitz').click() },
    ...['map', 'gomso', 'split', 'result'].map((n) => ({ name: n, ...screen('.screen', '#screen-' + n) })),
  ],
  ransanmoi: [
    { name: 'menu' },
    { name: 'playing', play: async (f) => { await f.locator('.mode-card[data-mode="vs_bot"]').click(); await f.locator('#btn-start-game').click(); } },
    { name: 'room', ...screen('.game-screen', '#screen-room') },
    { name: 'result-modal', ...modal('#modal-result') },
  ],
  noitu: [
    { name: 'menu' },
    { name: 'playing', play: async (f) => { await f.locator('.mode-card[data-mode="vs_bot"]').click(); await f.locator('#btn-start-game').click(); } },
    { name: 'room', ...screen('.game-screen', '#screen-room') },
    { name: 'result-modal', ...modal('#modal-result') },
  ],
  chemtraicay: [
    { name: 'menu' },
    { name: 'playing', play: async (f) => { await f.locator('.mode-card[data-mode="classic"]').click(); await f.locator('#btn-start').click(); } },
    { name: 'pause', ...modal('#overlay-pause') },
    { name: 'over', ...screen('.game-screen', '#screen-over') },
  ],
};

// Chạy trong khung game. Trả về danh sách vi phạm.
function audit({ allowSmall, hud, minSize }) {
  const vw = window.innerWidth, vh = window.innerHeight;
  const out = [];
  const desc = (el) => {
    const txt = (el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 18);
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
      (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + (txt ? ` "${txt}"` : '');
  };
  if (document.documentElement.scrollWidth > vw + 1) out.push(`h-scroll: scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false;
    }
    return true;
  };
  // Vùng nhìn thấy thật của phần tử: cắt theo mọi tổ tiên có overflow ≠ visible (carousel/khung cuộn)
  const clipRect = (box) => {
    const r = box.getBoundingClientRect();
    let l = r.left, t = r.top, rt = r.right, b = r.bottom;
    for (let n = box.parentElement; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      const p = n.getBoundingClientRect();
      if (cs.overflowX !== 'visible') { l = Math.max(l, p.left); rt = Math.min(rt, p.right); }
      if (cs.overflowY !== 'visible') { t = Math.max(t, p.top); b = Math.min(b, p.bottom); }
    }
    return { left: l, top: t, right: rt, bottom: b, width: Math.max(0, rt - l), height: Math.max(0, b - t) };
  };
  const sel = 'button, [role=button], input:not([type=hidden]), select, textarea';
  const els = [...document.querySelectorAll(sel)].filter(visible);
  // checkbox/radio nằm trong nhãn: lấy cả nhãn làm vùng chạm
  const targets = els.map((el) => {
    const lab = el.closest('label');
    return { el, box: (lab && /checkbox|radio/.test(el.type || '') ? lab : el) };
  }).filter(({ el, box }) => {
    // Bỏ phần tử nằm sau lớp phủ/modal/màn sảnh che gần hết màn (chủ ý, người chơi không chạm được)
    const r = clipRect(box);
    if (r.width < 4 || r.height < 4) return false; // bị khung cuộn cắt hết
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > vw || cy > vh) return true;
    const top = document.elementFromPoint(cx, cy);
    if (!top || el.contains(top) || top.contains(el) || box.contains(top)) return true;
    // top nằm trong một lớp phủ lớn (modal/màn sảnh) mà phần tử không thuộc lớp đó → bị che có chủ ý
    for (let n = top; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const nr = n.getBoundingClientRect();
      if (nr.width * nr.height > 0.6 * vw * vh && getComputedStyle(n).position !== 'static' && !n.contains(el)) return false;
    }
    return true;
  });
  const isFixedish = (el) => {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const p = getComputedStyle(n).position;
      if (p === 'fixed' || p === 'absolute' || p === 'sticky') return true;
    }
    return false;
  };
  // 1) kích thước chạm
  for (const { el, box } of targets) {
    const r = box.getBoundingClientRect();
    if ((r.width < minSize - 0.5 || r.height < minSize - 0.5) && !allowSmall.some((s) => el.matches(s) || box.matches(s)))
      out.push(`small: ${desc(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  }
  // 2) tràn ngang
  for (const { el, box } of targets) {
    const r = box.getBoundingClientRect();
    let inScrollX = false;
    for (let n = box.parentElement; n && n !== document.body; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth) { inScrollX = true; break; }
    }
    if (!inScrollX && (r.right > vw + 1 || r.left < -1)) out.push(`off-x: ${desc(el)} [${Math.round(r.left)}..${Math.round(r.right)}] vw=${vw}`);
  }
  // 3) chồng nhau giữa các điều khiển cố định/tuyệt đối + chồng HUD Portal
  const fixed = targets.filter((t) => isFixedish(t.el));
  for (let i = 0; i < fixed.length; i++) for (let j = i + 1; j < fixed.length; j++) {
    const a = fixed[i].box, b = fixed[j].box;
    if (a.contains(b) || b.contains(a)) continue;
    const ra = clipRect(a), rb = clipRect(b);
    const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
    // Hai phần tử gần trùng khít (bộ thẻ xếp chồng kiểu bộ bài): chỉ thẻ trên cùng chạm được, không tính
    const small = Math.min(ra.width * ra.height, rb.width * rb.height);
    if (small > 0 && w * h >= 0.9 * small && a.className === b.className) continue;
    // Hai mặt của thẻ lật (cùng lớp, cùng thẻ cha): chỉ một mặt hiện tại mỗi lúc
    if (a.className === b.className && a.parentElement && b.parentElement && a.parentElement.parentElement === b.parentElement.parentElement) continue;
    if (w > 3 && h > 3) out.push(`overlap: ${desc(a)} x ${desc(b)} (${Math.round(w)}x${Math.round(h)})`);
  }
  if (hud) for (const { el, box } of targets) {
    const r = clipRect(box);
    const w = Math.min(r.right, hud.right) - Math.max(r.left, hud.left), h = Math.min(r.bottom, hud.bottom) - Math.max(r.top, hud.top);
    if (w > 3 && h > 3) out.push(`portal-hud: ${desc(el)} (${Math.round(w)}x${Math.round(h)})`);
  }
  // 4) bị phần tử khác che (không nhận được chạm)
  for (const { el, box } of targets) {
    const r = clipRect(box);
    if (r.width < 4 || r.height < 4) continue; // bị cắt hết bởi khung cuộn
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cy < 0 || cx > vw || cy > vh) continue;
    const top = document.elementFromPoint(cx, cy);
    // Bị phủ bởi cả lớp phủ/modal/màn sảnh (che gần hết màn) là chủ ý, không tính
    if (top && top.className === el.className) continue; // bộ thẻ xếp chồng
    if (top && !(el.contains(top) || top.contains(el) || box.contains(top) || top.closest('label') === box)) out.push(`covered: ${desc(el)} by ${desc(top)}`);
  }
  // 5) cuộn tới được: kéo vào giữa rồi phải nằm trọn trong màn
  for (const { el, box } of targets) {
    box.scrollIntoView({ block: 'center', inline: 'center' });
    const r = box.getBoundingClientRect();
    if (r.top < -1 || r.bottom > vh + 1 || r.left < -1 || r.right > vw + 1) out.push(`unreachable: ${desc(el)} top=${Math.round(r.top)} bottom=${Math.round(r.bottom)} vh=${vh}`);
  }
  return out;
}

test.describe.configure({ mode: 'parallel' });

for (const id of GAMES) {
  for (const vp of VIEWPORTS) {
    test(`layout ${id} @ ${vp.name}`, async ({ page, errors }, testInfo) => {
      test.skip(testInfo.project.name !== 'phone', 'layout-audit tự đặt cỡ màn, chỉ chạy một project');
      test.setTimeout(90_000);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const dir = 'test-results/layout-audit';
      fs.mkdirSync(dir, { recursive: true });
      const problems = [];
      await page.goto('/#' + id);
      await expect(page.locator('#game-frame')).toBeVisible();
      await expect.poll(() => page.evaluate((g) => (window.__bridge || []).some((m) => m.type === 'GAME_READY' && m.payload.gameId === g), id)).toBe(true);
      const frame = await (await page.locator('#game-frame').elementHandle()).contentFrame();
      const f = page.frameLocator('#game-frame');
      if (id === 'noitu') await expect(f.locator('#screen-menu')).toBeVisible(); // đợi nạp từ điển
      await expect(page.locator('#player-hud')).toHaveClass(/is-collapsed/); // HUD Portal mặc định thu gọn khi vào game
      await page.waitForTimeout(900); // chờ HUD thu gọn xong và bridge gửi lại hudOffset
      // Tắt hoạt ảnh để đo ổn định
      await frame.addStyleTag({ content: '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important}' });
      const screens = [...SCREENS[id].filter((sc) => !sc.play), ...SCREENS[id].filter((sc) => sc.play)]; // màn "đang chơi" cuối cùng
      for (const sc of screens) {
        // Lưu lại để trả về như cũ sau khi cưỡng bức màn/modal
        await frame.evaluate(() => { window.__snap = [...document.querySelectorAll('*')].map((el) => [el, el.getAttribute('class'), el.getAttribute('style'), el.hasAttribute('hidden')]); });
        if (sc.play) { await sc.play(f); await page.waitForTimeout(600); }
        if (sc.force) {
          await frame.evaluate(({ group, sel }) => {
            const target = document.querySelector(sel);
            document.querySelectorAll(group).forEach((el) => { el.classList.toggle('hidden', el !== target); el.classList.toggle('active', el === target); });
          }, sc.force);
          await page.waitForTimeout(300);
        }
        if (sc.modal) {
          await frame.evaluate((sel) => { const el = document.querySelector(sel); el.classList.remove('hidden'); el.removeAttribute('hidden'); el.style.display = ''; }, sc.modal);
          await page.waitForTimeout(300);
        }
        const hud = await page.evaluate(() => {
          const h = document.getElementById('player-hud');
          if (!h) return null;
          const r = h.getBoundingClientRect();
          return r.width > 0 ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null;
        });
        await page.screenshot({ path: `${dir}/${id}-${vp.name}-${sc.name}.png` });
        const allowSmall = [...SMALL_ALLOW['*'], ...(SMALL_ALLOW[id] || [])].map((a) => a[0]);
        const list = await frame.evaluate(audit, { allowSmall, hud, minSize: 44 });
        for (const p of new Set(list)) problems.push(`[${sc.name}] ${p}`);
        await frame.evaluate(() => { for (const [el, c, st, h] of window.__snap || []) { if (c === null) el.removeAttribute('class'); else el.setAttribute('class', c); if (st === null) el.removeAttribute('style'); else el.setAttribute('style', st); el.toggleAttribute('hidden', h); } document.querySelectorAll('*').forEach((el) => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } }); });
      }
      expect(problems, `\n${problems.join('\n')}\n`).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}
