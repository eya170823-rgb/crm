/* ------------------------------------------------------------------
 * home-schedule.js — 홈(실적 달력)에 '일정 추가·수정·삭제'를 덧붙임
 * 2026-12-08 대표 지시: "ERP 홈 달력에 타임트리처럼 직접 추가·삭제 넣기"
 *
 *   · 앱 코드(assets/)·상단 메뉴·모바일 동선은 그대로 두고, 홈 달력 위에
 *     [+ 일정 추가] 한 줄과 날짜 칸의 색상 칩을 얹는다.
 *   · 날짜 칸을 누르면 그날의 일정(계약관리 자동 일정 + 직접 등록 일정)을
 *     보여 주는 시트가 열리고, 거기서 바로 추가·수정·삭제한다.
 *   · 저장은 기존 CRM 백엔드(Apps Script)가 이미 쓰는 '사무실일정' 탭을 그대로
 *     쓴다 — getAll(type=events) / upsert(type=events) / trash(type=events).
 *     직원들이 같은 화면을 보므로 별도 저장소를 만들지 않는다.
 *   · 계약관리에서 자동으로 생기는 계약·잔금·만기(60일 알림) 일정은 앱이 그리는
 *     그대로 두고 건드리지 않는다. 시트에서 지울 수 없게 '자동'으로 구분해 보여 준다.
 *   · document.body MutationObserver 금지(과거 흰 화면 장애 원인).
 *     900ms 가벼운 확인 + 값 비교 가드로만 따라간다.
 *   · 개인정보(임대인·전화번호)는 정적 파일에 쓰지 않는다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__hsLoaded) return;
  window.__hsLoaded = true;

  var POLL_MS = 900;
  var HOME_RE = /\/erp-v2\/?$/;
  var STALE_MS = 3 * 60e3;     /* 일정 저장본이 이보다 오래되면 다시 읽는다 */
  var ROWS_STALE_MS = 10 * 60e3;

  /* 구분 = 타임트리식 색상 칩 (계약=빨강 · 미팅=주황 · 임장=파랑 · 개인=초록 · 기타=보라) */
  var KINDS = [
    { k: '계약', c: 'ct' },
    { k: '미팅', c: 'mt' },
    { k: '임장', c: 'im' },
    { k: '개인', c: 'pr' },
    { k: '기타', c: 'et' }
  ];

  var S = {
    events: null, evAt: 0, evLoading: false,
    rows: null, rowsAt: 0, rowsLoading: false, rowsRev: 0,
    who: '', meId: '', staff: null,   /* staffList: id → 이름 */
    open: null,          /* 열려 있는 날짜 YYYY-MM-DD */
    view: 'list',        /* 'list' | 'form' */
    edit: null,          /* 수정 중인 일정 객체 */
    err: '', saving: false, askDel: false,
    rootEl: null,
    autoCache: {},       /* 날짜 → 자동 일정 (rowsRev 바뀌면 비운다) */
    cellSig: '',
    applying: false,
    diag: ''
  };

  function el(tag, cls, text) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (text != null) d.textContent = text;
    return d;
  }

  function onHome() {
    try { return HOME_RE.test(location.pathname); } catch (e) { return false; }
  }

  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

  /* ---------------- 값 다듬기 ---------------- */

  function s(v) { return String(v == null ? '' : v).trim(); }
  function pad2(v) { v = String(v); return v.length < 2 ? '0' + v : v; }

  function num(v) {
    var m = s(v).match(/-?\d+(\.\d+)?/);
    if (!m) return 0;
    var n = parseFloat(m[0]);
    return isFinite(n) ? n : 0;
  }

  /* 날짜 → 'YYYY-MM-DD' (엑셀 일련번호·'26-12-07'·ISO 모두) */
  function ymd(v) {
    if (typeof v === 'number' && isFinite(v) && v > 20000) {
      var t = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5);
      if (!isNaN(t.getTime())) {
        return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate());
      }
      return '';
    }
    var x = s(v);
    var m = x.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
    if (m) return m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
    m = x.match(/^(\d{2})[-./](\d{1,2})[-./](\d{1,2})$/);
    if (m) return '20' + m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
    return '';
  }

  function hhmm(v) {
    var m = s(v).match(/(\d{1,2}):(\d{2})/);
    if (!m) return '';
    var h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
    if (!isFinite(h) || h > 23 || !isFinite(mi) || mi > 59) return '';
    return pad2(h) + ':' + pad2(mi);
  }

  function addMonths(iso, n) {
    var p = s(iso).split('-');
    if (p.length < 3) return '';
    var y = +p[0], mo = +p[1], d = +p[2];
    if (!y || !mo || !d) return '';
    var t = new Date(y, mo - 1 + n, 1);
    var last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    t.setDate(Math.min(d, last));
    return t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate());
  }

  function addDays(iso, n) {
    var t = new Date(s(iso) + 'T00:00:00');
    if (isNaN(t.getTime())) return '';
    t.setDate(t.getDate() + n);
    return t.getFullYear() + '-' + pad2(t.getMonth() + 1) + '-' + pad2(t.getDate());
  }

  function todayStr() {
    var n = new Date();
    return n.getFullYear() + '-' + pad2(n.getMonth() + 1) + '-' + pad2(n.getDate());
  }

  function nowStr() {
    var n = new Date();
    return todayStr() + ' ' + pad2(n.getHours()) + ':' + pad2(n.getMinutes()) + ':' + pad2(n.getSeconds());
  }

  function md(d) { return s(d).slice(5, 7).replace(/^0/, '') + '/' + s(d).slice(8, 10); }

  function weekday(d) {
    var t = new Date(s(d) + 'T00:00:00');
    if (isNaN(t.getTime())) return '';
    return '일월화수목금토'.charAt(t.getDay());
  }

  /* ---------------- 백엔드 (기존 CRM GAS) ---------------- */

  function ls(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function gasUrl() { return ls('erp2_gas_url'); }
  function token() { return ls('erp2_api_token'); }

  function parseJson(t) {
    try { return JSON.parse(t); } catch (e) { return null; }
  }

  /* GAS 웹앱은 첫 요청(콜드 스타트)에 JSON 대신 HTML 안내면을 돌려주기도 한다.
     앱도 같은 까닭으로 3번까지 다시 부른다 — 똑같이 맞춘다. */
  function readJson(url, opt) {
    var attempt = 0;
    function once() {
      attempt++;
      return fetch(url, opt || { cache: 'no-store' })
        .then(function (r) {
          return r.text().then(function (t) { return { status: r.status, text: t }; });
        })
        .then(function (o) {
          var t = String(o.text || '').trim();
          if (t.charAt(0) === '{') {
            var j = parseJson(t);
            if (j) return j;
          }
          throw new Error('서버가 JSON 대신 다른 응답을 보냈습니다(HTTP ' + o.status + ')');
        })
        .catch(function (e) {
          if (attempt >= 3) throw e;
          return new Promise(function (res) { window.setTimeout(res, 500 * attempt); }).then(once);
        });
    }
    return once();
  }

  function rowsOf(j) {
    if (!j) return null;
    if (j.ok === false) return null;
    if (Array.isArray(j.cols) && Array.isArray(j.rows)) {
      if (!j.rows.length) return [];
      if (Array.isArray(j.rows[0])) {
        return j.rows.map(function (a) {
          var o = {};
          for (var i = 0; i < j.cols.length; i++) o[j.cols[i]] = i < a.length ? a[i] : '';
          return o;
        });
      }
      return j.rows;
    }
    var src = j.rows || j.data || j.result || j.list || null;
    if (Array.isArray(src)) return src;
    if (src && typeof src === 'object') {
      if (Array.isArray(src.rows) || Array.isArray(src.data)) return rowsOf(src);
    }
    return null;
  }

  function apiGetAll(type) {
    var u = gasUrl(), t = token();
    if (!u || !t) return Promise.resolve(null);
    var url = u + actionJoin(u) + 'action=getAll&type=' + encodeURIComponent(type) +
      '&token=' + encodeURIComponent(t);
    return readJson(url)
      .then(function (j) {
        if (!j) { S.diag = 'getAll ' + type + ': 빈 응답'; return null; }
        if (j.ok === false) { S.diag = 'getAll ' + type + ': ' + s(j.error); return null; }
        return rowsOf(j);
      })
      .catch(function (e) { S.diag = 'getAll ' + type + ': ' + ((e && e.message) || e); return null; });
  }

  function apiPing() {
    var u = gasUrl(), t = token();
    if (!u || !t) return Promise.resolve(null);
    var url = u + actionJoin(u) + 'action=ping&token=' + encodeURIComponent(t);
    return readJson(url)
      .then(function (j) { return j && j.ok !== false ? j : null; })
      .catch(function (e) { S.diag = 'ping: ' + ((e && e.message) || e); return null; });
  }

  function actionJoin(u) { return u.indexOf('?') < 0 ? '?' : '&'; }

  /* 로그인한 사람의 이름. ping 의 who 는 권한명('대표')이라 그대로 쓰지 않고,
     앱의 직원 명부(staffList)에서 ping 의 id 로 찾아 이름(예: 박정희소장)을 쓴다. */
  function staffName(id) {
    if (!id) return '';
    /* 백엔드는 대표 계정을 id 'admin'(권한명 '대표')으로 준다 — 앱도 이때 이름을 박정희소장으로 보여 준다 */
    if (id === 'admin') return '박정희소장';
    var m = S.staff && S.staff[id];
    if (!m || m === '대표') return '';
    return String(m);
  }

  function agentName() {
    var byId = staffName(S.meId);
    if (byId) return byId;
    var a = ls('erp2_last_account');
    return a && a !== '대표' ? a : '박정희소장';
  }

  /* 담당자 표시: 명부의 staff_… 번호면 이름으로 바꿔 보여 준다(옛 줄 포함) */
  function showAgent(a) {
    var v = s(a);
    if (!v) return '';
    return staffName(v) || v;
  }

  function refreshStaff() {
    if (S.staff) return;
    apiPost({ action: 'staffList' }).then(function (res) {
      var arr = Array.isArray(res.result) ? res.result : null;
      if (!arr) return;
      var map = {};
      arr.forEach(function (o) {
        if (o && o.id) map[String(o.id)] = String(o.name || o.id);
      });
      S.staff = map;
      /* 입력 중인 화면은 건드리지 않는다(치던 값이 날아가지 않게) */
      if (S.open && S.view === 'list') renderDrawer();
    });
  }

  function apiPost(body) {
    var u = gasUrl(), t = token();
    if (!u || !t) return Promise.resolve({ ok: false, error: '로그인이 필요합니다' });
    body.token = t;
    return readJson(u, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify(body),
      cache: 'no-store'
    })
      .then(function (j) {
        if (!j) return { ok: false, error: '서버 응답을 읽지 못했습니다' };
        if (j.ok === false) return { ok: false, error: s(j.error) || '저장하지 못했습니다' };
        var res = j.result || j.data || {};
        if (res && res.error) return { ok: false, error: s(res.error) };
        return { ok: true, result: res };
      })
      .catch(function (e) {
        S.diag = 'post ' + s(body.action) + ': ' + ((e && e.message) || e);
        return { ok: false, error: (e && e.message) || '통신 오류' };
      });
  }

  /* ---------------- 일정 읽기 ---------------- */

  /* 여러 날 일정은 사무실일정 시트가 endDate 칸을 저장하지 않는다(2026-12-08 확인).
     그래서 끝나는 날은 비고(note) 앞머리 표식 '[~YYYY-MM-DD]' 로 함께 남긴다. */
  var RANGE_RE = /^\[~(\d{4}-\d{2}-\d{2})\]\s*/;

  function splitNote(note) {
    var t = s(note);
    var m = t.match(RANGE_RE);
    if (!m) return { endDate: '', note: t };
    return { endDate: ymd(m[1]), note: t.replace(RANGE_RE, '') };
  }

  function normEvent(r) {
    var o = r || {};
    var date = ymd(o.date);
    if (!date) return null;
    var got = splitNote(o.note);
    var end = ymd(o.endDate) || got.endDate;
    if (!end || end < date) end = '';
    return {
      id: s(o.id),
      date: date,
      endDate: end,
      time: hhmm(o.time),
      endTime: hhmm(o.endTime),
      title: s(o.title) || '(제목 없음)',
      kind: s(o.kind) || '기타',
      agent: s(o.agent),
      listingId: s(o.listingId),
      note: got.note,
      updatedAt: s(o.updatedAt)
    };
  }

  function refreshEvents(force) {
    if (S.evLoading) return;
    if (!force && S.events && Date.now() - S.evAt < STALE_MS) return;
    S.evLoading = true;
    apiGetAll('events').then(function (rows) {
      if (rows) {
        var out = [];
        rows.forEach(function (r) {
          var e = normEvent(r);
          if (e && e.id) out.push(e);
        });
        S.events = out;
        S.evAt = Date.now();
      }
      S.evLoading = false;
      if (S.open && S.view === 'list') renderDrawer();
      try { tick(); } catch (e2) { }
    }).catch(function () { S.evLoading = false; });
  }

  function refreshWho() {
    if (S.who) return;
    apiPing().then(function (j) {
      if (j) {
        if (j.who) S.who = s(j.who);
        if (j.id) S.meId = s(j.id);
      }
      refreshStaff();
      if (S.view === 'form') renderDrawer();
    });
  }

  /* 계약관리 자동 일정을 그리려면 매물관리가 필요하다 — 앱이 저장해 둔 표를 먼저 읽는다 */
  function openCache() {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('breeze-erp2-cache', 1);
        r.onupgradeneeded = function () { try { r.result.createObjectStore('tables'); } catch (e) { } };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
  }

  function rowsFromCache() {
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

  function refreshRows() {
    if (S.rowsLoading) return;
    if (S.rows && Date.now() - S.rowsAt < ROWS_STALE_MS) return;
    S.rowsLoading = true;
    rowsFromCache()
      .then(function (c) { return (c && c.rows) || apiGetAll('listings'); })
      .then(function (r) {
        if (r && r.length) {
          S.rows = r;
          S.rowsAt = Date.now();
          S.rowsRev++;
          S.autoCache = {};
        }
      })
      .catch(function () { })
      .then(function () {
        S.rowsLoading = false;
        if (S.open && S.view === 'list') renderDrawer();
        try { tick(); } catch (e) { }
      });
  }

  /* ---------------- 자동 일정(계약·잔금·만기) — 앱과 같은 규칙 ---------------- */

  function autoFor(date) {
    if (S.autoCache[date] && S.autoCache[date].rev === S.rowsRev) return S.autoCache[date].list;
    var out = [];
    (S.rows || []).forEach(function (r) {
      var title = (s(r.apt) || s(r.addr)).slice(0, 12) + ' ' + s(r.addr2);
      title = title.replace(/\s+/g, ' ').trim() || s(r.id);
      var id = s(r.id);

      var meet = s(r.ctMeet);
      if (meet && ymd(meet) === date) {
        out.push({ kind: '계약', cls: 'ct', time: hhmm(meet.slice(11)), title: title, id: id, auto: true });
      }
      var bal = ymd(r.ctBalance);
      if (bal && bal === date) {
        out.push({ kind: '잔금', cls: 'pr', time: '', title: title, id: id, auto: true });
      }
      var st = ymd(r.ctStart);
      if (st) {
        var end = addMonths(st, num(r.ctMonths) || 12);
        if (end === date) out.push({ kind: '만기', cls: 'mt', time: '', title: title, id: id, auto: true });
        if (end && addDays(end, -60) === date) {
          out.push({ kind: '만기60일전', cls: 'et', time: '', title: title, id: id, auto: true });
        }
      }
    });
    S.autoCache[date] = { rev: S.rowsRev, list: out };
    return out;
  }

  /* ---------------- 내가 등록한 일정 ---------------- */

  function customFor(date) {
    var out = (S.events || []).filter(function (e) {
      var end = e.endDate || e.date;
      return date >= e.date && date <= end;
    });
    out.sort(function (a, b) {
      if (!a.time && b.time) return -1;
      if (a.time && !b.time) return 1;
      return String(a.time).localeCompare(String(b.time));
    });
    return out;
  }

  function kindCls(k) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].k === k) return KINDS[i].c;
    return 'et';
  }

  function timeLabel(e) {
    if (e.time && e.endTime) return e.time + '~' + e.endTime;
    if (e.time) return e.time;
    return '종일';
  }

  /* ---------------- 달력 칸에 칩 ---------------- */

  function ensureBar() {
    var grid = document.querySelector('.home-cal .wc-grid');
    if (!grid) return;
    var bar = document.querySelector('.hs-bar');
    if (!bar) {
      bar = el('div', 'hs-bar');
      var add = el('button', 'hs-add');
      add.type = 'button';
      add.setAttribute('aria-label', '일정 추가');
      add.appendChild(el('span', 'hs-plus', '＋'));
      add.appendChild(el('span', 'hs-add-t', ' 일정 추가'));
      add.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var picked = document.querySelector('.home-cal .wc-day.picked');
        openDrawer(pickedDate(picked) || todayStr(), 'form', null);
      });
      bar.appendChild(add);
      bar.appendChild(el('span', 'hs-hint', '날짜를 누르면 그날 일정을 보고 바로 추가할 수 있어요'));
    }
    if (bar.parentNode !== grid.parentNode || bar.nextElementSibling !== grid) {
      if (grid.parentNode) grid.parentNode.insertBefore(bar, grid);
    }
  }

  function gridMonth() {
    var m = document.querySelector('.home-cal input[type=month]');
    var v = m && m.value ? s(m.value) : '';
    return /^\d{4}-\d{2}$/.test(v) ? v : '';
  }

  function pickedDate(cell) {
    if (!cell) return '';
    var n = cell.querySelector('.wc-num');
    var mo = gridMonth();
    if (!n || !mo) return '';
    var d = s(n.textContent).replace(/\D/g, '');
    if (!d) return '';
    return mo + '-' + pad2(d);
  }

  function chipKey(list) {
    var out = [];
    list.forEach(function (e) {
      out.push(e.id + ':' + e.time + ':' + e.title + ':' + e.kind + ':' + e.endDate);
    });
    return out.join('|');
  }

  function paintCells() {
    var grid = document.querySelector('.home-cal .wc-grid');
    if (!grid) return;
    var mo = gridMonth();
    var cells = grid.querySelectorAll('.wc-day');
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var d = pickedDate(cell);
      var wrap = null;
      for (var j = 0; j < cell.children.length; j++) {
        if (cell.children[j].className && String(cell.children[j].className).indexOf('hs-cell') === 0) {
          wrap = cell.children[j];
          break;
        }
      }
      if (!d) { if (wrap) wrap.parentNode.removeChild(wrap); continue; }

      var list = customFor(d);
      var key = mo + '#' + d + '#' + chipKey(list);
      if (wrap && wrap.getAttribute('data-k') === key) continue;
      if (wrap && wrap.parentNode) wrap.parentNode.removeChild(wrap);
      if (!list.length) continue;

      wrap = el('span', 'hs-cell');
      wrap.setAttribute('data-k', key);
      wrap.setAttribute('data-d', d);

      list.slice(0, 2).forEach(function (e) {
        var b = el('button', 'hs-chip hs-c-' + kindCls(e.kind));
        b.type = 'button';
        b.title = e.title + ' · ' + e.kind + (e.agent ? ' · ' + showAgent(e.agent) : '') +
          (e.note ? '\n' + e.note : '') + '\n(눌러서 수정·삭제)';
        if (e.time) b.appendChild(el('span', 'hs-ct', e.time + ' '));
        b.appendChild(el('span', 'hs-cn', e.title.length > 9 ? e.title.slice(0, 9) + '…' : e.title));
        b.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();     /* 앱의 '날짜 고르기'까지 가지 않게 */
          openDrawer(e.date, 'form', e);
        });
        wrap.appendChild(b);
      });
      if (list.length > 2) {
        var more = el('button', 'hs-chip hs-more', '+' + (list.length - 2));
        more.type = 'button';
        more.title = '이날 일정 ' + list.length + '개 — 눌러서 모두 보기';
        more.addEventListener('click', (function (dayDate) {
          return function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            openDrawer(dayDate, 'list', null);
          };
        })(d));
        wrap.appendChild(more);
      }
      cell.appendChild(wrap);
    }
  }

  /* ---------------- 시트(목록 / 입력) ---------------- */

  function ensureRoot() {
    if (S.rootEl && S.rootEl.parentNode) return S.rootEl;
    var root = el('div', 'hs-modal');
    root.setAttribute('data-hs', 'sheet');
    root.style.display = 'none';
    document.body.appendChild(root);
    S.rootEl = root;
    return root;
  }

  function openDrawer(date, view, ev) {
    if (!date) date = todayStr();
    S.open = date;
    S.view = view === 'form' ? 'form' : 'list';
    S.edit = ev ? {
      id: ev.id, date: ev.date, endDate: ev.endDate, time: ev.time, endTime: ev.endTime,
      title: ev.title, kind: ev.kind, agent: ev.agent, note: ev.note, listingId: ev.listingId
    } : null;
    S.err = ''; S.askDel = false;
    renderDrawer();
    refreshEvents(false);
    refreshRows();
    refreshWho();
  }

  function closeDrawer() {
    S.open = null; S.edit = null; S.view = 'list'; S.err = ''; S.askDel = false;
    if (S.rootEl) {
      S.rootEl.style.display = 'none';
      clear(S.rootEl);
    }
  }

  function renderDrawer() {
    if (!S.open) { closeDrawer(); return; }
    var root = ensureRoot();
    root.style.display = '';
    clear(root);

    var back = el('div', 'hs-backdrop');
    back.addEventListener('click', function (ev) { ev.preventDefault(); closeDrawer(); });
    root.appendChild(back);

    var panel = el('div', 'hs-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', '일정');
    root.appendChild(panel);

    var head = el('div', 'hs-head');
    var ttl = el('b', 'hs-title');
    ttl.textContent = Number(S.open.slice(5, 7)) + '월 ' + Number(S.open.slice(8, 10)) + '일 (' + weekday(S.open) + ')';
    head.appendChild(ttl);
    var x = el('button', 'hs-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', function (ev) { ev.preventDefault(); closeDrawer(); });
    head.appendChild(x);
    panel.appendChild(head);

    var body = el('div', 'hs-body');
    panel.appendChild(body);

    if (S.view === 'form') renderForm(body);
    else renderList(body);

    /* Esc 로 닫기 */
    if (!root.__hsEsc) {
      root.__hsEsc = true;
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && S.open) closeDrawer();
      });
    }
  }

  function renderList(body) {
    var date = S.open;

    var add = el('button', 'hs-newbtn', '＋ 이 날짜에 일정 추가');
    add.type = 'button';
    add.addEventListener('click', function (ev) {
      ev.preventDefault();
      S.view = 'form'; S.edit = null; S.err = ''; S.askDel = false;
      renderDrawer();
    });
    body.appendChild(add);

    /* 계약관리 자동 일정 */
    var auto = autoFor(date);
    body.appendChild(el('div', 'hs-sec', '계약관리 자동 (' + auto.length + ')'));
    if (!auto.length) {
      body.appendChild(el('p', 'hs-empty', '자동 일정 없음'));
    } else {
      auto.forEach(function (a) {
        var row = el('a', 'hs-ev hs-auto hs-a-' + a.cls);
        row.href = '/crm/erp-v2/listings';
        row.title = a.title + ' — 매물관리에서 열기';
        row.appendChild(el('span', 'hs-badge', a.kind));
        var main = el('span', 'hs-ev-main');
        main.appendChild(el('b', null, (a.time ? a.time + ' ' : '') + a.title));
        main.appendChild(el('small', null, '자동 · ' + a.id));
        row.appendChild(main);
        row.addEventListener('click', function () {
          try { sessionStorage.setItem('erp.findQ', a.id); } catch (e) { }
        });
        body.appendChild(row);
      });
    }

    /* 직접 등록 */
    var mine = customFor(date);
    body.appendChild(el('div', 'hs-sec', '직접 등록 (' + mine.length + ')'));
    if (S.events === null) {
      body.appendChild(el('p', 'hs-empty', '불러오는 중…'));
    } else if (!mine.length) {
      body.appendChild(el('p', 'hs-empty', '아직 없습니다 — 위의 [＋ 이 날짜에 일정 추가]로 넣으세요'));
    } else {
      mine.forEach(function (e) {
        var row = el('div', 'hs-ev hs-mine hs-c-' + kindCls(e.kind));
        var edit = el('button', 'hs-ev-main');
        edit.type = 'button';
        edit.title = '눌러서 수정·삭제';
        var b = el('b', null, timeLabel(e) + ' ' + e.title);
        edit.appendChild(b);
        var span = e.endDate && e.endDate !== e.date ? ' ~ ' + md(e.endDate) : '';
        edit.appendChild(el('small', null, e.kind + (e.agent ? ' · ' + showAgent(e.agent) : '') + span));
        if (e.note) edit.appendChild(el('small', 'hs-note', e.note));
        edit.addEventListener('click', function (ev) {
          ev.preventDefault();
          S.view = 'form'; S.edit = { id: e.id, date: e.date, endDate: e.endDate, time: e.time, endTime: e.endTime, title: e.title, kind: e.kind, agent: e.agent, note: e.note, listingId: e.listingId };
          S.err = ''; S.askDel = false;
          renderDrawer();
        });
        row.appendChild(edit);
        body.appendChild(row);
      });
    }

    if (S.err) body.appendChild(el('p', 'hs-err', S.err));
  }

  function renderForm(body) {
    var e = S.edit || {};
    var isNew = !e.id;

    var f1 = el('label', 'hs-f');
    f1.appendChild(el('span', 'hs-lb', '제목'));
    var title = el('input', 'hs-in');
    title.type = 'text';
    title.placeholder = '예) 예그린 1108호 계약 미팅';
    title.value = e.title || '';
    title.maxLength = 80;
    f1.appendChild(title);
    body.appendChild(f1);

    var f2 = el('div', 'hs-f hs-f2');
    var c2a = el('label', 'hs-half');
    c2a.appendChild(el('span', 'hs-lb', '날짜'));
    var d1 = el('input', 'hs-in');
    d1.type = 'date';
    d1.value = e.date || S.open || todayStr();
    c2a.appendChild(d1);
    f2.appendChild(c2a);
    var c2b = el('label', 'hs-half');
    c2b.appendChild(el('span', 'hs-lb', '종료일 (여러 날)'));
    var d2 = el('input', 'hs-in');
    d2.type = 'date';
    d2.value = e.endDate || '';
    c2b.appendChild(d2);
    f2.appendChild(c2b);
    body.appendChild(f2);

    var f3 = el('label', 'hs-f');
    var lb3 = el('span', 'hs-lb', '시간');
    var t1 = el('input', 'hs-in hs-t');
    t1.type = 'time';
    t1.value = e.time || '';
    var t2 = el('input', 'hs-in hs-t');
    t2.type = 'time';
    t2.value = e.endTime || '';
    var allDay = el('button', 'hs-allday', '종일');
    allDay.type = 'button';
    var timeRow = el('span', 'hs-timerow');
    timeRow.appendChild(t1);
    timeRow.appendChild(el('span', 'hs-dash', '~'));
    timeRow.appendChild(t2);
    timeRow.appendChild(allDay);
    f3.appendChild(lb3);
    f3.appendChild(timeRow);
    body.appendChild(f3);

    function syncAllDay() {
      var on = !t1.value && !t2.value;
      allDay.className = 'hs-allday' + (on ? ' on' : '');
      allDay.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    t1.addEventListener('change', syncAllDay);
    t2.addEventListener('change', syncAllDay);
    allDay.addEventListener('click', function (ev) {
      ev.preventDefault();
      t1.value = ''; t2.value = '';
      syncAllDay();
    });
    syncAllDay();

    var f4 = el('div', 'hs-f');
    f4.appendChild(el('span', 'hs-lb', '구분'));
    var kinds = el('div', 'hs-kinds');
    var picked = e.kind || '미팅';
    KINDS.forEach(function (k) {
      var b = el('button', 'hs-kind hs-c-' + k.c + (k.k === picked ? ' on' : ''), k.k);
      b.type = 'button';
      b.setAttribute('data-kind', k.k);
      b.setAttribute('aria-pressed', k.k === picked ? 'true' : 'false');
      b.addEventListener('click', function (ev) {
        ev.preventDefault();
        picked = k.k;
        var bs = kinds.querySelectorAll('.hs-kind');
        for (var i = 0; i < bs.length; i++) {
          var on = bs[i].getAttribute('data-kind') === k.k;
          bs[i].className = 'hs-kind hs-c-' + kindCls(bs[i].getAttribute('data-kind')) + (on ? ' on' : '');
          bs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
        }
      });
      kinds.appendChild(b);
    });
    f4.appendChild(kinds);
    body.appendChild(f4);

    var f5 = el('label', 'hs-f');
    f5.appendChild(el('span', 'hs-lb', '담당자'));
    var agent = el('input', 'hs-in');
    agent.type = 'text';
    agent.value = e.agent || agentName();
    f5.appendChild(agent);
    body.appendChild(f5);

    var f6 = el('label', 'hs-f');
    f6.appendChild(el('span', 'hs-lb', '메모 (선택)'));
    var note = el('textarea', 'hs-in hs-ta');
    note.rows = 2;
    note.value = e.note || '';
    f6.appendChild(note);
    body.appendChild(f6);

    if (S.err) body.appendChild(el('p', 'hs-err', S.err));

    var acts = el('div', 'hs-acts');
    var save = el('button', 'hs-save', S.saving ? '저장 중…' : '저장');
    save.type = 'button';
    if (S.saving) save.disabled = true;
    acts.appendChild(save);

    var cancel = el('button', 'hs-cancel', '취소');
    cancel.type = 'button';
    cancel.addEventListener('click', function (ev) {
      ev.preventDefault();
      S.view = 'list'; S.edit = null; S.err = ''; S.askDel = false;
      renderDrawer();
    });
    acts.appendChild(cancel);

    if (!isNew) {
      var del = el('button', 'hs-del' + (S.askDel ? ' ask' : ''), S.askDel ? '정말 삭제할까요?' : '삭제');
      del.type = 'button';
      del.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (S.saving) return;
        if (!S.askDel) { S.askDel = true; renderDrawer(); return; }
        doDelete(e.id);
      });
      acts.appendChild(del);
    }
    body.appendChild(acts);

    save.addEventListener('click', function (ev) {
      ev.preventDefault();
      if (S.saving) return;
      var t = s(title.value);
      if (!t) { S.err = '제목을 넣어 주세요'; renderDrawer(); return; }
      var dd = ymd(d1.value);
      if (!dd) { S.err = '날짜를 골라 주세요'; renderDrawer(); return; }
      var de = ymd(d2.value);
      if (de && de < dd) { S.err = '종료일이 시작일보다 앞입니다'; renderDrawer(); return; }
      var memo = s(note.value);
      var data = {
        id: e.id || ('EV' + Date.now() + Math.random().toString(36).slice(2, 5)),
        date: dd,
        endDate: de || '',
        time: hhmm(t1.value),
        endTime: hhmm(t2.value),
        title: t,
        kind: picked,
        agent: s(agent.value) || agentName(),
        note: (de ? '[~' + de + '] ' : '') + memo,
        listingId: e.listingId || '',
        updatedAt: nowStr()
      };
      var shown = {
        id: data.id, date: dd, endDate: de || '', time: data.time, endTime: data.endTime,
        title: t, kind: picked, agent: data.agent, note: memo, listingId: data.listingId
      };
      doSave(data, shown);
    });

    try { title.focus(); } catch (err) { }
  }

  function doSave(data, shown) {
    S.saving = true; S.err = '';
    S.edit = shown || data;        /* 실패해도 입력한 값이 남아 있게 */
    S.view = 'form';
    renderDrawer();
    apiPost({ action: 'upsert', type: 'events', data: data }).then(function (res) {
      if (res.ok) return { ok: true };
      /* 응답이 실패로 왔어도 실제로는 저장됐을 수 있다 — 서버 값을 확인한다 */
      return apiGetAll('events').then(function (rows2) {
        if (!rows2) return { ok: false, error: res.error };
        var hit = false;
        rows2.forEach(function (r) {
          var e2 = normEvent(r);
          if (e2 && e2.id === data.id && (!e2.updatedAt || e2.updatedAt === data.updatedAt)) hit = true;
        });
        return hit ? { ok: true } : { ok: false, error: res.error };
      });
    }).then(function (res) {
      S.saving = false;
      if (!res.ok) {
        S.err = '저장하지 못했습니다 — ' + res.error;
        renderDrawer();
        return;
      }
      /* 화면에 바로 반영한 뒤 서버 값으로 한 번 더 맞춘다 */
      var list = (S.events || []).filter(function (e) { return e.id !== data.id; });
      var n = normEvent(data);
      if (n) list.push(n);
      S.events = list;
      S.evAt = Date.now();
      S.open = data.date;
      S.view = 'list'; S.edit = null; S.askDel = false;
      S.cellSig = '';
      renderDrawer();
      refreshEvents(true);
      try { tick(); } catch (e) { }
    });
  }

  function doDelete(id) {
    S.saving = true; S.err = '';
    renderDrawer();
    apiPost({ action: 'trash', type: 'events', data: { id: id } }).then(function (res) {
      if (res.ok) return { ok: true };
      /* 백엔드에 trash 가 없으면 delete 로 한 번 더 */
      return apiPost({ action: 'delete', type: 'events', data: { id: id } }).then(function (r2) {
        if (r2.ok) return { ok: true };
        /* 그래도 실패면 정말 남아 있는지 서버에 물어본다 */
        return apiGetAll('events').then(function (rows2) {
          if (!rows2) return { ok: false, error: r2.error };
          var still = false;
          rows2.forEach(function (r) {
            var e2 = normEvent(r);
            if (e2 && e2.id === id) still = true;
          });
          return still ? { ok: false, error: r2.error } : { ok: true };
        });
      });
    }).then(function (res) {
      S.saving = false;
      if (!res || !res.ok) {
        S.err = '삭제하지 못했습니다 — ' + ((res && res.error) || '알 수 없는 오류');
        S.askDel = false;
        renderDrawer();
        return;
      }
      S.events = (S.events || []).filter(function (e) { return e.id !== id; });
      S.evAt = Date.now();
      S.view = 'list'; S.edit = null; S.askDel = false;
      S.cellSig = '';
      renderDrawer();
      refreshEvents(true);
      try { tick(); } catch (e) { }
    });
  }

  /* ---------------- 따라가기 ---------------- */

  var busy = false;
  function tick() {
    if (busy) return;
    busy = true;
    try {
      if (document.hidden) return;
      if (!onHome()) {
        if (S.open) closeDrawer();
        var stray = document.querySelector('.hs-bar');
        if (stray && stray.parentNode) stray.parentNode.removeChild(stray);
        return;
      }
      if (!document.querySelector('.home-cal .wc-grid')) return;
      ensureBar();
      paintCells();
    } catch (e) {
      /* 화면에 영향 없이 조용히 넘어감 */
    } finally {
      busy = false;
    }
  }

  function onClickGrid(ev) {
    try {
      var t = ev.target;
      while (t && t !== document) {
        if (t.className && String(t.className).indexOf('hs-') >= 0) return;  /* 우리 칩·버튼은 각자 처리 */
        if (t.className && /(^|\s)wc-day(\s|$)/.test(String(t.className))) break;
        t = t.parentNode;
      }
      if (!t || t === document) return;
      if (String(t.className).indexOf('empty') >= 0) return;
      var d = pickedDate(t);
      if (!d) return;
      openDrawer(d, 'list', null);
    } catch (e) { }
  }

  function boot() {
    refreshEvents(true);
    refreshWho();
    refreshRows();
    var grid = document.querySelector('.home-cal .wc-grid');
    document.addEventListener('click', function (ev) {
      var g = document.querySelector('.home-cal .wc-grid');
      if (!g) return;
      if (!g.contains(ev.target)) return;
      onClickGrid(ev);
    }, false);

    setInterval(tick, POLL_MS);
    window.addEventListener('popstate', tick);
    window.addEventListener('hashchange', tick);
    window.addEventListener('focus', function () { try { tick(); } catch (e) { } });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    window.setTimeout(function () { try { tick(); } catch (e) { } }, 400);
  }

  boot();

  /* 확인용(읽기 전용) */
  window.__hsInfo = function () {
    return {
      onHome: onHome(),
      events: (S.events || []).length,
      eventsLoaded: S.events !== null,
      rows: (S.rows || []).length,
      who: S.who, meId: S.meId, staff: S.staff ? Object.keys(S.staff).length : 0,
      agent: agentName(),
      open: S.open,
      view: S.view,
      chips: document.querySelectorAll('.hs-cell .hs-chip').length,
      bar: !!document.querySelector('.hs-bar'),
      month: gridMonth(),
      diag: S.diag || '',
      mine: (S.events || []).map(function (e) { return e.date + ' ' + e.time + ' ' + e.kind + ' ' + e.title; })
    };
  };
  window.__hsOpen = function (d, v, e) { openDrawer(d, v, e); };
})();
