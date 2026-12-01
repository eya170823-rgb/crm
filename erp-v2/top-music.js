/* ------------------------------------------------------------------
 * top-music.js — 상단 「클래식」 켜기/끄기 (2026-12-01 대표 지시)
 *   · 같은 폴더의 classic-loop.mp3 를 <audio loop> 로 재생한다.
 *     곡: Erik Satie – Gymnopédie No.1 (피아노: Michael Laucke, 퍼블릭 도메인)
 *     출처: Wikimedia Commons (Satie_Gymnopedie_No_1_performed_by_Michael_Laucke.flac)
 *     2분 52초 · 96kbps 모노 MP3(2.0MB) · 저장소에 함께 두어 외부 링크가 끊길 일이 없다.
 *   · 상태는 localStorage('erp2_audio')에 기억한다. ON 이면 화면에 들어온 뒤
 *     첫 클릭/키 입력에서 저절로 시작하고, 버튼을 누르면 바로 켜고 끈다.
 *   · 상단 바(로그아웃 왼쪽)에 「클래식 OFF / 클래식 재생중」.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__tmLoaded) return;
  window.__tmLoaded = true;

  var KEY = 'erp2_audio';
  var SRC = '/crm/erp-v2/classic-loop.mp3?v=20261201b';
  var on = false;
  try { on = localStorage.getItem(KEY) === 'on'; } catch (e) { }

  var btn = null, audio = null, loading = false;

  function ensureAudio() {
    if (audio) return audio;
    audio = document.createElement('audio');
    audio.id = 'erp-audio-el';
    audio.src = SRC;
    audio.loop = true;
    audio.preload = 'none';
    audio.volume = 0.45;
    audio.style.display = 'none';
    document.body.appendChild(audio);
    return audio;
  }

  function setAttr(node, name, val) {
    if (node && node.getAttribute(name) !== val) node.setAttribute(name, val);
  }
  function setText(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }
  function paint(state) {
    if (!btn) return;
    var playing = on && audio && !audio.paused;
    var label = loading ? '불러오는 중' : (playing ? '재생중' : (state === 'error' ? '재생 불가' : 'OFF'));
    setAttr(btn, 'data-on', playing ? '1' : '0');
    setAttr(btn, 'aria-pressed', playing ? 'true' : 'false');
    setAttr(btn, 'title', playing ? '클래식 음악 끄기' : '클래식 음악 켜기');
    setText(btn.querySelector('.erp-audio-st'), label);
  }

  function start() {
    if (loading) return;
    loading = true;
    paint();
    var el = ensureAudio();
    var p = el.play();
    var done = function (ok) {
      loading = false;
      on = ok;
      try { localStorage.setItem(KEY, ok ? 'on' : 'off'); } catch (e) { }
      paint(ok ? null : 'error');
    };
    if (p && p.then) {
      p.then(function () { done(true); }).catch(function () { done(false); });
    } else {
      setTimeout(function () { done(!el.paused); }, 350);
    }
  }

  function stop() {
    on = false;
    try { localStorage.setItem(KEY, 'off'); } catch (e) { }
    if (audio) { try { audio.pause(); } catch (e) { } }
    paint();
  }

  function toggle() { if (on) stop(); else start(); }

  function build() {
    if (btn) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'erp-audio';
    btn.appendChild(document.createTextNode('클래식'));
    var st = document.createElement('span');
    st.className = 'erp-audio-st';
    st.textContent = 'OFF';
    btn.appendChild(st);
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggle(); });
    paint();
  }

  function style() {
    if (document.getElementById('erp-audio-style')) return;
    var css = [
      '.erp-audio{display:inline-flex;align-items:center;gap:6px;height:26px;margin-right:8px;padding:0 11px;',
      'border:1px solid #d7d0c4;border-radius:13px;background:transparent;color:#6b6257;',
      'font:600 11.5px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;',
      'letter-spacing:-.2px;cursor:pointer;white-space:nowrap;vertical-align:middle}',
      '.erp-audio:hover{background:rgba(255,255,255,.14)}',
      '.erp-audio .erp-audio-st{font-weight:700;color:#8d8478}',
      '.erp-audio[data-on="1"]{border-color:#b9c8ae}',
      '.erp-audio[data-on="1"] .erp-audio-st{color:#cfe0c4}',
      '.erp-audio[data-on="1"]:before{content:"";width:5px;height:5px;border-radius:50%;background:#a9c795;display:inline-block;margin-right:1px}',
      '@media (max-width:520px){.erp-audio{font-size:10.5px;padding:0 8px;gap:4px;margin-right:4px}}'
    ].join('');
    var s = document.createElement('style');
    s.id = 'erp-audio-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  function isWide() { return window.innerWidth >= 700; }

  function removeBtn() {
    var els = document.querySelectorAll('.erp-audio');
    for (var i = 0; i < els.length; i++) {
      if (els[i].parentNode) els[i].parentNode.removeChild(els[i]);
    }
  }

  /* 상단 바: 로그아웃 왼쪽 */
  function place() {
    var header = document.querySelector('#root header');
    if (!header) return false;
    if (!isWide()) { removeBtn(); return false; }
    if (header.querySelector('.erp-audio')) return true;
    build();
    var logout = null;
    var buttons = header.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) {
      if (String(buttons[i].textContent || '').trim() === '로그아웃') { logout = buttons[i]; break; }
    }
    if (logout && logout.parentNode) logout.parentNode.insertBefore(btn, logout);
    else header.appendChild(btn);
    return true;
  }

  function boot() {
    style();
    build();
    ensureAudio();

    /* ON 이면 화면에 들어온 뒤 첫 사용자 동작에서 시작 (브라우저 자동재생 규칙) */
    if (on && isWide()) {
      var kick = function () {
        document.removeEventListener('pointerdown', kick, true);
        document.removeEventListener('keydown', kick, true);
        if (isWide()) start();
      };
      document.addEventListener('pointerdown', kick, true);
      document.addEventListener('keydown', kick, true);
    }

    audio.addEventListener('play', function () { on = true; loading = false; paint(); });
    audio.addEventListener('pause', function () { paint(); });
    audio.addEventListener('error', function () { loading = false; on = false; paint('error'); });

    var ticking = false;
    function tick() {
      if (ticking) return;
      ticking = true;
      try {
        /* 좁은 화면: 소리만 멈추고 저장된 설정(ON/OFF)은 건드리지 않는다 */
        if (!isWide() && audio && !audio.paused) { try { audio.pause(); } catch (e) { } }
        place(); paint();
      } catch (e) { } finally { ticking = false; }
    }
    tick();
    setInterval(tick, 1500);
    window.addEventListener('resize', tick);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  }

  /* 확인용(읽기 전용) */
  window.__erpMusic = {
    isOn: function () { return !!(audio && !audio.paused); },
    time: function () { return audio ? audio.currentTime : 0; },
    ready: function () { return audio ? audio.readyState : -1; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
