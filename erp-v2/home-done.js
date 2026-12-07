/* ------------------------------------------------------------------
 * home-done.js — 홈(대시보드)에 '계약완료' 매물 목록을 덧붙임
 * 2026-12-07 대표 지시: "계약완료 처리한 건은 대시보드에 써 줘"
 *
 *   · 앱 코드(assets/)와 메뉴·동선은 그대로 두고, 홈 KPI 카드 바로 아래에
 *     카드 하나를 얹는다(계약일·건물/호실·지번·담당자·거래유형/금액).
 *   · 줄을 누르면 매물관리 화면이 그 매물번호로 걸러 열린다(앱의 erp.findQ 사용).
 *   · 데이터는 앱이 이미 받아 IndexedDB(breeze-erp2-cache > tables)에 저장해 둔
 *     '매물관리|<토큰해시>' 행을 그대로 읽는다. 없을 때만 GAS API를 한 번 부른다.
 *     → 화면에 보이는 값과 대시보드 값이 어긋나지 않고, 추가 요청도 거의 없다.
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
  var MAX_ROWS = 6;          /* 처음에 보여 줄 줄 수(넘으면 '더 보기') */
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

  function isDone(r) { return s(r.status) === '계약완료'; }

  function ymd(v) {
    var t = s(v);
    var m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = t.match(/^(\d{2})-(\d{2})-(\d{2})/);
    if (m) return '20' + m[1] + '-' + m[2] + '-' + m[3];
    return '';
  }

  /* 계약일: 계약서 작성일시 → 계약일 → 수정일 → 접수일
   *   · 2020년 이전, 한 달 넘게 미래, 접수일보다 3일 넘게 앞선 값은 입력 오류로 보고 건너뛴다
   *     (예: 2026-10-26 접수 건에 계약서 작성일시가 '2025-11-25' 로 적힌 경우) */
  function plausible(d) {
    if (!d) return false;
    var t = Date.parse(d + 'T00:00:00');
    if (!isFinite(t)) return false;
    return t > Date.parse('2020-01-01T00:00:00') && t < Date.now() + 30 * 864e5;
  }

  function vsRecv(d, recv) {
    if (!recv) return true;
    var a = Date.parse(recv + 'T00:00:00'), b = Date.parse(d + 'T00:00:00');
    if (!isFinite(a) || !isFinite(b)) return true;
    return (b - a) / 864e5 >= -3;
  }

  function doneDate(r) {
    var recv = ymd(r.recvDate);
    function ok(d) { return !!d && plausible(d) && vsRecv(d, recv); }
    var c = ymd(r.ctMeet);
    if (ok(c)) return c;
    c = ymd(r.contractDate);
    if (ok(c)) return c;
    c = ymd(r.updatedAt);
    if (ok(c)) return c;
    return recv;
  }

  function shortAddr(v) {
    return clean(v)
      .replace(/제주특별자치도|제주도|서귀포시|제주시/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function thisMonth(D) {
    var now = new Date();
    var ym = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2);
    var n = 0;
    D.forEach(function (r) { if (doneDate(r).slice(0, 7) === ym) n++; });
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

  function subLine(r) {
    var parts = [];
    var ad = shortAddr(r.addr);
    if (ad) parts.push(ad);
    var ag = s(r.agentName);
    if (ag) parts.push(ag);
    return parts.join(' · ');
  }

  function buildSection() {
    var sec = el('section', 'hx-done');
    sec.setAttribute('data-hx', 'done');
    sec.setAttribute('aria-label', '계약완료 매물');

    var head = el('div', 'hx-done-h');
    head.appendChild(el('span', 'hx-title', '계약완료'));
    head.appendChild(el('span', 'hx-sub'));
    sec.appendChild(head);

    sec.appendChild(el('ul', 'hx-list'));
    return sec;
  }

  function paint(sec, D) {
    var next = '';
    D.slice().forEach(function (r) {
      next += s(r.id) + '|' + s(r.status) + '|' + doneDate(r) + '|' + s(r.price) + '/' + s(r.rentAmt) + ';';
    });
    next += '#' + expanded;
    if (next === sig) return;
    sig = next;

    var head = sec.querySelector('.hx-done-h');
    if (head) {
      var t = head.querySelector('.hx-title');
      if (t) {
        t.textContent = '계약완료 ';
        var em = el('em', null, D.length + '건');
        t.appendChild(em);
      }
      var sub = head.querySelector('.hx-sub');
      if (sub) {
        var mc = thisMonth(D);
        sub.textContent = mc > 0 ? '이번 달 ' + mc + '건' : '';
      }
    }

    var list = sec.querySelector('.hx-list');
    if (!list) return;
    while (list.firstChild) list.removeChild(list.firstChild);

    var show = expanded ? D : D.slice(0, MAX_ROWS);
    show.forEach(function (r) {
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
      dc.appendChild(el('small', null, d ? '계약' : '계약일'));
      a.appendChild(dc);

      var main = el('span', 'hx-main');
      var b = el('b', null, title(r));
      if (s(r.id)) {
        var idEl = el('i', 'hx-id', s(r.id));
        b.appendChild(idEl);
      }
      main.appendChild(b);
      var sl = subLine(r);
      if (sl) main.appendChild(el('small', null, sl));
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

    var old = sec.querySelector('.hx-more');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (D.length > MAX_ROWS) {
      var more = el('button', 'hx-more', expanded
        ? '접기 ▴'
        : '계약완료 ' + D.length + '건 모두 보기 ▾');
      more.type = 'button';
      more.addEventListener('click', function (ev) {
        ev.preventDefault();
        expanded = !expanded;
        sig = '';
        try { tick(); } catch (e) { }
      });
      sec.appendChild(more);
    }
  }

  function removeSection() {
    var secs = document.querySelectorAll('[data-hx="done"]');
    for (var i = 0; i < secs.length; i++) {
      if (secs[i].parentNode) secs[i].parentNode.removeChild(secs[i]);
    }
    sig = '';
  }

  function applyHome() {
    if (!onHome()) { removeSection(); return; }
    if (!rows) { refresh(false); return; }
    var D = rows.filter(isDone).sort(function (a, b) {
      var da = doneDate(a), db = doneDate(b);
      if (da !== db) {
        if (!da) return 1;
        if (!db) return -1;
        return da < db ? 1 : -1;
      }
      return s(b.recvDate).localeCompare(s(a.recvDate));
    });

    var anchor = document.querySelector('main .home-kpi');
    if (!anchor) return;
    if (!D.length) { removeSection(); return; }

    var sec = document.querySelector('[data-hx="done"]');
    if (!sec) sec = buildSection();
    if (sec.parentNode !== anchor.parentNode || sec.previousElementSibling !== anchor) {
      anchor.parentNode.insertBefore(sec, anchor.nextSibling);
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
    var D = (rows || []).filter(isDone).sort(function (a, b) {
      var da = doneDate(a), db = doneDate(b);
      if (da !== db) { if (!da) return 1; if (!db) return -1; return da < db ? 1 : -1; }
      return s(b.recvDate).localeCompare(s(a.recvDate));
    });
    return {
      onHome: onHome(),
      saved: rows ? rows.length : 0,
      done: D.length,
      order: D.map(function (r) {
        return s(r.id) + ' ' + doneDate(r) + ' [' + s(r.ctMeet) + '|' + s(r.contractDate) + '|' + s(r.updatedAt) + '|' + s(r.recvDate) + ']';
      }),
      rowsDrawn: document.querySelectorAll('.hx-done .hx-row').length,
      expanded: expanded
    };
  };
})();
