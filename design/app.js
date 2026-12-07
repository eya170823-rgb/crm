(function () {
  var C = window.BD_CONFIG || {}, tel = String(C.phone || '').replace(/[^0-9]/g, '');
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  $$('.js-tel').forEach(function (a) { a.href = 'tel:' + tel; });
  $$('.js-sms').forEach(function (a) { a.href = 'sms:' + tel; });
  $$('.js-phone').forEach(function (e) { e.textContent = C.phone || ''; });
  $$('.js-area').forEach(function (e) { e.textContent = C.area || ''; });
  $$('.js-hours').forEach(function (e) { e.textContent = C.hours || ''; });
  var ft = [C.name, C.owner && '대표 ' + C.owner, C.address, C.bizNo && '사업자등록번호 ' + C.bizNo, C.phone && 'TEL ' + C.phone, C.email && 'E-MAIL ' + C.email].filter(Boolean);
  $('#ftInfo').innerHTML = ft.map(function (t) { return esc(t); }).join(' &nbsp;·&nbsp; ');

  /* header / menu */
  var hd = $('#hd'), ov = $('#ov'), mb = $('#menuBtn');
  window.addEventListener('scroll', function () { hd.classList.toggle('on', scrollY > 8); }, { passive: true });
  function menu(open) { ov.hidden = !open; mb.setAttribute('aria-expanded', open); document.body.style.overflow = open ? 'hidden' : ''; }
  mb.onclick = function () { menu(ov.hidden); };
  $$('#ov a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });

  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var KIND = function (k) { return /화장|욕실/.test(k) ? '화장실' : /철거/.test(k) ? '철거' : /수리|보수/.test(k) ? '수리' : (k || '기타'); };
  var title = function (p) { return p.caption || (KIND(p.kind) + (p.stage ? ' ' + p.stage + ' 사진' : ' 현장')); };

  /* gallery */
  var all = [], kind = '', shown = 0, cur = [], idx = 0, PAGE = 12;
  var grid = $('#grid'), empty = $('#empty'), more = $('#more');
  function list() { return all.filter(function (p) { return !kind || KIND(p.kind) === kind; }); }
  function render(reset) {
    if (reset) { grid.innerHTML = ''; shown = 0; }
    cur = list();
    cur.slice(shown, shown + PAGE).forEach(function (p, n) {
      var i = shown + n, b = document.createElement('button');
      b.className = 'pc'; b.type = 'button';
      b.innerHTML = '<div class="im"><img loading="lazy" alt="' + esc(KIND(p.kind) + ' ' + title(p)) + '" src="' + esc(p.thumb) + '"></div>' +
        '<div class="tt"><strong>' + esc(title(p)) + '</strong><time>' + esc(p.date) + '</time></div>' +
        '<div class="kd">' + esc(KIND(p.kind)) + (p.stage ? ' · ' + esc(p.stage) : '') + '</div>';
      b.onclick = function () { show(i); };
      grid.appendChild(b);
    });
    shown = Math.min(shown + PAGE, cur.length);
    empty.hidden = cur.length > 0; more.hidden = shown >= cur.length;
  }
  more.onclick = function () { render(false); };
  $$('.tabs button').forEach(function (b) {
    b.onclick = function () {
      $$('.tabs button').forEach(function (x) { x.classList.toggle('on', x === b); });
      kind = b.dataset.k || ''; render(true);
    };
  });
  function heroPics() {
    var by = { '철거': null, '수리': null, '화장실': null };
    all.forEach(function (p) { var k = KIND(p.kind); if (k in by && !by[k]) by[k] = p; });
    [['.hp1', '철거'], ['.hp2', '수리'], ['.hp3', '화장실']].forEach(function (m) {
      var p = by[m[1]], el = $('#heroPics ' + m[0]);
      if (p && el) { el.style.backgroundImage = 'url("' + p.thumb + '")'; el.classList.add('has'); }
    });
  }

  /* lightbox */
  var lb = $('#lb');
  function show(i) {
    idx = (i + cur.length) % cur.length; var p = cur[idx];
    lb.querySelector('img').src = p.img;
    lb.querySelector('figcaption').textContent = [KIND(p.kind), p.stage, p.caption].filter(Boolean).join(' · ');
    lb.hidden = false; document.body.style.overflow = 'hidden';
  }
  function hide() { lb.hidden = true; lb.querySelector('img').src = ''; document.body.style.overflow = ''; }
  lb.onclick = function (e) {
    var c = e.target.className;
    if (c === 'lb' || c === 'lb-x') hide();
    else if (/lb-p/.test(c)) show(idx - 1);
    else if (/lb-nx/.test(c)) show(idx + 1);
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { hide(); menu(false); }
    if (!lb.hidden && e.key === 'ArrowLeft') show(idx - 1);
    if (!lb.hidden && e.key === 'ArrowRight') show(idx + 1);
  });

  if (!C.galleryUrl) { render(true); return; }
  fetch(C.galleryUrl + (C.galleryUrl.indexOf('?') < 0 ? '?' : '&') + 'action=gallery')
    .then(function (r) { return r.json(); })
    .then(function (j) { all = (j && j.ok && j.result) || []; heroPics(); render(true); })
    .catch(function () { render(true); });
})();
