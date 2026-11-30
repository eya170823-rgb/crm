/* ------------------------------------------------------------------
 * top-music.js — 상단 「클래식」 토글 (2026-12-01 대표 지시)
 *   · 집중이 잘 되는 잔잔한 클래식 피아노 분위기를 Web Audio API 로 직접 만든다.
 *     (외부 스트리밍·파일이 없어 끊기지 않고, 저작권 문제도 없다)
 *   · 상태는 localStorage('erp2_audio')에 기억. ON 이면 화면에 들어온 뒤
 *     첫 클릭/키 입력에서 저절로 시작하고, 버튼을 누르면 바로 켜고 끈다.
 *   · 상단 바(로그아웃 왼쪽)에 「클래식 OFF / 클래식 재생중」으로 표시.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__tmLoaded) return;
  window.__tmLoaded = true;

  var KEY = 'erp2_audio';
  var on = false;
  try { on = localStorage.getItem(KEY) === 'on'; } catch (e) { }

  var ctx = null, master = null, delay = null, delayGain = null;
  var timer = null, nextNoteTime = 0, step = 0, notesPlayed = 0;
  var btn = null;

  /* 사티·바흐풍의 느린 아르페지오 (4마디 = 16초 주기, 계속 반복) */
  var PROG = [
    { bass: 98.00, notes: [392.00, 493.88, 587.33, 493.88, 392.00, 329.63, 293.66, 329.63] }, /* G  */
    { bass: 73.42, notes: [369.99, 440.00, 554.37, 440.00, 369.99, 293.66, 246.94, 293.66] }, /* D  */
    { bass: 61.74, notes: [369.99, 440.00, 493.88, 440.00, 369.99, 293.66, 246.94, 293.66] }, /* Bm */
    { bass: 82.41, notes: [329.63, 392.00, 493.88, 392.00, 329.63, 246.94, 196.00, 246.94] }  /* Em */
  ];
  var BEAT = 60 / 66;            /* 분당 66박자 — 아주 느긋하게 */
  var STEP = BEAT / 2;           /* 8분음표 간격 */

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22; comp.knee.value = 24; comp.ratio.value = 3;
    master.connect(comp);
    comp.connect(ctx.destination);

    /* 은은한 잔향 */
    delay = ctx.createDelay(1.0);
    delay.delayTime.value = 0.32;
    delayGain = ctx.createGain();
    delayGain.gain.value = 0.22;
    var fb = ctx.createGain();
    fb.gain.value = 0.26;
    delay.connect(fb); fb.connect(delay);
    delay.connect(delayGain); delayGain.connect(master);
    return ctx;
  }

  function note(freq, time, dur, vol) {
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var osc2 = ctx.createOscillator();
    var g = ctx.createGain();
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 2400;

    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc2.type = 'sine';
    osc2.frequency.value = freq * 2.002;

    var g2 = ctx.createGain();
    g2.gain.value = 0.18;

    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(g); osc2.connect(g2); g2.connect(g);
    g.connect(lp); lp.connect(master); lp.connect(delay);

    osc.start(time); osc2.start(time);
    osc.stop(time + dur + 0.05); osc2.stop(time + dur + 0.05);
    notesPlayed++;
  }

  function schedule() {
    if (!ctx) return;
    var horizon = ctx.currentTime + 1.2;
    while (nextNoteTime < horizon) {
      var bar = PROG[Math.floor(step / 8) % PROG.length];
      var i = step % 8;
      if (i === 0) note(bar.bass, nextNoteTime, 3.6, 0.16);          /* 낮은 베이스 */
      note(bar.notes[i], nextNoteTime, 2.2 + (i % 3) * 0.2, 0.075);  /* 아르페지오 */
      if (i === 4) note(bar.notes[0] * 2, nextNoteTime, 2.0, 0.045);
      nextNoteTime += STEP;
      step++;
    }
  }

  function start() {
    if (!ensureCtx()) return false;
    if (ctx.state === 'suspended') ctx.resume();
    if (!timer) {
      nextNoteTime = ctx.currentTime + 0.15;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(Math.max(master.gain.value, 0.0001), ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.9, ctx.currentTime + 1.6);
      schedule();
      timer = setInterval(schedule, 220);
    }
    on = true;
    try { localStorage.setItem(KEY, 'on'); } catch (e) { }
    paint();
    return true;
  }

  function stop() {
    on = false;
    try { localStorage.setItem(KEY, 'off'); } catch (e) { }
    if (timer) { clearInterval(timer); timer = null; }
    if (ctx && master) {
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
      setTimeout(function () { if (!on && ctx && ctx.state === 'running') ctx.suspend(); }, 900);
    }
    paint();
  }

  function toggle() { if (on) stop(); else start(); }

  function paint() {
    if (!btn) return;
    btn.setAttribute('data-on', on ? '1' : '0');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = on ? '클래식 음악 끄기' : '클래식 음악 켜기';
    var st = btn.querySelector('.erp-audio-st');
    if (st) st.textContent = on ? '재생중' : 'OFF';
  }

  function build() {
    if (btn) return;
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'erp-audio';
    btn.appendChild(document.createTextNode('클래식'));
    var st = document.createElement('span');
    st.className = 'erp-audio-st';
    st.textContent = on ? '재생중' : 'OFF';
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
      '.erp-audio:hover{background:rgba(255,255,255,.12)}',
      '.erp-audio .erp-audio-st{font-weight:700;color:#8d8478}',
      '.erp-audio[data-on="1"]{border-color:#b9c8ae;color:#e9f0e3}',
      '.erp-audio[data-on="1"] .erp-audio-st{color:#cfe0c4}',
      '.erp-audio[data-on="1"]:before{content:"";width:5px;height:5px;border-radius:50%;background:#a9c795;display:inline-block;margin-right:1px}',
      '@media (max-width:520px){.erp-audio{font-size:10.5px;padding:0 8px;gap:4px;margin-right:4px}}'
    ].join('');
    var s = document.createElement('style');
    s.id = 'erp-audio-style';
    s.textContent = css;
    document.head.appendChild(s);
  }

  /* 상단 바: 로그아웃 왼쪽 */
  function place() {
    var header = document.querySelector('#root header');
    if (!header) return false;
    if (header.querySelector('.erp-audio')) { return true; }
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
    /* ON 이면 화면에 들어온 뒤 첫 사용자 동작에서 시작 (브라우저 자동재생 규칙) */
    if (on) {
      var kick = function () {
        document.removeEventListener('pointerdown', kick, true);
        document.removeEventListener('keydown', kick, true);
        start();
      };
      document.addEventListener('pointerdown', kick, true);
      document.addEventListener('keydown', kick, true);
    }
    function tick() { place(); paint(); }
    tick();
    try { new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
    setInterval(tick, 1500);
  }

  /* 확인용(읽기 전용) */
  window.__erpMusic = {
    isOn: function () { return on; },
    state: function () { return ctx ? ctx.state : 'none'; },
    played: function () { return notesPlayed; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
