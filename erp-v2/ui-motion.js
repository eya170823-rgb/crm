/* ------------------------------------------------------------------
 * ui-motion.js — ui-motion.css 와 짝을 이루는 아주 작은 동작 파일 (2026-12-04)
 *   · document.body 를 감시(MutationObserver)하지 않는다.
 *   · 하는 일은 셋뿐:
 *       1) 서버 요청이 0.4초 넘게 걸리면 위쪽에 가는 진행선을 보여 준다
 *       2) '복사' 했는데 앱이 아무 표시도 안 했을 때만 아래쪽에 짧은 토스트
 *       3) window.erpMotion.toast(...) — 다른 덧붙임 파일이 쓸 수 있는 알림
 *   · 모든 동작은 try/catch 로 감싸 화면·클릭에 영향이 없게 한다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__umLoaded) return;
  window.__umLoaded = true;

  /* ---------- 토스트 ---------- */
  var toastEl = null;
  var toastTimer = 0;

  function toastNode() {
    if (toastEl && toastEl.parentNode) return toastEl;
    toastEl = document.createElement('div');
    toastEl.className = 'um-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    (document.body || document.documentElement).appendChild(toastEl);
    return toastEl;
  }

  function toast(msg, kind) {
    try {
      if (!document.body) return;
      var el = toastNode();
      el.className = 'um-toast' + (kind === 'err' ? ' err' : '');
      while (el.firstChild) el.removeChild(el.firstChild);
      var ic = document.createElement('span');
      ic.className = 'um-ic';
      ic.textContent = kind === 'err' ? '!' : '✓';
      var tx = document.createElement('span');
      tx.textContent = String(msg == null ? '' : msg);
      el.appendChild(ic);
      el.appendChild(tx);
      /* 다시 나타날 때 전환을 한 번 쉬었다가 */
      el.classList.remove('on');
      void el.offsetWidth;
      el.classList.add('on');
      if (toastTimer) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () {
        toastTimer = 0;
        try { el.classList.remove('on'); } catch (e) { }
      }, 2300);
    } catch (e) { }
  }

  /* ---------- 서버 요청 중 진행선 ---------- */
  var barEl = null;
  var barTimer = 0;
  var barHideTimer = 0;
  var inflight = 0;

  function barNode() {
    if (barEl && barEl.parentNode) return barEl;
    barEl = document.createElement('div');
    barEl.className = 'um-net';
    barEl.setAttribute('aria-hidden', 'true');
    barEl.appendChild(document.createElement('i'));
    (document.body || document.documentElement).appendChild(barEl);
    return barEl;
  }
  function barShow() {
    if (barTimer || barHideTimer) return;
    barTimer = window.setTimeout(function () {
      barTimer = 0;
      try { barNode().classList.add('on'); } catch (e) { }
    }, 400);
  }
  function barHide() {
    if (barTimer) { window.clearTimeout(barTimer); barTimer = 0; }
    if (barHideTimer) { window.clearTimeout(barHideTimer); barHideTimer = 0; }
    /* 금방 끝난 요청이 깜빡이지 않게 아주 짧게 여운을 둔다 */
    barHideTimer = window.setTimeout(function () {
      barHideTimer = 0;
      try { if (barEl) barEl.classList.remove('on'); } catch (e) { }
    }, 180);
  }

  try {
    var realFetch = window.fetch;
    if (typeof realFetch === 'function' && !realFetch.__umWrapped) {
      var wrapped = function () {
        var p = realFetch.apply(window, arguments);
        try {
          if (p && typeof p.then === 'function') {
            inflight++;
            barShow();
            var done = function () {
              if (inflight > 0) inflight--;
              if (inflight === 0) barHide();
            };
            p.then(done, done);
          }
        } catch (e) { }
        return p;
      };
      wrapped.__umWrapped = true;
      window.fetch = wrapped;
    }
  } catch (e) { }

  /* ---------- 복사: 앱이 따로 알려 주지 않았을 때만 ---------- */
  function appAlreadyTold() {
    try {
      return !!document.querySelector('.copy-toast, .app-toast');
    } catch (e) {
      return false;
    }
  }
  function afterCopy() {
    window.setTimeout(function () {
      try {
        if (appAlreadyTold()) return;
        toast('복사했습니다');
      } catch (e) { }
    }, 180);
  }
  try {
    document.addEventListener('copy', afterCopy, true);
  } catch (e) { }

  try {
    var clip = navigator.clipboard;
    if (clip && typeof clip.writeText === 'function' && !clip.writeText.__umWrapped) {
      var origWrite = clip.writeText.bind(clip);
      var writeText = function (text) {
        var p = origWrite(text);
        try {
          if (p && typeof p.then === 'function') p.then(afterCopy, function () { });
        } catch (e) { }
        return p;
      };
      writeText.__umWrapped = true;
      try { clip.writeText = writeText; } catch (e) { }
    }
  } catch (e) { }

  /* ---------- 확인용(읽기 전용) ---------- */
  window.erpMotion = {
    toast: toast,
    inflight: function () { return inflight; },
    barOn: function () { return !!(barEl && barEl.classList.contains('on')); }
  };
})();
