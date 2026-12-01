/* ------------------------------------------------------------------
 * office-map.js — 「오피스 맵」 (2026-12-01 대표 지시 · 4차 수정)
 *   · 7개 부서 · AI 직원 17명. 배경은 사람이 없는 빈 2.5D 오피스(책상·대표실·
 *     회의실)이고, 직원 아바타가 각 부서 책상 자리에 앉아 있는 모양으로 놓인다.
 *   · 그림 위: 부서 푯말 + 직원 아바타·이름표. 머리말에 「총 17명 근무 중」.
 *   · 직원을 누르면 → 맡은 역할 / 한 일 / 할 일 / 바로가기.
 *   · 그림 아래: 계층형 「부서별 업무 분장표」(대표님 → 경영기획실 → 6개 부서 → 팀장 → 담당).
 *   · 말풍선은 「수다모드」에서만, 그림 아래 빈 자리에만 (캐릭터를 가리지 않음).
 *   · ERP V2 내비게이션 「홈」 옆에 「오피스 맵」 항목.
 *   · 앱(빌드 산출물)은 건드리지 않고 화면에 덧붙이기만 한다.
 *   · 개인정보: 대표님 개인메모 원문·임대인 전화번호는 넣지 않는다(「내 메모」 링크만).
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__omLoaded) return;
  window.__omLoaded = true;

  var R = '/crm/erp-v2';
  var BASE = R + '/';
  var VER = '20261201s';
  var HOME = R + '/';
  var BLOG_URL = 'https://blog.naver.com/eya81';

  /* ---------- 부서 · 직원 (7개 부서 · 17명) ----------
   * zone: 그림 위 부서 자리(%) — 그 부서 책상 자리
   */
  var DEPTS = [
    {
      id: 'mgmt', name: '경영기획실', sign: '대표실', tint: '#b08d62',
      zone: { x: 24, y: 37 }, layout: 'one',
      desc: '대표님 바로 옆에서 사무실 전체 운영과 전략을 챙깁니다.',
      today: function (L) {
        var a = [];
        if (L.home && L.home.ing) a.push('진행 중 매물 ' + L.home.ing + '건');
        if (L.home && L.home.week) a.push('이번 주 새 매물 ' + L.home.week + '건');
        a.push('개인 메모 원문은 「내 메모」 화면에서 열립니다');
        return a;
      },
      members: [{
        name: '들깨', lead: true, role: '비서실장 · 아침 브리핑 · 오늘 할 일 · 개인 메모', when: '매일 아침',
        done: ['오늘 아침 브리핑 정리', '개인 메모 · 오늘 할 일 갱신'],
        todo: ['내일 아침 브리핑 준비', '새 예약·일정 메모에 반영'],
        chat: '오늘 할 일, 미리 정리해 두었습니다.',
        work: '아침 브리핑 준비 완료'
      }],
      links: [
        { label: '내 메모', href: HOME + 'memo' },
        { label: 'AI 업무비서', href: HOME + 'ai' },
        { label: '홈 현황', href: HOME }
      ]
    },
    {
      id: 'sales', name: '부동산영업팀', sign: '부동산영업팀', tint: '#a98a7a',
      zone: { x: 52, y: 34 }, layout: 'row',
      desc: '새 매물 확보와 임장·공실 확인, 계약까지 이어 갑니다.',
      today: function (L) {
        var a = [];
        if (L.home && L.home.field) a.push('오늘 임장예정 ' + L.home.field + '건');
        if (L.home && L.home.vacant) a.push('공실예정 ' + L.home.vacant + '건');
        if (L.home && L.home.week) a.push('이번 주 새 매물 ' + L.home.week + '건');
        if (!a.length) a.push('임장·공실 일정은 홈 화면에서 확인');
        return a;
      },
      members: [
        {
          name: '콩이', lead: true, role: '팀장 · 임장·공실 담당', when: '매일',
          done: function (L) { return L.home && L.home.field ? ['오늘 임장예정 ' + L.home.field + '건 정리'] : ['임장 일정 정리']; },
          todo: ['오늘 임장 동선 확인', '공실 확인 목록 갱신'],
          chat: '오늘 임장 일정 정리해 두었어요.',
          work: function (L) { return L.home && L.home.field ? '오늘 임장예정 ' + L.home.field + '건 확인' : '임장 일정 정리 중'; }
        },
        {
          name: '찹쌀', role: '신규확보·계약 담당', when: '수시',
          done: ['신규 매물 접수 확인'],
          todo: ['계약 서류 준비', '잔금 일정 확인'],
          chat: '새 매물 들어오면 바로 알려 드릴게요.',
          work: '신규 접수·계약 서류 확인 중'
        }
      ],
      links: [
        { label: '매물관리', href: HOME + 'listings' },
        { label: '건물관리', href: HOME + 'buildings' },
        { label: '수집매물', href: HOME + 'shared' }
      ]
    },
    {
      id: 'listing', name: '매물관리팀', sign: '매물관리팀', tint: '#8fa3ad',
      zone: { x: 33, y: 73 }, layout: 'row',
      desc: '매물·건물·임대인 정보를 늘 최신으로 유지합니다.',
      today: function (L) {
        var a = [];
        if (L.home && L.home.ing) a.push('진행 중 매물 ' + L.home.ing + '건');
        if (L.home && L.home.noVacancy) a.push('공실확인 필요 ' + L.home.noVacancy + '건');
        if (L.home && L.home.vacant) a.push('공실예정 ' + L.home.vacant + '건');
        if (!a.length) a.push('매물·공실 현황은 홈 화면에서 확인');
        return a;
      },
      members: [
        {
          name: '보리', lead: true, role: '팀장 · 매물관리 담당', when: '매일',
          done: function (L) { return L.home && L.home.ing ? ['진행 중 매물 ' + L.home.ing + '건 상태 정리'] : ['매물 목록 정리']; },
          todo: ['거래완료 처리', '신규 접수 반영'],
          chat: '이 매물 사진 잘 나왔네요.',
          work: function (L) { return L.home && L.home.ing ? '진행 중 매물 ' + L.home.ing + '건 정리 완료' : '매물 목록 정리 중'; }
        },
        {
          name: '두부', role: '건물·단지 담당', when: '주 1회',
          done: ['건축물대장 · 관리실 정보 확인'],
          todo: ['단지 정보 주 1회 갱신'],
          chat: '점심은 뭐 드실래요?',
          work: '건축물대장·관리실 정보 점검 중'
        },
        {
          name: '호두', role: '임대인관리 담당', when: '매일',
          done: ['임대인 명부 · 화이트리스트 점검'],
          todo: ['연락처 오류 정리'],
          chat: '임대인 연락처는 제가 챙깁니다.',
          work: '임대인 명부 점검 중'
        }
      ],
      links: [
        { label: '매물관리', href: HOME + 'listings' },
        { label: '건물관리', href: HOME + 'buildings' },
        { label: '임대인관리', href: HOME + 'landlords' }
      ]
    },
    {
      id: 'cs', name: '고객관리팀', sign: '고객관리팀', tint: '#c39a8e',
      zone: { x: 80, y: 52 }, layout: 'row',
      desc: '고객 상담과 계약·잔금 일정을 챙깁니다.',
      today: function () {
        return ['통화 요약으로 오늘 통화 기록 확인', '계약·잔금 일정은 매물 진행상태에서 확인'];
      },
      members: [
        {
          name: '모찌', lead: true, role: '팀장 · 고객상담 담당', when: '수시',
          done: ['오늘 문의 응대 정리'],
          todo: ['통화 요약 확인', '미답변 문의 회신'],
          chat: '문의 주시면 바로 확인하겠습니다.',
          work: '오늘 문의 답변 완료'
        },
        {
          name: '단추', role: '계약·잔금 담당', when: '매일',
          done: ['잔금 일정 알림 설정'],
          todo: ['계약 일정 확인', '잔금 안내 문자 발송'],
          chat: '잔금일 알림은 저에게 맡겨 주세요.',
          work: '잔금일정 알림 설정 완료'
        }
      ],
      links: [
        { label: '통화 요약', href: HOME + 'calls' },
        { label: '임대인관리', href: HOME + 'landlords' },
        { label: '매물관리', href: HOME + 'listings' }
      ]
    },
    {
      id: 'marketing', name: '마케팅팀', sign: '마케팅팀', tint: '#9aa77f',
      zone: { x: 46, y: 50 }, layout: 'grid',
      desc: '당근·직방 광고와 블로그·홈페이지 홍보를 맡습니다.',
      today: function (L) {
        var a = [];
        if (L.daangn && L.daangn.totalAds) a.push('당근 광고 ' + L.daangn.totalAds + '건 (건물 매칭 ' + L.daangn.matchedAds + '건)');
        if (L.blog && L.blog.draft) a.push('블로그 임시저장 ' + L.blog.draft + '편 대기');
        if (L.home && L.home.noPhoto) a.push('사진 없는 매물 ' + L.home.noPhoto + '건');
        if (L.daangn && L.daangn.updatedAt) a.push('광고 자료 기준 ' + L.daangn.updatedAt);
        if (!a.length) a.push('광고·블로그 자료를 아직 읽지 못했습니다');
        return a;
      },
      members: [
        {
          name: '토리', lead: true, role: '팀장 · 당근광고 담당', when: '매일 11:00 · 17:00',
          done: function (L) { return L.daangn && L.daangn.totalAds ? ['당근 광고 ' + L.daangn.totalAds + '건 유지 확인'] : ['광고 상태 확인']; },
          todo: ['11:00 광고 불 켜기', '17:00 광고 표 갱신'],
          chat: '당근에 새 매물 올려 두었어요.',
          work: function (L) { return L.daangn && L.daangn.totalAds ? '당근 광고 ' + L.daangn.totalAds + '건 유지 중' : '광고 상태 확인 중'; }
        },
        {
          name: '지지', role: '직방광고 담당', when: '매일',
          done: ['직방 종료 매물 정리'],
          todo: ['무료 아파트 광고 확인'],
          chat: '직방에도 같이 올려 둘게요.',
          work: '직방 종료 매물 정리 중'
        },
        {
          name: '루루', role: '블로그·원고 담당', when: '매일 08:30',
          done: function (L) { return L.blog && L.blog.draft ? ['블로그 임시저장 ' + L.blog.draft + '편 확인'] : ['블로그 원고 확인']; },
          todo: ['08:30 원고 임시저장', '법제처 Q&A 확인'],
          chat: '블로그 글감 정리하고 있어요.',
          work: function (L) { return L.blog && L.blog.draft ? '블로그 임시저장 ' + L.blog.draft + '편 대기' : '블로그 원고 정리 중'; }
        },
        {
          name: '하루', role: '홈페이지·SEO 담당', when: '주 1회',
          done: ['홈페이지 · 검색 노출 점검'],
          todo: ['주 1회 SEO 점검'],
          chat: '검색에 잘 나오도록 손보고 있어요.',
          work: '홈페이지·검색 노출 점검 중'
        }
      ],
      links: [
        { label: '매물관리(광고칸)', href: HOME + 'listings' },
        { label: '수집매물', href: HOME + 'shared' },
        { label: '네이버 블로그', href: BLOG_URL, out: true }
      ]
    },
    {
      id: 'support', name: '경영지원팀', sign: '경영지원팀', tint: '#c2a97a',
      zone: { x: 62, y: 73 }, layout: 'row',
      desc: '회계·정산·인사·행정. 수수료 정산과 직원 관리, 출근 기록.',
      today: function () {
        return ['이번 달 수수료 정산 입력은 「직원 관리 · 정산」에서', '회의록·양식은 게시판에 모여 있습니다'];
      },
      members: [
        {
          name: '팡이', lead: true, role: '팀장 · 회계·정산 담당', when: '매월',
          done: ['이번 달 정산 자료 준비'],
          todo: ['수수료 정산 입력', '급여 자료 확인'],
          chat: '이번 달 정산 준비하고 있어요.',
          work: '정산 입력 준비 중'
        },
        {
          name: '나비', role: '인사·행정·결재 담당', when: '매일',
          done: ['출근 기록 정리'],
          todo: ['직원 관리 · 결재 확인'],
          chat: '오늘 출근 기록 확인하셨나요?',
          work: '출근 기록·직원 관리 정리 중'
        }
      ],
      links: [
        { label: '직원 관리·정산', href: HOME + 'staff' },
        { label: '회의록', href: HOME + 'minutes' },
        { label: '각종양식', href: HOME + 'forms' }
      ]
    },
    {
      id: 'it', name: 'IT혁신팀', sign: 'IT혁신팀', tint: '#9d93b5',
      zone: { x: 14, y: 58 }, layout: 'grid',
      desc: 'ERP 운영과 데이터 수집·자동화·보안을 맡습니다.',
      today: function (L) {
        var a = ['ERP V2 · 오피스 맵 화면 정상 동작'];
        if (L.daangn && L.daangn.updatedAt) a.push('당근 수집 자료 ' + L.daangn.updatedAt + ' 갱신');
        if (L.blog && L.blog.updatedAt) a.push('블로그 원고 자료 ' + L.blog.updatedAt + ' 갱신');
        return a;
      },
      members: [
        {
          name: '코코', lead: true, role: '팀장 · 당근수집 담당', when: '매일 08:00',
          done: ['ERP V2 화면 정상 동작 확인'],
          todo: ['08:00 당근 신규 매물 수집', '수집 엑셀 갱신'],
          chat: '새 버전 정상 적용되었습니다.',
          work: '당근 신규 매물 자동 수집 중'
        },
        {
          name: '뭉치', role: '밴드사진 담당', when: '매일 04:05',
          done: ['밴드 매물 사진 백업 확인'],
          todo: ['04:05 사진 백업'],
          chat: '사진 정리하느라 바쁩니다.',
          work: '밴드 사진 백업 진행 중'
        },
        {
          name: '모모', role: '보안·백업 담당', when: '매일',
          done: ['제외번호 · CRM 백업 점검'],
          todo: ['야간 CRM 백업 확인'],
          chat: '밤사이 백업 정상 완료되었습니다.',
          work: '제외번호·백업 점검 정상'
        }
      ],
      links: [
        { label: '수집매물', href: HOME + 'shared' },
        { label: 'AI 업무비서', href: HOME + 'ai' },
        { label: '화면 설정', href: HOME + 'display' }
      ]
    }
  ];

  var ALL_MEMBERS = [];
  DEPTS.forEach(function (d) {
    d.members.forEach(function (m) { m.dept = d.id; ALL_MEMBERS.push(m); });
  });

  var BUBBLE_SLOTS = [
    { x: 26, y: 90, tx: '-50%' },
    { x: 74, y: 90, tx: '-50%' }
  ];

  var live = { home: null, blog: null, daangn: null };
  var mode = 'work';
  var open = false;
  var overlay = null;
  var zoom = 1;
  var bubbleIdx = 0;
  var bubbleTimer = null;

  /* ---------- 도우미 ---------- */
  function fmt(n) { return String(n == null ? '' : n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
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
  function memberOf(d, name) {
    for (var i = 0; i < d.members.length; i++) if (d.members[i].name === name) return d.members[i];
    return null;
  }
  function memberCount() { return ALL_MEMBERS.length; }
  function initial(name) { return String(name || '').slice(0, 1); }
  function arr(v) { return typeof v === 'function' ? v(live) : (v || []); }

  /* ---------- 귀여운 마스코트 SVG (직원마다 모양·색이 다르다) ---------- */
  var MASCOT_NAMES = {};
  function mascotVariant(m) {
    if (!MASCOT_NAMES[m.name]) {
      var n = 0;
      ALL_MEMBERS.forEach(function (x) { if (x.name === m.name) n = ALL_MEMBERS.indexOf(x); });
      MASCOT_NAMES[m.name] = n;
    }
    return MASCOT_NAMES[m.name];
  }
  function mascotSVG(m, tint) {
    var v = m.name === '들깨' ? 4 : mascotVariant(m) % 5;
    var fill = m.name === '들깨' ? '#f2c94c' : tint;
    var dark = '#3d372f';
    var head = '', extra = '', eyes = '', mouth = '';
    if (v === 0) {          /* 곰 */
      head = '<circle cx="20" cy="22" r="11" fill="' + fill + '"/>';
      extra = '<circle cx="11" cy="13" r="4" fill="' + fill + '"/><circle cx="29" cy="13" r="4" fill="' + fill + '"/>';
      eyes = '<circle cx="15.5" cy="21" r="1.7" fill="' + dark + '"/><circle cx="24.5" cy="21" r="1.7" fill="' + dark + '"/>';
      mouth = '<path d="M17.5 25.5q2.5 2 5 0" stroke="' + dark + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    } else if (v === 1) {   /* 토끼 */
      head = '<circle cx="20" cy="24" r="10" fill="' + fill + '"/>';
      extra = '<ellipse cx="14.5" cy="11" rx="2.8" ry="6" fill="' + fill + '"/><ellipse cx="25.5" cy="11" rx="2.8" ry="6" fill="' + fill + '"/>';
      eyes = '<circle cx="16" cy="23" r="1.6" fill="' + dark + '"/><circle cx="24" cy="23" r="1.6" fill="' + dark + '"/>';
      mouth = '<path d="M18 27q2 1.6 4 0" stroke="' + dark + '" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
    } else if (v === 2) {   /* 고양이 */
      head = '<path d="M9 23a11 11 0 0 1 22 0v3a6 6 0 0 1-6 6H15a6 6 0 0 1-6-6z" fill="' + fill + '"/>';
      extra = '<path d="M9.5 14.5l2.5-6 3.5 4.5z" fill="' + fill + '"/><path d="M30.5 14.5l-2.5-6-3.5 4.5z" fill="' + fill + '"/>';
      eyes = '<circle cx="15.5" cy="23" r="1.7" fill="' + dark + '"/><circle cx="24.5" cy="23" r="1.7" fill="' + dark + '"/>';
      mouth = '<path d="M17.5 27l2 1.2 2-1.2" stroke="' + dark + '" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
    } else if (v === 3) {   /* 동글 블롭 + 더듬이 */
      head = '<rect x="9" y="13" width="22" height="18" rx="9" fill="' + fill + '"/>';
      extra = '<circle cx="20" cy="10" r="2.6" fill="' + fill + '"/>';
      eyes = '<circle cx="15.5" cy="21" r="1.6" fill="' + dark + '"/><circle cx="24.5" cy="21" r="1.6" fill="' + dark + '"/>';
      mouth = '<path d="M17.5 25.5q2.5 2 5 0" stroke="' + dark + '" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    } else {                /* 들깨: 노란 ㄷ 캐릭터 */
      head = '<path d="M13 14h16v4.5H17.5v8H29V31H13z" fill="' + fill + '"/>';
      extra = '';
      eyes = '<circle cx="19" cy="21" r="1.5" fill="' + dark + '"/><circle cx="25" cy="21" r="1.5" fill="' + dark + '"/>';
      mouth = '<path d="M20 25q2 1.4 4 0" stroke="' + dark + '" stroke-width="1.2" fill="none" stroke-linecap="round"/>';
    }
    return '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">' + extra +
      '<ellipse cx="20" cy="37" rx="9" ry="1.6" fill="rgba(0,0,0,.10)"/>' + head + eyes + mouth + '</svg>';
  }

  function loadJson(name) {
    return fetch(BASE + name + '?v=' + VER, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function readHome() {
    if (location.pathname.replace(/\/+$/, '') !== R.replace(/\/+$/, '') && location.pathname !== R + '/') return null;
    var main = document.querySelector('#root main') || document.querySelector('main');
    if (!main) return null;
    var txt = String(main.innerText || '');
    function grab(re) { var m = txt.match(re); return m ? fmt(m[1]) : null; }
    return {
      field: grab(/오늘\s*임장예정\s*([\d,]+)\s*건/),
      noVacancy: grab(/공실확인\s*필요\s*([\d,]+)\s*건/),
      vacant: grab(/공실예정\s*([\d,]+)\s*건/),
      ing: grab(/진행\s*중\s*매물[\s\S]{0,12}?([\d,]+)\s*건/),
      week: grab(/이번\s*주\s*새\s*매물[\s\S]{0,12}?([\d,]+)\s*건/),
      noPhoto: grab(/사진\s*없음\s*([\d,]+)\s*건/)
    };
  }
  function collectLive() { try { live.home = readHome(); } catch (e) { live.home = null; } }

  /* ---------- 스타일 ---------- */
  var CSS = [
    '.om-navitem{cursor:pointer}',
    '.om-fab{position:fixed;right:14px;bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:9000;display:inline-flex;align-items:center;',
    'height:42px;padding:0 16px;border:1px solid #ded3c4;border-radius:21px;background:#fffdf9;color:#5b5045;',
    'font:600 13px/1 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;box-shadow:0 6px 18px rgba(90,70,45,.16);cursor:pointer}',
    '.om-fab.om-hide{display:none}',

    '.om-back{position:fixed;inset:0;z-index:9400;background:rgba(40,34,28,.38);display:flex;align-items:flex-end;justify-content:center}',
    '.om-sheet{position:relative;width:100%;max-width:680px;height:94vh;max-height:94vh;background:#faf8f5;border-radius:16px 16px 0 0;display:flex;flex-direction:column;',
    'overflow:hidden;box-shadow:0 -8px 30px rgba(60,45,30,.22);font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#3a352f}',
    '@media (min-width:760px){.om-back{align-items:center;padding:18px}.om-sheet{height:auto;max-height:92vh;border-radius:14px}}',

    '.om-head{display:flex;align-items:center;gap:10px;padding:14px 16px 11px;border-bottom:1px solid #e9e2d8;background:#fdfbf8}',
    '.om-title{font-size:15px;font-weight:700;letter-spacing:-.3px;color:#3a352f}',
    '.om-sub{font-size:11.5px;color:#8d8478;margin-top:3px}',
    '@media (max-width:420px){.om-head{padding:12px 12px 10px;gap:6px}.om-title{font-size:14px}.om-sub{display:none}.om-live{font-size:9.5px;padding:0 7px;height:20px}.om-x{width:26px;height:26px;font-size:12px}}',
    '.om-live{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:11px;background:#f0f4ee;color:#5c7052;font-size:10.5px;font-weight:600;margin-left:auto;white-space:nowrap}',
    '.om-live-dot{width:5px;height:5px;border-radius:50%;background:#7d9a6e}',
    '.om-x{width:30px;height:30px;border:0;border-radius:50%;background:#f1ece4;color:#6f665b;font-size:14px;cursor:pointer;flex:0 0 auto}',

    '.om-body{flex:1 1 auto;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 14px calc(18px + env(safe-area-inset-bottom,0px))}',

    '.om-mapcard{position:relative;border-radius:12px;overflow:hidden;background:#2b1e33;box-shadow:0 2px 10px rgba(70,55,40,.14);margin:0 auto;max-width:600px}',
    '.om-map{width:100%;aspect-ratio:1/1;overflow:auto;overscroll-behavior:contain}',
    '.om-inner{position:relative;width:100%;line-height:0}',
    '.om-inner img{width:100%;height:auto;display:block;user-select:none;-webkit-user-drag:none}',
    '.om-zoom{position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:5px;z-index:6}',
    '.om-zoom button{width:26px;height:26px;border:0;border-radius:6px;background:rgba(255,255,255,.86);color:#5b5045;font-size:13px;line-height:1;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.18)}',

    '.om-cluster{position:absolute;transform:translate(-50%,-50%);transform-origin:50% 50%;display:flex;flex-direction:column;align-items:center;gap:3px;z-index:5}',
    '@media (max-width:759px){.om-cluster{transform:translate(-50%,-50%) scale(.8)}}',
    '.om-sign{display:inline-flex;align-items:center;gap:4px;height:18px;padding:0 7px 0 6px;border-radius:4px;border:1px solid #fffdf9;background:#fdfaf4;color:#4e453b;',
    'font-size:9px;font-weight:600;letter-spacing:-.2px;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.22);cursor:pointer;position:relative;font-family:inherit;line-height:1}',
    '.om-sign:before{content:"";position:absolute;left:50%;bottom:-4px;width:1px;height:4px;background:#c3b7a5}',
    '.om-sign i{width:4px;height:4px;border-radius:50%;flex:0 0 auto}',
    '@media (min-width:760px){.om-sign{height:20px;font-size:10px;padding:0 9px 0 7px}}',
    '.om-seats{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;max-width:120px}',
    '.om-cluster[data-layout="one"] .om-seats{max-width:40px}',
    '.om-cluster[data-layout="row"] .om-seats{max-width:118px}',
    '.om-cluster[data-layout="grid"] .om-seats{max-width:64px}',
    '@media (min-width:760px){.om-seats{gap:5px}.om-cluster[data-layout="row"] .om-seats{max-width:150px}.om-cluster[data-layout="grid"] .om-seats{max-width:80px}}',
    '.om-seat{display:flex;flex-direction:column;align-items:center;gap:1px;background:none;border:0;padding:0;cursor:pointer;font-family:inherit}',
    '.om-seatav{display:block;width:22px;height:22px;line-height:0;animation:om-idle 3.6s ease-in-out infinite;transform-origin:50% 90%}',
    '.om-seatav svg{width:100%;height:100%;display:block;overflow:visible}',
    '@keyframes om-idle{0%,100%{transform:translateY(0) rotate(0)}25%{transform:translateY(-2px) rotate(-3deg)}75%{transform:translateY(-1px) rotate(3deg)}}',
    '@media (prefers-reduced-motion:reduce){.om-seatav{animation:none}}',
    '@media (min-width:760px){.om-seatav{width:27px;height:27px}}',
    '.om-seatnm{font-size:7px;font-weight:600;color:#4a4238;background:rgba(255,253,249,.9);border-radius:3px;padding:0 2px;line-height:1.3;white-space:nowrap}',
    '@media (min-width:760px){.om-seatnm{font-size:8.5px;padding:0 3px}}',
    '.om-seat.is-lead .om-seatnm{background:#fff6e3}',

    '.om-bubble{position:absolute;z-index:4;max-width:170px;padding:6px 9px;border-radius:8px;background:rgba(255,253,249,.96);color:#453d33;font-size:10px;line-height:1.35;',
    'letter-spacing:-.2px;box-shadow:0 3px 10px rgba(0,0,0,.2);pointer-events:none;animation:om-bob 3.8s ease-in-out infinite}',
    '.om-bubble .om-bubble-t{display:block;font-size:9px;font-weight:700;color:#8d7a5f;margin-bottom:1px}',
    '@keyframes om-bob{0%,100%{transform:translate(var(--tx,-50%),-100%)}50%{transform:translate(var(--tx,-50%),calc(-100% - 3px))}}',
    '@media (min-width:760px){.om-bubble{max-width:210px;font-size:11.5px;padding:7px 10px}.om-bubble .om-bubble-t{font-size:10px}}',

    '.om-moderow{display:flex;flex-direction:column;align-items:center;gap:5px;margin:12px 0 10px}',
    '.om-mode{display:inline-flex;align-items:center;gap:9px;height:30px;padding:0 8px 0 13px;border:1px solid #e2d9cb;border-radius:15px;cursor:pointer;background:#fbf7f1;',
    'color:#5b5045;font-size:11.5px;font-weight:600;font-family:inherit}',
    '.om-mode[data-on="1"]{background:#f3ece2;border-color:#d9c9b3}',
    '.om-mode .om-knob{width:26px;height:15px;border-radius:8px;background:#ddd4c7;position:relative;flex:0 0 auto}',
    '.om-mode .om-knob:after{content:"";position:absolute;top:2px;left:2px;width:11px;height:11px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.15);transition:left .15s}',
    '.om-mode[data-on="1"] .om-knob{background:#bfae93}',
    '.om-mode[data-on="1"] .om-knob:after{left:13px}',
    '.om-modehint{font-size:10.5px;color:#9a9083}',

    /* 업무 분장표 (계층) */
    '.om-orghead{display:flex;align-items:baseline;gap:8px;margin:16px 2px 8px}',
    '.om-orghead b{font-size:12px;font-weight:700;color:#5b5349;letter-spacing:-.2px}',
    '.om-orghead span{font-size:10.5px;color:#a09889;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '@media (max-width:759px){.om-orghead span{display:none}}',
    '.om-org{background:#fff;border:1px solid #ece4d8;border-radius:10px;padding:12px 12px 14px}',
    '.om-org-ceo{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;background:#f6f1e8;border:1px solid #e8ddcb}',
    '.om-org-ceo b{font-size:12.5px;font-weight:700;color:#43301f}',
    '.om-org-ceo span{font-size:10.5px;color:#8a7f6f}',
    '.om-branch{margin:8px 0 0 8px;padding-left:12px;border-left:1px solid #e2d9cb}',
    '.om-node{margin:0 0 8px}',
    '.om-node-t{display:flex;align-items:center;gap:6px;margin:4px 0 4px}',
    '.om-node-t:before{content:"";width:8px;height:1px;background:#e2d9cb;margin-left:-20px;margin-right:8px;flex:0 0 auto}',
    '.om-node-t b{font-size:11.5px;font-weight:700;color:#4a4238}',
    '.om-node-t span{font-size:10px;color:#a09889}',
    '.om-rows{margin-left:2px;padding-left:10px;border-left:1px solid #eee7db;display:flex;flex-direction:column;gap:3px}',
    '.om-row{display:flex;align-items:center;gap:7px;width:100%;padding:5px 8px;border:1px solid transparent;border-radius:6px;background:none;cursor:pointer;',
    'font-family:inherit;text-align:left}',
    '.om-row:hover{background:#faf6f0;border-color:#eee4d6}',
    '.om-row .om-av{width:19px;height:19px;flex:0 0 auto;line-height:0}',
    '.om-row .om-av svg{width:100%;height:100%;display:block}',
    '.om-row b{font-size:11.5px;font-weight:600;color:#3f3830}',
    '.om-row i{font-size:9px;font-style:normal;font-weight:600;color:#9a8a70;background:#f4efe6;border-radius:3px;padding:1px 4px}',
    '.om-row small{margin-left:auto;font-size:10px;color:#a09889;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52%}',
    '.om-note{font-size:10.5px;color:#9a9083;text-align:center;line-height:1.55;margin:12px 2px 0}',

    /* 카드 */
    '.om-deptback{position:absolute;inset:0;z-index:7;background:rgba(40,34,28,.36);display:flex;align-items:flex-end;justify-content:center}',
    '@media (min-width:760px){.om-deptback{align-items:center}}',
    '.om-card{width:100%;max-width:430px;max-height:88%;overflow:auto;background:#fdfbf8;border-radius:14px 14px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));',
    'box-shadow:0 -6px 24px rgba(60,45,30,.22)}',
    '@media (min-width:760px){.om-card{border-radius:12px}}',
    '.om-cardhead{display:flex;align-items:center;gap:8px;margin-bottom:8px}',
    '.om-cardico{width:34px;height:34px;flex:0 0 auto;line-height:0}',
    '.om-cardico svg{width:100%;height:100%;display:block}',
    '.om-cardname{font-size:15px;font-weight:700;letter-spacing:-.3px;color:#3a352f}',
    '.om-cardmeta{font-size:11px;color:#8d8478;margin-top:2px}',
    '.om-cardx{margin-left:auto;width:26px;height:26px;border:0;border-radius:50%;background:#f1ece4;color:#6f665b;font-size:13px;cursor:pointer;flex:0 0 auto}',
    '.om-desc{font-size:12px;color:#6b6257;line-height:1.55;margin:2px 0 10px}',
    '.om-sec{display:flex;align-items:center;gap:6px;font-size:10.5px;font-weight:700;color:#8d7a5f;margin:12px 0 6px}',
    '.om-sec:after{content:"";flex:1;height:1px;background:#efe7da}',
    '.om-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}',
    '.om-list li{position:relative;padding:6px 10px 6px 18px;background:#f7f3ec;border-radius:6px;font-size:11.5px;color:#5b5349;line-height:1.45}',
    '.om-list li:before{content:"";position:absolute;left:8px;top:12px;width:3px;height:3px;border-radius:50%;background:#b9a88f}',
    '.om-mem{display:flex;align-items:center;gap:9px;width:100%;padding:8px 10px;border:1px solid #ece4d8;border-radius:8px;background:#fff;margin-bottom:6px;cursor:pointer;font-family:inherit;text-align:left}',
    '.om-mem:hover{background:#faf6f0}',
    '.om-memav{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#3d372f;flex:0 0 auto}',
    '.om-memname{font-size:12.5px;font-weight:700;color:#3a352f}',
    '.om-memrole{font-size:10.5px;color:#8a8073;margin-top:1px}',
    '.om-memgo{margin-left:auto;color:#c0b6a6;font-size:12px}',
    '.om-gos{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:2px}',
    '.om-go{display:flex;align-items:center;height:36px;padding:0 10px;border:1px solid #e5dbcc;border-radius:8px;background:#fff;color:#4a4238;font-size:11.5px;font-weight:600;text-decoration:none}',
    '.om-go:hover{background:#faf6f0}',
    '.om-go .om-arrow{margin-left:auto;color:#b5aa9a}',
    '@media (max-width:359px){.om-gos{grid-template-columns:1fr}}'
  ].join('');

  function injectStyle() {
    if (document.getElementById('om-style')) return;
    var s = document.createElement('style');
    s.id = 'om-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  var fab, back, sheet, mapBox, innerMap, orgBox, modeBtn, modeHint, body, bubbleLayer;

  function buildFab() {
    if (fab) return;
    fab = el('button', 'om-fab om-hide', '오피스 맵');
    fab.type = 'button';
    fab.title = '브리즈 2.5D 오피스 맵';
    fab.addEventListener('click', function () { openPanel(); });
    document.body.appendChild(fab);
  }

  function makeCluster(d) {
    var wrap = el('div', 'om-cluster');
    wrap.style.left = d.zone.x + '%';
    wrap.style.top = d.zone.y + '%';
    wrap.setAttribute('data-layout', d.layout || 'row');

    var sign = el('button', 'om-sign');
    sign.type = 'button';
    sign.title = d.name + ' · 담당 ' + d.members.length + '명';
    var dot = el('i');
    dot.style.background = d.tint;
    sign.appendChild(dot);
    sign.appendChild(el('span', null, d.sign || d.name));
    sign.addEventListener('click', function (ev) { ev.stopPropagation(); openDept(d.id); });
    wrap.appendChild(sign);

    var seats = el('div', 'om-seats');
    d.members.forEach(function (m, mi) {
      var b = el('button', 'om-seat' + (m.lead ? ' is-lead' : ''));
      b.type = 'button';
      b.title = m.name + ' · ' + m.role;
      var av = el('span', 'om-seatav');
      av.innerHTML = mascotSVG(m, d.tint);
      av.style.animationDelay = (mi * 0.35 + (d.zone.x % 7) * 0.12).toFixed(2) + 's';
      b.appendChild(av);
      b.appendChild(el('span', 'om-seatnm', m.name));
      b.addEventListener('click', function (ev) { ev.stopPropagation(); openMember(d.id, m.name); });
      seats.appendChild(b);
    });
    wrap.appendChild(seats);
    return wrap;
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
    htxt.appendChild(el('div', 'om-title', '브리즈 오피스'));
    htxt.appendChild(el('div', 'om-sub', '7개 부서 · 담당 직원 ' + memberCount() + '명'));
    head.appendChild(htxt);
    var badge = el('span', 'om-live');
    badge.appendChild(el('i', 'om-live-dot'));
    badge.appendChild(document.createTextNode('총 ' + memberCount() + '명 근무 중'));
    head.appendChild(badge);
    var x = el('button', 'om-x', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', closePanel);
    head.appendChild(x);
    sheet.appendChild(head);

    body = el('div', 'om-body');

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
    DEPTS.forEach(function (d) { innerMap.appendChild(makeCluster(d)); });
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

    var modrow = el('div', 'om-moderow');
    modeBtn = el('button', 'om-mode');
    modeBtn.type = 'button';
    modeBtn.appendChild(el('span', 'om-knob'));
    modeBtn.appendChild(el('span', 'om-mode-lbl', '업무모드'));
    modeBtn.addEventListener('click', function () { setMode(mode === 'chat' ? 'work' : 'chat'); });
    modrow.appendChild(modeBtn);
    modeHint = el('div', 'om-modehint', '');
    modrow.appendChild(modeHint);
    body.appendChild(modrow);

    var orghead = el('div', 'om-orghead');
    orghead.appendChild(el('b', null, '부서별 업무 분장표'));
    orghead.appendChild(el('span', null, '직원을 누르면 맡은 일·할 일·바로가기가 열립니다'));
    body.appendChild(orghead);
    orgBox = el('div', 'om-org');
    body.appendChild(orgBox);

    var note = el('div', 'om-note');
    note.textContent = '지도는 오른쪽 위 ＋ / − 로 확대할 수 있습니다. 개인 메모 원문과 임대인 연락처는 화면에 싣지 않습니다.';
    body.appendChild(note);

    sheet.appendChild(body);
    back.appendChild(sheet);
  }

  /* ---------- 업무 분장표 ---------- */
  function renderOrg() {
    orgBox.textContent = '';
    var ceo = el('div', 'om-org-ceo');
    var cav = el('span', 'om-av');
    cav.style.cssText = 'width:22px;height:22px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#e7ddcb;font-size:10px;font-weight:700;color:#5b5045';
    cav.textContent = '대';
    ceo.appendChild(cav);
    var ctxt = el('div');
    ctxt.appendChild(el('b', null, '박정희 대표님'));
    ctxt.appendChild(el('span', null, '  브리즈부동산'));
    ceo.appendChild(ctxt);
    orgBox.appendChild(ceo);

    var branch = el('div', 'om-branch');

    DEPTS.forEach(function (d) {
      var node = el('div', 'om-node');
      var t = el('div', 'om-node-t');
      var dot = el('i');
      dot.style.cssText = 'width:5px;height:5px;border-radius:50%;background:' + d.tint;
      t.appendChild(dot);
      var tn = el('b', null, d.name);
      t.appendChild(tn);
      t.appendChild(el('span', null, d.members.length + '명'));
      node.appendChild(t);

      var rows = el('div', 'om-rows');
      d.members.forEach(function (m) {
        var b = el('button', 'om-row');
        b.type = 'button';
        var av = el('span', 'om-av om-avsvg');
        av.innerHTML = mascotSVG(m, d.tint);
        b.appendChild(av);
        b.appendChild(el('b', null, m.name));
        if (m.lead) b.appendChild(el('i', null, '팀장'));
        b.appendChild(el('small', null, m.role.replace(/^팀장 · /, '')));
        b.addEventListener('click', function () { openMember(d.id, m.name); });
        rows.appendChild(b);
      });
      node.appendChild(rows);
      branch.appendChild(node);
    });

    orgBox.appendChild(branch);
  }

  /* ---------- 카드 ---------- */
  function closeOverlay() {
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    overlay = null;
  }

  function cardShell(title, meta, tint) {
    var wrap = el('div', 'om-deptback');
    wrap.addEventListener('mousedown', function (e) { if (e.target === wrap) closeOverlay(); });
    var card = el('div', 'om-card');
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', title);
    var hd = el('div', 'om-cardhead');
    var ico = el('div', 'om-cardico');
    ico.innerHTML = mascotSVG({ name: title }, tint);
    ico.style.background = tint + '33';
    hd.appendChild(ico);
    var ht = el('div');
    ht.appendChild(el('div', 'om-cardname', title));
    ht.appendChild(el('div', 'om-cardmeta', meta));
    hd.appendChild(ht);
    var x = el('button', 'om-cardx', '✕');
    x.type = 'button';
    x.setAttribute('aria-label', '닫기');
    x.addEventListener('click', closeOverlay);
    hd.appendChild(x);
    card.appendChild(hd);
    wrap.appendChild(card);
    sheet.appendChild(wrap);
    overlay = wrap;
    return card;
  }

  function addList(card, title, lines) {
    if (!lines || !lines.length) return;
    card.appendChild(el('div', 'om-sec', title));
    var ul = el('ul', 'om-list');
    lines.forEach(function (t) { ul.appendChild(el('li', null, t)); });
    card.appendChild(ul);
  }

  function addLinks(card, links) {
    card.appendChild(el('div', 'om-sec', '바로가기'));
    var gos = el('div', 'om-gos');
    links.forEach(function (l) {
      var a = el('a', 'om-go');
      a.href = l.href;
      a.appendChild(el('span', null, l.label));
      a.appendChild(el('span', 'om-arrow', l.out ? '↗' : '→'));
      if (l.out) { a.target = '_blank'; a.rel = 'noreferrer'; }
      a.addEventListener('click', function () { closePanel(); });
      gos.appendChild(a);
    });
    card.appendChild(gos);
  }

  /* 직원 카드: 맡은 역할 / 한 일 / 할 일 / 바로가기 */
  function openMember(deptId, name) {
    var d = deptById(deptId);
    if (!d) return;
    var m = memberOf(d, name);
    if (!m) return;
    closeOverlay();
    var card = cardShell(m.name, d.name + (m.lead ? ' · 팀장' : ' · ' + m.role.replace(/^팀장 · /, '')), d.tint);

    card.appendChild(el('div', 'om-sec', '맡은 역할'));
    var role = el('div', 'om-desc');
    role.textContent = m.role + (m.when ? ' · ' + m.when : '');
    card.appendChild(role);

    addList(card, '한 일', arr(m.done));
    addList(card, '할 일', arr(m.todo));
    addLinks(card, d.links);
  }

  /* 부서 카드 */
  function openDept(id) {
    var d = deptById(id);
    if (!d) return;
    closeOverlay();
    var card = cardShell(d.sign || d.name, d.name + ' · 담당 ' + d.members.length + '명', d.tint);
    card.appendChild(el('div', 'om-desc', d.desc));
    addList(card, '오늘 현황', d.today(live));
    card.appendChild(el('div', 'om-sec', '담당 직원'));
    d.members.forEach(function (m) {
      var b = el('button', 'om-mem');
      b.type = 'button';
      var av = el('span', 'om-memav');
      av.style.background = d.tint + '33';
      av.textContent = initial(m.name);
      b.appendChild(av);
      var col = el('div');
      col.appendChild(el('div', 'om-memname', m.name + (m.lead ? '  팀장' : '')));
      col.appendChild(el('div', 'om-memrole', m.role.replace(/^팀장 · /, '')));
      b.appendChild(col);
      b.appendChild(el('span', 'om-memgo', '→'));
      b.addEventListener('click', function () { openMember(d.id, m.name); });
      card.appendChild(b);
    });
    addLinks(card, d.links);
  }

  /* ---------- 말풍선 · 모드 ---------- */
  function renderBubbles() {
    if (!bubbleLayer) return;
    bubbleLayer.textContent = '';
    if (mode !== 'chat') return;
    BUBBLE_SLOTS.forEach(function (slot, i) {
      var m = ALL_MEMBERS[(bubbleIdx + i) % ALL_MEMBERS.length];
      var d = deptById(m.dept);
      if (!d || !m) return;
      var bub = el('div', 'om-bubble');
      bub.appendChild(el('span', 'om-bubble-t', m.name + ' · ' + d.name));
      bub.appendChild(document.createTextNode(m.chat));
      bub.style.setProperty('--tx', slot.tx);
      bub.style.left = slot.x + '%';
      bub.style.top = slot.y + '%';
      bub.style.transform = 'translate(' + slot.tx + ',-100%)';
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
    if (modeBtn.querySelector('.om-mode-lbl').textContent !== (chat ? '수다모드' : '업무모드')) {
      modeBtn.querySelector('.om-mode-lbl').textContent = chat ? '수다모드' : '업무모드';
    }
    modeHint.textContent = chat ? '일상 대화 말풍선을 보여 줍니다' : '직원을 누르면 맡은 일·할 일이 열립니다';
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

  /* ---------- 열기 / 닫기 ---------- */
  function openPanel() {
    injectStyle();
    buildSheet();
    if (!back.parentNode) document.body.appendChild(back);
    open = true;
    document.documentElement.style.overflow = 'hidden';
    collectLive();
    setMode(mode);
    renderOrg();
    body.scrollTop = 0;
    if (bubbleTimer) clearInterval(bubbleTimer);
    bubbleTimer = setInterval(function () {
      if (!open) return;
      bubbleIdx = (bubbleIdx + 1) % ALL_MEMBERS.length;
      renderBubbles();
    }, 6500);
  }

  function closePanel() {
    closeOverlay();
    if (back && back.parentNode) back.parentNode.removeChild(back);
    open = false;
    document.documentElement.style.overflow = '';
    if (bubbleTimer) { clearInterval(bubbleTimer); bubbleTimer = null; }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (overlay) closeOverlay();
    else if (open) closePanel();
  });

  /* ---------- 내비게이션 「홈」 옆 ---------- */
  function navEntryLike(tpl, label) {
    var a = tpl.cloneNode(false);
    a.className = String(tpl.className || '').split(/\s+/).filter(function (c) {
      return c && c !== 'active';
    }).join(' ') + ' om-navitem';
    a.removeAttribute('aria-current');
    a.removeAttribute('data-discover');
    a.removeAttribute('href');
    a.setAttribute('role', 'button');
    a.tabIndex = 0;
    var sp = document.createElement('span');
    sp.textContent = label;
    a.appendChild(sp);
    a.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); openPanel(); });
    a.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openPanel(); }
    });
    return a;
  }

  function isWide() { return window.innerWidth >= 700; }

  function removeNav() {
    var it = document.querySelectorAll('.om-navitem');
    for (var i = 0; i < it.length; i++) {
      var node = it[i];
      var li = node.closest ? node.closest('li') : null;
      var host = (li && li.parentNode) ? li : node;
      if (host.parentNode) host.parentNode.removeChild(host);
    }
  }

  function injectNav() {
    var nav = document.querySelector('#root nav');
    if (!nav) return false;
    if (nav.querySelector('.om-navitem')) return true;
    var home = nav.querySelector('a[href="/crm/erp-v2/"]');
    if (home) {
      var li = home.closest('li');
      var a = navEntryLike(home, '오피스 맵');
      if (li && li.parentNode) {
        var newLi = document.createElement('li');
        if (li.className) newLi.className = li.className;
        newLi.appendChild(a);
        li.parentNode.insertBefore(newLi, li.nextSibling);
        return true;
      }
      home.parentNode.insertBefore(a, home.nextSibling);
      return true;
    }
    var first = nav.querySelector('a');
    if (first) {
      nav.insertBefore(navEntryLike(first, '오피스'), first);
      return true;
    }
    return false;
  }

  /* ---------- 부팅 ---------- */
  function boot() {
    injectStyle();
    buildFab();
    try {
      var m = localStorage.getItem('erp2_om_mode');
      if (m === 'work' || m === 'chat') mode = m;
    } catch (e) { }

    var ticking = false;
    function tick() {
      if (ticking) return;
      ticking = true;
      try {
        /* 휴대폰(700px 미만)에서는 오피스 맵 항목·버튼을 아예 두지 않는다 */
        if (!isWide()) {
          removeNav();
          if (fab.className !== 'om-fab om-hide') fab.className = 'om-fab om-hide';
          return;
        }
        var ready = !!document.querySelector('#root nav a');
        var cls = 'om-fab om-hide';
        if (ready) cls = injectNav() ? 'om-fab om-hide' : 'om-fab';
        if (fab.className !== cls) fab.className = cls;
      } catch (e) { } finally { ticking = false; }
    }
    tick();
    setInterval(tick, 1200);
    window.addEventListener('resize', tick);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });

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
