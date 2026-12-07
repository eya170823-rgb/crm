(function () {
  var C = window.BD_CONFIG || {}, tel = String(C.phone || '').replace(/[^0-9]/g, '');
  var P = document.body.dataset.page;
  var $ = function (s) { return document.querySelector(s); }, $$ = function (s) { return [].slice.call(document.querySelectorAll(s)); };
  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  $$('.js-tel').forEach(function (a) { a.href = 'tel:' + tel; });
  $$('.js-phone').forEach(function (e) { e.textContent = C.phone || ''; });
  $$('.js-area').forEach(function (e) { e.textContent = C.area || ''; });
  $$('.js-addr').forEach(function (e) { e.textContent = C.address || C.area || ''; });
  $$('.js-owner').forEach(function (e) { e.textContent = C.owner || ''; });
  var f = [['대표', C.owner], ['주소', C.address], ['TEL', C.phone], ['E-MAIL', C.email], ['사업자등록번호', C.bizNo]].filter(function (x) { return x[1]; });
  $('#ftInfo').innerHTML = f.map(function (x) { return '<span><b>' + x[0] + '</b>' + esc(x[1]) + '</span>'; }).join('');
  var SN = [['instagram', 'Instagram'], ['youtube', 'YouTube'], ['blog', 'Blog'], ['kakao', 'KakaoTalk']].filter(function (k) { return C[k[0]]; });
  $('#ftSns').innerHTML = SN.map(function (k) { return '<a href="' + esc(C[k[0]]) + '" target="_blank" rel="noopener">' + k[1] + '</a>'; }).join('');
  var fl = $('.js-kakao');
  if (C.kakao) { fl.href = C.kakao; fl.target = '_blank'; fl.rel = 'noopener'; fl.querySelector('span').textContent = '카톡 상담'; }
  else { fl.href = 'tel:' + tel; fl.querySelector('span').textContent = '전화 상담'; }

  /* header / menu */
  var hd = $('#hd'), ov = $('#ov');
  if (P === 'home') { var sync = function () { hd.classList.toggle('solid', scrollY > innerHeight * .6); }; addEventListener('scroll', sync, { passive: true }); sync(); }
  function menu(o) { ov.classList.toggle('open', o); ov.setAttribute('aria-hidden', !o); document.body.style.overflow = o ? 'hidden' : ''; }
  $('#menuBtn').onclick = function () { menu(true); };
  $('#menuClose').onclick = function () { menu(false); };

  var KIND = function (k) { return /화장|욕실/.test(k) ? '화장실' : /철거/.test(k) ? '철거' : /수리|보수/.test(k) ? '수리' : (k || '기타'); };
  var title = function (p) { return p.caption || (KIND(p.kind) + (p.stage ? ' ' + p.stage : ' 현장')); };
  var COM = /상가|사무실|매장|점포|식당|카페|학원|병원|미용실/;
  var isCom = function (p) { return COM.test((p.caption || '') + ' ' + (p.group || '')); };

  /* lightbox */
  var lb = $('#lb'), idx = 0, cur = [];
  function show(i) {
    idx = (i + cur.length) % cur.length; var p = cur[idx];
    lb.querySelector('img').src = p.img; lb.querySelector('img').alt = title(p);
    lb.querySelector('.count').textContent = (idx + 1) + ' / ' + cur.length + '  ·  ' + title(p);
    lb.hidden = false; document.body.style.overflow = 'hidden';
  }
  function hide() { lb.hidden = true; lb.querySelector('img').src = ''; document.body.style.overflow = ''; }
  lb.onclick = function (e) { var c = e.target.className; if (c === 'lightbox' || c === 'x') hide(); else if (c === 'prev') show(idx - 1); else if (c === 'next') show(idx + 1); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { hide(); menu(false); }
    if (!lb.hidden && e.key === 'ArrowLeft') show(idx - 1);
    if (!lb.hidden && e.key === 'ArrowRight') show(idx + 1);
  });

  /* gallery (home / portfolio / commercial) */
  var all = [], kind = '', shown = 0, PAGE = P === 'home' ? 6 : 8;
  var grid = $('#grid'), empty = $('#empty'), more = $('#more');
  function base() { return P === 'commercial' ? all.filter(isCom) : all; }
  function render(reset) {
    if (!grid) return;
    if (reset) { grid.innerHTML = ''; shown = 0; }
    cur = base().filter(function (p) { return !kind || KIND(p.kind) === kind; });
    cur.slice(shown, shown + PAGE).forEach(function (p, n) {
      var i = shown + n, b = document.createElement('button');
      b.className = 'card'; b.type = 'button';
      b.innerHTML = '<div class="ph"><img loading="lazy" alt="' + esc(KIND(p.kind) + ' ' + title(p)) + '" src="' + esc(p.thumb) + '"><div class="cap"><h3>' + esc(title(p)) + '</h3><span>' + esc(KIND(p.kind)) + (p.stage ? ' · ' + esc(p.stage) : '') + (p.date ? ' · ' + esc(p.date) : '') + '</span></div></div>';
      b.onclick = function () { show(i); };
      grid.appendChild(b);
    });
    shown = Math.min(shown + PAGE, cur.length);
    empty.hidden = cur.length > 0;
    if (more) more.hidden = P === 'home' || shown >= cur.length;
  }
  if (more) more.onclick = function () { render(false); };
  $$('.tabs button').forEach(function (b) {
    b.onclick = function () { $$('.tabs button').forEach(function (x) { x.classList.toggle('on', x === b); }); kind = b.dataset.k || ''; render(true); };
  });

  /* hero slideshow (home) */
  function hero() {
    var box = $('#slides'); if (!box) return;
    var pics = all.slice(0, 3), slides = [], now = 0, timer;
    if (!pics.length) return;
    pics.forEach(function (p, i) { var d = document.createElement('div'); d.className = 'slide' + (i ? '' : ' on'); d.innerHTML = '<img alt="' + esc(KIND(p.kind) + ' 시공 사례') + '" src="' + esc(p.img) + '">'; box.appendChild(d); slides.push(d); });
    if (slides.length < 2) return;
    $('#ctrl').hidden = false; $('.ctrl .total').textContent = '0' + slides.length;
    function go(n) { slides[now].classList.remove('on'); now = (n + slides.length) % slides.length; slides[now].classList.add('on'); $('.ctrl .now').textContent = '0' + (now + 1); bar(); }
    function bar() { var i = $('.ctrl .track i'); i.style.transition = 'none'; i.style.transform = 'scaleX(0)'; void i.offsetWidth; i.style.transition = 'transform 6000ms linear'; i.style.transform = 'scaleX(1)'; clearTimeout(timer); timer = setTimeout(function () { go(now + 1); }, 6000); }
    $('.ctrl .prev').onclick = function () { go(now - 1); }; $('.ctrl .next').onclick = function () { go(now + 1); };
    bar();
  }

  /* story cover / about */
  function extras() {
    var sc = $('#storyCover'); if (sc) { if (all[0]) sc.innerHTML = '<img alt="시공 사례" src="' + esc(all[0].img) + '">'; else sc.hidden = true; }
    var ap = $('#aboutPhoto'); if (ap) { if (all[0]) ap.innerHTML = '<img alt="시공 사례" src="' + esc(all[0].img) + '">'; else ap.hidden = true; }
  }
  var ai = $('#aboutInfo');
  if (ai) {
    var rows = [['Address', C.address], ['Tel', C.phone && '<a href="tel:' + tel + '">' + esc(C.phone) + '</a>'], ['Hours', C.hours], ['Area', C.area], ['E-mail', C.email], ['Biz No.', C.bizNo]];
    ai.innerHTML = rows.filter(function (r) { return r[1]; }).map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + (/^<a/.test(r[1]) ? r[1] : esc(r[1])) + '</dd></div>'; }).join('');
    var ml = [];
    if (C.address) { ml.push('<a class="btn-line" target="_blank" rel="noopener" href="https://map.naver.com/p/search/' + encodeURIComponent(C.address) + '">네이버지도 보기</a>'); ml.push('<a class="btn-line" target="_blank" rel="noopener" href="https://map.kakao.com/?q=' + encodeURIComponent(C.address) + '">카카오맵 보기</a>'); }
    $('#mapLinks').innerHTML = ml.join(' ');
  }

  /* SNS page */
  var sb = $('#snsBlocks');
  if (sb) {
    var T = { kakao: ['KAKAOTALK', '카카오톡 채널', '채널을 추가하고 편하게 상담하세요. 현장 사진도 바로 보낼 수 있어요.', '채널 추가하기'], instagram: ['INSTAGRAM', '인스타그램', '현장 사진과 완공 소식을 올립니다.', '인스타그램 바로가기'], blog: ['BLOG', '네이버 블로그', '시공 과정과 완공 후기를 확인하세요.', '블로그 바로가기'], youtube: ['YOUTUBE', '유튜브 채널', '공사 팁과 시공 영상을 올립니다.', '유튜브 채널 바로가기'] };
    var ks = ['youtube', 'kakao', 'instagram', 'blog'].filter(function (k) { return C[k]; });
    sb.innerHTML = ks.map(function (k) { return '<div class="sns-block"><h2 class="sns-h">' + T[k][0] + '</h2><a class="sns-card" target="_blank" rel="noopener" href="' + esc(C[k]) + '"><strong>' + T[k][1] + '</strong><span>' + T[k][2] + '</span><b>' + T[k][3] + ' →</b></a></div>'; }).join('');
    $('#snsEmpty').hidden = ks.length > 0;
  }

  /* consulting form → SMS (no server) */
  var qf = $('#qform');
  if (qf) {
    qf.onsubmit = function (e) {
      e.preventDefault();
      var v = function (id) { return ($('#' + id).value || '').trim(); };
      var kinds = $$('#f_kind input:checked').map(function (i) { return i.value; }).join(', ');
      var type = ($('#f_type input:checked') || {}).value || '', visit = ($('#f_visit input:checked') || {}).value || '';
      var out = $('#f_msg_out');
      if (!v('f_name') || !v('f_tel') || !kinds || !v('f_addr')) { out.textContent = '성함, 연락처, 공사 종류, 공사예정지는 꼭 적어주세요.'; return; }
      if (!$('#f_agree').checked) { out.textContent = '개인정보 수집 및 이용에 동의해 주세요.'; return; }
      var body = ['[견적 문의]', '성함: ' + v('f_name'), '연락처: ' + v('f_tel'), '공사 종류: ' + kinds, '공사예정지: ' + v('f_addr')];
      if (type) body.push('공간유형: ' + type); if (visit) body.push('현장 방문: ' + visit); if (v('f_msg')) body.push('문의: ' + v('f_msg'));
      out.textContent = '문자 앱이 열립니다. 내용을 확인하고 전송을 눌러주세요. 현장 사진도 함께 첨부하시면 더 정확한 안내가 가능합니다.';
      location.href = 'sms:' + tel + '?body=' + encodeURIComponent(body.join('\n'));
    };
  }

  if (!C.galleryUrl || !grid && !$('#slides') && !$('#storyCover') && !$('#aboutPhoto')) { render(true); return; }
  fetch(C.galleryUrl + (C.galleryUrl.indexOf('?') < 0 ? '?' : '&') + 'action=gallery')
    .then(function (r) { return r.json(); })
    .then(function (j) { all = (j && j.ok && j.result) || []; hero(); extras(); render(true); })
    .catch(function () { render(true); });
})();
