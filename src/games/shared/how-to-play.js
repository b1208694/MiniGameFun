// @ts-check
(function () {
  'use strict';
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
    button.textContent = options.buttonLabel || '❓ Cách chơi';
    button.setAttribute('aria-haspopup', 'dialog');
    var sound = header.querySelector('#btn-sound, #btn-sound-menu, #btn-sound-toggle, [title*="âm thanh"], [aria-label*="Sound"]');
    (sound && sound.parentNode ? sound.parentNode : header).insertBefore(button, sound || null);
    var overlay = document.createElement('div');
    overlay.className = 'howto-modal'; overlay.hidden = true;
    overlay.innerHTML = '<section class="howto-dialog" role="dialog" aria-modal="true" aria-labelledby="howto-title" tabindex="-1"><header class="howto-head"><h2 id="howto-title"></h2><button type="button" class="howto-close" aria-label="Đóng">×</button></header><div class="howto-body"></div></section>';
    document.body.appendChild(overlay);
    overlay.querySelector('h2').textContent = options.title || 'Cách chơi';
    var body = overlay.querySelector('.howto-body'), dialog = overlay.querySelector('.howto-dialog');
    function open() {
      sources.forEach(function (el) { el.classList.add('howto-moved'); body.appendChild(el); });
      overlay.hidden = false; document.body.classList.add('howto-open'); /** @type {HTMLElement} */ (dialog).focus();
    }
    function close() {
      if (overlay.hidden) return;
      sources.forEach(function (el) {
        el.classList.remove('howto-moved');
        var marker = markers.get(el);
        if (marker && marker.parentNode) marker.parentNode.insertBefore(el, marker.nextSibling);
      });
      overlay.hidden = true; document.body.classList.remove('howto-open'); button.focus();
    }
    button.addEventListener('click', open);
    overlay.querySelector('.howto-close').addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !overlay.hidden) close(); });
  }
  window.HowToPlay = { attach: attach };
})();
