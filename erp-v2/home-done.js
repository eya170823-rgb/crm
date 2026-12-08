/* ------------------------------------------------------------------
 * home-done.js — 홈(대시보드)에 '🥕 당근 거래완료' 매물 목록을 덧붙임
 * 2026-12-07 대표 지시(2차): "당근부동산 거래완료 된 거를 표시해 달라"
 *   → 1차의 '계약완료' 카드를 대신해, 당근부동산에 올렸던 매물 중
 *     상태가 '거래완료'로 바뀐 건만 모아 보여 준다.
 *
 *   · 2026-12-09 대표 지시: "당근거래완료건 도 펼쳐서말고 위로"
 *                       "위에줄이 너무많아서 스크롤이길어짐"
 *     → KPI 아래 크게 펼쳐 두었던 카드를 내리고, 홈 상단 요약 줄(home-news) 안
 *       '🥕 당근 거래완료 34건 ▾' 한 줄 접힘으로 올린다. 누를 때만 목록이 펼쳐진다
 *       (완료일·건물/호실·지번·담당자·금액·당근 글번호).
 *   · 줄을 누르면 매물관리 화면이 그 매물번호로 걸러 열린다(앱의 erp.findQ 사용).
 *   · 데이터는 앱이 이미 받아 IndexedDB(breeze-erp2-cache > tables)에 저장해 둔
 *     '매물관리|<토큰해시>' 행을 그대로 읽는다. 없을 때만 GAS API를 한 번 부른다.
 *     → 화면에 보이는 값과 대시보드 값이 어긋나지 않고, 추가 요청도 거의 없다.
 *   · '당근에 올렸던 매물' 판별: 매물관리 adsFlat 의 daangn 토큰
 *     (예: daangn~5138128~2026-12-01 11:08~https://…) 또는 daangnNo.
 *     off:daangn~~… 처럼 내려간 기록도 '당근에 올렸던 매물'로 본다.
 *   · 개인정보(임대인·전화번호)는 정적 파일에 쓰지 않는다. 실시간 응답에서만 그린다.
 *   · document.body MutationObserver 금지(과거 흰 화면 장애 원인).
 *     900ms 가벼운 확인 + 값 비교 가드로만 따라간다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__hdLoaded) return;
  window.__hdLoaded = true;

  var HOME_RE = /\/erp-v2\/?$/;
  var POLL_MS = 900;
  var STALE_MS = 5 * 60e3;   /* 저장본이 이보다 오래되면 다시 읽는다 */

  var rows = null;           /* 매물관리 전체 행 */
  var rowsAt = 0;
  var loading = false;
  var expanded = false;
  var sig = '';              /* 마지막으로 그린 내용 지문(같으면 DOM 안 건드림) */

  function onHome() {
    try { return HOME_RE.test(location.pathname); } catch (e) { return false; }
  }

  function el(tag, cls, text) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (text != null) d.textContent = text;
    return d;
  }

  /* ---------------- 데이터: 앱이 저장해 둔 표 읽기 ---------------- */

  function openCache() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('breeze-erp2-cache', 1);
        r.onupgradeneeded = function () {
          try { r.result.createObjectStore('tables'); } catch (e) { }
        };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  }

  function fromCache() {
    return openCache().then(function (db) {
      if (!db) return null;
      return new Promise(function (res) {
        try {
          var store = db.transaction('tables', 'readonly').objectStore('tables');
          var kq = store.getAllKeys();
          kq.onsuccess = function () {
            var keys = (kq.result || []).filter(function (k) {
              return String(k).indexOf('매물관리|') === 0;
            });
            if (!keys.length) { res(null); return; }
            var got = 0, best = null;
            keys.forEach(function (k) {
              var g = store.get(k);
              g.onsuccess = function () {
                got++;
                var v = g.result;
                if (v && Array.isArray(v.rows) && v.rows.length) {
                  if (!best || (v.savedAt || 0) > (best.savedAt || 0)) best = v;
                }
                if (got === keys.length) res(best);
              };
              g.onerror = function () {
                got++;
                if (got === keys.length) res(best);
              };
            });
          };
          kq.onerror = function () { res(null); };
        } catch (e) { res(null); }
      });
    }).catch(function () { return null; });
  }

  function ls(k) {
    try { return localStorage.getItem(k) || ''; } catch (e) { return ''; }
  }

  /* 저장본이 없을 때만: 앱과 같은 방식(GET getAll)으로 한 번 받아 온다 */
  function fromApi() {
    var url = ls('erp2_gas_url');
    var token = ls('erp2_api_token');
    if (!url || !token) return Promise.resolve(null);
    var u = url + '?action=getAll&type=listings&compact=1&token=' + encodeURIComponent(token);
    return fetch(u, { cache: 'no-store' })
      .then(function (r) { return r.text(); })
      .then(function (t) {
        var j = JSON.parse(t);
        if (!j || j.ok === false) return null;
        if (Array.isArray(j.cols) && Array.isArray(j.rows)) {
          return j.rows.map(function (arr) {
            var o = {};
            for (var i = 0; i < j.cols.length; i++) o[j.cols[i]] = i < arr.length ? arr[i] : '';
            return o;
          });
        }
        return Array.isArray(j.data) ? j.data : null;
      })
      .catch(function () { return null; });
  }

  function refresh(force) {
    if (loading) return;
    if (!force && rows && Date.now() - rowsAt < STALE_MS) return;
    loading = true;
    fromCache()
      .then(function (c) { return (c && c.rows) || fromApi(); })
      .then(function (r) {
        if (!r) return;
        rows = r;
        rowsAt = Date.now();
      })
      .catch(function () { })
      .then(function () { loading = false; try { tick(); } catch (e) { } });
  }

  /* ---------------- 값 다듬기 ---------------- */

  function s(v) { return String(v == null ? '' : v).trim(); }

  /* 값이 '.', '-', '없음' 처럼 비어 있는 것과 같으면 '' 로 */
  function clean(v) {
    var t = s(v);
    if (!t || t === '.' || t === '-' || t === '없음') return '';
    return t;
  }

  function isDone(r) {
    return s(r.status).replace(/\s/g, '') === '거래완료';
  }

  /* 날짜 → 'YYYY-MM-DD'
   *   · '2026-12-07 08:08:00', '2026-11-30T21:26:28', '26-12-07'
   *   · 엑셀 일련번호(46358.34) 숫자로 오는 경우도 있어 함께 처리한다 */
  function ymd(v) {
    if (typeof v === 'number' && isFinite(v) && v > 20000) {
      var t = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5);
      if (!isNaN(t.getTime())) {
        return t.getUTCFullYear() + '-' + ('0' + (t.getUTCMonth() + 1)).slice(-2)
          + '-' + ('0' + t.getUTCDate()).slice(-2);
      }
      return '';
    }
    var x = s(v);
    var m = x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = x.match(/^(\d{2})-(\d{2})-(\d{2})$/);
    if (m) return '20' + m[1] + '-' + m[2] + '-' + m[3];
    return '';
  }

  function plausible(d) {
    if (!d) return false;
    var t = Date.parse(d + 'T00:00:00');
    if (!isFinite(t)) return false;
    return t > Date.parse('2020-01-01T00:00:00') && t < Date.now() + 7 * 864e5;
  }

  /* 완료일: 거래완료로 바꾼 시각(수정일) → 없으면 접수일 */
  function doneDate(r) {
    var u = ymd(r.updatedAt);
    if (plausible(u)) return u;
    var d = ymd(r.contractDate);
    if (plausible(d)) return d;
    var c = ymd(r.recvDate);
    if (plausible(c)) return c;
    return '';
  }

  /* 당근 광고 이력: adsFlat 토큰 / daangnNo 에서 글번호·주소를 뽑는다 */
  function dgInfo(r) {
    var raw = s(r.adsFlat);
    var no = '', url = '', off = false;
    if (raw) {
      raw.split('|').forEach(function (tok) {
        var t = tok.replace(/^\s*/, '');
        var isOff = false;
        if (t.indexOf('off:') === 0) { isOff = true; t = t.slice(4); }
        if (t.indexOf('daangn~') !== 0) return;
        var p = t.split('~');
        if (p[1] && /^\d{5,}$/.test(p[1]) && !no) no = p[1];
        if (p[3] && /^https?:\/\//.test(p[3]) && !url) url = p[3];
        if (isOff) off = true;
      });
    }
    var dn = s(r.daangnNo);
    if (dn) {
      var m = dn.match(/(\d{5,})/);
      if (m) { if (!no) no = m[1]; }
      else if (/^(daangn|당근)/.test(dn) && !no) { /* 번호 없이 표시만 */ }
    }
    var had = !!no || !!dn || /daangn/i.test(raw);
    if (!had) return null;
    return { no: no, url: url, off: off };
  }

  function shortAddr(v) {
    return clean(v)
      .replace(/제주특별자치도|제주도|서귀포시|제주시/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function todayStr() {
    var n = new Date();
    return n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
  }

  function countToday(D) {
    var t = todayStr(), n = 0;
    D.forEach(function (r) { if (doneDate(r) === t) n++; });
    return n;
  }

  function countWeek(D) {
    var from = Date.now() - 6 * 864e5;
    var n = 0;
    D.forEach(function (r) {
      var d = doneDate(r);
      if (!d) return;
      var t = Date.parse(d + 'T00:00:00');
      if (isFinite(t) && t >= new Date(from).setHours(0, 0, 0, 0)) n++;
    });
    return n;
  }

  function money(r) {
    var t = s(r.type);
    var p = clean(r.price);
    var q = clean(r.rentAmt);
    function ok(v) { return v && /[1-9]/.test(v); }
    if (!ok(p) && !ok(q)) return null;
    return { label: t ? t.charAt(0) : '', price: ok(p) ? p : '', rent: ok(q) ? q : '' };
  }

  /* ---------------- 그리기 ---------------- */

  function title(r) {
    var a = clean(r.apt), h = clean(r.addr2);
    if (a && h) return a + ' ' + h;
    if (a) return a;
    if (h) return h;
    return shortAddr(r.addr) || s(r.id);
  }

  function agentName(r) {
    var v = clean(r.agentName) || clean(r.adAgent) || clean(r.bldgAgent);
    return v.replace(/\s*\(?0\d{1,2}-?\d{3,4}-?\d{4}\)?/, '').trim();
  }

  function subLine(r, dg) {
    var parts = [];
    var ad = shortAddr(r.addr);
    if (ad) parts.push(ad);
    var ag = agentName(r);
    if (ag) parts.push(ag);
    return parts.join(' · ');
  }

  /* 접힌 한 줄 — 홈 상단 요약 줄(home-news)의 '새 소식' 접힘과 같은 모양.
   * 처음에는 제목·건수만 보이고, 누를 때만 그 자리에서 목록이 내려온다. */
  function buildSection() {
    sig = '';
    var fold = el('div', 'home-news-fold hx-done');
    fold.setAttribute('data-hx', 'dg-done');
    fold.setAttribute('aria-label', '당근 거래완료 매물');

    var head = el('button', 'home-news-fold-head hx-done-head');
    head.type = 'button';
    head.setAttribute('aria-expanded', 'false');
    head.setAttribute('aria-controls', 'hx-done-body');
    head.appendChild(el('span', 'hx-car', '🥕'));
    head.appendChild(el('b', 'home-news-title hx-title', '당근 거래완료'));
    head.appendChild(el('em', 'hx-total', '0건'));
    head.appendChild(el('span', 'hx-week'));
    head.appendChild(el('i', 'hx-caret', '▾'));
    head.addEventListener('click', function (ev) {
      ev.preventDefault();
      expanded = !expanded;
      sig = '';
      try { tick(); } catch (e) { }
    });
    fold.appendChild(head);

    var body = el('div', 'hx-done-body');
    body.id = 'hx-done-body';
    body.hidden = true;
    fold.appendChild(body);

    return fold;
  }

  function paint(sec, D) {
    var next = '';
    D.forEach(function (r) {
      var dg = dgInfo(r);
      next += s(r.id) + '|' + s(r.status) + '|' + doneDate(r) + '|' + s(r.price) + '/' + s(r.rentAmt)
        + '|' + (dg && dg.no ? dg.no : '') + ';';
    });
    next += '#' + (expanded ? 'E' : 'C');
    if (next === sig) return;
    sig = next;

    var total = sec.querySelector('.hx-total');
    if (total) total.textContent = D.length + '건';

    var week = sec.querySelector('.hx-week');
    if (week) {
      var td = countToday(D), wk = countWeek(D);
      week.textContent = td > 0
        ? '오늘 ' + td + '건'
        : (wk > 0 ? '최근 7일 ' + wk + '건' : '');
    }

    var head = sec.querySelector('.hx-done-head');
    if (head) head.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    var caret = sec.querySelector('.hx-caret');
    if (caret) caret.textContent = expanded ? '▴' : '▾';
    if (expanded) {
      if (sec.className.indexOf('is-open') < 0) sec.className += ' is-open';
    } else {
      sec.className = sec.className.replace(/\s*is-open/g, '');
    }

    var body = sec.querySelector('.hx-done-body');
    if (!body) return;
    while (body.firstChild) body.removeChild(body.firstChild);
    if (!expanded) { body.hidden = true; return; }
    body.hidden = false;

    var list = el('ul', 'hx-list');
    body.appendChild(list);

    D.forEach(function (r) {
      var dg = dgInfo(r);
      var li = el('li');
      var a = el('a', 'hx-row');
      a.href = '/crm/erp-v2/listings';
      a.title = title(r) + (s(r.id) ? ' (' + s(r.id) + ')' : '') + ' — 매물관리에서 열기';
      a.addEventListener('click', function () {
        try { sessionStorage.setItem('erp.findQ', s(r.id)); } catch (e) { }
      });

      var d = doneDate(r);
      var dc = el('span', 'hx-date' + (d ? '' : ' none'));
      dc.appendChild(el('b', null, d ? d.slice(5, 7).replace(/^0/, '') + '/' + d.slice(8, 10) : '—'));
      dc.appendChild(el('small', null, d ? '완료' : '완료일'));
      a.appendChild(dc);

      var main = el('span', 'hx-main');
      var b = el('b', null, title(r));
      if (s(r.id)) b.appendChild(el('i', 'hx-id', s(r.id)));
      main.appendChild(b);
      var sl = subLine(r, dg);
      var small = el('small');
      if (sl) small.appendChild(el('span', 'hx-subtxt', sl));
      if (dg && dg.no) {
        small.appendChild(el('span', 'hx-dg', '당근 ' + dg.no));
      } else if (dg) {
        small.appendChild(el('span', 'hx-dg off', '당근 올림'));
      }
      if (small.firstChild) main.appendChild(small);
      a.appendChild(main);

      var m = money(r);
      if (m) {
        var price = el('span', 'hx-money');
        if (m.label) price.appendChild(el('em', null, m.label));
        price.appendChild(document.createTextNode(m.price));
        if (m.rent) {
          price.appendChild(el('span', null, '/'));
          price.appendChild(document.createTextNode(m.rent));
        }
        a.appendChild(price);
      }

      li.appendChild(a);
      list.appendChild(li);
    });
  }

  function removeSection() {
    var secs = document.querySelectorAll('[data-hx="dg-done"]');
    for (var i = 0; i < secs.length; i++) {
      if (secs[i].parentNode) secs[i].parentNode.removeChild(secs[i]);
    }
    sig = '';
  }

  function pick() {
    var D = (rows || []).filter(function (r) { return isDone(r) && !!dgInfo(r); });
    D.sort(function (a, b) {
      var da = doneDate(a), db = doneDate(b);
      if (da !== db) {
        if (!da) return 1;
        if (!db) return -1;
        return da < db ? 1 : -1;
      }
      return s(b.recvDate).localeCompare(s(a.recvDate));
    });
    return D;
  }

  /* 홈 상단 요약 줄(home-news) 안, 짧은 요약 알약(공실예정) 바로 뒤에 앉힌다.
   *   · 휴대폰: 알약 칸이 2열이라 '공실예정 | 당근 거래완료'로 나란히 한 줄이 된다.
   *   · 넓은 화면: CSS order 로 '새 소식' 접힘 바로 위에 놓인다(home-done.css).
   * 요약 줄이 없는 화면이면 KPI 카드 위에 한 줄로 붙인다. */
  function applyHome() {
    if (!onHome()) { removeSection(); return; }
    if (!rows) { refresh(false); return; }
    var D = pick();

    var box = document.querySelector('main .home-news');
    var kpi = document.querySelector('main .home-kpi');
    if (!box && !kpi) return;
    if (!D.length) { removeSection(); return; }

    var sec = document.querySelector('[data-hx="dg-done"]');
    if (!sec) sec = buildSection();

    if (box) {
      if (sec.className.indexOf('hx-in-news') < 0) sec.className += ' hx-in-news';
      /* AI 업무비서 알약 앞(=짧은 요약 알약들 뒤)에 둔다 */
      var mark = null, kids = box.children, i;
      for (i = 0; i < kids.length; i++) {
        if (kids[i] !== sec && kids[i].classList
          && (kids[i].classList.contains('home-ai') || kids[i].classList.contains('home-news-fold'))) {
          mark = kids[i]; break;
        }
      }
      if (mark) {
        if (sec.parentNode !== box || sec.nextElementSibling !== mark) box.insertBefore(sec, mark);
      } else if (sec.parentNode !== box) {
        box.appendChild(sec);
      }
    } else {
      sec.className = sec.className.replace(/\s*hx-in-news/g, '');
      if (sec.parentNode !== kpi.parentNode || sec.nextElementSibling !== kpi) {
        kpi.parentNode.insertBefore(sec, kpi);
      }
    }
    paint(sec, D);
  }

  /* ---------------- 따라가기 ---------------- */

  var busy = false;
  function tick() {
    if (busy) return;
    busy = true;
    try {
      if (document.hidden) return;
      applyHome();
    } catch (e) {
      /* 화면에 영향 없이 조용히 넘어감 */
    } finally {
      busy = false;
    }
  }

  function boot() {
    try { refresh(true); } catch (e) { }
    /* 앱이 홈에서 매물관리를 받아 저장하면 한 번 더 맞춘다 */
    window.setTimeout(function () { try { refresh(true); } catch (e) { } }, 5000);
    setInterval(tick, POLL_MS);
    window.addEventListener('popstate', tick);
    window.addEventListener('hashchange', tick);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    window.addEventListener('erp-listing-saved', function () {
      /* 매물관리에서 저장하면 앱이 표를 다시 받아 저장한다 — 그 뒤에 한 번씩 다시 읽는다 */
      rows = null; rowsAt = 0;
      window.setTimeout(function () { try { refresh(true); } catch (e) { } }, 1200);
      window.setTimeout(function () { try { refresh(true); } catch (e) { } }, 4500);
    });
    window.addEventListener('erp-photo-count', function () { rowsAt = 0; });
  }

  boot();

  /* 확인용(읽기 전용) */
  window.__hdInfo = function () {
    var D = pick();
    var doneAll = (rows || []).filter(isDone);
    return {
      onHome: onHome(),
      saved: rows ? rows.length : 0,
      doneTotal: doneAll.length,
      dgDone: D.length,
      today: countToday(D),
      week: countWeek(D),
      ids: D.map(function (r) { return s(r.id); }),
      order: D.map(function (r) {
        var g = dgInfo(r);
        return s(r.id) + ' ' + doneDate(r) + ' [' + (g && g.no ? g.no : (g && g.off ? 'off' : '-')) + ']';
      }),
      rowsDrawn: document.querySelectorAll('.hx-done .hx-row').length,
      expanded: expanded
    };
  };
})();
