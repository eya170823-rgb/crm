// 2026-11-27 대표 승인 — 잘못 합쳐진 수집매물 줄 나누기. 당근 전체 목록(글마다 금액·층)을 받아 ERP(dgnSplit)로 보낸다.
// MODE: plan(목록만) / apply(나누기, MAX 줄까지) / restore(보관본으로 되돌리기, RESTORE_IDS)
// 거르기·주소 찾기·중복 합치기·시트 쓰기는 ERP 서버가 한다(같은 규칙). 여기서는 목록만 받는다.
const GAS = process.env.GAS_URL, KEY = process.env.DGN_INGEST_KEY;
const HASH = 'fe0d66638e6508da75bd156a54a2f11624fdce3c575b06ff86f4ebfd8c3a31e3';
const GQL = 'https://realty.kr.karrotmarket.com/graphql';
// 2026-11-27 대표 지시(당근 공실이 제대로 수집 안 됨) — 원인: 당근 목록은 최신순이 아니고 한 쪽에 20건만 온다.
//   12쪽(240건)만 받아서 제주 전체 4천여 건 중 대부분을 못 봤다 → 끝까지 다 받는다(최대 400쪽 = 8천 건)
const MAX_PAGES = 800;   // 2026-11-27 확인: 제주 전체 1만 건 넘음(500쪽에도 안 끝남) → 800쪽(1만6천 건)까지
if (!GAS || !KEY) { console.log('GAS_URL / DGN_INGEST_KEY 없음'); process.exit(1); }
// 2026-11-29 속도 점검(임시) — MODE=tlog: 당근은 안 받고, ERP 서버가 남긴 최근 요청 기록(시각·무엇·ms·글자 수)만 찍는다
if ((process.env.MODE || '') === 'tlog') {
  const res = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action: 'dgnSplit', key: KEY, mode: 'tlog' }), redirect: 'follow' });
  let j = {}; try { j = JSON.parse(await res.text()); } catch (e) { console.log('응답 해석 실패', res.status); process.exit(1); }
  const a = ((j.result || {}).tlog) || []; console.log('기록', a.length, '건');
  const gl_ = (j.result || {}).gl || {}; const kc_ = gl_.kc || []; delete gl_.kc;
  console.log('수집 목록 탭 건수', JSON.stringify(gl_));
  const kk_ = {}; kc_.forEach((x) => { kk_[x[0]] = (kk_[x[0]] || 0) + 1; }); console.log('종류 확인 줄', kc_.length, JSON.stringify(kk_));
  kc_.slice(-10).forEach((x, i) => console.log('종류 확인 표본', i + 1, x.join(' | ')));
  for (const x of a) console.log(String(x[0]), String(x[1]).padEnd(22), String(x[2]).padStart(6) + 'ms', String(x[3]).padStart(9) + 'B');
  process.exit(0);
}
const pick = (a) => ({ originalId: a.originalId, region: a.region, trades: a.trades, salesTypeV3: a.salesTypeV3, salesType: a.salesType,
  area: a.area, floor: a.floor, topFloor: a.topFloor, publicCoordinate: a.publicCoordinate, writerTypeV2: a.writerTypeV2,
  writer: { nickname: (a.writer || {}).nickname }, buildingName: a.buildingName, complex: a.complex ? { name: a.complex.name } : null, addressInfo: a.addressInfo });
