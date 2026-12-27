// 2026-11-27 — 당근부동산 지도 목록(로그인 불필요)을 받아 브리즈 ERP(구글 스크립트 dgnIngest)로 보낸다.
// 거르기·주소 찾기·중복 합치기·시트 쓰기는 ERP 서버가 한다(같은 규칙). 여기서는 목록만 받는다.
const GAS = process.env.GAS_URL, KEY = process.env.DGN_INGEST_KEY;
// 2026-12-27 당근 프런트엔드(realty-web 2026-12-v500-dab10a5) 배포로 기존 해시가 PERSISTED_QUERY_NOT_IN_LIST → 지도 목록 RegionArticleListPanelQuery 해시로 교체
const HASH = '5586cd778d13098e8908b50654eb79e77eb37d8bb8476d3bfcbe655622da5c5d';
const GQL = 'https://realty.kr.karrotmarket.com/graphql';
// 2026-11-27 대표 지시(당근 공실이 제대로 수집 안 됨) — 원인: 당근 목록은 최신순이 아니고 한 쪽에 20건만 온다.
//   12쪽(240건)만 받아서 제주 전체 4천여 건 중 대부분을 못 봤다 → 끝까지 다 받는다(최대 400쪽 = 8천 건)
const MAX_PAGES = 800;   // 2026-11-27 확인: 제주 전체 1만 건 넘음(500쪽에도 안 끝남) → 800쪽(1만6천 건)까지
if (!GAS || !KEY) { console.log('GAS_URL / DGN_INGEST_KEY 없음'); process.exit(1); }
const pick = (a) => ({ originalId: a.originalId, region: a.region, trades: a.trades, salesTypeV3: a.salesTypeV3, salesType: a.salesType,
  area: a.area, floor: a.floor, topFloor: a.topFloor, publicCoordinate: a.publicCoordinate, writerTypeV2: a.writerTypeV2,
  writer: { nickname: (a.writer || {}).nickname }, buildingName: a.buildingName, complex: a.complex ? { name: a.complex.name } : null, addressInfo: a.addressInfo });
