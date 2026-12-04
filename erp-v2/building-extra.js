/* ------------------------------------------------------------------
 * building-extra.js — 건물관리에 '블로그 표시'와 '당근 광고 현황 표'를 덧붙임
 * 2026-11-30 대표 지시
 *   · 건물 목록: 블로그 글이 올라갔거나 임시저장된 단지에 조그만 뱃지
 *   · 건물 상세: 지금 당근에 올라간 광고를 호실·가격·등록일·담당자 표로
 * 데이터는 같은 폴더의 blog_buildings.json / daangn_buildings.json 만 읽는다.
 * (매일 오전 8시 30분 예약 작업이 이 두 파일을 갱신한다)
 * 이 파일은 빌드 산출물과 분리돼 있어 앱 코드에는 손대지 않는다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__bxLoaded) return;
  window.__bxLoaded = true;

  var BASE = '/crm/erp-v2/';
  var VER = '20261204b';
  var POLL_MS = 900;   /* 화면을 다시 그려도 뱃지·표가 따라오도록 하는 가벼운 확인 주기 */
  var data = { blog: null, daangn: null };
  var blogIdx = null;
  var daangnIdx = null;

  function norm(s) {
    return String(s == null ? '' : s)
      .replace(/\([^)]*\)/g, '')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  function loadJson(name) {
    return fetch(BASE + name + '?v=' + VER, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function buildIndex() {
    if (!blogIdx && data.blog) {
      blogIdx = {};
      /* 파일은 {건물명: {...}} 또는 {buildings: {건물명: {...}}} 둘 다 받는다 */
      var bl = data.blog.buildings || data.blog;
      Object.keys(bl).forEach(function (k) {
        if (k === 'updatedAt' || k === 'source' || k === 'buildings') return;
        if (bl[k] && typeof bl[k] === 'object') blogIdx[norm(k)] = bl[k];
      });
    }
    if (!daangnIdx && data.daangn) {
      daangnIdx = {};
      (data.daangn.buildings || []).forEach(function (b) {
        if (b && b.name) daangnIdx[norm(b.name)] = b;
      });
    }
  }

  /* 건물명 칸에서 순수한 건물명만 뽑는다.
   *  · 데스크톱: td > span.dg-clip[title=건물명] > span(건물명)
   *  · 모바일(카드형, 767px 이하): td > span.dg-clip[title=건물명] > span.apt-cell > span(건물명) + small(건물유형)
   *    모바일은 유형이 <small> 로 같이 들어 있어서 textContent 를 그대로 쓰면 이름이 안 맞는다(2026-11-30 대표 지적).
   */
  function cellName(td) {
    if (!td) return '';
    var clip = td.querySelector('span.dg-clip');
    var host = clip || td;
    var t = host.getAttribute && host.getAttribute('title');
    if (t) return String(t);
    var apt = host.querySelector('.apt-cell');
    if (apt && apt.getAttribute && apt.getAttribute('title')) return String(apt.getAttribute('title'));
    var copy = host.cloneNode(true);
    var smalls = copy.querySelectorAll ? copy.querySelectorAll('small') : [];
    for (var i = 0; i < smalls.length; i++) {
      if (smalls[i].parentNode) smalls[i].parentNode.removeChild(smalls[i]);
    }
    return String(copy.textContent || '');
  }

  function findByName(txt) {
    var n = norm(String(txt == null ? '' : txt).split('＋')[0]);
    if (!n) return null;
    if (daangnIdx && daangnIdx[n]) return n;
    if (blogIdx && blogIdx[n]) return n;
    /* 이름 칸에 무엇이 더 붙어 있어도(유형·상태 등) 가장 긴 건물명이 앞에 있으면 그 건물로 본다 */
    var best = null, bestLen = 0, part = null, partLen = 0;
    [daangnIdx, blogIdx].forEach(function (idx) {
      if (!idx) return;
      Object.keys(idx).forEach(function (k) {
        if (k.length < 3) return;
        if (n.indexOf(k) === 0) {
          if (k.length > bestLen) { best = k; bestLen = k.length; }
        } else if (n.indexOf(k) > 0 && k.length > partLen) {
          part = k; partLen = k.length;
        }
      });
    });
    return best || part || null;
  }

  function el(tag, cls, text) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (text != null) d.textContent = text;
    return d;
  }

  function fmtDate(s) {
    s = String(s || '');
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[2] + '-' + m[3];
    return s;
  }

  function style() {
    if (document.getElementById('bx-style')) return;
    var css = [
      '.bx-badge{display:inline-block;margin-left:3px;padding:0 3px;border-radius:3px;',
      'font-size:9px;font-weight:600;line-height:13px;vertical-align:middle;white-space:nowrap;letter-spacing:-.3px}',
      '.bx-blog{background:#e8efff;color:#1d4ed8}',
      '.bx-draft{background:#fff3e0;color:#b45309}',
      '.bx-dg{background:#ffe9db;color:#c2410c}',
      '.bx-sec{margin:10px 0 4px;border:1px solid #e5e7eb;border-radius:6px;background:#fff;overflow:hidden;',
      /* 모바일 상세는 .screen-form-panel 이 flex 열(고정 높이)이라, 이 칸이 눌려 높이 0(테두리 2px)으로 사라졌다. 늘리지 않게 고정 */
      'flex:0 0 auto;align-self:stretch}',
      '.bx-cell{flex-wrap:wrap}',
      '.bx-sec-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 10px;background:#f8fafc;border-bottom:1px solid #eef1f5}',
      '.bx-sec-head b{font-size:13px;color:#0f2544}',
      '.bx-muted{font-size:11px;color:#64748b}',
      '.bx-table{width:100%;border-collapse:collapse;font-size:12px}',
      '.bx-table th,.bx-table td{padding:5px 8px;border-bottom:1px solid #f1f5f9;text-align:left;white-space:nowrap}',
      '.bx-table th{font-size:11px;color:#64748b;font-weight:600;background:#fcfdff}',
      '.bx-table tr:last-child td{border-bottom:0}',
      '.bx-table td.bx-ho{font-weight:600;color:#0f2544}',
      '.bx-table a{color:#1d4ed8;text-decoration:none}',
      '.bx-table a:hover{text-decoration:underline}',
      '.bx-empty{padding:10px;font-size:12px;color:#94a3b8}',
      '.bx-blogline{padding:7px 10px;font-size:12px;color:#334155;border-top:1px solid #f1f5f9;background:#fcfdff}',
      '.bx-blogline a{color:#1d4ed8;text-decoration:none;margin-left:4px}',
      '.bx-wrap{max-width:100%;overflow:auto;max-height:44vh}'
    ].join('');
    var s = document.createElement('style');
    s.id = 'bx-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* ---------- 목록 뱃지 ----------
   * 2026-12-04 — 이미 붙어 있는 뱃지는 글자·클래스·툴팁이 달라졌을 때만 고친다.
   * (주기적으로 다시 훑어도 DOM 을 새로 쓰지 않게 하는 값 비교 가드)
   */
  function badge(host, key, cls, text, title) {
    var b = host.querySelector ? host.querySelector('.' + key) : null;
    if (!b) {
      b = el('span', cls, text);
      b.title = title;
      host.appendChild(b);
      return;
    }
    if (b.className !== cls) b.className = cls;
    if (b.textContent !== text) b.textContent = text;
    if (b.title !== title) b.title = title;
  }

  function dropBadge(host, key) {
    var b = host && host.querySelector ? host.querySelector('.' + key) : null;
    if (b && b.parentNode) b.parentNode.removeChild(b);
  }

  function applyRows() {
    var tables = document.querySelectorAll('main table');
    if (!tables.length) return;
    for (var t = 0; t < tables.length; t++) {
      var trs = tables[t].querySelectorAll('tbody tr');
      for (var i = 0; i < trs.length; i++) {
        var tr = trs[i];
        var tds = tr.children;
        var hit = null;
        for (var j = 0; j < Math.min(3, tds.length); j++) {
          var k = findByName(cellName(tds[j]));
          if (k) { hit = { td: tds[j], key: k }; break; }
        }
        if (!hit) continue;
        var blog = blogIdx && blogIdx[hit.key];
        var dg = daangnIdx && daangnIdx[hit.key];
        /* 이름 칸(dg-clip) 안에 넣으면 140px 잘림에 걸려서 칸(td)에 붙인다.
         * 모바일은 칸이 flex 라 줄바꿈되게 bx-cell 을 준다 */
        var host = hit.td;
        if (host.className.indexOf('bx-cell') < 0) host.className = (host.className ? host.className + ' ' : '') + 'bx-cell';
        if (blog) {
          badge(host, 'bx-blog', 'bx-badge bx-blog' + (blog.status === '임시저장' ? ' bx-draft' : ''),
            blog.status === '임시저장' ? '블로그(임시)' : '블로그',
            (blog.title || '') + (blog.date ? ' · ' + blog.date : ''));
        } else {
          dropBadge(host, 'bx-blog');
        }
        if (dg && dg.count) {
          badge(host, 'bx-dg', 'bx-badge bx-dg', '당 ' + dg.count,
            '당근 광고 중 ' + dg.count + '건 — 건물을 눌러 확인');
        } else {
          dropBadge(host, 'bx-dg');
        }
      }
    }
  }

  /* ---------- 상세 패널 표 ---------- */
  function panelBuildingName(panel) {
    var form = panel.querySelector('.bld-form');
    var inp = form ? form.querySelector('input') : panel.querySelector('input');
    return inp ? String(inp.value || '').trim() : '';
  }

  function renderSection(name) {
    var sec = el('div', 'bx-sec');
    var key = norm(name);
    var dg = daangnIdx && daangnIdx[key];
    var blog = blogIdx && blogIdx[key];
    var ads = (dg && dg.ads) || [];

    var head = el('div', 'bx-sec-head');
    head.appendChild(el('b', null, '당근 광고'));
    head.appendChild(el('span', 'bx-muted',
      ads.length ? '지금 광고 중 ' + ads.length + '건' : '광고 중인 매물 없음'));
    if (data.daangn && data.daangn.updatedAt) {
      head.appendChild(el('span', 'bx-muted', '· ' + String(data.daangn.updatedAt).slice(5, 16) + ' 기준'));
    }
    sec.appendChild(head);

    if (ads.length) {
      var wrap = el('div', 'bx-wrap');
      var tb = el('table', 'bx-table');
      var thead = el('thead');
      var hr = el('tr');
      ['호실', '가격', '등록일', '담당자', ''].forEach(function (h) { hr.appendChild(el('th', null, h)); });
      thead.appendChild(hr); tb.appendChild(thead);
      var tbody = el('tbody');
      ads.forEach(function (a) {
        var r = el('tr');
        r.appendChild(el('td', 'bx-ho', a.ho || (a.floor ? a.floor + '층' : '—')));
        r.appendChild(el('td', null, a.price || '—'));
        r.appendChild(el('td', null, fmtDate(a.postedAt) || '—'));
        r.appendChild(el('td', null, String(a.agent || '—').replace(/(소장|차장|실장|부장|과장|대리|팀장)$/, '')));
        var td = el('td');
        if (a.url) {
          var link = el('a', null, '글 보기');
          link.href = a.url; link.target = '_blank'; link.rel = 'noreferrer';
          td.appendChild(link);
        }
        r.appendChild(td);
        tbody.appendChild(r);
      });
      tb.appendChild(tbody);
      wrap.appendChild(tb);
      sec.appendChild(wrap);
    } else {
      sec.appendChild(el('div', 'bx-empty', '이 건물로 지금 광고 중인 당근 매물이 없습니다.'));
    }

    if (blog) {
      var line = el('div', 'bx-blogline');
      line.appendChild(el('span', null, '블로그'));
      line.appendChild(el('span', 'bx-badge bx-blog' + (blog.status === '임시저장' ? ' bx-draft' : ''),
        blog.status === '임시저장' ? '임시저장' : '발행'));
      line.appendChild(el('span', 'bx-muted', ' ' + fmtDate(blog.date)));
      if (blog.url) {
        var bl = el('a', null, (blog.title || '글 보기').slice(0, 42) + ((blog.title || '').length > 42 ? '…' : ''));
        bl.href = blog.url; bl.target = '_blank'; bl.rel = 'noreferrer';
        line.appendChild(bl);
      } else if (blog.title) {
        line.appendChild(el('span', 'bx-muted', ' ' + blog.title.slice(0, 42)));
      }
      sec.appendChild(line);
    }
    return sec;
  }

  function applyPanel() {
    var panel = document.querySelector('.screen-form-panel');
    if (!panel) return;
    var name = panelBuildingName(panel);
    if (!name) return;
    var key = norm(name);
    var has = (blogIdx && blogIdx[key]) || (daangnIdx && daangnIdx[key]);
    var old = panel.querySelector('.bx-sec[data-bx-panel]');
    if (!has) { if (old) old.remove(); return; }
    if (old && old.getAttribute('data-bx-key') === key) return;
    if (old) old.remove();
    var sec = renderSection(name);
    sec.setAttribute('data-bx-panel', '1');
    sec.setAttribute('data-bx-key', key);
    var head = panel.querySelector('.bld-m-head');
    if (head && head.nextSibling) panel.insertBefore(sec, head.nextSibling);
    else if (head) panel.appendChild(sec);
    else panel.insertBefore(sec, panel.firstChild);
  }

  function onBuildings() {
    return location.pathname.indexOf('/buildings') >= 0;
  }

  function apply() {
    if (!onBuildings()) return;
    buildIndex();
    style();
    applyRows();
    applyPanel();
  }

  /* ---------- 화면 따라가기 ----------
   * 2026-12-04 — document.body 전체를 감시하던 MutationObserver 를 없앴다.
   *   (앱이 화면을 다시 그릴 때마다 콜백이 DOM 을 또 건드려 되먹임이 생길 수 있었다)
   *   top-music.js 와 같은 방식으로 가볍게 확인만 한다.
   *     · setInterval 900ms — /buildings 화면일 때만 DOM 을 훑는다
   *     · popstate · 경로 변화 · 탭이 다시 보일 때 바로 한 번
   *     · 붙이는 값은 위 badge() 가 기존 글자·클래스와 비교해 다를 때만 바꾼다
   */
  var lastPath = '';
  var busy = false;

  function tick() {
    if (busy) return;
    busy = true;
    try {
      if (document.hidden) return;
      var p = location.pathname;
      if (p !== lastPath) lastPath = p;
      apply();
    } catch (e) {
      /* 화면에 영향 없이 조용히 넘어감 */
    } finally {
      busy = false;
    }
  }

  function boot() {
    lastPath = location.pathname;
    tick();
    setInterval(tick, POLL_MS);
    window.addEventListener('popstate', tick);
    window.addEventListener('hashchange', tick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
    window.addEventListener('focus', tick);
  }

  Promise.all([loadJson('blog_buildings.json'), loadJson('daangn_buildings.json')])
    .then(function (res) {
      data.blog = res[0];
      data.daangn = res[1];
      blogIdx = null;
      daangnIdx = null;
      boot();
    });

  /* 확인용(읽기 전용) */
  window.__bxInfo = function () {
    return {
      onBuildings: onBuildings(),
      blog: !!(blogIdx && Object.keys(blogIdx).length),
      daangn: !!(daangnIdx && Object.keys(daangnIdx).length),
      badges: document.querySelectorAll('.bx-badge').length,
      panel: !!document.querySelector('.bx-sec[data-bx-panel]')
    };
  };
})();
