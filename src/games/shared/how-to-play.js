// @ts-check
(function () {
  'use strict';
  function tr(key) { return window.MiniI18n.t(key); }
  function tv(text) { return window.MiniI18n.tv(text); }
  function attach(options) {
    options = options || {};
    if (document.querySelector('.howto-btn')) return;
    var sources = (options.sources || []).flatMap(function (selector) {
      try { return Array.from(document.querySelectorAll(selector)); } catch (_) { return []; }
    });
    sources = Array.from(new Set(sources));
    if (!sources.length) return;
    var markers = new Map();
    sources.forEach(function (el) {
      var marker = document.createComment('howto-source');
      el.parentNode.insertBefore(marker, el);
      markers.set(el, marker);
      el.classList.add('howto-source');
    });
    var header = document.querySelector(options.headerTarget || 'header');
    if (!header) return;
    var button = document.createElement('button');
    button.type = 'button'; button.className = 'howto-btn';
    if (options.buttonLabel) button.textContent = tv(options.buttonLabel); else { button.textContent = tr('howto.button'); button.setAttribute('data-i18n', 'howto.button'); }
    button.setAttribute('aria-haspopup', 'dialog');
    var sound = header.querySelector('#btn-sound, #btn-sound-menu, #btn-sound-toggle, [title*="âm thanh"], [aria-label*="Sound"]');
    (sound && sound.parentNode ? sound.parentNode : header).insertBefore(button, sound || null);
    var overlay = document.createElement('div');
    overlay.className = 'howto-modal'; overlay.hidden = true;
    overlay.innerHTML = '<section class="howto-dialog" role="dialog" aria-modal="true" aria-labelledby="howto-title" tabindex="-1"><header class="howto-head"><h2 id="howto-title"></h2><button type="button" class="howto-close" aria-label="Đóng" data-i18n-attr="aria-label:common.close">×</button></header><div class="howto-body"></div></section>';
    document.body.appendChild(overlay);
    if (options.title) overlay.querySelector('h2').textContent = tv(options.title); else { overlay.querySelector('h2').textContent = tr('howto.title'); overlay.querySelector('h2').setAttribute('data-i18n', 'howto.title'); }
    var body = overlay.querySelector('.howto-body'), dialog = overlay.querySelector('.howto-dialog');
    // Hướng dẫn từng bước (chung cho mọi game): mỗi <li> trong nội dung là một bước; bước hiện tại được tô sáng, các bước khác mờ đi.
    var nav = document.createElement('div'); nav.className = 'howto-nav'; nav.hidden = true;
    nav.innerHTML = '<button type="button" class="howto-prev" data-i18n="howto.prev">‹ Trước</button><span class="howto-count" aria-live="polite"></span><button type="button" class="howto-next" data-i18n="howto.next">Tiếp ›</button><button type="button" class="howto-all"></button>';
    dialog.appendChild(nav);
    window.MiniI18n.apply(overlay);
    var steps = [], cur = 0, stepMode = false;
    function paintStep() {
      steps.forEach(function (li, i) { li.classList.toggle('howto-step-current', stepMode && i === cur); li.classList.toggle('howto-step-dim', stepMode && i !== cur); });
      body.classList.toggle('howto-stepping', stepMode);
      nav.querySelector('.howto-count').textContent = stepMode ? (cur + 1) + ' / ' + steps.length : '';
      /** @type {HTMLButtonElement} */ (nav.querySelector('.howto-prev')).disabled = !stepMode || cur === 0;
      /** @type {HTMLButtonElement} */ (nav.querySelector('.howto-next')).disabled = !stepMode || cur === steps.length - 1;
      nav.querySelector('.howto-all').textContent = stepMode ? tr('howto.all') : tr('howto.steps');
      if (stepMode && steps[cur]) steps[cur].scrollIntoView({ block: 'center', behavior: 'auto' });
    }
    window.addEventListener('mg-lang-change', function () { paintStep(); });
    function go(d) { cur = Math.max(0, Math.min(steps.length - 1, cur + d)); paintStep(); }
    nav.querySelector('.howto-prev').addEventListener('click', function () { go(-1); });
    nav.querySelector('.howto-next').addEventListener('click', function () { go(1); });
    nav.querySelector('.howto-all').addEventListener('click', function () { stepMode = !stepMode; paintStep(); });
    function open() {
      sources.forEach(function (el) { el.classList.add('howto-moved'); body.appendChild(el); });
      steps = Array.from(body.querySelectorAll('li'));
      cur = 0; stepMode = steps.length >= 3 && steps.length <= 16; nav.hidden = steps.length < 3; paintStep();
      overlay.hidden = false; document.body.classList.add('howto-open'); /** @type {HTMLElement} */ (dialog).focus();
    }
    function close() {
      if (overlay.hidden) return;
      sources.forEach(function (el) {
        el.classList.remove('howto-moved');
        var marker = markers.get(el);
        if (marker && marker.parentNode) marker.parentNode.insertBefore(el, marker.nextSibling);
      });
      steps.forEach(function (li) { li.classList.remove('howto-step-current', 'howto-step-dim'); });
      body.classList.remove('howto-stepping'); stepMode = false; steps = [];
      overlay.hidden = true; document.body.classList.remove('howto-open'); button.focus();
    }
    button.addEventListener('click', open);
    overlay.querySelector('.howto-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) {
      if (overlay.hidden) return;
      if (e.key === 'Escape') close();
      else if (stepMode && e.key === 'ArrowRight') { go(1); e.preventDefault(); }
      else if (stepMode && e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
    });
  }
  window.HowToPlay = { attach: attach };
})();
