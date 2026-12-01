/* ------------------------------------------------------------------
 * office-map.js — 「오피스 맵」 (2026-12-01 대표 지시 · 5차: 캐릭터 착석 일러스트)
 *   · 배경 그림 자체에 2.5D 파스텔 마스코트 17명이 의자에 앉아 있다.
 *     (대표실 노란 캐릭터 = 들깨 / 상단 긴 책상 3 / 회의 테이블 4 /
 *      오른쪽 책상 2 / 카페 코너 3 / 아래 책상 2 + 2)
 *   · 그림 위에는 평면 원형 아바타를 덮지 않고, 앉아 있는 캐릭터 자리 위에
 *     투명 클릭 영역만 얹는다. 마우스를 올리면 이름표 + 테두리 하이라이트,
 *     누르면 → 맡은 역할 / 한 일 / 할 일 / 바로가기 카드.
 *   · 우측 상단 ＋ / − / ↺ (확대·축소·초기화) + 끌어서 이동(pan) + 휠·핀치 확대.
 *   · 그림 바로 아래 크림색 박스에 직원 알약 17개(얼굴 + 이름 + 초록/회색 점).
 *     올리면 그 캐릭터가 지도에서 빛나고, 누르면 그 직원 카드가 열린다.
 *   · 「수다모드」가 기본 ON(로즈 톤) — 흰 알약 말풍선 3개가 머리 위에.
 *   · 화면이 넓으면(1000px~) 최대 900px 카드로 지도·알약과 업무 분장표를 나란히.
 *   · 그림 아래(넓은 화면은 오른쪽): 계층형 「부서별 업무 분장표」.
 *   · ERP V2 내비게이션 「홈」 옆에 「오피스 맵」 항목. 휴대폰(700px 미만)은 숨김.
 *   · 앱(빌드 산출물)은 건드리지 않고 화면에 덧붙이기만 한다.
 *   · 개인정보: 대표님 개인메모 원문·임대인 전화번호는 넣지 않는다(「내 메모」 링크만).
 * ------------------------------------------------------------------ */
