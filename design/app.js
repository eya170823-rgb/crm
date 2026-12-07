(function () {
  var C = window.BD_CONFIG || {}, tel = String(C.phone || '').replace(/[^0-9]/g, '');
  document.querySelectorAll('.js-tel').forEach(function (a) { a.href = 'tel:' + tel; });
  document.querySelectorAll('.js-sms').forEach(function (a) { a.href = 'sms:' + tel; });
  document.querySelectorAll('.js-phone').forEach(function (e) { e.textContent = C.phone || ''; });
  document.querySelectorAll('.js-name').forEach(function (e) { e.textContent = C.name || ''; });
  document.querySelectorAll('.js-info').forEach(function (e) { e.textContent = [C.area, C.hours].filter(Boolean).join(' · '); });

  var all = [], kind = '', shown = 0, PAGE = 12;
  var grid = document.getElementById('grid'), empty = document.getElementById('empty'), more = document.getElementById('more');
  var KIND = function (k) { return /화장|욕실/.test(k) ? '화장실' : /철거/.test(k) ? '철거' : /수리|보수/.test(k) ? '수리' : k; };

  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function list() { return all.filter(function (p) { return !kind || KIND(p.kind) === kind; }); }
  function render(reset) {
    if (reset) { grid.innerHTML = ''; shown = 0; }
    var L = list(), part = L.slice(shown, shown + PAGE);
    part.forEach(function (p) {
      var d = document.createElement('div'); d.className = 'ph';
      d.innerHTML = '<img loading="lazy" alt="' + esc(KIND(p.kind) + ' ' + p.caption) + '" src="' + esc(p.thumb) + '">' +
        '<span class="tag">' + esc(KIND(p.kind)) + (p.stage ? ' · ' + esc(p.stage) : '') + '</span>' + (p.caption ? '<span class="cap">' + esc(p.caption) + '</span>' : '');
      d.onclick = function () { open(p); };
      grid.appendChild(d);
    });
    shown += part.length;
    empty.hidden = L.length > 0;
    more.hidden = shown >= L.length;
  }
  more.onclick = function () { render(false); };
  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.onclick = function () {
      document.querySelectorAll('.tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      kind = b.dataset.k || ''; render(true);
    };
  });

  var lb = document.getElementById('lb');
  function open(p) { lb.querySelector('img').src = p.img; lb.querySelector('p').textContent = [KIND(p.kind), p.stage, p.caption].filter(Boolean).join(' · '); lb.hidden = false; }
  lb.onclick = function (e) { if (e.target === lb || e.target.className === 'lb-x') { lb.hidden = true; lb.querySelector('img').src = ''; } };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') lb.hidden = true; });

  if (!C.galleryUrl) { render(true); return; }
  fetch(C.galleryUrl + (C.galleryUrl.indexOf('?') < 0 ? '?' : '&') + 'action=gallery')
    .then(function (r) { return r.json(); })
    .then(function (j) { all = (j && j.ok && j.result) || []; render(true); })
    .catch(function () { render(true); });
})();
