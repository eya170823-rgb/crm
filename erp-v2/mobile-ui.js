/* ------------------------------------------------------------------
 * mobile-ui.js — mobile-ui.css 와 짝을 이루는 모바일 화면 동작 (2026-12-04)
 *
 *   하는 일
 *     1) 기존 하단 메뉴(.mobile-nav)의 각 항목에 화면 이름표(data-um-tab)를 붙인다
 *        → mobile-ui.css 가 매물·건물·수집·메모 아이콘을 그린다
 *     2) 오른쪽 아래 '+' 등록 버튼을 만든다
 *        → 화면에 이미 있는 등록 버튼(.m-new 또는 ＋등록/신규)을 그대로 눌러 준다
 *        → 등록 버튼이 없는 화면(내 메모·홈 등)에서는 버튼을 숨긴다
 *
 *   안전 규칙 (2026-12-01 흰 화면 사고 이후)
 *     · document.body 를 MutationObserver 로 감시하지 않는다. 1초 폴링만 쓴다.
 *     · 모든 동작은 try/catch 로 감싸 화면·클릭에 영향을 주지 않는다.
 *     · 라우팅·저장·전송은 건드리지 않는다. 이미 있는 버튼을 누르는 것뿐이다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__umMobileUi) return;
  window.__umMobileUi = true;

  var fab = null;
  var timer = 0;

  /* ---------- 지금 화면의 '등록' 버튼 찾기 ---------- */
  function visible(el) {
    if (!el || el.disabled) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var s = window.getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  }

  function findAdd() {
    var root = document.querySelector('.screen-search') ||
               document.querySelector('.screen-actions') ||
               document.querySelector('.screen-frame');
    if (!root) return null;
    var btns = root.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (b.classList.contains('m-new') && visible(b)) return b;
      if (!visible(b)) continue;
      var t = (b.textContent || '').replace(/\s+/g, '');
      if (/^[+＋]?(등록|신규|추가|새매물|새건물)$/.test(t)) return b;
    }
    return null;
  }

  /* 등록 폼·상세 창이 열려 있으면 버튼을 숨긴다 */
  function modalOpen() {
    return !!document.querySelector(
      '.listing-modal,.screen-form-panel,.modal-box,.vac-pop,.dg-detail,.excel-modal'
    );
  }

  /* ---------- 하단 탭 이름표 ---------- */
  function tagTabs() {
    var items = document.querySelectorAll('.mobile-nav .mobile-nav-item');
    for (var i = 0; i < items.length; i++) {
      var a = items[i];
      if (a.getAttribute('data-um-tab')) continue;
      var href = a.getAttribute('href') || '';
      var m = href.match(/\/(listings|buildings|shared|memo)(?:[/?#]|$)/);
      if (m) a.setAttribute('data-um-tab', m[1]);
    }
  }

  /* ---------- '+' 버튼 ---------- */
  function buildFab() {
    if (fab && fab.parentNode) return fab;
    fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'um-fab';
    fab.setAttribute('aria-label', '새로 등록');
    fab.setAttribute('title', '새로 등록');
    var s = document.createElement('span');
    s.setAttribute('aria-hidden', 'true');
    s.textContent = '+';
    fab.appendChild(s);
    fab.addEventListener('click', function (ev) {
      try {
        ev.preventDefault();
        ev.stopPropagation();
        var b = findAdd();
        if (b) {
          b.click();
        } else if (window.erpMotion && window.erpMotion.toast) {
          window.erpMotion.toast('이 화면에서는 등록 버튼을 찾지 못했어요', 'err');
        }
      } catch (e) { }
    }, false);
    (document.body || document.documentElement).appendChild(fab);
    return fab;
  }

  function sync() {
    try {
      tagTabs();
      buildFab();
      var show = !modalOpen() && !!findAdd();
      fab.style.display = show ? '' : 'none';
    } catch (e) { }
    timer = window.setTimeout(sync, 1000);
  }

  try {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { try { sync(); } catch (e) { } });
    } else {
      sync();
    }
  } catch (e) { }

  /* 확인용(읽기 전용) */
  window.erpMobileUi = {
    addButton: function () { return findAdd(); },
    hasFab: function () { return !!(fab && fab.parentNode); },
    modalOpen: modalOpen
  };
})();
