/* ------------------------------------------------------------------
 * office-map.js — 「🏢 오피스 맵」 (2026-12-01 대표 지시)
 *   · 브리즈부동산 7개 부서 · AI 직원 13명을 2.5D 오피스 그림 위에 배치
 *   · 그림 위 부서 핫스팟 + 말풍선(수다모드 / 업무모드)
 *   · 아래에 직원 칩 목록, 누르면 부서 카드(설명·직원·오늘 현황·바로 가기)
 *   · 앱(빌드 산출물)은 건드리지 않고, 화면에 덧붙이기만 한다.
 *   · 개인정보: 대표님 개인메모 원문·임대인 전화번호는 이 파일에 넣지 않는다.
 *     (대표실 카드는 「내 메모」 탭으로 가는 링크만 둔다)
 * 데이터: 홈 화면에 이미 떠 있는 숫자를 읽고, 같은 폴더의
 *         blog_buildings.json / daangn_buildings.json 은 건수만 센다.
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__omLoaded) return;
  window.__omLoaded = true;

  var R = '/crm/erp-v2';
  var BASE = R + '/';
  var VER = '20261201f';
  var HOME = R + '/';

  var BLOG_URL = 'https://blog.naver.com/eya81';

  /* ---------- 부서 · 직원 정의 (7개 부서 · 13명) ---------- */
  var DEPTS = [
    {
      id: 'mgmt', name: '경영기획실', short: '경영기획', icon: '👑', color: '#f2c14e',
      pos: { x: 50, y: 52 },
      desc: '사무실 전체 운영과 전략을 맡습니다. 브리핑·오늘 할 일·개인 메모를 챙깁니다.',
      today: function (L) {
        var a = [];
        if (L.home && L.home.ing) a.push('진행 중 매물 ' + L.home.ing + '건');
        if (L.home && L.home.week) a.push('이번 주 새 매물 ' + L.home.week + '건');
        a.push('개인 메모는 「내 메모」 탭에서 열립니다 (원문은 화면에 싣지 않습니다)');
        return a;
      },
      members: [{
        name: '들깨', icon: '🐿️', role: '비서실장',
        chat: '오늘 할 일, 제가 정리해 뒀어요!',
        work: '브리핑 준비 완료 — 메모는 여기서 열면 돼요'
      }],
      links: [
        { label: '내 메모', icon: '📝', href: HOME + 'memo' },
        { label: 'AI 업무비서', icon: '🤖', href: HOME + 'ai' },
        { label: '홈 현황', icon: '🏠', href: HOME }
      ]
    },
    {
      id: 'sales', name: '부동산영업팀', short: '영업', icon: '🏠', color: '#f4a261',
      pos: { x: 43, y: 30 },
      desc: '새 매물을 확보하고 계약을 추진합니다. 임장·공실 확인부터 계약서까지.',
      today: function (L) {
        var a = [];
        if (L.home && L.home.field) a.push('오늘 임장예정 ' + L.home.field + '건');
        if (L.home && L.home.vacant) a.push('공실예정 ' + L.home.vacant + '건');
        if (L.home && L.home.week) a.push('이번 주 새 매물 ' + L.home.week + '건');
        if (!a.length) a.push('임장·공실 일정은 홈 화면에서 확인');
        return a;
      },
      members: [
        { name: '콩이', icon: '🐻', role: '임장·매물확보 담당', chat: '오늘도 임장 갈 준비 완료!', work: function (L) { return L.home && L.home.field ? '오늘 임장예정 ' + L.home.field + '건 챙겼어요!' : '임장 일정 정리 중이에요'; } },
        { name: '찹쌀', icon: '🐰', role: '계약추진 담당', chat: '계약서 서류 다 챙겼어?', work: '계약 진행 건 서류 확인 중이에요' }
      ],
      links: [
        { label: '매물관리', icon: '📋', href: HOME + 'listings' },
        { label: '건물관리', icon: '🏢', href: HOME + 'buildings' },
        { label: '수집매물', icon: '🥕', href: HOME + 'shared' }
      ]
    },
    {
      id: 'listing', name: '매물관리팀', short: '매물관리', icon: '🏢', color: '#8ecae6',
      pos: { x: 30, y: 62 },
      desc: '임대인·건물·공실표를 관리합니다. 매물 정보를 늘 최신으로 유지합니다.',
      today: function (L) {
        var a = [];
        if (L.home && L.home.ing) a.push('진행 중 매물 ' + L.home.ing + '건');
        if (L.home && L.home.noVacancy) a.push('공실확인 필요 ' + L.home.noVacancy + '건');
        if (L.home && L.home.vacant) a.push('공실예정 ' + L.home.vacant + '건');
        if (!a.length) a.push('매물·공실 현황은 홈 화면에서 확인');
        return a;
      },
      members: [
        { name: '보리', icon: '🐶', role: '매물관리 담당', chat: '이 매물 사진 예쁘게 나왔네~', work: function (L) { return L.home && L.home.ing ? '진행 중 매물 ' + L.home.ing + '건 정리 완료!' : '매물 목록 정리 중이에요'; } },
        { name: '두부', icon: '🐱', role: '임대인·건물관리 담당', chat: '점심 뭐 먹지?', work: function (L) { return L.home && L.home.noVacancy ? '공실확인 필요 ' + L.home.noVacancy + '건 체크!' : '건물·공실표 점검 중이에요'; } }
      ],
      links: [
        { label: '매물관리', icon: '📋', href: HOME + 'listings' },
        { label: '건물관리', icon: '🏢', href: HOME + 'buildings' },
        { label: '임대인관리', icon: '📞', href: HOME + 'landlords' }
      ]
    },
    {
      id: 'cs', name: '고객관리팀', short: '고객', icon: '🤝', color: '#ffb4a2',
      pos: { x: 69, y: 32 },
      desc: '고객 상담과 계약·잔금 일정을 챙깁니다. 문의와 통화 기록을 이어 줍니다.',
      today: function (L) {
        return ['통화 요약으로 오늘 통화 기록 확인', '계약·잔금 일정은 매물관리 진행상태에서 확인'];
      },
      members: [
        { name: '모찌', icon: '🐹', role: '고객상담 담당', chat: '문의 오면 바로 달려갈게요!', work: '오늘 문의 답변 완료했어요' },
        { name: '단추', icon: '🐧', role: '계약·잔금일정 담당', chat: '잔금일 알림은 저한테 맡겨요', work: '잔금일정 알림 맞춰 뒀어요' }
      ],
      links: [
        { label: '통화 요약', icon: '💬', href: HOME + 'calls' },
        { label: '임대인관리', icon: '📞', href: HOME + 'landlords' },
        { label: '매물관리', icon: '📋', href: HOME + 'listings' }
      ]
    },
    {
      id: 'marketing', name: '마케팅팀', short: '마케팅', icon: '📣', color: '#b5e48c',
      pos: { x: 79, y: 52 },
      desc: '네이버·직방·당근 광고와 블로그 콘텐츠를 맡습니다.',
      today: function (L) {
        var a = [];
        if (L.daangn && L.daangn.totalAds) a.push('당근 광고 ' + L.daangn.totalAds + '건 (건물 매칭 ' + L.daangn.matchedAds + '건)');
        if (L.blog && L.blog.draft) a.push('블로그 임시저장 ' + L.blog.draft + '편 대기');
        if (L.home && L.home.noPhoto) a.push('사진 없는 매물 ' + L.home.noPhoto + '건');
        if (L.daangn && L.daangn.updatedAt) a.push('광고 자료 기준 ' + L.daangn.updatedAt);
        if (!a.length) a.push('광고·블로그 자료를 아직 못 읽었어요');
        return a;
      },
      members: [
        { name: '토리', icon: '🦊', role: '당근·직방 광고 담당', chat: '당근에 새 매물 올렸어요!', work: function (L) { return L.daangn && L.daangn.totalAds ? '당근 광고 ' + L.daangn.totalAds + '건 유지 중!' : '광고 상태 확인 중이에요'; } },
        { name: '루루', icon: '🐣', role: '네이버 블로그 담당', chat: '블로그 글감 생각 중이에요', work: function (L) { return L.blog && L.blog.draft ? '블로그 임시저장 ' + L.blog.draft + '편 대기!' : '블로그 원고 정리 중이에요'; } }
      ],
      links: [
        { label: '매물관리(광고칸)', icon: '📋', href: HOME + 'listings' },
        { label: '수집매물', icon: '🥕', href: HOME + 'shared' },
        { label: '네이버 블로그', icon: '✏️', href: BLOG_URL, out: true }
      ]
    },
    {
      id: 'support', name: '경영지원팀', short: '경영지원', icon: '💰', color: '#ffd166',
      pos: { x: 63, y: 68 },
      desc: '회계·정산·인사·행정을 맡습니다. 수수료 정산과 직원 관리, 출근 기록.',
      today: function () {
        return ['이번 달 수수료 정산 입력은 「직원 관리 · 정산」에서', '회의록·양식은 게시판에 모여 있어요'];
      },
      members: [
        { name: '팡이', icon: '🐷', role: '회계·정산 담당', chat: '이번 달 정산도 척척!', work: '정산 입력 준비 중이에요' },
        { name: '나비', icon: '🦋', role: '인사·행정 담당', chat: '오늘 출근 체크하셨어요?', work: '출근 기록·직원 관리 정리 중' }
      ],
      links: [
        { label: '직원 관리·정산', icon: '💰', href: HOME + 'staff' },
        { label: '회의록', icon: '🗒️', href: HOME + 'minutes' },
        { label: '각종양식', icon: '📄', href: HOME + 'forms' }
      ]
    },
    {
      id: 'it', name: 'IT혁신팀', short: 'IT', icon: '💻', color: '#cdb4db',
      pos: { x: 21, y: 44 },
      desc: 'ERP 운영과 데이터 수집·자동화·보안을 맡습니다.',
      today: function (L) {
        var a = ['ERP V2 · 오피스 맵 화면 정상 동작'];
        if (L.daangn && L.daangn.updatedAt) a.push('당근 수집 자료 ' + L.daangn.updatedAt + ' 갱신');
        if (L.blog && L.blog.updatedAt) a.push('블로그 원고 자료 ' + L.blog.updatedAt + ' 갱신');
        return a;
      },
      members: [
        { name: '코코', icon: '🐸', role: 'ERP·시스템 담당', chat: '새 버전 올라갔어요~', work: 'ERP V2 정상 동작 중!' },
        { name: '뭉치', icon: '🐼', role: '데이터·자동화 담당', chat: '오늘도 자동으로 돌아가요', work: '당근 신규 매물 자동 수집 중!' }
      ],
      links: [
        { label: '수집매물', icon: '🥕', href: HOME + 'shared' },
        { label: 'AI 업무비서', icon: '🤖', href: HOME + 'ai' },
        { label: '화면 설정', icon: '⚙️', href: HOME + 'display' }
      ]
    }
  ];

  var ALL_MEMBERS = [];
  DEPTS.forEach(function (d) {
    d.members.forEach(function (m) { m.dept = d.id; ALL_MEMBERS.push(m); });
  });

  /* ---------- 말풍선 문구 ---------- */
  var CHAT = [
    { d: 'mgmt', t: '오늘 할 일 정리해 뒀어요!' },
    { d: 'sales', t: '이 매물 임장 가 볼까요?' },
    { d: 'listing', t: '공실표 업데이트 완료~' },
    { d: 'cs', t: '문의 전화 받았습니다!' },
    { d: 'marketing', t: '블로그 글감 생각 중이에요' },
    { d: 'support', t: '커피 한 잔 하실래요?' },
    { d: 'it', t: '새 버전 잘 돌아가요' }
  ];

  var live = { home: null, blog: null, daangn: null };
  var mode = 'chat';           // chat(수다모드) | work(업무모드)
  var open = false;
  var deptOpen = null;
  var zoom = 1;
  var bubbleIdx = 0;
  var bubbleTimer = null;

  /* ---------- 작은 도우미 ---------- */
  function fmt(n) {
    var s = String(n == null ? '' : n);
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function el(tag, cls, text) {
    var d = document.createElement(tag);
    if (cls) d.className = cls;
    if (text != null) d.textContent = text;
    return d;
  }
  function deptById(id) {
    for (var i = 0; i < DEPTS.length; i++) if (DEPTS[i].id === id) return DEPTS[i];
    return null;
  }
  function memberCount() { return ALL_MEMBERS.length; }

  function loadJson(name) {
    return fetch(BASE + name + '?v=' + VER, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* 홈 화면에 이미 떠 있는 숫자를 읽는다(없으면 null) */
  function readHome() {
    if (location.pathname.replace(/\/+$/, '') !== R.replace(/\/+$/, '') && location.pathname !== R + '/') return null;
    var main = document.querySelector('#root main') || document.querySelector('main');
    if (!main) return null;
    var txt = String(main.innerText || '');
    function grab(re) {
      var m = txt.match(re);
      return m ? fmt(m[1]) : null;
    }
    return {
      field: grab(/오늘\s*임장예정\s*([\d,]+)\s*건/),
      noVacancy: grab(/공실확인\s*필요\s*([\d,]+)\s*건/),
      vacant: grab(/공실예정\s*([\d,]+)\s*건/),
      ing: grab(/진행\s*중\s*매물[\s\S]{0,12}?([\d,]+)\s*건/),
      week: grab(/이번\s*주\s*새\s*매물[\s\S]{0,12}?([\d,]+)\s*건/),
      noPhoto: grab(/사진\s*없음\s*([\d,]+)\s*건/)
    };
  }

  function collectLive() {
    try { live.home = readHome(); } catch (e) { live.home = null; }
  }

  /* ---------- 스타일 ---------- */
  var CSS = [
    /* 떠 있는 버튼 */
    '.om-fab{position:fixed;right:14px;bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:9000;',
    'display:none;align-items:center;gap:6px;height:46px;padding:0 16px 0 13px;border:1px solid #efd8bd;border-radius:23px;',
    'background:linear-gradient(180deg,#fffdf9,#fff4e6);color:#7a4a1d;font:700 13.5px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;',
    'box-shadow:0 8px 22px rgba(120,80,40,.22),0 1px 0 #fff inset;cursor:pointer;letter-spacing:-.2px}',
    '.om-fab.on{display:inline-flex}',
    '.om-fab:active{transform:translateY(1px)}',
    '.om-fab .om-fab-ico{font-size:19px;line-height:1}',

    /* 배경 + 시트 */
    '.om-back{position:fixed;inset:0;z-index:9400;background:rgba(38,26,20,.42);display:flex;align-items:flex-end;justify-content:center;',
    '-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}',
    '.om-sheet{position:relative;width:100%;max-width:620px;height:94vh;max-height:94vh;background:#fdf6ee;border-radius:20px 20px 0 0;',
    'display:flex;flex-direction:column;overflow:hidden;box-shadow:0 -10px 40px rgba(60,40,25,.28);',
    'font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#3f3226}',
    '@media (min-width:760px){.om-back{align-items:center;padding:18px}.om-sheet{height:auto;max-height:90vh;border-radius:20px}}',

    '.om-head{display:flex;align-items:center;gap:10px;padding:14px 16px 10px;border-bottom:1px solid #f0e2d2;background:linear-gradient(180deg,#fff9f1,#fdf6ee)}',
    '.om-title{font-size:16px;font-weight:800;letter-spacing:-.4px;color:#5a3d22}',
    '.om-sub{font-size:11.5px;color:#9a8371;font-weight:600;margin-top:2px}',
    '.om-x{margin-left:auto;width:34px;height:34px;border:0;border-radius:50%;background:#f3e6d7;color:#7a5a3c;font-size:16px;font-weight:700;cursor:pointer;flex:0 0 auto}',

    '.om-body{flex:1 1 auto;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 14px calc(20px + env(safe-area-inset-bottom,0px))}',

    /* 지도 */
    '.om-mapcard{position:relative;border-radius:16px;overflow:hidden;border:1px solid #2a1e2e;background:#2b1e33;box-shadow:0 6px 18px rgba(60,40,25,.18);margin:0 auto;max-width:560px}',
    '.om-map{width:100%;aspect-ratio:1/1;overflow:auto;overscroll-behavior:contain}',
    '.om-inner{position:relative;width:100%;line-height:0}',
    '.om-inner img{width:100%;height:auto;display:block;user-select:none;-webkit-user-drag:none}',
    '.om-zoom{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:6px;z-index:3}',
    '.om-zoom button{width:30px;height:30px;border:0;border-radius:50%;background:rgba(255,255,255,.9);color:#5a3d22;font-size:16px;font-weight:700;',
    'line-height:1;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.18)}',

    /* 핫스팟 핀 */
    '.om-pin{position:absolute;transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:3px;height:22px;padding:0 8px 0 6px;',
    'border-radius:11px;background:rgba(255,255,255,.94);border:1px solid rgba(255,255,255,.9);color:#4a3524;font-size:10.5px;font-weight:800;',
    'letter-spacing:-.3px;white-space:nowrap;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.22);line-height:1}',
    '.om-pin .om-dot{width:7px;height:7px;border-radius:50%;display:inline-block}',
    '.om-pin:hover,.om-pin:focus-visible{background:#fff;outline:0;box-shadow:0 0 0 2px rgba(255,255,255,.7),0 3px 10px rgba(0,0,0,.28)}',
    '@media (min-width:760px){.om-pin{height:26px;font-size:12px;padding:0 10px 0 7px;border-radius:13px}.om-pin .om-dot{width:8px;height:8px}}',

    /* 말풍선 */
    '.om-bubble{position:absolute;z-index:4;max-width:150px;padding:6px 9px;border-radius:11px;background:#fff;color:#41301f;font-size:11px;font-weight:600;',
    'line-height:1.3;letter-spacing:-.3px;box-shadow:0 4px 14px rgba(0,0,0,.22);pointer-events:none;animation:om-bob 3.4s ease-in-out infinite}',
    '.om-bubble:after{content:"";position:absolute;left:50%;bottom:-5px;margin-left:-5px;border:5px solid transparent;border-top-color:#fff;border-bottom:0}',
    '.om-bubble .om-bubble-t{display:block;font-size:10px;font-weight:800;color:#a8672f;margin-bottom:1px}',
    '@keyframes om-bob{0%,100%{transform:translate(var(--tx,-50%),-100%)}50%{transform:translate(var(--tx,-50%),calc(-100% - 4px))}}',
    '@media (min-width:760px){.om-bubble{max-width:190px;font-size:12.5px;padding:7px 11px}}',

    /* 모드 토글 */
    '.om-moderow{display:flex;flex-direction:column;align-items:center;gap:5px;margin:12px 0 4px}',
    '.om-mode{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 16px 0 6px;border:0;border-radius:18px;cursor:pointer;',
    'background:#e88a9c;color:#fff;font-size:13px;font-weight:800;letter-spacing:-.3px;box-shadow:0 3px 10px rgba(200,100,120,.35);transition:background .18s}',
    '.om-mode[data-on="0"]{background:#8fa6c4;box-shadow:0 3px 10px rgba(90,120,160,.32)}',
    '.om-mode .om-knob{width:26px;height:26px;border-radius:50%;background:#fff;color:#e88a9c;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;transition:transform .18s}',
    '.om-mode[data-on="0"] .om-knob{color:#6f8bb0}',
    '.om-mode .om-mode-lbl{opacity:.95}',
    '.om-mode b{font-size:11px;opacity:.9}',
    '.om-modehint{font-size:11px;color:#a08b78;font-weight:600}',

    /* 칩 */
    '.om-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:10px 0 2px}',
    '.om-chip{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 11px 0 5px;border:1px solid #efe0cf;border-radius:15px;background:#fff;',
    'color:#4a3725;font-size:12px;font-weight:700;letter-spacing:-.3px;cursor:pointer;box-shadow:0 1px 3px rgba(90,60,30,.08)}',
    '.om-chip:hover{border-color:#e2c9ae;background:#fffaf3}',
    '.om-chip .om-av{width:21px;height:21px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:12px;flex:0 0 auto}',
    '.om-note{font-size:11px;color:#a08b78;text-align:center;line-height:1.5;margin:10px 2px 0}',

    /* 부서 카드 */
    '.om-deptback{position:absolute;inset:0;z-index:6;background:rgba(40,26,18,.4);display:flex;align-items:flex-end;justify-content:center}',
    '@media (min-width:760px){.om-deptback{align-items:center}}',
    '.om-card{width:100%;max-width:430px;max-height:88%;overflow:auto;background:#fffdf9;border-radius:18px 18px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));',
    'box-shadow:0 -8px 30px rgba(60,40,25,.25);animation:om-up .18s ease-out}',
    '@media (min-width:760px){.om-card{border-radius:18px}}',
    '@keyframes om-up{from{transform:translateY(12px);opacity:.6}to{transform:none;opacity:1}}',
    '.om-cardhead{display:flex;align-items:center;gap:10px;margin-bottom:8px}',
    '.om-cardico{width:42px;height:42px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:22px;flex:0 0 auto}',
    '.om-cardname{font-size:16px;font-weight:800;letter-spacing:-.4px;color:#4a3220}',
    '.om-cardmeta{font-size:11.5px;color:#9a8371;font-weight:700;margin-top:2px}',
    '.om-cardx{margin-left:auto;width:30px;height:30px;border:0;border-radius:50%;background:#f4e8da;color:#7a5a3c;font-size:15px;font-weight:700;cursor:pointer;flex:0 0 auto}',
    '.om-desc{font-size:12.5px;color:#6b5745;line-height:1.5;margin:2px 0 12px}',
    '.om-sec{font-size:11px;font-weight:800;color:#a8672f;letter-spacing:.2px;margin:12px 0 6px}',
    '.om-today{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}',
    '.om-today li{position:relative;padding:7px 10px 7px 24px;background:#fff7ec;border:1px solid #f5e6d3;border-radius:9px;font-size:12px;color:#5d4a37;line-height:1.4}',
    '.om-today li:before{content:"•";position:absolute;left:11px;top:6px;color:#e0a76a;font-weight:900}',
    '.om-mem{display:flex;gap:9px;padding:9px 10px;border:1px solid #f1e6d8;border-radius:11px;background:#fff;margin-bottom:6px}',
    '.om-memav{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;flex:0 0 auto}',
    '.om-memname{font-size:13px;font-weight:800;color:#43301f}',
    '.om-memrole{font-size:11px;color:#9a8371;font-weight:700;margin-left:4px}',
    '.om-say{margin-top:4px;display:inline-block;position:relative;background:#f4f7fb;border:1px solid #e6edf5;color:#41505f;border-radius:10px;padding:5px 9px;font-size:11.5px;line-height:1.35}',
    '.om-gos{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:4px}',
    '.om-go{display:flex;align-items:center;gap:6px;height:40px;padding:0 10px;border:1px solid #ecd9c2;border-radius:11px;background:linear-gradient(180deg,#fff,#fff8ee);',
    'color:#5a3d22;font-size:12px;font-weight:800;text-decoration:none;letter-spacing:-.3px}',
    '.om-go:hover{background:#fff3e2}',
    '.om-go .om-goico{font-size:15px}',
    '.om-go .om-arrow{margin-left:auto;color:#c69c73;font-weight:900}',
    '@media (max-width:359px){.om-gos{grid-template-columns:1fr}}'
  ].join('');

  function injectStyle() {
    if (document.getElementById('om-style')) return;
    var s = document.createElement('style');
    s.id = 'om-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---------- 화면 조립 ---------- */
  var fab, back, sheet, mapBox, innerMap, chipsBox, modeBtn, modeHint, body, bubbleLayer;

  function buildFab() {
    if (fab) return;
    fab = el('button', 'om-fab');
    fab.type = 'button';
    fab.title = '브리즈 2.5D 오피스 맵';
    fab.appendChild(el('span', 'om-fab-ico', '🏢'));
    fab.appendChild(el('span', null, '오피스 맵'));
    fab.addEventListener('click', function () { openPanel(); });
    document.body.appendChild(fab);
  }

  function buildSheet() {
    if (back) return;
    back = el('div', 'om-back');
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');
    back.setAttribute('aria-label', '브리즈 2.5D 오피스 맵');
    back.addEventListener('mousedown', function (e) { if (e.target === back) closePanel(); });

    sheet = el('div', 'om-sheet');

    var head = el('div', 'om-head');
    var htxt = el('div');
    htxt.appendChild(el('div', 'om-title', '🏢 브리즈 오피스'));
    htxt.appendChild(el('div', 'om-sub', '7개 부서 · AI 직원 ' + memberCount() + '명'));
    head.appendChild(htxt);
    var x = el('button', 'om-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', closePanel);
    head.appendChild(x);
    sheet.appendChild(head);

    body = el('div', 'om-body');

    /* 지도 */
    var card = el('div', 'om-mapcard');
    mapBox = el('div', 'om-map');
    innerMap = el('div', 'om-inner');

    var pic = document.createElement('picture');
    var src = document.createElement('source');
    src.type = 'image/webp';
    src.srcset = BASE + 'office-map-bg.webp?v=' + VER;
    var img = document.createElement('img');
    img.src = BASE + 'office-map-bg.jpg?v=' + VER;
    img.alt = '브리즈부동산 2.5D 오피스';
    img.decoding = 'async';
    pic.appendChild(src);
    pic.appendChild(img);
    innerMap.appendChild(pic);

    bubbleLayer = el('div', 'om-bubbles');
    innerMap.appendChild(bubbleLayer);

    DEPTS.forEach(function (d) {
      var pin = el('button', 'om-pin');
      pin.type = 'button';
      pin.style.left = d.pos.x + '%';
      pin.style.top = d.pos.y + '%';
      pin.setAttribute('aria-label', d.name + ' 열기');
      var dot = el('span', 'om-dot');
      dot.style.background = d.color;
      pin.appendChild(dot);
      pin.appendChild(el('span', null, d.icon + ' ' + d.short));
      pin.addEventListener('click', function (ev) { ev.stopPropagation(); openDept(d.id); });
      innerMap.appendChild(pin);
    });

    mapBox.appendChild(innerMap);
    card.appendChild(mapBox);

    var zoomBox = el('div', 'om-zoom');
    [['＋', 1], ['－', -1], ['⤢', 0]].forEach(function (z) {
      var b = el('button', null, z[0]);
      b.type = 'button';
      b.title = z[1] === 0 ? '처음 크기' : (z[1] > 0 ? '확대' : '축소');
      b.addEventListener('click', function () { setZoom(z[1]); });
      zoomBox.appendChild(b);
    });
    card.appendChild(zoomBox);
    body.appendChild(card);

    /* 모드 토글 */
    var modrow = el('div', 'om-moderow');
    modeBtn = el('button', 'om-mode');
    modeBtn.type = 'button';
    var knob = el('span', 'om-knob', 'ON');
    knob.setAttribute('aria-hidden', 'true');
    modeBtn.appendChild(knob);
    modeBtn.appendChild(el('span', 'om-mode-lbl', '수다모드'));
    modeBtn.appendChild(el('b', null, 'ON'));
    modeBtn.addEventListener('click', function () { setMode(mode === 'chat' ? 'work' : 'chat'); });
    modrow.appendChild(modeBtn);
    modeHint = el('div', 'om-modehint', '');
    modrow.appendChild(modeHint);
    body.appendChild(modrow);

    /* 칩 */
    chipsBox = el('div', 'om-chips');
    body.appendChild(chipsBox);

    var note = el('div', 'om-note');
    note.textContent = '부서나 직원을 누르면 오늘 현황과 바로 가기 버튼이 열려요. 지도는 오른쪽 위 ＋ / − 버튼으로 확대·축소할 수 있어요.';
    body.appendChild(note);

    sheet.appendChild(body);
    back.appendChild(sheet);
  }

  function renderChips() {
    chipsBox.textContent = '';
    DEPTS.forEach(function (d) {
      d.members.forEach(function (m) {
        var c = el('button', 'om-chip');
        c.type = 'button';
        var av = el('span', 'om-av', m.icon);
        av.style.background = d.color + '55';
        c.appendChild(av);
        c.appendChild(el('span', null, m.name));
        c.addEventListener('click', function () { openDept(d.id, m.name); });
        chipsBox.appendChild(c);
      });
    });
  }

  function sayOf(m) {
    if (mode === 'chat') return m.chat;
    return typeof m.work === 'function' ? m.work(live) : m.work;
  }

  /* 말풍선은 서로 멀리 떨어진 두 부서에만 띄운다(겹쳐 보이지 않게) */
  var BUBBLE_PAIRS = [
    ['sales', 'marketing'],
    ['listing', 'support'],
    ['cs', 'it'],
    ['mgmt', 'cs'],
    ['sales', 'support'],
    ['marketing', 'listing'],
    ['mgmt', 'it']
  ];

  function bubbleText(deptId, turn) {
    var d = deptById(deptId);
    if (!d) return '';
    var m = mode === 'chat' ? d.members[turn % d.members.length] : d.members[0];
    return sayOf(m);
  }

  function renderBubbles() {
    if (!bubbleLayer) return;
    bubbleLayer.textContent = '';
    var pair = BUBBLE_PAIRS[bubbleIdx % BUBBLE_PAIRS.length];
    pair.forEach(function (id) {
      var d = deptById(id);
      if (!d) return;
      var bub = el('div', 'om-bubble');
      bub.appendChild(el('span', 'om-bubble-t', d.icon + ' ' + d.name));
      bub.appendChild(document.createTextNode(bubbleText(id, bubbleIdx)));
      var tx = d.pos.x < 30 ? '-12%' : (d.pos.x > 72 ? '-88%' : '-50%');
      bub.style.setProperty('--tx', tx);
      bub.style.left = d.pos.x + '%';
      bub.style.top = Math.max(d.pos.y - 10, 14) + '%';
      bub.style.transform = 'translate(' + tx + ',-100%)';
      bubbleLayer.appendChild(bub);
    });
  }

  function setMode(m) {
    mode = m;
    try { localStorage.setItem('erp2_om_mode', m); } catch (e) { }
    if (!modeBtn) return;
    var chat = mode === 'chat';
    modeBtn.setAttribute('data-on', chat ? '1' : '0');
    modeBtn.setAttribute('aria-pressed', chat ? 'true' : 'false');
    modeBtn.querySelector('.om-knob').textContent = 'ON';
    modeBtn.querySelector('.om-mode-lbl').textContent = chat ? '수다모드' : '업무모드';
    modeBtn.querySelector('b').textContent = 'ON';
    modeHint.textContent = chat
      ? '일상 대화 + 실적 대화 말풍선 · 눌러서 업무모드'
      : '오늘 업무 현황 말풍선 · 눌러서 수다모드';
    renderBubbles();
  }

  function setZoom(dir) {
    if (!innerMap) return;
    if (dir === 0) zoom = 1;
    else zoom = Math.min(2.2, Math.max(1, Math.round((zoom + dir * 0.35) * 100) / 100));
    innerMap.style.width = (zoom * 100) + '%';
    if (mapBox) {
      mapBox.scrollLeft = (mapBox.scrollWidth - mapBox.clientWidth) / 2;
      mapBox.scrollTop = (mapBox.scrollHeight - mapBox.clientHeight) / 2;
    }
  }

  /* ---------- 부서 카드 ---------- */
  function openDept(id, memberName) {
    var d = deptById(id);
    if (!d) return;
    closeDept();

    var wrap = el('div', 'om-deptback');
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) closeDept(); });
    var card = el('div', 'om-card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', d.name);

    var hd = el('div', 'om-cardhead');
    var ico = el('div', 'om-cardico', d.icon);
    ico.style.background = d.color + '44';
    hd.appendChild(ico);
    var ht = el('div');
    ht.appendChild(el('div', 'om-cardname', d.name));
    ht.appendChild(el('div', 'om-cardmeta', 'AI 직원 ' + d.members.length + '명'));
    hd.appendChild(ht);
    var x = el('button', 'om-cardx', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', closeDept);
    hd.appendChild(x);
    card.appendChild(hd);

    card.appendChild(el('div', 'om-desc', d.desc));

    /* 오늘 현황 */
    card.appendChild(el('div', 'om-sec', '오늘 현황'));
    var ul = el('ul', 'om-today');
    d.today(live).forEach(function (t) { ul.appendChild(el('li', null, t)); });
    card.appendChild(ul);

    /* 직원 */
    card.appendChild(el('div', 'om-sec', '소속 AI 직원'));
    d.members.forEach(function (m) {
      var row = el('div', 'om-mem');
      var av = el('div', 'om-memav', m.icon);
      av.style.background = d.color + '44';
      row.appendChild(av);
      var col = el('div');
      var nm = el('div');
      nm.appendChild(el('span', 'om-memname', m.name));
      nm.appendChild(el('span', 'om-memrole', m.role));
      col.appendChild(nm);
      var say = el('span', 'om-say', sayOf(m));
      col.appendChild(say);
      if (memberName && m.name === memberName) say.style.background = '#fff3e0';
      row.appendChild(col);
      card.appendChild(row);
    });

    /* 바로 가기 */
    card.appendChild(el('div', 'om-sec', '바로 가기'));
    var gos = el('div', 'om-gos');
    d.links.forEach(function (l) {
      var a = el('a', 'om-go');
      a.href = l.href;
      a.appendChild(el('span', 'om-goico', l.icon));
      a.appendChild(el('span', null, l.label));
      a.appendChild(el('span', 'om-arrow', l.out ? '↗' : '→'));
      if (l.out) { a.target = '_blank'; a.rel = 'noreferrer'; }
      a.addEventListener('click', function () { closePanel(); });
      gos.appendChild(a);
    });
    card.appendChild(gos);

    wrap.appendChild(card);
    sheet.appendChild(wrap);
    deptOpen = wrap;
  }

  function closeDept() {
    if (deptOpen && deptOpen.parentNode) deptOpen.parentNode.removeChild(deptOpen);
    deptOpen = null;
  }

  /* ---------- 열기 / 닫기 ---------- */
  function openPanel() {
    injectStyle();
    buildSheet();
    if (!back.parentNode) document.body.appendChild(back);
    open = true;
    document.documentElement.style.overflow = 'hidden';

    collectLive();
    setMode(mode);
    renderChips();
    renderBubbles();
    body.scrollTop = 0;

    if (bubbleTimer) clearInterval(bubbleTimer);
    bubbleTimer = setInterval(function () {
      if (!open) return;
      bubbleIdx = (bubbleIdx + 1) % BUBBLE_PAIRS.length;
      renderBubbles();
    }, 6500);
  }

  function closePanel() {
    closeDept();
    if (back && back.parentNode) back.parentNode.removeChild(back);
    open = false;
    document.documentElement.style.overflow = '';
    if (bubbleTimer) { clearInterval(bubbleTimer); bubbleTimer = null; }
  }

  /* ESC 로 닫기 */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (deptOpen) closeDept();
    else if (open) closePanel();
  });

  /* ---------- 앱이 뜨면 버튼 보이기 ---------- */
  function boot() {
    injectStyle();
    buildFab();
    try {
      var m = localStorage.getItem('erp2_om_mode');
      if (m === 'work' || m === 'chat') mode = m;
    } catch (e) { }

    var shown = false;
    function tick() {
      /* 모바일은 아래 탭(매물·건물·수집·메모)만 있어 홈 링크가 없다.
         로그인 화면에는 nav 자체가 없으므로 nav 안의 링크가 있으면 앱이 뜬 것으로 본다. */
      var ready = !!document.querySelector('#root nav a') && !document.querySelector('#root input[type="password"]');
      if (ready !== shown) {
        shown = ready;
        fab.className = 'om-fab' + (ready ? ' on' : '');
      }
    }
    tick();
    /* 화면이 다시 그려질 때(로그인 → 앱)를 놓치지 않도록 두 가지로 본다 */
    try { new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); } catch (e) { }
    setInterval(function () {
      if (document.visibilityState === 'visible') tick();
    }, 1200);

    Promise.all([loadJson('blog_buildings.json'), loadJson('daangn_buildings.json')])
      .then(function (res) {
        var blog = res[0], daangn = res[1];
        if (blog) {
          var bs = blog.buildings || blog;
          var total = 0, draft = 0;
          Object.keys(bs).forEach(function (k) {
            if (k === 'updatedAt' || k === 'source' || k === 'buildings') return;
            var v = bs[k];
            if (!v || typeof v !== 'object') return;
            total++;
            if (v.status === '임시저장') draft++;
          });
          live.blog = { total: total, draft: draft, updatedAt: String(blog.updatedAt || '').slice(5, 16) };
        }
        if (daangn) {
          live.daangn = {
            totalAds: daangn.totalAds || 0,
            matchedAds: daangn.matchedAds || 0,
            buildings: (daangn.buildings || []).length,
            updatedAt: String(daangn.updatedAt || '').slice(5, 16)
          };
        }
        if (open) renderBubbles();
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