let after = null; const all = []; let KEYS0 = '';
for (let p = 0; p < MAX_PAGES; p++) {
  const body = { variables: { first: 50, after, input: {
    locationFilter: { neCoordinate: { lat: '33.60', lon: '127.00' }, swCoordinate: { lat: '33.20', lon: '126.10' } },
    propertyFilter: { salesTypes: [], tradeTypes: ['MONTH', 'YEAR', 'SHORT'] }, resolution: 9, surface: 'MAP' } },
    extensions: { persistedQuery: { version: 1, sha256Hash: HASH } } };
  const r = await fetch(GQL, { method: 'POST', headers: { 'content-type': 'application/json', accept: '*/*', 'accept-language': 'ko-KR',
    origin: 'https://realty.daangn.com', referer: 'https://realty.daangn.com/', 'x-realty-platform': 'realty-web' }, body: JSON.stringify(body) });
  if (!r.ok) { console.log('당근 HTTP', r.status); break; }
  const j = await r.json(); const f = j && j.data && j.data.articleFeed;
  if (!f) { console.log('당근 목록 없음', JSON.stringify(j.errors || '').slice(0, 300)); break; }
  for (const e of f.edges || []) { const a = e && e.node && e.node.article; if (a && a.originalId) { const x = pick(a); x._t = String(a.title || a.name || ''); x._c = String(a.content || a.description || ''); if (!KEYS0) KEYS0 = Object.keys(a).join(','); all.push(x); } }
  if (!f.pageInfo || !f.pageInfo.hasNextPage || !f.pageInfo.endCursor) break;
  after = f.pageInfo.endCursor; await new Promise((ok) => setTimeout(ok, 250));
}
const kinds = {}; all.forEach((a) => { const k = (a.salesTypeV3 || {}).type || a.salesType || '?'; kinds[k] = (kinds[k] || 0) + 1; });
console.log('당근 받은 글', all.length, '쪽', JSON.stringify(kinds));
// ERP 는 제주시 글만 쓴다(서버 규칙과 같게) — 보내는 양을 줄인다
const jeju = all.filter((a) => ((a.region || {}).name2 || '') === '제주시');
console.log('제주시', jeju.length);
if (!all.length) process.exit(1);
// 2026-11-29 대표 지시 — 버린 글 표본(MODE=sample). 시트는 바꾸지 않는다. 로그가 공개라 번호·이름은 찍지 않는다(숫자는 #, 제목 40자까지)
if ((process.env.MODE || '') === 'sample') {
  const OK = new Set(['OPEN_ONE_ROOM', 'SPLIT_ONE_ROOM', 'ONE_ROOM', 'TWO_ROOM', 'OFFICETEL', 'HOUSE', 'DETACHED_HOUSE', 'SINGLE_HOUSE']);
  const kt = (a) => String((a.salesTypeV3 || {}).type || a.salesType || '');
  const okKind = (t) => OK.has(t) || /OFFICETEL/.test(t) || (/HOUSE/.test(t) && !/APART/.test(t));
  const WORD = /원룸|투룸|쓰리룸|1\.5룸|분리형|오피스텔|월세|연세/;
  const drop = jeju.filter((a) => !okKind(kt(a)));
  const dk = {}; drop.forEach((a) => { const k = kt(a) || '?'; dk[k] = (dk[k] || 0) + 1; });
  console.log('목록 칸 이름', KEYS0);
  console.log('제주시 버린 글', drop.length, JSON.stringify(dk));
  const mask = (t) => String(t || '').replace(/\d/g, '#').replace(/\s+/g, ' ').slice(0, 40);
  const listHit = drop.filter((a) => WORD.test(a._t + ' ' + a._c)); const lk = {}; listHit.forEach((a) => { const k = kt(a); lk[k] = (lk[k] || 0) + 1; });
  console.log('목록 제목·본문만으로 낱말 걸린 버린 글', listHit.length, JSON.stringify(lk));
  const sm = drop.map((a) => [Math.random(), a]).sort((x, y) => x[0] - y[0]).slice(0, Number(process.env.N || 30)).map((x) => x[1]);
  let hit = 0, hit2 = 0; const ROOM = /원룸|투룸|쓰리룸|1\.5룸|분리형|오피스텔/;
  for (let i = 0; i < sm.length; i++) {
    const a = sm[i]; let t = a._t, c = a._c, st = 'list';
    if (!t) { try { const r = await fetch('https://realty.daangn.com/articles/' + a.originalId, { headers: { 'accept-language': 'ko-KR', 'user-agent': 'Mozilla/5.0' } }); st = String(r.status);
      const h = await r.text(); const m1 = h.match(/property="og:title" content="([^"]*)"/); const m2 = h.match(/property="og:description" content="([^"]*)"/); t = m1 ? m1[1] : ''; c = m2 ? m2[1] : ''; } catch (e) { st = 'err'; }
      await new Promise((ok) => setTimeout(ok, 2000 + Math.random() * 2000)); }
    /* 2026-11-29 — 당근 제목은 '동 평수 종류 거래 금액'으로 자동으로 붙어 월세·연세가 늘 들어간다 → 방 낱말은 본문(설명)에서만 본다 */
    const w = (String(t) + ' ' + String(c)).match(WORD); if (w) hit++;
    const w2 = String(c).match(ROOM); if (w2) hit2++;
    const at = w2 ? Math.max(0, String(c).indexOf(w2[0]) - 15) : 0;
    console.log(String(i + 1).padStart(2), kt(a) || '?', ((a.trades || [])[0] || {}).type || '', 'floor', a.floor || '', st, w ? '제목·본문:' + w[0] : '-', w2 ? '본문 방낱말:' + w2[0] : '본문 방낱말 없음', '|', mask(String(t).split('|')[0]), w2 ? '| 본문…' + mask(String(c).slice(at, at + 40)) : '');
  }
  console.log('표본', sm.length, '중 제목·본문 낱말(월세·연세 포함) 걸림', hit, '/ 본문 방 낱말 걸림', hit2);
  process.exit(0);
}
// 2026-11-29 대표 결정 — MODE=scan: 버린 글 중 본문에 방 낱말(원룸·투룸·1.5룸·분리형·오피스텔)이 있는 글이 몇 건인지 센다(시트 변경 없음).
//   공장·토지는 빼고, 면적 66㎡ 넘는 글은 뺀다(방 매물이 아님). 글마다 1.2~2.4초 쉬며 천천히 연다. 로그가 공개라 숫자는 #, 40자까지
if ((process.env.MODE || '') === 'scan') {
  const OK = new Set(['OPEN_ONE_ROOM', 'SPLIT_ONE_ROOM', 'ONE_ROOM', 'TWO_ROOM', 'OFFICETEL', 'HOUSE', 'DETACHED_HOUSE', 'SINGLE_HOUSE']);
  const kt = (a) => String((a.salesTypeV3 || {}).type || a.salesType || '');
  const okKind = (t) => OK.has(t) || /OFFICETEL/.test(t) || (/HOUSE/.test(t) && !/APART/.test(t));
  const ROOM = /원룸|투룸|1\.5룸|분리형|오피스텔/;
  const ar = (a) => { const v = a.area; const n = Number(v && typeof v === 'object' ? (v.value ?? v.exclusive ?? v.supply) : v); return isFinite(n) && n > 0 ? n : null; };
  const drop = jeju.filter((a) => !okKind(kt(a)));
  console.log('면적 값 예', JSON.stringify(drop.slice(0, 3).map((a) => a.area)));
  const cand = drop.filter((a) => !/FACTORY|LAND/.test(kt(a)) && !(ar(a) > 66));
  const ck = {}; cand.forEach((a) => { const k = kt(a); ck[k] = (ck[k] || 0) + 1; });
  console.log('버린 글', drop.length, '→ 열어 볼 글(공장·토지·66㎡ 초과 제외)', cand.length, JSON.stringify(ck));
  const N = Math.min(cand.length, Number(process.env.MAX || 1500)); const hk = {}, samples = []; let hit = 0, bad = 0;
  const mask = (t) => String(t || '').replace(/\d/g, '#').replace(/\s+/g, ' ').slice(0, 40);
  for (let i = 0; i < N; i++) {
    const a = cand[i]; let c = '';
    try { const r = await fetch('https://realty.daangn.com/articles/' + a.originalId, { headers: { 'accept-language': 'ko-KR', 'user-agent': 'Mozilla/5.0' } });
      if (r.status !== 200) bad++; const h = await r.text(); const m2 = h.match(/property="og:description" content="([^"]*)"/); c = m2 ? m2[1] : ''; } catch (e) { bad++; }
    const w = c.match(ROOM);
    if (w) { hit++; const k = kt(a); hk[k] = (hk[k] || 0) + 1; if (samples.length < 10) { const at = Math.max(0, c.indexOf(w[0]) - 15); samples.push([k, ((a.region || {}).name3 || ''), 'floor ' + (a.floor || ''), w[0], mask(c.slice(at, at + 40))].join(' | ')); } }
    if ((i + 1) % 100 === 0) console.log('진행', i + 1, '/', N, '걸림', hit);
    await new Promise((ok) => setTimeout(ok, 1200 + Math.random() * 1200));
  }
  console.log('열어 본 글', N, '/ 실패', bad, '/ 본문 방 낱말 걸림', hit, JSON.stringify(hk));
  samples.forEach((x, i) => console.log('표본', i + 1, x));
  process.exit(0);
}
jeju.forEach((a) => { delete a._t; delete a._c; });
const MODE = process.env.MODE || 'plan', MAX = Number(process.env.MAX || 100), RIDS = String(process.env.RESTORE_IDS || '').split(/[\s,]+/).filter(Boolean);
// 2026-11-27 — MODE 는 쉼표로 여러 개(예: markUncertain,rematchPlan). apply 는 LOOP=1 이면 100줄씩 끝날 때까지(매번 글번호 수 확인, 다르면 멈춤)
const LOOP = process.env.LOOP === '1';
for (const MD of MODE.split(',').map((x) => x.trim()).filter(Boolean)) {
  for (let n = 0; n < (LOOP && MD === 'apply' ? 20 : 1); n++) {
    const res = await fetch(GAS, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action: 'dgnSplit', key: KEY, mode: MD, max: MAX, restoreIds: RIDS, articles: jeju }), redirect: 'follow' });
    const txt = await res.text();
    console.log('ERP', MD, n + 1, res.status, txt.replace(/"sample":\[[^\]]*\]/, '"sample":"(시트 탭에서 확인)"').slice(0, 3000));
    if (!/"ok":\s*true/.test(txt)) process.exit(1);
    let r = {}; try { r = JSON.parse(txt).result || {}; } catch (e) { process.exit(1); }
    if (r.stopped) { console.log('멈춤:', r.stopped); process.exit(1); }
    if (MD === 'apply' && r.idsCheck !== undefined && r.idsCheck !== r.idsBefore) { console.log('글번호 수가 다름 — 멈춤', r.idsBefore, r.idsCheck); process.exit(1); }
    if (!r.done) break;
  }
}