(function () {
  'use strict';
  if (window.__omLoaded) return;
  window.__omLoaded = true;

  var R = '/crm/erp-v2';
  var BASE = R + '/';
  var VER = '20261201p';
  var HOME = R + '/';
  var BLOG_URL = 'https://blog.naver.com/eya81';

  /* ---------- 부서 · 직원 (7개 부서 · 17명) ----------
   * at: 그림 속에 실제로 앉아 있는 캐릭터의 몸통 중심 (%) — 클릭 영역 위치
   */
  var DEPTS = [
    {
      id: 'mgmt', name: '경영기획실', sign: '대표실', tint: '#c9a227',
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
        at: { x: 23.5, y: 27.9 },
        done: ['오늘 아침 브리핑 정리', '개인 메모 · 오늘 할 일 갱신'],
        todo: ['내일 아침 브리핑 준비', '새 예약·일정 메모에 반영'],
        chat: '기지개 켜는 중이에요',
        work: '아침 브리핑 준비 완료'
      }],
      links: [
        { label: '내 메모', href: HOME + 'memo' },
        { label: 'AI 업무비서', href: HOME + 'ai' },
        { label: '홈 현황', href: HOME }
      ]
    },
    {
      id: 'sales', name: '부동산영업팀', sign: '부동산영업팀', tint: '#b08a74',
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
          at: { x: 34.8, y: 76.6 },
          done: function (L) { return L.home && L.home.field ? ['오늘 임장예정 ' + L.home.field + '건 정리'] : ['임장 일정 정리']; },
          todo: ['오늘 임장 동선 확인', '공실 확인 목록 갱신'],
          chat: '임장 동선 짜고 있어요',
          work: function (L) { return L.home && L.home.field ? '오늘 임장예정 ' + L.home.field + '건 확인' : '임장 일정 정리 중'; }
        },
        {
          name: '찹쌀', role: '신규확보·계약 담당', when: '수시',
          at: { x: 48.2, y: 78.2 },
          done: ['신규 매물 접수 확인'],
          todo: ['계약 서류 준비', '잔금 일정 확인'],
          chat: '계약 서류 확인 중이에요',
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
          at: { x: 49.6, y: 21.8 },
          done: function (L) { return L.home && L.home.ing ? ['진행 중 매물 ' + L.home.ing + '건 상태 정리'] : ['매물 목록 정리']; },
          todo: ['거래완료 처리', '신규 접수 반영'],
          chat: '매물 사진 정리 중이에요',
          work: function (L) { return L.home && L.home.ing ? '진행 중 매물 ' + L.home.ing + '건 정리 완료' : '매물 목록 정리 중'; }
        },
        {
          name: '두부', role: '건물·단지 담당', when: '주 1회',
          at: { x: 61.3, y: 22.2 },
          done: ['건축물대장 · 관리실 정보 확인'],
          todo: ['단지 정보 주 1회 갱신'],
          chat: '건축물대장 뒤적이는 중이에요',
          work: '건축물대장·관리실 정보 점검 중'
        },
        {
          name: '호두', role: '임대인관리 담당', when: '매일',
          at: { x: 72.3, y: 22.3 },
          done: ['임대인 명부 · 화이트리스트 점검'],
          todo: ['연락처 오류 정리'],
          chat: '임대인 연락처 확인 중이에요',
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
      desc: '고객 상담과 계약·잔금 일정을 챙깁니다.',
      today: function () {
        return ['통화 요약으로 오늘 통화 기록 확인', '계약·잔금 일정은 매물 진행상태에서 확인'];
      },
      members: [
        {
          name: '모찌', lead: true, role: '팀장 · 고객상담 담당', when: '수시',
          at: { x: 83.0, y: 35.4 },
          done: ['오늘 문의 응대 정리'],
          todo: ['통화 요약 확인', '미답변 문의 회신'],
          chat: '문의 답변 쓰고 있어요',
          work: '오늘 문의 답변 완료'
        },
        {
          name: '단추', role: '계약·잔금 담당', when: '매일',
          at: { x: 85.6, y: 49.2 },
          done: ['잔금 일정 알림 설정'],
          todo: ['계약 일정 확인', '잔금 안내 문자 발송'],
          chat: '잔금일 알림 맞추는 중이에요',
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
          at: { x: 40.3, y: 43.4 },
          done: function (L) { return L.daangn && L.daangn.totalAds ? ['당근 광고 ' + L.daangn.totalAds + '건 유지 확인'] : ['광고 상태 확인']; },
          todo: ['11:00 광고 불 켜기', '17:00 광고 표 갱신'],
          chat: '당근 신규 체크 중',
          work: function (L) { return L.daangn && L.daangn.totalAds ? '당근 광고 ' + L.daangn.totalAds + '건 유지 중' : '광고 상태 확인 중'; }
        },
        {
          name: '지지', role: '직방광고 담당', when: '매일',
          at: { x: 52.6, y: 40.3 },
          done: ['직방 종료 매물 정리'],
          todo: ['무료 아파트 광고 확인'],
          chat: '직방 광고 정리 중이에요',
          work: '직방 종료 매물 정리 중'
        },
        {
          name: '루루', role: '블로그·원고 담당', when: '매일 08:30',
          at: { x: 63.2, y: 47.6 },
          done: function (L) { return L.blog && L.blog.draft ? ['블로그 임시저장 ' + L.blog.draft + '편 확인'] : ['블로그 원고 확인']; },
          todo: ['08:30 원고 임시저장', '법제처 Q&A 확인'],
          chat: '블로그 원고 다듬는 중',
          work: function (L) { return L.blog && L.blog.draft ? '블로그 임시저장 ' + L.blog.draft + '편 대기' : '블로그 원고 정리 중'; }
        },
        {
          name: '하루', role: '홈페이지·SEO 담당', when: '주 1회',
          at: { x: 45.2, y: 52.6 },
          done: ['홈페이지 · 검색 노출 점검'],
          todo: ['주 1회 SEO 점검'],
          chat: '검색 노출 살펴보는 중이에요',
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
      desc: '회계·정산·인사·행정. 수수료 정산과 직원 관리, 출근 기록.',
      today: function () {
        return ['이번 달 수수료 정산 입력은 「직원 관리 · 정산」에서', '회의록·양식은 게시판에 모여 있습니다'];
      },
      members: [
        {
          name: '팡이', lead: true, role: '팀장 · 회계·정산 담당', when: '매월',
          at: { x: 72.6, y: 75.6 },
          done: ['이번 달 정산 자료 준비'],
          todo: ['수수료 정산 입력', '급여 자료 확인'],
          chat: '정산 숫자 맞추는 중이에요',
          work: '정산 입력 준비 중'
        },
        {
          name: '나비', role: '인사·행정·결재 담당', when: '매일',
          at: { x: 89.6, y: 70.4 },
          done: ['출근 기록 정리'],
          todo: ['직원 관리 · 결재 확인'],
          chat: '출근 기록 정리하고 있어요',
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
      desc: 'ERP 운영과 데이터 수집·자동화·보안을 맡습니다. (카페 코너가 작업 자리)',
      today: function (L) {
        var a = ['ERP V2 · 오피스 맵 화면 정상 동작'];
        if (L.daangn && L.daangn.updatedAt) a.push('당근 수집 자료 ' + L.daangn.updatedAt + ' 갱신');
        if (L.blog && L.blog.updatedAt) a.push('블로그 원고 자료 ' + L.blog.updatedAt + ' 갱신');
        return a;
      },
      members: [
        {
          name: '코코', lead: true, role: '팀장 · 당근수집 담당', when: '매일 08:00',
          at: { x: 24.6, y: 67.2 },
          done: ['ERP V2 화면 정상 동작 확인'],
          todo: ['08:00 당근 신규 매물 수집', '수집 엑셀 갱신'],
          chat: '새 매물 모으는 중이에요',
          work: '당근 신규 매물 자동 수집 중'
        },
        {
          name: '뭉치', role: '밴드사진 담당', when: '매일 04:05',
          at: { x: 16.9, y: 70.2 },
          done: ['밴드 매물 사진 백업 확인'],
          todo: ['04:05 사진 백업'],
          chat: '사진 백업 돌리는 중이에요',
          work: '밴드 사진 백업 진행 중'
        },
        {
          name: '모모', role: '보안·백업 담당', when: '매일',
          at: { x: 7.6, y: 68.0 },
          done: ['제외번호 · CRM 백업 점검'],
          todo: ['야간 CRM 백업 확인'],
          chat: '백업 잘 됐는지 보는 중이에요',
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

  /* 지금 활발히 움직이는 자리 — 알약의 초록 점, 말풍선 우선 순위 */
  var ACTIVE = { '들깨': 1, '토리': 1, '루루': 1, '코코': 1 };
  function isActive(m) { return !!ACTIVE[m.name]; }

  /* 알약 얼굴 색 (지도 속 캐릭터와 비슷한 파스텔) */
  var PALETTE = ['#f2c94c', '#e9c07e', '#f0b48e', '#a8cbb0', '#efe0c6', '#f2b3bb', '#bcb2e2',
    '#f3c5ae', '#f0c084', '#b8cfe6', '#f0b0bb', '#dcc9a9', '#e5c07a', '#d9c2a8', '#a8c8e8',
    '#efe0c6', '#cfc0a8'];
  function memberTint(m) {
    if (m.name === '들깨') return '#f2c94c';
    var i = ALL_MEMBERS.indexOf(m);
    return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
  }

  var live = { home: null, blog: null, daangn: null };
  var mode = 'chat';
  var open = false;
  var overlay = null;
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

  /* ---------- 귀여운 마스코트 SVG (카드·분장표의 작은 얼굴) ---------- */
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

    '.om-back{position:fixed;inset:0;z-index:9400;background:rgba(40,34,28,.42);display:flex;align-items:flex-end;justify-content:center}',
    '.om-sheet{position:relative;width:100%;max-width:760px;height:94vh;max-height:94vh;background:#fdfbf7;border-radius:18px 18px 0 0;display:flex;flex-direction:column;',
    'overflow:hidden;box-shadow:0 -8px 30px rgba(60,45,30,.22);font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:#3a352f}',
    '@media (min-width:760px){.om-back{align-items:center;padding:16px}.om-sheet{height:auto;max-height:92vh;border-radius:16px}}',
    '@media (min-width:1000px){.om-sheet{max-width:900px;max-height:93vh}}',

    '.om-head{display:flex;align-items:center;gap:10px;padding:14px 16px 11px;border-bottom:1px solid #e9e2d8;background:#fdfbf8}',
    '.om-title{font-size:15px;font-weight:700;letter-spacing:-.3px;color:#3a352f}',
    '.om-sub{font-size:11.5px;color:#8d8478;margin-top:3px}',
    '@media (max-width:420px){.om-head{padding:12px 12px 10px;gap:6px}.om-title{font-size:14px}.om-sub{display:none}.om-live{font-size:9.5px;padding:0 7px;height:20px}.om-x{width:26px;height:26px;font-size:12px}}',
    '.om-live{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:11px;background:#f0f4ee;color:#5c7052;font-size:10.5px;font-weight:600;margin-left:auto;white-space:nowrap}',
    '.om-live-dot{width:5px;height:5px;border-radius:50%;background:#7d9a6e}',
    '.om-x{width:30px;height:30px;border:0;border-radius:50%;background:#f1ece4;color:#6f665b;font-size:14px;cursor:pointer;flex:0 0 auto}',

    '.om-body{flex:1 1 auto;overflow:auto;-webkit-overflow-scrolling:touch;padding:12px 14px calc(18px + env(safe-area-inset-bottom,0px))}',
    /* 넓은 화면 — 지도·알약과 업무 분장표를 나란히, 최대 900px */
    '.om-colmain,.om-colside{min-width:0}',
    '@media (min-width:1000px){.om-body{display:grid;grid-template-columns:minmax(0,1fr) 316px;column-gap:24px;align-items:start;padding:16px 20px 16px}',
    '.om-note{grid-column:1;grid-row:2}.om-body .om-note{text-align:left;margin:12px 2px 0}.om-orghead{margin-top:0}.om-colmain{position:sticky;top:0}}',
    /* 지도 */
    '.om-mapcard{position:relative;border-radius:14px;overflow:hidden;background:#2b1e33;box-shadow:0 3px 14px rgba(70,55,40,.18);margin:0 auto;max-width:600px}',
    '.om-map{position:relative;width:100%;aspect-ratio:1/1;overflow:hidden;touch-action:none;cursor:grab;background:#2b1e33}',
    '.om-map.om-drag{cursor:grabbing}',
    '.om-stage{position:absolute;top:0;left:0;width:100%;height:100%;transform-origin:0 0;will-change:transform;line-height:0}',
    '.om-stage picture{position:absolute;inset:0;display:block;width:100%;height:100%}',
    '.om-stage img{width:100%;height:100%;display:block;object-fit:cover;user-select:none;-webkit-user-drag:none;pointer-events:none}',

    '.om-hot{position:absolute;transform:translate(-50%,-50%);width:8.8%;height:13.4%;padding:0;border:0;background:none;cursor:pointer;',
    'font-family:inherit;border-radius:50%;-webkit-tap-highlight-color:transparent}',
    '.om-hot:focus{outline:none}',
    '.om-hot .om-ring{position:absolute;inset:0;border-radius:50%;border:1.5px solid transparent;transition:border-color .16s,background .16s,box-shadow .16s}',
    '.om-hot:hover .om-ring,.om-hot:focus-visible .om-ring,.om-hot.om-lit .om-ring{',
    'border-color:rgba(255,255,255,.9);background:rgba(255,255,255,.10);box-shadow:0 0 0 3px rgba(255,255,255,.14),0 0 14px rgba(255,236,190,.45)}',
    '.om-hot .om-tag{position:absolute;left:50%;top:100%;transform:translate(-50%,1px);display:none;padding:1px 6px;border-radius:6px;',
    'background:rgba(40,31,44,.88);color:#fffdf7;font-size:9px;font-weight:700;line-height:1.5;letter-spacing:-.2px;white-space:nowrap;',
    'box-shadow:0 2px 6px rgba(0,0,0,.25)}',
    '.om-hot:hover .om-tag,.om-hot:focus-visible .om-tag,.om-hot.om-lit .om-tag{display:block}',
    '.om-hot .om-tag b{color:#ffe6a8;font-weight:700}',
    '@media (prefers-reduced-motion:no-preference){.om-hot .om-ring{animation:none}}',

    /* 확대 버튼 */
    '.om-zoom{position:absolute;right:9px;top:9px;display:flex;flex-direction:column;gap:6px;z-index:6}',
    '.om-zoom button{width:27px;height:27px;border:0;border-radius:50%;background:rgba(255,255,255,.92);color:#4a4238;font-size:14px;line-height:1;',
    'cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center;padding:0}',
    '.om-zoom button:active{background:#fff}',
    '.om-zoom button span{display:block;transform:translateY(-.5px)}',

    /* 직원 알약 17개 (크림 박스) */
    '.om-mrow{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;margin:12px auto 0;max-width:600px}',
    '.om-mrow{padding:11px 10px 10px;border:1px solid #f0e2cf;border-radius:16px;background:#fdf5ea}',
    '.om-pill{display:inline-flex;align-items:center;gap:5px;height:31px;padding:0 9px 0 4px;border:1px solid #f2e8da;border-radius:16px;',
    'background:#fffdf9;color:#574d42;font-size:11.5px;font-weight:700;font-family:inherit;letter-spacing:-.3px;cursor:pointer;white-space:nowrap;',
    'box-shadow:0 1px 2px rgba(120,95,65,.05);transition:background .14s,border-color .14s,transform .14s}',
    '.om-pill:hover,.om-pill:focus-visible{background:#fff;border-color:#e2cfb4;transform:translateY(-1px);outline:none}',
    '.om-pill.om-pill-on{background:#fffcf6;border-color:#e8d3bc}',
    '.om-pill .om-pav{width:23px;height:23px;flex:0 0 auto;line-height:0;display:flex;align-items:center;justify-content:center}',
    '.om-pill .om-pav svg{width:100%;height:100%;display:block}',
    '.om-pill .om-dot{width:5px;height:5px;border-radius:50%;flex:0 0 auto;background:#cfc5b6;margin-left:1px}',
    '.om-pill .om-dot.on{background:#54a86e;box-shadow:0 0 0 2px rgba(84,168,110,.16)}',
    '@media (max-width:999px){.om-pill{height:29px;font-size:11px;gap:4px}.om-pill .om-pav{width:21px;height:21px}.om-mrow{gap:5px;padding:9px 8px 8px}}',

    /* 말풍선 — 흰 알약 + 초록 점 (참고 화면과 같은 모양) */
    '.om-bubble{position:absolute;z-index:5;display:flex;align-items:center;gap:5px;max-width:170px;padding:5px 10px;border-radius:12px;',
    'background:rgba(255,255,255,.99);color:#413a31;font-size:9.5px;font-weight:700;line-height:1.3;letter-spacing:-.25px;white-space:nowrap;',
    'box-shadow:0 3px 10px rgba(30,20,10,.22),0 0 0 .5px rgba(60,45,30,.06);pointer-events:none;',
    'transform:translate(var(--tx,-50%),-100%);animation:om-bob 4.4s ease-in-out infinite}',
    '.om-bubble .om-bdot{width:5px;height:5px;border-radius:50%;background:#54a86e;flex:0 0 auto}',
    '.om-bubble:after{content:"";position:absolute;left:calc(50% + var(--tailoff,0px));bottom:-4px;margin-left:-4px;width:0;height:0;border-left:4px solid transparent;',
    'border-right:4px solid transparent;border-top:4px solid rgba(255,255,255,.99)}',
    '@keyframes om-bob{0%,100%{transform:translate(var(--tx,-50%),-100%)}50%{transform:translate(var(--tx,-50%),calc(-100% - 3px))}}',
    '@media (prefers-reduced-motion:reduce){.om-bubble{animation:none}}',
    '@media (min-width:760px){.om-bubble{font-size:10.5px;padding:6px 11px;border-radius:13px}}',

    /* 수다모드 스위치 — 로즈 톤, 기본 ON */
    '.om-moderow{display:flex;align-items:center;justify-content:center;gap:10px;margin:14px 0 4px;flex-wrap:wrap}',
    '.om-mode{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 7px 0 15px;border:1px solid #e6d9c8;border-radius:18px;cursor:pointer;',
    'background:#f7f0e6;color:#8b8174;font-size:12.5px;font-weight:800;letter-spacing:-.3px;font-family:inherit;',
    'transition:background .18s,border-color .18s,box-shadow .18s,color .18s}',
    '.om-mode[data-on="1"]{background:linear-gradient(180deg,#e8a7b1,#da8b98);border-color:#d7838f;color:#fff;box-shadow:0 5px 14px rgba(196,112,126,.30)}',
    '.om-mode .om-modebadge{display:inline-flex;align-items:center;justify-content:center;min-width:34px;height:22px;padding:0 8px;border-radius:11px;',
    'background:rgba(120,100,80,.12);color:#8b8174;font-size:10.5px;font-weight:800;letter-spacing:.2px}',
    '.om-mode[data-on="1"] .om-modebadge{background:rgba(255,255,255,.32);color:#fff}',
    '.om-modehint{font-size:11px;color:#a2988a;text-align:left;letter-spacing:-.2px}',
    '@media (max-width:420px){.om-moderow{gap:7px}.om-mode{height:33px;font-size:11.5px}.om-modehint{font-size:10px}}',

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
    '.om-node-t{display:flex;align-items:center;gap:6px;margin:4px 0 4px;cursor:pointer;border-radius:5px}',
    '.om-node-t:hover b,.om-node-t:focus-visible b{color:#8a6a3c}',
    '.om-node-t:focus-visible{outline:none}',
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
    '.om-card{width:100%;max-width:470px;max-height:88%;overflow:auto;background:#fdfbf8;border-radius:14px 14px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom,0px));',
    'box-shadow:0 -6px 24px rgba(60,45,30,.22)}',
    '@media (min-width:760px){.om-card{border-radius:12px}}',
    '.om-cardhead{display:flex;align-items:center;gap:8px;margin-bottom:8px}',
    '.om-cardico{width:34px;height:34px;flex:0 0 auto;line-height:0;border-radius:50%}',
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

  var fab, back, sheet, mapBox, stage, orgBox, modeBtn, modeBadge, modeHint, body, bubbleLayer, pillBox;

  /* ---------- 확대·이동 ---------- */
  var view = { s: 1, tx: 0, ty: 0 };
  var MAXS = 3;

  function applyView() {
    if (!stage) return;
    stage.style.transform = 'translate3d(' + view.tx.toFixed(2) + 'px,' + view.ty.toFixed(2) + 'px,0) scale(' + view.s.toFixed(4) + ')';
  }
  function clampView() {
    if (!mapBox) return;
    var w = mapBox.clientWidth, h = mapBox.clientHeight;
    if (view.s <= 1.001) { view.s = 1; view.tx = 0; view.ty = 0; return; }
    var minX = w - w * view.s, minY = h - h * view.s;
    view.tx = Math.min(0, Math.max(minX, view.tx));
    view.ty = Math.min(0, Math.max(minY, view.ty));
  }
  function zoomAt(factor, px, py) {
    var s2 = Math.min(MAXS, Math.max(1, view.s * factor));
    if (Math.abs(s2 - view.s) < 0.001) return;
    var k = s2 / view.s;
    view.tx = px - (px - view.tx) * k;
    view.ty = py - (py - view.ty) * k;
    view.s = s2;
    clampView();
    applyView();
  }
  function setZoom(dir) {
    if (!mapBox) return;
    if (dir === 0) {
      view.s = 1; view.tx = 0; view.ty = 0;
      if (stage) stage.style.transition = 'transform .22s ease';
      applyView();
      setTimeout(function () { if (stage) stage.style.transition = ''; }, 240);
      return;
    }
    var w = mapBox.clientWidth || 600, h = mapBox.clientHeight || 600;
    zoomAt(dir > 0 ? 1.38 : 1 / 1.38, w / 2, h / 2);
  }

  var suppressUntil = 0;

  function bindPan() {
    if (!mapBox || mapBox.__omPan) return;
    mapBox.__omPan = true;
    var ptrs = {}, drag = null, pinch = null;

    function dist() {
      var keys = Object.keys(ptrs);
      if (keys.length < 2) return 0;
      var a = ptrs[keys[0]], b = ptrs[keys[1]];
      return Math.hypot(a.x - b.x, a.y - b.y);
    }
    function mid() {
      var keys = Object.keys(ptrs);
      var a = ptrs[keys[0]], b = ptrs[keys[1]];
      var r = mapBox.getBoundingClientRect();
      return { x: (a.x + b.x) / 2 - r.left, y: (a.y + b.y) / 2 - r.top };
    }

    mapBox.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var n = Object.keys(ptrs).length;
      if (n === 1) {
        drag = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
        pinch = null;
      } else if (n === 2) {
        drag = null;
        pinch = { d: dist(), s: view.s, m: mid(), id: e.pointerId };
        /* 두 손가락일 때만 잡는다(한 손가락은 캐릭터 클릭을 막지 않게) */
        try { mapBox.setPointerCapture(e.pointerId); } catch (err) { }
      }
    });

    mapBox.addEventListener('pointermove', function (e) {
      if (!ptrs[e.pointerId]) return;
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      var n = Object.keys(ptrs).length;
      if (n >= 2 && pinch) {
        var d = dist();
        if (pinch.d > 10 && d > 10) {
          var target = Math.min(MAXS, Math.max(1, pinch.s * (d / pinch.d)));
          if (Math.abs(target - view.s) > 0.002) {
            var k = target / view.s;
            view.tx = pinch.m.x - (pinch.m.x - view.tx) * k;
            view.ty = pinch.m.y - (pinch.m.y - view.ty) * k;
            view.s = target;
            clampView(); applyView();
          }
        }
        suppressUntil = Date.now() + 400;
        return;
      }
      if (!drag) return;
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!drag.moved) {
        drag.moved = true;
        /* 끌기가 시작된 뒤에만 포인터를 잡는다 */
        try { mapBox.setPointerCapture(e.pointerId); } catch (err) { }
      }
      mapBox.classList.add('om-drag');
      if (view.s > 1.001) {
        view.tx = drag.tx + dx;
        view.ty = drag.ty + dy;
        clampView(); applyView();
      }
      suppressUntil = Date.now() + 320;
      e.preventDefault();
    });

    function up(e) {
      if (!ptrs[e.pointerId]) return;
      delete ptrs[e.pointerId];
      try { mapBox.releasePointerCapture(e.pointerId); } catch (err) { }
      if (drag && drag.moved) suppressUntil = Date.now() + 320;
      if (!Object.keys(ptrs).length) { drag = null; pinch = null; mapBox.classList.remove('om-drag'); }
      else if (Object.keys(ptrs).length === 1) {
        pinch = null;
        var k = Object.keys(ptrs)[0];
        drag = { x: ptrs[k].x, y: ptrs[k].y, tx: view.tx, ty: view.ty, moved: true };
      }
    }
    mapBox.addEventListener('pointerup', up);
    mapBox.addEventListener('pointercancel', up);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    mapBox.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = mapBox.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    mapBox.addEventListener('dblclick', function (e) {
      var r = mapBox.getBoundingClientRect();
      zoomAt(view.s > 1.9 ? 0.0001 : 1.6, e.clientX - r.left, e.clientY - r.top);
    });
  }

  /* ---------- 지도 ---------- */
  function makeHot(d, m) {
    var b = el('button', 'om-hot');
    b.type = 'button';
    b.setAttribute('data-dept', d.id);
    b.setAttribute('data-name', m.name);
    b.setAttribute('aria-label', m.name + ' · ' + m.role + ' — 직원 카드 열기');
    b.style.left = m.at.x + '%';
    b.style.top = m.at.y + '%';
    b.style.zIndex = m.lead ? 4 : 3;
    b.appendChild(el('span', 'om-ring'));
    var tag = el('span', 'om-tag');
    tag.appendChild(document.createTextNode(m.name));
    b.appendChild(tag);
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (Date.now() < suppressUntil) return;
      openMember(d.id, m.name);
    });
    return b;
  }

  /* ---------- 직원 알약 17개 (지도 아래 크림 박스) ---------- */
  function renderPills() {
    if (!pillBox) return;
    pillBox.textContent = '';
    DEPTS.forEach(function (d) {
      d.members.forEach(function (m) {
        var on = isActive(m);
        var b = el('button', 'om-pill' + (on ? ' om-pill-on' : ''));
        b.type = 'button';
        b.setAttribute('data-name', m.name);
        b.title = m.name + (m.lead ? ' 툴장' : '') + ' · ' + d.name + ' — ' + m.role.replace(/^툴장 · /, '') +
          (on ? ' · 활동 중' : ' · 대기 중') + ' (누르면 카드)';
        var av = el('span', 'om-pav');
        av.innerHTML = mascotSVG(m, memberTint(m));
        b.appendChild(av);
        b.appendChild(el('span', 'om-pname', m.name));
        b.appendChild(el('i', 'om-dot' + (on ? ' on' : '')));
        function hoverOn() { litMember(d.id, m.name); }
        function hoverOff() { if (!overlay) litReset(); }
        b.addEventListener('mouseenter', hoverOn);
        b.addEventListener('mouseleave', hoverOff);
        b.addEventListener('focus', hoverOn);
        b.addEventListener('blur', hoverOff);
        b.addEventListener('click', function () { openMember(d.id, m.name); });
        pillBox.appendChild(b);
      });
    });
  }

  function litReset() {
    if (!stage) return;
    var list = stage.querySelectorAll('.om-hot.om-lit');
    for (var i = 0; i < list.length; i++) list[i].classList.remove('om-lit');
  }

  function litMember(id, name) {
    if (!stage) return;
    litReset();
    var list = stage.querySelectorAll('.om-hot');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getAttribute('data-dept') === id && list[i].getAttribute('data-name') === name) list[i].classList.add('om-lit');
    }
  }

  function lightDept(id, on) {
    if (!stage) return;
    var list = stage.querySelectorAll('.om-hot');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getAttribute('data-dept') === id) {
        if (on) list[i].classList.add('om-lit');
        else list[i].classList.remove('om-lit');
      }
    }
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
    var colMain = el('div', 'om-colmain');
    var colSide = el('div', 'om-colside');

    var card = el('div', 'om-mapcard');
    mapBox = el('div', 'om-map');
    stage = el('div', 'om-stage');
    var pic = document.createElement('picture');
    var src = document.createElement('source');
    src.type = 'image/webp';
    src.srcset = BASE + 'office-map-bg.webp?v=' + VER;
    var img = document.createElement('img');
    img.src = BASE + 'office-map-bg.jpg?v=' + VER;
    img.alt = '브리즈부동산 2.5D 오피스 — 17명이 앉아 일하고 있습니다';
    img.decoding = 'async';
    img.draggable = false;
    pic.appendChild(src);
    pic.appendChild(img);
    stage.appendChild(pic);

    bubbleLayer = el('div', 'om-bubbles');
    bubbleLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none';
    stage.appendChild(bubbleLayer);

    DEPTS.forEach(function (d) {
      d.members.forEach(function (m) { stage.appendChild(makeHot(d, m)); });
    });

    mapBox.appendChild(stage);
    card.appendChild(mapBox);

    var zoomBox = el('div', 'om-zoom');
    [['＋', 1, '확대'], ['－', -1, '축소'], ['↺', 0, '처음 크기로']].forEach(function (z) {
      var b = el('button');
      b.type = 'button';
      b.title = z[2];
      b.setAttribute('aria-label', z[2]);
      b.appendChild(el('span', null, z[0]));
      b.addEventListener('click', function () { setZoom(z[1]); });
      zoomBox.appendChild(b);
    });
    card.appendChild(zoomBox);
    colMain.appendChild(card);

    pillBox = el('div', 'om-mrow');
    colMain.appendChild(pillBox);
    renderPills();

    var modrow = el('div', 'om-moderow');
    modeBtn = el('button', 'om-mode');
    modeBtn.type = 'button';
    modeBtn.setAttribute('aria-label', '수다모드 켜기/끄기');
    modeBtn.appendChild(el('span', 'om-mode-lbl', '수다모드'));
    modeBadge = el('span', 'om-modebadge', 'ON');
    modeBtn.appendChild(modeBadge);
    modeBtn.addEventListener('click', function () { setMode(mode === 'chat' ? 'work' : 'chat'); });
    modrow.appendChild(modeBtn);
    modeHint = el('div', 'om-modehint', '');
    modrow.appendChild(modeHint);
    colMain.appendChild(modrow);

    var orghead = el('div', 'om-orghead');
    orghead.appendChild(el('b', null, '부서별 업무 분장표'));
    orghead.appendChild(el('span', null, '부서 이름을 누르면 부서 카드, 직원을 누르면 그 직원 카드가 열립니다'));
    colSide.appendChild(orghead);
    orgBox = el('div', 'om-org');
    colSide.appendChild(orgBox);

    body.appendChild(colMain);
    body.appendChild(colSide);

    var note = el('div', 'om-note');
    note.textContent = '지도는 끌어서 옮기고 오른쪽 위 ＋ / − 로 확대할 수 있습니다. 지도 아래 알약에서 직원을 누르면 그 직원 카드가 열리고, 지도에서도 그 자리가 빛납니다. 초록 점은 지금 활동 중인 자리입니다. 개인 메모 원문과 임대인 연락처는 화면에 싣지 않습니다.';
    colMain.appendChild(note);

    sheet.appendChild(body);
    back.appendChild(sheet);

    bindPan();
    applyView();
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
      t.appendChild(el('b', null, d.name));
      t.appendChild(el('span', null, d.members.length + '명'));
      t.setAttribute('role', 'button');
      t.tabIndex = 0;
      t.title = d.name + ' — 부서 카드 열기';
      t.style.cursor = 'pointer';
      t.addEventListener('click', function () { openDept(d.id); });
      t.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openDept(d.id); }
      });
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
    litMember(deptId, name);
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
    lightDept(id, true);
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
    var picks = pickBubbleMembers(3);
    var mw = mapBox ? mapBox.clientWidth : 600;
    picks.forEach(function (m) {
      var nd = nudgeFor(m);
      var x = Math.min(90, Math.max(10, m.at.x + nd));
      var bub = el('div', 'om-bubble');
      bub.appendChild(el('i', 'om-bdot'));
      bub.appendChild(document.createTextNode(m.chat));
      bub.style.setProperty('--tx', '-50%');
      bub.style.setProperty('--tailoff', (nd * mw / 100).toFixed(1) + 'px');
      bub.style.left = x + '%';
      bub.style.top = Math.max(7, m.at.y - 9.4) + '%';
      bubbleLayer.appendChild(bub);
    });
  }

  /* 말풍선 자리 — 활동 중인 자리 먼저, 서로 겹치지 않게 3곳 */
  function pickBubbleMembers(n) {
    var out = [];
    var start = bubbleIdx % ALL_MEMBERS.length;
    function far(m) {
      for (var j = 0; j < out.length; j++) {
        var o = out[j];
        if (Math.abs(o.at.x - m.at.x) <= 17 && Math.abs(o.at.y - m.at.y) <= 15) return false;
      }
      return true;
    }
    for (var pass = 0; pass < 2 && out.length < n; pass++) {
      for (var i = 0; i < ALL_MEMBERS.length && out.length < n; i++) {
        var m = ALL_MEMBERS[(start + i) % ALL_MEMBERS.length];
        if (!m.at || out.indexOf(m) >= 0) continue;
        if (pass === 0 && !isActive(m)) continue;
        if (!far(m)) continue;
        out.push(m);
      }
    }
    return out;
  }

  /* 말풍선이 옆 캐릭터 얼굴을 덮지 않도록 살짝 비켜 놓는다 */
  function nudgeFor(m) {
    var best = null, bd = 99;
    ALL_MEMBERS.forEach(function (o) {
      if (o === m || !o.at) return;
      if (Math.abs(o.at.y - m.at.y) > 13) return;
      var dx = o.at.x - m.at.x;
      if (Math.abs(dx) < bd) { bd = Math.abs(dx); best = dx; }
    });
    if (best === null || bd > 13) return 0;
    var push = Math.min(6, (13 - bd) * 0.55);
    return best > 0 ? -push : push;
  }

  function setMode(m) {
    mode = m;
    try { localStorage.setItem('erp2_om_mode2', m); } catch (e) { }
    var chat = mode === 'chat';
    if (modeBtn) {
      modeBtn.setAttribute('data-on', chat ? '1' : '0');
      modeBtn.setAttribute('aria-pressed', chat ? 'true' : 'false');
      var lbl = modeBtn.querySelector('.om-mode-lbl');
      if (lbl) lbl.textContent = chat ? '수다모드' : '업무모드';
      if (modeBadge) modeBadge.textContent = chat ? 'ON' : 'OFF';
    }
    if (modeHint) modeHint.textContent = chat ? '일상 대화 + 실제 대화 말풍선' : '말풍선을 끄고 지도만 봅니다';
    renderBubbles();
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
    clampView();
    applyView();
    if (bubbleTimer) clearInterval(bubbleTimer);
    bubbleTimer = setInterval(function () {
      if (!open) return;
      bubbleIdx = (bubbleIdx + 3) % ALL_MEMBERS.length;
      renderBubbles();
    }, 6500);
  }

  function closePanel() {
    closeOverlay();
    litReset();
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

  window.addEventListener('resize', function () {
    if (open) { clampView(); applyView(); }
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
  function buildFab() {
    if (fab) return;
    fab = el('button', 'om-fab om-hide', '오피스 맵');
    fab.type = 'button';
    fab.title = '브리즈 2.5D 오피스 맵';
    fab.addEventListener('click', function () { openPanel(); });
    document.body.appendChild(fab);
  }

  function boot() {
    injectStyle();
    buildFab();
    try {
      var m = localStorage.getItem('erp2_om_mode2');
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
