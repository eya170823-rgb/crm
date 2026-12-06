/* ------------------------------------------------------------------
 * ui-extra.js — 07 배지 탭 + 08 필터 칩 (2026-12-06 대표 지시)
 *   · ui-extra.css 와 짝을 이루는 아주 작은 덧붙임 파일. 앱 코드·assets 는 건드리지 않는다.
 *   · document.body 를 감시(MutationObserver)하지 않는다. (과거 흰 화면 장애 원인)
 *     building-extra.js · top-music.js 와 같은 방식 — 900ms 가벼운 확인 + 값 비교 가드.
 *
 *   1) 07 배지 탭
 *      메뉴의 '수집매물' 탭에 '거래완료 확인 필요 N건' 숫자를 파란 배지로 보여 준다.
 *      (앱이 이미 계산해 둔 값을 그 탭의 점(gone-dot) title 에  실어 두므로 그것만 읽는다)
 *      0건이면 배지를 감춘다.
 *   2) 08 필터 칩
 *      매물관리 목록 위에 [사진 있음][사진 없음][당근불][공실예정][초기화] 칩.
 *      표의 실제 값(사진수 칸·당근 아이콘의 on 클래스·진행상태 select)으로만 판별해
 *      여러 개를 동시에 켜면 모두 만족하는 줄만 남긴다. 기존 검색·조회·상태 필터 위에 얹힌다.
 *   · 모든 동작은 try/catch 로 감싸 화면·클릭에 영향이 없게 한다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__uxLoaded) return;
  window.__uxLoaded = true;

  var POLL_MS = 900;
  var LISTINGS_RE = /\/listings\/?$/;

  /* 08 — 켜고 끄는 조건 (표에서 정확히 판별되는 것만) */
  var state = { photo: false, nophoto: false, daangn: false, vacant: false };

  function el(tag, cls, text) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (text != null) d.textContent = text;
    return d;
  }

  function onListings() {
    return LISTINGS_RE.test(location.pathname);
  }

  /* ================================================================
   * 07. 메뉴 숫자 배지
   * ================================================================ */
  function pendingCount(dot) {
    if (!dot) return 0;
    var t = String(dot.getAttribute('title') || '') + ' ' + String(dot.getAttribute('aria-label') || '');
    if (t.indexOf('거래완료 확인 필요') < 0) return 0;
    var m = t.match(/(\d[\d,]*)\s*건/);
    if (!m) return 0;
    var n = parseInt(String(m[1]).replace(/,/g, ''), 10);
    return isFinite(n) && n > 0 ? n : 0;
  }

  function syncOneMenu(link) {
    var dot = link.querySelector('.gone-dot');
    var n = pendingCount(dot);
    var b = link.querySelector('.ux-badge');

    if (!n) {
      if (b && b.parentNode) b.parentNode.removeChild(b);
      if (dot && dot.classList.contains('ux-off')) dot.classList.remove('ux-off');
      return;
    }

    var label = '거래완료 확인 필요 ' + n + '건';
    if (!b) {
      b = el('span', 'ux-badge');
      b.setAttribute('role', 'status');
      if (dot && dot.parentNode === link) link.insertBefore(b, dot);
      else {
        var nw = link.querySelector('.sm-newwin');
        if (nw) link.insertBefore(b, nw);
        else link.appendChild(b);
      }
    }
    var txt = String(n);
    if (b.textContent !== txt) b.textContent = txt;
    if (b.title !== label) b.title = label;
    if (b.getAttribute('aria-label') !== label) b.setAttribute('aria-label', label);
    /* 빨간 점과 숫자가 겹쳐 보이지 않게 점은 감춘다(값은 숫자로 그대로 보인다) */
    if (dot && !dot.classList.contains('ux-off')) dot.classList.add('ux-off');
  }

  function applyBadge() {
    var links = document.querySelectorAll(
      'nav a.side-menu-item, a.side-menu-item, a.mobile-nav-item'
    );
    for (var i = 0; i < links.length; i++) {
      try {
        var a = links[i];
        var t = String(a.textContent || '');
        if (t.indexOf('수집매물') < 0) continue;
        syncOneMenu(a);
      } catch (e) { }
    }
  }

  /* ================================================================
   * 08. 매물관리 필터 칩
   * ================================================================ */
  var CHIP_DEFS = [
    { k: 'photo', label: '사진 있음', title: '사진수 칸에 사진이 있는 매물' },
    { k: 'nophoto', label: '사진 없음', title: '사진수 칸이 비었거나 임장예정·사진촬영·공실확인 인 매물' },
    { k: 'daangn', label: '당근불', title: '당근에 광고가 올라간 매물' },
    { k: 'vacant', label: '공실예정', title: '진행상태가 공실예정 인 매물' }
  ];

  function anyOn() {
    return state.photo || state.nophoto || state.daangn || state.vacant;
  }

  function frameOf() {
    var grids = document.querySelectorAll('.screen-grid');
    for (var i = 0; i < grids.length; i++) {
      var g = grids[i];
      if (g.querySelector('.data-grid table')) return g.parentNode;
    }
    return null;
  }

  function buildBar() {
    var frame = frameOf();
    if (!frame) return null;
    var grid = frame.querySelector('.screen-grid');
    if (!grid) return null;

    var bar = frame.querySelector('.ux-chips');
    if (bar && bar.getAttribute('data-ux') === 'chips') return bar;

    bar = el('div', 'ux-chips');
    bar.setAttribute('data-ux', 'chips');
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '매물 빠른 필터');

    CHIP_DEFS.forEach(function (c) {
      var b = el('button', 'ux-chip');
      b.type = 'button';
      b.setAttribute('data-ux-chip', c.k);
      b.setAttribute('aria-pressed', 'false');
      if (c.title) b.title = c.title;
      b.appendChild(el('span', 'ux-tick', '✓'));
      b.appendChild(el('span', null, c.label));
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        state[c.k] = !state[c.k];
        paintBar(bar);
        applyRows(true);
      });
      bar.appendChild(b);
    });

    var reset = el('button', 'ux-reset', '초기화');
    reset.type = 'button';
    reset.setAttribute('data-ux-reset', '1');
    reset.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      state = { photo: false, nophoto: false, daangn: false, vacant: false };
      paintBar(bar);
      applyRows(true);
    });
    bar.appendChild(reset);

    var sum = el('span', 'ux-sum');
    bar.appendChild(sum);

    frame.insertBefore(bar, grid);
    paintBar(bar);
    return bar;
  }

  function paintBar(bar) {
    if (!bar) return;
    var chips = bar.querySelectorAll('[data-ux-chip]');
    for (var i = 0; i < chips.length; i++) {
      var k = chips[i].getAttribute('data-ux-chip');
      var on = !!state[k];
      var cls = 'ux-chip' + (on ? ' on' : '');
      if (chips[i].className !== cls) chips[i].className = cls;
      var pressed = on ? 'true' : 'false';
      if (chips[i].getAttribute('aria-pressed') !== pressed) chips[i].setAttribute('aria-pressed', pressed);
    }
    var reset = bar.querySelector('[data-ux-reset]');
    if (reset) reset.disabled = !anyOn();
  }

  /* 표의 열 위치 — 머리글 이름으로 찾고, 없으면 광고 아이콘 칸 앞을 사진수 칸으로 본다 */
  function photoIndex(table) {
    var ths = table.querySelectorAll('thead th');
    for (var i = 0; i < ths.length; i++) {
      var t = String(ths[i].textContent || '').replace(/\s+/g, '');
      if (t.indexOf('사진수') === 0) return i;
    }
    return -1;
  }

  function photoCell(tr, idx) {
    var tds = tr.children;
    if (idx >= 0 && tds[idx]) return tds[idx];
    var ad = tr.querySelector('.st-cell');
    if (ad && ad.closest) {
      var td = ad.closest('td');
      if (td && td.previousElementSibling) return td.previousElementSibling;
    }
    return null;
  }

  function hasPhoto(cell) {
    if (!cell) return false;
    if (cell.querySelector('.no-photo')) return false;
    var t = String(cell.textContent || '').replace(/[,\s]/g, '');
    var m = t.match(/^(\d+)/);
    return !!(m && parseInt(m[1], 10) > 0);
  }

  function rowMatch(tr, idx) {
    if (state.photo || state.nophoto) {
      var hp = hasPhoto(photoCell(tr, idx));
      if (state.photo && !hp) return false;
      if (state.nophoto && hp) return false;
    }
    if (state.daangn && !tr.querySelector('.st-daangn.on')) return false;
    if (state.vacant) {
      var sel = tr.querySelector('select');
      if (!sel || String(sel.value) !== '공실예정') return false;
    }
    return true;
  }

  function applyRows(force) {
    if (!onListings()) return;
    var frame = frameOf();
    var bar = frame ? frame.querySelector('.ux-chips[data-ux="chips"]') : null;
    if (!frame) return;
    var table = frame.querySelector('.data-grid table');
    if (!table) return;

    var rows = table.querySelectorAll('tbody tr');
    var idx = photoIndex(table);
    var active = anyOn();
    var hidden = table.querySelectorAll('tbody tr[data-ux-hide="1"]');

    /* 아무 칩도 안 켜져 있고 감춰 둔 줄도 없으면 표는 건드리지 않는다 */
    if (!active && !hidden.length && !force) {
      if (bar) paintBar(bar);
      return;
    }

    var shown = 0;
    var total = 0;
    for (var i = 0; i < rows.length; i++) {
      var tr = rows[i];
      if (tr.className && String(tr.className).indexOf('data-grid-empty-row') >= 0) continue;
      total++;
      var ok = !active || rowMatch(tr, idx);
      if (ok) {
        shown++;
        if (tr.getAttribute('data-ux-hide') === '1') {
          tr.style.display = tr.getAttribute('data-ux-disp') || '';
          if (!tr.getAttribute('data-ux-disp')) tr.removeAttribute('style');
          tr.removeAttribute('data-ux-hide');
          tr.removeAttribute('data-ux-disp');
        }
      } else if (tr.getAttribute('data-ux-hide') !== '1') {
        tr.setAttribute('data-ux-disp', tr.style.display || '');
        tr.style.display = 'none';
        tr.setAttribute('data-ux-hide', '1');
      }
    }

    if (bar) {
      paintBar(bar);
      var sum = bar.querySelector('.ux-sum');
      if (sum) {
        if (active) {
          /* 손바닥 폭에서는 '15/269' 처럼 짧게 — 칩 줄이 한 화면에 들어오게 */
          var narrow = (window.innerWidth || 0) <= 430;
          var html = narrow
            ? '<b>' + shown + '</b>/' + total
            : '<b>' + shown + '</b> / ' + total + '건';
          if (sum.getAttribute('data-ux-txt') !== html) {
            sum.innerHTML = html;
            sum.setAttribute('data-ux-txt', html);
          }
        } else if (sum.innerHTML !== '') {
          sum.innerHTML = '';
          sum.setAttribute('data-ux-txt', '');
        }
      }
    }
  }

  /* ================================================================
   * 화면 따라가기 — 가벼운 확인(폴링)만, 값이 달라질 때만 DOM 수정
   * ================================================================ */
  var busy = false;
  var lastPath = '';

  function removeBarIfElsewhere() {
    if (onListings()) return;
    var bars = document.querySelectorAll('.ux-chips[data-ux="chips"]');
    for (var i = 0; i < bars.length; i++) {
      if (bars[i].parentNode) bars[i].parentNode.removeChild(bars[i]);
    }
  }

  function tick() {
    if (busy) return;
    busy = true;
    try {
      if (document.hidden) return;
      lastPath = location.pathname;
      applyBadge();
      if (onListings()) {
        buildBar();
        applyRows(false);
      } else {
        removeBarIfElsewhere();
      }
    } catch (e) {
      /* 화면에 영향 없이 조용히 넘어감 */
    } finally {
      busy = false;
    }
  }

  /* 앱이 표를 다시 그리면(조회·상태 변경·검색) 곧바로 한 번 더 맞춘다 */
  var bumpTimer = 0;
  function bump() {
    if (bumpTimer) window.clearTimeout(bumpTimer);
    bumpTimer = window.setTimeout(function () {
      bumpTimer = 0;
      try { tick(); } catch (e) { }
    }, 120);
  }

  function boot() {
    try { tick(); } catch (e) { }
    setInterval(tick, POLL_MS);
    window.addEventListener('popstate', tick);
    window.addEventListener('hashchange', tick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    window.addEventListener('focus', tick);
    document.addEventListener('click', function (ev) {
      try {
        var t = ev.target;
        if (!t || !t.closest) return;
        if (t.closest('.ux-chips')) return;
        if (t.closest('.data-grid') || t.closest('.screen-search') || t.closest('.screen-title-row') || t.closest('.mobile-nav') || t.closest('.side-menu')) bump();
      } catch (e) { }
    }, true);
    document.addEventListener('change', function (ev) {
      try {
        var t = ev.target;
        if (t && t.tagName === 'SELECT' && t.closest && t.closest('.data-grid')) bump();
      } catch (e) { }
    }, true);
  }

  boot();

  /* 확인용(읽기 전용) */
  window.__uxInfo = function () {
    var bar = document.querySelector('.ux-chips[data-ux="chips"]');
    return {
      onListings: onListings(),
      badge: (document.querySelector('.ux-badge') || {}).textContent || '',
      badgeCount: document.querySelectorAll('.ux-badge').length,
      chips: bar ? bar.querySelectorAll('[data-ux-chip]').length : 0,
      state: { photo: state.photo, nophoto: state.nophoto, daangn: state.daangn, vacant: state.vacant },
      hiddenRows: document.querySelectorAll('.data-grid tbody tr[data-ux-hide="1"]').length,
      rows: document.querySelectorAll('.data-grid tbody tr').length
    };
  };
})();