let after = null; const all = []; let complete = false, fail = '';   // 2026-11-27 끝까지 정상으로 받았는지(거래완료 판정은 이때만)
for (let p = 0; p < MAX_PAGES; p++) {
  const body = { variables: { first: 50, after, input: {
    locationFilter: { neCoordinate: { lat: '33.60', lon: '127.00' }, swCoordinate: { lat: '33.20', lon: '126.10' } },
    propertyFilter: { salesTypes: [], tradeTypes: ['MONTH', 'YEAR', 'SHORT'] }, resolution: 9, surface: 'MAP' } },
    extensions: { persistedQuery: { version: 1, sha256Hash: HASH } } };
  const r = await fetch(GQL, { method: 'POST', headers: { 'content-type': 'application/json', accept: '*/*', 'accept-language': 'ko-KR',
    origin: 'https://realty.daangn.com', referer: 'https://realty.daangn.com/', 'x-realty-platform': 'realty-web' }, body: JSON.stringify(body) });
  if (!r.ok) { console.log('당근 HTTP', r.status); fail = '당근 HTTP ' + r.status; break; }
  const j = await r.json(); const f = j && j.data && j.data.articleFeed;
  if (!f) { console.log('당근 목록 없음', JSON.stringify(j.errors || '').slice(0, 300)); fail = '당근 목록 없음(차단·구조 변경?)'; break; }
  for (const e of f.edges || []) { const a = e && e.node && e.node.article; if (a && a.originalId) all.push(pick(a)); }
  if (!f.pageInfo || !f.pageInfo.hasNextPage || !f.pageInfo.endCursor) { complete = true; break; }
  after = f.pageInfo.endCursor; await new Promise((ok) => setTimeout(ok, 250));
}
const kinds = {}; all.forEach((a) => { const k = (a.salesTypeV3 || {}).type || a.salesType || '?'; kinds[k] = (kinds[k] || 0) + 1; });
console.log('당근 받은 글', all.length, '쪽', JSON.stringify(kinds));
// ERP 는 제주시 글만 쓴다(서버 규칙과 같게) — 보내는 양을 줄인다
const jeju = all.filter((a) => ((a.region || {}).name2 || '') === '제주시');
console.log('제주시', jeju.length);
if (!all.length) { console.log('실패: 받은 글 0건'); process.exit(1); }
if (!complete) console.log('주의: 끝까지 받지 못함(' + (fail || '쪽 상한 도달') + ') — 이번 회차는 거래완료 판정 안 함');
// 2026-11-29 대표 결정 — 종류가 상가·아파트·사무실·건물이어도 본문에 원룸·투룸·1.5룸·분리형·오피스텔이 있으면 받는다(서버가 '종류 확인' 표시).
//   본문은 목록에 없어서 글을 하나씩 연다 → 한 번 본 글은 .dgn-cache 에 기억(깃허브 캐시)하고 새 글만, 한 번에 400건까지, 1.2~2.4초 쉬며 연다.
{
  const fs = await import('node:fs');
  const CF = '.dgn-cache/body-checked.json'; let memo = {};
  try { memo = JSON.parse(fs.readFileSync(CF, 'utf8')) || {}; } catch (e) { memo = {}; }
  const OK = new Set(['OPEN_ONE_ROOM', 'SPLIT_ONE_ROOM', 'ONE_ROOM', 'TWO_ROOM', 'OFFICETEL', 'HOUSE', 'DETACHED_HOUSE', 'SINGLE_HOUSE']);
  const kt = (a) => String((a.salesTypeV3 || {}).type || a.salesType || '');
  const okKind = (t) => OK.has(t) || /OFFICETEL/.test(t) || (/HOUSE/.test(t) && !/APART/.test(t));
  const ar = (a) => { const v = a.area; const n = Number(v && typeof v === 'object' ? (v.value ?? v.exclusive ?? v.supply) : v); return isFinite(n) && n > 0 ? n : null; };
  const ROOM = /원룸|투룸|1\.5룸|분리형|오피스텔/;
  const cand = jeju.filter((a) => !okKind(kt(a)) && !/FACTORY|LAND/.test(kt(a)) && !(ar(a) > 66));
  const todo = cand.filter((a) => memo[a.originalId] === undefined).slice(0, Number(process.env.BODY_MAX || 400));
  let newHit = 0;
  for (const a of todo) {
    let c = '';
    try { const r = await fetch('https://realty.daangn.com/articles/' + a.originalId, { headers: { 'accept-language': 'ko-KR', 'user-agent': 'Mozilla/5.0' } });
      if (r.status === 200) { const h = await r.text(); const m2 = h.match(/property="og:description" content="([^"]*)"/); c = m2 ? m2[1] : ''; memo[a.originalId] = (c.replace(/원\s*[·.,/]?\s*투룸\s*전문/g, '').match(ROOM) || [''])[0];   /* 중개사 소개 문구 '원·투룸 전문'은 빼고 본다 */ if (memo[a.originalId]) newHit++; } } catch (e) { /* 다음 회차에 다시 */ }
    await new Promise((ok) => setTimeout(ok, 1200 + Math.random() * 1200));
  }
  let flagged = 0; for (const a of jeju) if (memo[a.originalId]) { a.roomByBody = memo[a.originalId]; flagged++; }
  const live = new Set(jeju.map((a) => String(a.originalId))); for (const k of Object.keys(memo)) if (!live.has(String(k))) delete memo[k];   // 내려간 글은 잊는다
  try { fs.mkdirSync('.dgn-cache', { recursive: true }); fs.writeFileSync(CF, JSON.stringify(memo)); } catch (e) { /* 무시 */ }
  console.log('본문 확인: 대상', cand.length, '/ 이번에 연 글', todo.length, '/ 새로 걸림', newHit, '/ 남은 글', cand.filter((a) => memo[a.originalId] === undefined).length, '/ 종류 확인으로 보냄', flagged);
}
const res = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action: 'dgnIngest', key: KEY, articles: jeju, complete }), redirect: 'follow' });
const txt = await res.text();
console.log('ERP', res.status, txt.slice(0, 400));
if (!/"ok":\s*true/.test(txt)) process.exit(1);
// 2026-11-27 대표 지시(실패 알림) — 끝까지 못 받았거나 서버가 오류(받은 글 10% 넘게 감소 등)를 알리면 실패로 끝내 깃허브가 메일로 알린다
let rr = {}; try { rr = JSON.parse(txt).result || {}; } catch (e) { /* 무시 */ }
if (!complete || fail || (rr && rr.err)) { console.log('실패 알림:', fail || (rr && rr.err) || '끝까지 받지 못함'); process.exit(1); }
