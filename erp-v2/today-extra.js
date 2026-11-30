/* ------------------------------------------------------------------
 * today-extra.js — 홈(대시보드) 맨 위에 「오늘 할 일」판을 덧붙임
 * 2026-12-01 대표 지시 — "내일 내가 전화할 임대인·임장 갈 곳·해야 할 일을 대시보드에"
 *   · 데이터는 같은 폴더의 today_plan.json 만 읽는다 (앱 코드는 건드리지 않음)
 *   · 오늘 날짜가 지난 목록이면 스스로 숨는다
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__tpLoaded) return;
  window.__tpLoaded = true;

  var BASE = '/crm/erp-v2/';
  var VER = '20261201a';
  var FOLD_KEY = 'erp.todayplan.fold';
  var plan = null;

  function kstToday() {
    return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  }

  function el(tag, cls, text) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (text != null) d.textContent = text;
    return d;
  }

  function style() {
    if (document.getElementById('tp-style')) return;
    var css = [
      '.tp-sec{margin:12px 0 6px;border:1px solid #cfd8e6;border-radius:8px;background:#fff;overflow:hidden}',
      '.tp-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 11px;background:linear-gradient(180deg,#0f2544,#173a63);color:#fff}',
      '.tp-head b{font-size:14px;letter-spacing:-.3px}',
      '.tp-head .tp-date{font-size:12px;opacity:.85}',
      '.tp-chips{margin-left:auto;display:flex;gap:5px;flex-wrap:wrap}',
      '.tp-chip{font-size:11px;padding:1px 7px;border-radius:10px;background:rgba(255,255,255,.16);white-space:nowrap}',
      '.tp-chip b{font-size:12px}',
      '.tp-fold{margin-left:6px;background:rgba(255,255,255,.14);border:0;color:#fff;font-size:11px;padding:3px 8px;border-radius:6px;cursor:pointer}',
      '.tp-body{padding:2px 0 6px}',
      '.tp-body.folded{display:none}',
      '.tp-g{border-top:1px solid #eef1f6}',
      '.tp-g:first-child{border-top:0}',
      '.tp-gh{display:flex;align-items:center;gap:6px;padding:8px 11px 4px;cursor:pointer;user-select:none}',
      '.tp-gh b{font-size:12.5px;color:#0f2544}',
      '.tp-g.urgent .tp-gh b{color:#b42318}',
      '.tp-g.lead .tp-gh b{color:#a16207}',
      '.tp-n{font-size:11px;color:#64748b}',
      '.tp-hint{padding:0 11px 6px;font-size:11px;color:#7c8798;line-height:1.45}',
      '.tp-list{display:block}',
      '.tp-list.folded{display:none}',
      '.tp-row{display:flex;gap:8px;align-items:flex-start;padding:6px 11px;border-top:1px solid #f4f6fa}',
      '.tp-row:first-child{border-top:0}',
      '.tp-main{flex:1;min-width:0}',
      '.tp-l1{display:flex;gap:5px;align-items:baseline;flex-wrap:wrap;font-size:13px;color:#16233a}',
      '.tp-id{font-size:10.5px;color:#64748b;background:#f1f5f9;border-radius:3px;padding:0 4px;font-weight:600}',
      '.tp-name{font-weight:600}',
      '.tp-ho{color:#334155}',
      '.tp-price{font-size:11.5px;color:#1d4ed8;font-weight:600}',
      '.tp-l2{font-size:11px;color:#7c8798;margin-top:1px;overflow:hidden;text-overflow:ellipsis}',
      '.tp-why{font-size:11px;color:#b45309;margin-top:1px}',
      '.tp-tel{flex:0 0 auto;display:flex;flex-direction:column;align-items:flex-end;gap:2px}',
      '.tp-tel a{font-size:11.5px;font-weight:600;color:#0b6b3a;text-decoration:none;background:#e8f7ee;border:1px solid #c7ebd6;border-radius:6px;padding:3px 7px;white-space:nowrap}',
      '.tp-tel span{font-size:10px;color:#94a3b8;white-space:nowrap}',
      '.tp-todo{display:flex;gap:7px;padding:5px 11px;border-top:1px solid #f4f6fa;font-size:12.5px;color:#16233a;line-height:1.5}',
      '.tp-todo:first-child{border-top:0}',
      '.tp-time{flex:0 0 74px;font-size:11px;color:#64748b;font-weight:600}',
      '.tp-tag{font-size:10px;color:#475569;background:#eef2f7;border-radius:3px;padding:0 4px;margin-left:4px;white-space:nowrap}',
      '.tp-foot{padding:7px 11px;background:#f8fafc;border-top:1px solid #eef1f6;font-size:10.5px;color:#8a95a5}',
      '.tp-more{padding:6px 11px}',
      '.tp-more button{width:100%;height:30px;border:1px dashed #cfd8e6;background:#fbfdff;border-radius:6px;color:#1d4ed8;font-size:12px;cursor:pointer}',
      '@media(max-width:520px){.tp-time{flex-basis:60px;font-size:10.5px}.tp-tel a{font-size:11px}}'
    ].join('');
    var s = document.createElement('style');
    s.id = 'tp-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function telHref(p) {
    return 'tel:' + String(p || '').replace(/[^0-9+]/g, '');
  }

  function row(it) {
    var r = el('div', 'tp-row');

    var main = el('div', 'tp-main');
    var l1 = el('div', 'tp-l1');
    if (it.id) l1.appendChild(el('span', 'tp-id', it.id));
    l1.appendChild(el('span', 'tp-name', it.name || ''));
    if (it.ho) l1.appendChild(el('span', 'tp-ho', it.ho));
    if (it.price) l1.appendChild(el('span', 'tp-price', it.price));
    main.appendChild(l1);

    var l2 = el('div', 'tp-l2');
    l2.textContent = [it.addr, it.extra].filter(Boolean).join(' · ');
    if (l2.textContent) main.appendChild(l2);

    if (it.why) {
      var w = el('div', 'tp-why');
      w.textContent = it.why;
      main.appendChild(w);
    }
    r.appendChild(main);

    var right = el('div', 'tp-tel');
    if (it.phoneText && it.phone) {
      var a = el('a', null, it.phoneText);
      a.href = telHref(it.phoneText);
      right.appendChild(a);
      if (it.tag) right.appendChild(el('span', null, it.tag));
    } else {
      right.appendChild(el('span', null, '번호 없음'));
    }
    if (it.link && /^https?:/.test(it.link)) {
      var lk = el('a', null, '글 보기');
      lk.href = it.link;
      lk.target = '_blank';
      lk.rel = 'noreferrer';
      lk.style.background = '#eef2ff';
      lk.style.borderColor = '#dbe3ff';
      lk.style.color = '#1d4ed8';
      right.appendChild(lk);
    }
    r.appendChild(right);
    return r;
  }

  function todoRow(it) {
    var r = el('div', 'tp-todo');
    var t = el('div', 'tp-time', it.time || '');
    r.appendChild(t);
    var m = el('div', null, it.text || '');
    if (it.tag) m.appendChild(el('span', 'tp-tag', it.tag));
    r.appendChild(m);
    return r;
  }

  function groupEl(g) {
    var sec = el('div', 'tp-g' + (g.tone ? ' ' + g.tone : ''));
    var folded = false;
    var head = el('div', 'tp-gh');
    head.appendChild(el('b', null, g.title));
    head.appendChild(el('span', 'tp-n', (g.count != null ? g.count + '건' : '')));
    head.appendChild(el('span', 'tp-n', g.items.length < (g.count || 0) ? '· ' + g.items.length + '줄' : ''));
    sec.appendChild(head);
    if (g.hint) {
      var h = el('div', 'tp-hint', g.hint);
      sec.appendChild(h);
    }
    var list = el('div', 'tp-list');
    g.items.forEach(function (it) {
      list.appendChild(it.text != null && it.id == null ? todoRow(it) : row(it));
    });
    sec.appendChild(list);
    head.addEventListener('click', function () {
      folded = !folded;
      list.className = 'tp-list' + (folded ? ' folded' : '');
    });
    return sec;
  }

  function build() {
    style();
    var sec = el('div', 'tp-sec');
    sec.setAttribute('data-tp', '1');

    var head = el('div', 'tp-head');
    head.appendChild(el('b', null, plan.label ? plan.label + ' 할 일' : '오늘 할 일'));
    head.appendChild(el('span', 'tp-date', '전화·임장·업무'));

    var chips = el('div', 'tp-chips');
    var s = plan.summary || {};
    if (s.call) { var c1 = el('span', 'tp-chip'); c1.innerHTML = '전화 <b>' + s.call + '</b>'; chips.appendChild(c1); }
    if (s.visit) { var c2 = el('span', 'tp-chip'); c2.innerHTML = '임장 <b>' + s.visit + '</b>'; chips.appendChild(c2); }
    if (s.todo) { var c3 = el('span', 'tp-chip'); c3.innerHTML = '할 일 <b>' + s.todo + '</b>'; chips.appendChild(c3); }
    head.appendChild(chips);

    var foldBtn = el('button', 'tp-fold', '접기');
    foldBtn.type = 'button';
    head.appendChild(foldBtn);
    sec.appendChild(head);

    var body = el('div', 'tp-body');
    (plan.sections || []).forEach(function (s2) {
      var wrap = el('div', 'tp-sec-in');
      var t = el('div', 'tp-gh');
      t.style.background = '#f4f7fb';
      t.style.cursor = 'default';
      t.appendChild(el('b', null, s2.title));
      wrap.appendChild(t);
      (s2.groups || []).forEach(function (g) { wrap.appendChild(groupEl(g)); });
      body.appendChild(wrap);
    });

    if (plan.footer) body.appendChild(el('div', 'tp-foot', plan.footer));
    sec.appendChild(body);

    var folded = false;
    try { folded = localStorage.getItem(FOLD_KEY) === '1'; } catch (e) {}
    if (folded) { body.className = 'tp-body folded'; foldBtn.textContent = '펼치기'; }
    foldBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      folded = !folded;
      body.className = 'tp-body' + (folded ? ' folded' : '');
      foldBtn.textContent = folded ? '펼치기' : '접기';
      try { localStorage.setItem(FOLD_KEY, folded ? '1' : '0'); } catch (e) {}
    });
    return sec;
  }

  function onHome() {
    var p = location.pathname;
    return p === '/crm/erp-v2/' || p === '/crm/erp-v2' || p === '/crm/erp-v2/index.html';
  }

  var pending = false;
  function apply() {
    if (!plan || !onHome()) return;
    var host = document.querySelector('main .page-content .route-fade > div');
    if (!host) return;
    var news = host.querySelector('.home-news');
    var old = document.querySelector('.tp-sec[data-tp]');
    if (old && host.contains(old)) {
      // 새 소식 줄 바로 다음 자리로 늘 맞춰 둔다(라우터가 화면을 다시 그릴 때 순서가 흔들림)
      if (news && news.nextElementSibling !== old) news.parentNode.insertBefore(old, news.nextSibling);
      return;
    }
    if (old) old.remove();
    var node = build();
    if (news && news.parentNode === host) news.parentNode.insertBefore(node, news.nextSibling);
    else if (news) host.insertBefore(node, news.nextSibling || null);
    else host.insertBefore(node, host.firstChild);
  }

  function schedule() {
    if (pending) return;
    pending = true;
    (window.requestAnimationFrame || window.setTimeout)(function () {
      pending = false;
      try { apply(); } catch (e) { /* 화면에 영향 없이 조용히 넘어감 */ }
    }, 16);
  }

  function load() {
    if (!onHome()) return;
    fetch(BASE + 'today_plan.json?v=' + VER, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data || !data.sections) return;
        if (data.date && data.date < kstToday()) return; // 지난 목록은 띄우지 않는다
        plan = data;
        schedule();
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
        window.addEventListener('popstate', schedule);
        window.addEventListener('hashchange', schedule);
      })
      .catch(function () {});
  }

  load();
})();
