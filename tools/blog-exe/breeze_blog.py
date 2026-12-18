# -*- coding: utf-8 -*-
"""
브리즈 블로그 발행 (exe)  — 2026-11-24 대표 지시
  ERP 의 '블로그 발행' 화면을 없애고 이 PC 프로그램으로 옮김.
  ① ERP 계정+6자리 비밀번호로 로그인(원고·매물 사진을 ERP 서버에서 받는다)
  ② 원고를 고르고 [네이버 임시저장] → 크롬 창이 열린다. 처음 한 번은 그 창에서 사람이 네이버에 로그인한다(로그인 상태 유지 체크)
  ③ 프로그램이 제목 · 썸네일 · 본문 · 매물정보표 · 매물 사진(최대 10장)을 넣고 '임시저장'까지 누른다
  ④ 발행은 사람이 네이버에서 확인한 뒤 직접 누른다 → 다 올렸으면 [발행 완료 표시]
  비밀번호·토큰은 코드에 없다. ERP 로그인으로 받은 토큰만 이 PC(%APPDATA%\\BreezeBlog)에 둔다. 네이버 비밀번호는 저장하지 않는다.
"""
import os, sys, json, base64, time, threading, queue, traceback, re, io, tempfile, urllib.parse, subprocess
from html.parser import HTMLParser
import tkinter as tk
from tkinter import ttk, messagebox
import requests
import html as _html

APP = '브리즈 블로그 발행'
APP_DIR = os.path.join(os.environ.get('APPDATA', os.path.expanduser('~')), 'BreezeBlog')
os.makedirs(APP_DIR, exist_ok=True)
CONF_PATH = os.path.join(APP_DIR, 'config.json')
EXE_DIR = os.path.dirname(sys.executable if getattr(sys, 'frozen', False) else os.path.abspath(__file__))
TMP = os.path.join(APP_DIR, 'tmp')
OFFICE = {'name': '브리즈부동산중개', 'reg': '50110-2026-00057', 'addr': '제주시 삼무로1길 13, 1층', 'ceo': '박정희', 'phone': '010-2601-0110'}


CODE_VERSION = 'thumb-verify-20261218k'   # 사진 매칭 점검(커밋 dd3f5e7) + 자동 요청 보류


def crash_log(msg):
    try:
        with open(os.path.join(EXE_DIR, '오류기록.txt'), 'a', encoding='utf-8') as f:
            f.write(time.strftime('[%Y-%m-%d %H:%M:%S] ') + msg + '\n')
    except Exception:
        pass


def load_conf():
    c = {}
    for p in (os.path.join(EXE_DIR, 'breeze_blog_config.json'), CONF_PATH):   # 프로그램 옆 파일(서버 주소) → 이 PC 저장값(토큰)
        try:
            with open(p, encoding='utf-8') as f:
                c.update(json.load(f))
        except Exception:
            pass
    return c


def save_conf(c):
    with open(CONF_PATH, 'w', encoding='utf-8') as f:
        json.dump(c, f, ensure_ascii=False)


CONF = load_conf()


# ───────────────────────── ERP 서버 ─────────────────────────
def post(body, timeout=170):   # 2026-12-17 사진 여러 장을 받는 서버 응답이 60초를 넘어 끊기던 문제
    r = requests.post(CONF['gas_url'], data=json.dumps(body), headers={'Content-Type': 'text/plain'}, timeout=timeout)
    return r.json()


def api(action, **kw):
    j = post(dict(kw, action=action, token=CONF.get('token', '')))
    if not j.get('ok'):
        raise RuntimeError(j.get('error') or '서버 오류')
    res = j.get('result') or {}
    if isinstance(res, dict) and res.get('error'):
        raise RuntimeError(res['error'])
    return res


def listings():
    r = requests.get(CONF['gas_url'], params={'action': 'getAll', 'type': 'listings', 'compact': '1', 'token': CONF.get('token', '')}, timeout=180)
    j = r.json()
    if not j.get('ok'):
        raise RuntimeError(j.get('error') or '매물 조회 실패')
    if isinstance(j.get('cols'), list):
        cols = j['cols']
        return [{cols[i]: (row[i] if i < len(row) else '') for i in range(len(cols))} for row in j['rows']]
    return j.get('data') or []


class BodyPick(HTMLParser):
    """원고 html 에서 <title>, id=blog-body 안쪽 html 을 꺼낸다"""
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.title, self.out, self.depth, self.in_t, self.h1 = '', [], 0, False, ''
        self._h1 = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if self.depth:
            self.out.append(self.get_starttag_text())
            if tag not in ('br', 'img', 'hr', 'meta', 'input', 'source', 'wbr'):
                self.depth += 1
        elif a.get('id') == 'blog-body':
            self.depth = 1
        if tag == 'title':
            self.in_t = True
        if tag == 'h1':
            self._h1 = True

    def handle_startendtag(self, tag, attrs):
        if self.depth:
            self.out.append(self.get_starttag_text())

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_t = False
        if tag == 'h1':
            self._h1 = False
        if self.depth:
            if tag in ('br', 'img', 'hr', 'meta', 'input', 'source', 'wbr'):
                return
            self.depth -= 1
            if self.depth:
                self.out.append('</%s>' % tag)

    def handle_data(self, d):
        if self.in_t:
            self.title += d
        if self._h1 and not self.h1:
            self.h1 = d.strip()
        if self.depth:
            self.out.append(d)

    def handle_entityref(self, n):
        if self.depth:
            self.out.append('&%s;' % n)

    def handle_charref(self, n):
        if self.depth:
            self.out.append('&#%s;' % n)


def strip_blanks(body):
    """2026-12-17 대표 지시 — [입력] 빈칸은 남기지 않고 표 줄·목록 줄·짧은 문단째 지운다. 문장 중간이라 지우면 어색한 경우는 그대로 두고 호출쪽에서 막는다"""
    if '[입력]' not in body:
        return body, 0
    n = 0
    for tag, lim in (('tr', 9999), ('li', 80), ('p', 60)):
        def f(m):
            nonlocal n
            blk = m.group(0)
            if '[입력]' not in blk:
                return blk
            txt = re.sub(r'<[^>]+>', '', blk)
            if tag == 'tr' or len(txt.strip()) <= lim:
                n += 1
                return ''
            return blk
        body = re.sub(r'(?is)<%s\b[^>]*>(?:(?!<%s\b).)*?</%s>' % (tag, tag, tag), f, body)
    return body, n


def gate_check(html, d, body):
    """2026-12-17 무인 임시저장 관문 — 문제가 있으면 이유(문장)를 돌려주고, 이 글은 네이버에 보내지 않는다(ERP 에 '임시저장실패 · 검토 필요')"""
    vis = re.sub(r'<[^>]+>', ' ', re.sub(r'(?is)<div[^>]*data-photo=.*?</div>', '', body))
    if '[입력]' in vis:
        return '본문에 [입력] 칸이 남아 있음'
    m = re.search(r'id="naver-meta"[^>]*>(.*?)</script>', html, re.S)
    try:
        meta = json.loads(m.group(1)) if m else {}
    except Exception:
        meta = {}
    lid = str(d.get('listingId') or '').strip()
    if lid and meta.get('listing') and str(meta['listing']).strip() != lid:
        return f"매물번호 불일치(원고 {meta['listing']} / ERP {lid})"
    if not d.get('thumbId'):
        return '썸네일 없음'
    return ''


_SLOT_RE = re.compile(r'<div[^>]*data-photo="([^"]*)"[^>]*>.*?</div>', re.S | re.I)


def _pbase(x):
    return re.sub(r'\.[^.]+$', '', os.path.basename(str(x))).lower()


def photo_hit(photos, slot):
    """사진 자리 이름과 맞는 파일을 찾는다. 맞는 것이 없으면 None — 첫 번째 사진으로 대신하지 않는다"""
    want = _pbase(slot)
    if not want:
        return None
    return next((x for x in photos if _pbase(x) == want or want.endswith(_pbase(x)) or _pbase(x).endswith(want)), None)


def photo_match_check(body, photos, thumb=None, want_thumb=False):
    """2026-12-17 사진 매칭 점검 — 문제가 있으면 구체적 사유(문장)를 돌려주고, 이 글은 네이버에 보내지 않는다.
    ① 경로 오류(파일 없음·0바이트) ② 사진 누락(자리 수보다 사진이 모자람) ③ 파일명 불일치(자리 이름과 맞는 파일 없음)"""
    photos = list(photos or [])
    for x in photos + ([thumb] if want_thumb and thumb else []):
        try:
            if not os.path.isfile(x) or os.path.getsize(x) <= 0:
                return f'경로 오류 · 사진 파일이 없거나 비어 있음({os.path.basename(str(x))})'
        except Exception:
            return f'경로 오류 · 사진 파일을 열 수 없음({os.path.basename(str(x))})'
    slots = [m for m in _SLOT_RE.findall(body or '') if not m.startswith('CHAR:')]
    pool = list(photos)
    need, miss = 0, []
    for sl in slots:
        if '썸네일' in sl:
            if want_thumb and not thumb:
                return '사진 누락 · 썸네일 자리가 있는데 썸네일 파일이 없음'
            continue
        need += 1
        hit = photo_hit(pool, sl)
        if hit is None:
            miss.append(sl)
        else:
            pool.remove(hit)
    if need and not photos:
        return f'사진 누락 · 사진 자리 {need}곳인데 받은 사진 0장'
    if miss:
        names = ', '.join(miss[:3]) + (f' 외 {len(miss) - 3}곳' if len(miss) > 3 else '')
        return f'파일명 불일치 · 사진 자리 {need}곳 중 {len(miss)}곳에 맞는 파일 없음({names}), 받은 사진 {len(photos)}장'
    return ''


def parse_draft(html):
    p = BodyPick()
    p.feed(html)
    body = ''.join(p.out) if p.out else re.sub(r'(?is)^.*<body[^>]*>|</body>.*$', '', html)
    body = re.sub(r'(?is)<script.*?</script>', '', body)
    return (p.title or p.h1).strip(), body


# ───────────────────────── 매물정보표(중개대상물 명시사항) ─────────────────────────
def won(v):
    s = str(v or '').strip().replace(',', '')
    if not s:
        return ''
    try:
        x = float(s)
    except ValueError:
        return str(v)
    if x >= 10000:
        e, m = int(x // 10000), int(round(x % 10000))
        return f'{e}억 {m:,}만원' if m else f'{e}억원'
    return f'{int(x):,}만원' if x == int(x) else f'{x:,}만원'


def info_rows(d):
    n = lambda k: str(d.get(k) or '').strip()
    t = n('type')
    if t == '매매':
        price = '매매가 ' + won(n('price'))
    elif t == '전세':
        price = '전세금 ' + won(n('price'))
    else:
        price = ' / '.join(x for x in [n('price') and '보증금 ' + won(n('price')), n('rentAmt') and (t or '월세') + ' ' + won(n('rentAmt'))] if x)
    words = [w for w in re.sub(r'^제주특별자치도\s*', '', n('addr')).split() if not re.search(r'\d', w)]
    fl, tf = n('floor').rstrip('층'), n('totalFloor').rstrip('층')
    av = n('availDate')
    avail = '즉시입주' if '즉시' in av else ('협의' if '협의' in av else av[:10])
    apr = re.sub(r'\D', '', n('aprDate'))
    return [
        ('소재지', ' '.join(words[:3])), ('거래형태', t),
        ('전용면적', n('area') and n('area') + '㎡'), ('해당 층 / 총 층수', (fl or tf) and f"{fl or '-'} / {tf or '-'}층"),
        ('가격', price), ('입주가능일', avail),
        ('방향(주된출입구기준)', n('direction') and n('direction').rstrip('향') + '향'), ('방 수 / 욕실 수', (n('rooms') or n('baths')) and f"{n('rooms') or '-'} / {n('baths') or '-'}"),
        ('중개대상물의 종류', n('kind')), ('사용승인일', f'{apr[:4]}.{apr[4:6]}.{apr[6:8]}' if len(apr) >= 8 else n('aprDate')),
        ('주차가능여부', n('parking') or ('가능' if n('parkTotal') not in ('', '0') else '')), ('총주차대수', n('parkTotal') and n('parkTotal') + '대'),
        ('건축물 용도', n('bldgUse')), ('관리비', (won(n('feeAmt')) + (f" ({n('feeType')})" if n('feeType') else '')) if n('feeAmt') else (n('feeType') or '사용량에 따라 다름')),
    ]


def office_rows(staff=''):
    return [('명칭', OFFICE['name']), ('등록번호', OFFICE['reg']), ('소재지', OFFICE['addr']), ('개업공인중개사', OFFICE['ceo']), ('연락처', OFFICE['phone'])]   # 2026-11-26 대표 지시 — 소속공인중개사 칸은 뺀다


def draw_info_card(d, path):
    from PIL import Image, ImageDraw, ImageFont
    fdir = os.path.join(os.environ.get('WINDIR', 'C:\\Windows'), 'Fonts')
    def font(sz, bold=False):
        for f in (('malgunbd.ttf' if bold else 'malgun.ttf'), 'malgun.ttf', 'gulim.ttc'):
            try:
                return ImageFont.truetype(os.path.join(fdir, f), sz)
            except Exception:
                continue
        return ImageFont.load_default()
    rows, office = info_rows(d), office_rows()
    W, pad, H = 1080, 44, 96
    h = 80 + (56 + 28 + len(rows) * H) + (56 + 56 + len(office) * H) + 96
    im = Image.new('RGB', (W, h), 'white')
    g = ImageDraw.Draw(im)
    navy = '#1e3a5f'
    y = 80
    tw = W - pad * 2
    thw = int(tw * 0.4)
    def table(cap, rs, first):
        nonlocal y
        if not first:
            y += 56
        f = font(38, True)
        tw0 = g.textlength(f'· {cap} ·', font=f)
        g.text(((W - tw0) / 2, y), f'· {cap} ·', fill=navy, font=f)
        y += 56 + 28
        top = y
        for i, (k, v) in enumerate(rs):
            g.rectangle([pad, y, pad + thw, y + H], fill=navy)
            g.text((pad + 18, y + H / 2), k, fill='white', font=font(24, True), anchor='lm')
            g.rectangle([pad + thw, y, pad + tw, y + H], fill='#f4f6fb' if i % 2 else 'white')
            hl = k == '가격' and v
            g.text((pad + thw + 18, y + H / 2), v or '확인필요', fill=('#c0392b' if hl else ('#222' if v else '#4a7a5a')), font=font(24, bool(hl)), anchor='lm')
            g.line([pad + thw, y + H - 1, pad + tw, y + H - 1], fill='#eceef3', width=2)
            y += H
        g.rectangle([pad, top, pad + tw, y], outline='#dfe2ea', width=2)
    table('중개대상물 명시사항', rows, True)
    table('중개사무소 및 개업공인중개사 명시사항', office, False)
    im.save(path)
    return path


# ───────────────────────── 네이버(크롬) ─────────────────────────
EDITOR_IFRAME = 'mainFrame'
TITLE_SELS = ['div.se-title-text', '.se-documentTitle .se-text-paragraph', 'textarea.se-title-textarea']
BODY_SELS = ['.se-content .se-section-text .se-text-paragraph', '.se-main-container .se-text-paragraph', '.se-main-container .se-component-content', ".se-main-container [contenteditable='true']"]
IMG_BTN = ["button[data-name='image']", '.se-image-toolbar-button', "button[data-log='dot.img']"]
SAVE_SELS = ["button[data-click-area='tpb.save']", "button[class*='save_btn']", "button[data-action='temp']", 'button.se_publishBtn.__se_temp', '.publish-layer-spot-button-temp']
POPUP_SELS = ['button.se-popup-button-cancel', '.se-popup-button-cancel', 'button.se-help-panel-close-button']


# 2026-11-26 대표 지시 — 브리즈 가족 캐릭터를 글 중간중간에(글마다 다른 컷). 그림은 프로그램 안 chars 폴더
CHAR_DIR = os.path.join(getattr(sys, '_MEIPASS', EXE_DIR), 'chars')
CHAR_POOL = {'hello': ['hello_mom', 'hello_mom_daughter'], 'cond': ['cond_mong', 'cond_daughter'], 'trust': ['trust_kkam', 'trust_dad'],
             'close': ['close_bri', 'close_dad_bri'], 'end': ['end_family']}


def char_path(slot):
    import random
    names = CHAR_POOL.get(slot) or []
    random.shuffle(names)
    for n in names:
        p = os.path.join(CHAR_DIR, n + '.jpg')
        if os.path.exists(p):
            return p
    return ''


def add_chars(body):
    """2026-12-17 대표 지시 — 캐릭터 사진은 모두 뺀다(넣지 않고, 원고에 캐릭터 자리가 있어도 지운다)"""
    return re.sub(r'<div[^>]*data-photo="CHAR:[^"]*"[^>]*>\s*</div>', '', body, flags=re.I)
    if 'CHAR:' in body:
        return body
    mk = lambda k: f'<div data-photo="CHAR:{k}"></div>'
    paras = [m for m in re.finditer(r'<p[^>]*>.*?</p>', body, re.S | re.I)]
    text = lambda m: re.sub(r'<[^>]+>', '', m.group(0))
    ins = []   # (위치, 표시)
    if paras:
        ins.append((paras[0].end(), mk('hello')))
        money = next((m for m in paras[1:] if re.search(r'보증금|연세|월세|전세|매매가|만원', text(m))), None)
        if money:
            ins.append((money.start(), mk('cond')))
        if len(paras) >= 6:
            ins.append((paras[len(paras) // 2].end(), mk('trust')))
        close = next((m for m in reversed(paras) if re.search(r'전화|연락|문의|보러', text(m)) and not text(m).strip().startswith('#')), None)
        if close and close.start() > paras[0].end():
            ins.append((close.start(), mk('close')))
    sig = re.search(r'<div[^>]*border-top[^>]*>.*?브리즈부동산중개.*?</div>', body, re.S | re.I)
    if sig:
        ins.append((sig.end(), mk('end')))
    seen = set()
    for pos, tag in sorted(ins, key=lambda x: -x[0]):
        if pos in seen:
            continue
        seen.add(pos)
        body = body[:pos] + tag + body[pos:]
    return body


class Naver:
    """크롬 한 창을 프로그램이 끝날 때까지 쓴다(작업은 이 스레드에서만)"""
    def __init__(self, log):
        self.log = log
        self.q = queue.Queue()
        self.ctx = None
        threading.Thread(target=self._run, daemon=True).start()

    def submit(self, fn, *a):
        self.q.put((fn, a))

    def _run(self):
        while True:
            fn, a = self.q.get()
            try:
                fn(*a)
            except Exception as e:
                crash_log(traceback.format_exc())
                self.log(f'❌ 오류: {e}')

    def _ensure(self):
        if self.ctx:
            try:
                _ = self.ctx.pages
                return
            except Exception:
                self.ctx = None
        from playwright.sync_api import sync_playwright
        # 2026-12-15 크롬 창이 열리자마자 닫히던 오류(TargetClosedError) 대응 — 이 프로그램 전용 프로필을 쥐고 있는 옛 크롬을 먼저 정리하고,
        #   창이 닫히면 ctx 를 비워 다음 시도에서 새로 연다
        self._kill_stale()
        self.pw = sync_playwright().start()
        self.ctx = self.pw.chromium.launch_persistent_context(
            os.path.join(APP_DIR, 'chrome'), channel='chrome', headless=False, no_viewport=True,
            args=['--start-maximized', '--disable-blink-features=AutomationControlled'], ignore_default_args=['--enable-automation'])
        try:
            self.ctx.on('close', lambda *_: setattr(self, 'ctx', None))
        except Exception:
            pass
        self.ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin='https://blog.naver.com')

    def _kill_stale(self):
        """이 프로그램 전용 프로필(BreezeBlog\\chrome)을 쓰는 크롬만 종료한다(대표가 쓰는 다른 크롬 창은 건드리지 않는다)"""
        if os.name != 'nt':
            return
        try:
            cmd = ("Get-CimInstance Win32_Process -Filter \"Name='chrome.exe'\" | "
                   "Where-Object { $_.CommandLine -like '*BreezeBlog\\chrome*' } | "
                   "ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }")
            subprocess.run(['powershell', '-NoProfile', '-Command', cmd], timeout=20, creationflags=0x08000000,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            time.sleep(1.5)
        except Exception:
            pass

    def _reset(self):
        """닫힌 크롬·playwright 를 버리고 다음 시도에서 새로 열게 한다"""
        self.ctx = None
        try:
            self.pw.stop()
        except Exception:
            pass
        self._kill_stale()

    def _page(self):
        return self.ctx.pages[0] if self.ctx.pages else self.ctx.new_page()

    def _login(self, page, url):
        page.goto(url)
        page.wait_for_load_state('domcontentloaded')
        if 'nid.naver.com' not in page.url and page.query_selector('iframe#' + EDITOR_IFRAME):
            return True
        if 'nid.naver.com' not in page.url:
            page.goto('https://nid.naver.com/nidlogin.login?url=' + urllib.parse.quote(url, safe=''))
        # 2026-11-26 대표 지시 — 아이디(eya81)는 채워 두고 비밀번호 칸에 커서를 둔다. 비밀번호는 프로그램에 저장하지 않는다(사람이 입력 · 크롬 비밀번호 저장 사용 가능)
        nid = getattr(self, 'naver_id', '')
        if nid:
            try:
                page.wait_for_selector('#id', timeout=8000)
                if not page.input_value('#id'):
                    page.fill('#id', nid)
                page.focus('#pw')
            except Exception:
                pass
        wait_s = 600
        if getattr(self, 'unattended', False):   # 2026-12-17 무인 자동 요청: 로그인 창을 앞으로 띄우고 30분 기다린다(로그인되면 이어서 자동 저장). 끝내 안 되면 실패로 남긴다
            wait_s = 1800
            try:
                page.bring_to_front()
            except Exception:
                pass
        self.log(f'🔑 열린 크롬 창에서 네이버에 로그인해 주세요 ("로그인 상태 유지" 체크하면 다음부터 생략) — {wait_s // 60}분 기다립니다')
        t0 = time.time()
        # 2026-11-26 로그인을 해도 글이 안 써지던 문제 — time.sleep 으로 기다리면 크롬의 주소 변화가 프로그램에 전달되지 않아 '아직 로그인 화면'으로 알았다.
        #   크롬에 직접 주소를 물어보고(열린 탭 전부), 로그인된 탭을 찾으면 그 탭에서 글쓰기 화면을 연다
        while time.time() - t0 < wait_s:
            page.wait_for_timeout(1500)
            for pg in list(self.ctx.pages):
                try:
                    href = pg.evaluate('location.href')
                except Exception:
                    continue
                if 'nid.naver.com' in href or not href.startswith('http'):
                    continue
                if 'naver.com' in href:
                    if pg is not page:
                        try:
                            pg.close()
                        except Exception:
                            pass
                    page.goto(url)
                    page.wait_for_load_state('domcontentloaded')
                    if 'nid.naver.com' in page.evaluate('location.href'):
                        break
                    self.log('✔ 네이버 로그인 확인')
                    return True
        raise RuntimeError(f'네이버 로그인 대기 시간 초과({wait_s // 60}분) — 로그인 후 다시 요청해 주세요')

    def _click_any(self, frame, sels, timeout=2000):
        for s in sels:
            try:
                el = frame.locator(s).first
                if el.count() and el.is_visible():
                    el.click(timeout=timeout)
                    return True
            except Exception:
                continue
        return False

    def _upload(self, page, frame, paths):
        for attempt in range(3):   # 2026-12-18 썸네일·사진이 조용히 빠지지 않도록 실패하면 두 번 더 시도
            for s in IMG_BTN:
                try:
                    btn = frame.locator(s).first
                    if not (btn.count() and btn.is_visible()):
                        continue
                    with page.expect_file_chooser(timeout=8000) as fc:
                        btn.click(timeout=3000)
                    fc.value.set_files(paths)
                    time.sleep(2 + 1.5 * len(paths))
                    return True
                except Exception:
                    continue
            if attempt < 2:
                time.sleep(3)
        self.log('⚠ 사진 버튼을 못 찾았습니다 — ' + ', '.join(os.path.basename(str(x)) for x in paths[:2]))
        try:
            self._upfail.append(os.path.basename(str(paths[0])))
        except Exception:
            pass
        return False

    def write(self, job, done):
        # 2026-12-15 어떤 이유로든 끝까지 못 가면 ERP 에 '임시저장실패'(+이유)를 남기도록 done(False, 이유)을 부른다
        try:
            return self._write_retry(job, done)
        except Exception as e:
            if not getattr(self, '_saved', False):   # 이미 임시저장이 끝났으면 실패로 덮어쓰지 않는다
                try:
                    done(False, str(e).splitlines()[0][:80] if str(e) else type(e).__name__)
                except Exception:
                    pass
            raise

    def _draft_count(self, page, frame):
        """네이버 에디터 위쪽 '저장 N' 개수를 읽는다(못 읽으면 None). 임시저장 뒤 N 이 늘었는지로 저장 성공을 확인한다"""
        js = "() => { for (const e of document.querySelectorAll('button,a,span')) { const t = (e.innerText || '').trim(); const m = t.match(/^저장\\s*(\\d+)$/); if (m) return +m[1]; } return null; }"
        for sc in (frame, page):
            try:
                v = sc.evaluate(js)
                if v is not None:
                    return v
            except Exception:
                pass
        return None

    def _write_retry(self, job, done):
        """job: url, title, body(html), thumb, card, photos(list 경로)
        2026-12-15 크롬이 열리자마자 닫히면(2분 안) 정리하고 최대 3번까지 새로 열어 다시 한다. 임시저장이 끝난 뒤에는 다시 하지 않는다(중복 방지)."""
        self._saved = False
        for attempt in (1, 2, 3):
            t0 = time.time()
            try:
                return self._write_once(job, done)
            except Exception as e:
                closed = type(e).__name__ == 'TargetClosedError' or 'has been closed' in str(e)
                if not closed or self._saved or attempt == 3 or time.time() - t0 > 120:
                    if closed and not self._saved:
                        raise RuntimeError('크롬 창이 계속 닫힙니다 — 크롬을 모두 끄고 프로그램을 다시 켜 주세요(오류기록.txt 확인)')
                    raise
                self.log(f'⚠ 크롬 창이 닫혀서 다시 엽니다({attempt}/2)')
                crash_log(f'크롬 창 닫힘 — 정리 후 재시도 {attempt}: {e}'.splitlines()[0])
                self._reset()
                time.sleep(2)

    def _write_once(self, job, done):
        self._ensure()
        page = self._page()
        page.bring_to_front()
        self._login(page, job['url'])
        # 2026-11-26 글쓰기 칸이 안쪽 창(mainFrame)에 있든 바깥 화면에 바로 있든 찾는다(최대 90초)
        frame = None
        for _ in range(90):
            f = page.frame(name=EDITOR_IFRAME)
            for cand in ([f] if f else []) + [page.main_frame]:
                try:
                    if cand.locator('.se-documentTitle, .se-title-text, textarea.se-title-textarea').count():
                        frame = cand
                        break
                except Exception:
                    pass
            if frame:
                break
            page.wait_for_timeout(1000)
        if not frame:
            raise RuntimeError('네이버 글쓰기 화면을 못 찾았습니다 — 크롬 창에 글쓰기 화면이 떠 있는지 확인해 주세요')
        self.log('✔ 글쓰기 화면 확인')
        page.wait_for_timeout(3000)
        for _ in range(3):   # '작성 중인 글 이어쓰기' · 도움말 창 닫기
            if not self._click_any(frame, POPUP_SELS):
                break
            time.sleep(0.8)
        page.keyboard.press('Escape')
        # 제목
        ok = False
        for s in TITLE_SELS:
            try:
                t = frame.locator(s).first
                t.click(timeout=3000)
                page.keyboard.press('Control+A')
                page.keyboard.press('Backspace')
                page.keyboard.type(job['title'], delay=25)
                ok = True
                break
            except Exception:
                continue
        if not ok:
            raise RuntimeError('제목 칸을 못 찾았습니다(네이버 화면이 바뀐 듯)')
        self.log('✔ 제목')
        # 본문 칸으로
        moved = False
        for s in BODY_SELS:
            try:
                frame.locator(s).first.click(timeout=3000)
                moved = True
                break
            except Exception:
                continue
        if not moved:
            page.keyboard.press('Enter')
        time.sleep(0.8)
        def paste(html):
            if not re.sub(r'<[^>]+>|\s|&nbsp;', '', html) and '<img' not in html:
                return
            plain = re.sub(r'<[^>]+>', '', html)
            page.evaluate("""async ([h, p]) => { await navigator.clipboard.write([new ClipboardItem({'text/html': new Blob([h], {type: 'text/html'}), 'text/plain': new Blob([p], {type: 'text/plain'})})]); }""", [html, plain])
            page.keyboard.press('Control+V')
            time.sleep(1.5)
        # 2026-11-26 대표 지시 — 사진은 원고의 [사진 자리](data-photo)마다 제자리에 넣는다.
        #   자리 이름과 같은 사진이 있으면 그것, 없으면 남은 사진을 순서대로. 썸네일 자리에는 썸네일. 자리가 모자라 남은 사진은 맨 끝에
        slot_re = re.compile(r'<div[^>]*data-photo="([^"]*)"[^>]*>.*?</div>', re.S | re.I)
        parts = slot_re.split(job['body'])
        photos = list(job.get('photos') or [])
        base = lambda x: re.sub(r'\.[^.]+$', '', os.path.basename(str(x))).lower()
        used_thumb = False
        self._upfail = []
        bad_slots = []
        if len(parts) > 1:
            n_in = 0
            for i in range(0, len(parts), 2):
                paste(parts[i])
                if i + 1 >= len(parts):
                    break
                slot = parts[i + 1]
                pick = None
                if slot.startswith('CHAR:'):
                    continue   # 캐릭터 사진은 넣지 않는다(2026-12-17 대표 지시)
                    pick = char_path(slot[5:])
                    if pick and self._upload(page, frame, [pick]):
                        page.keyboard.press('Enter')
                    continue
                if '썸네일' in slot and job.get('thumb') and not used_thumb:
                    pick, used_thumb = job['thumb'], True
                else:
                    hit = photo_hit(photos, slot)   # 2026-12-17 맞는 파일이 없으면 첫 번째 사진으로 대신하지 않는다
                    if hit is None:
                        bad_slots.append(slot)
                    else:
                        photos.remove(hit)
                        pick = hit
                        n_in += 1
                if pick and self._upload(page, frame, [pick]):
                    page.keyboard.press('Enter')
                elif pick and pick == job.get('thumb'):
                    used_thumb = False
            self.log(f'✔ 본문 · 사진 {n_in}장 제자리' + (' · 썸네일' if used_thumb else ' · ⚠ 썸네일 없음'))
        else:
            if job.get('thumb'):
                if self._upload(page, frame, [job['thumb']]):
                    page.keyboard.press('Enter')
                    used_thumb = True
                    self.log('✔ 썸네일(대표 사진)')
            # 2026-12-15 사진 자리가 없는 원고는 사진이 맨 끝에 몰리지 않게, 문단 사이에 고르게 끼워 넣는다
            chunks = [c for c in re.split(r'(?<=</p>)|(?<=</table>)|(?<=</h2>)|(?<=</h3>)', job['body']) if c.strip()]
            extra = list(photos)
            gap = max(1, len(chunks) // (len(extra) + 1)) if extra else 0
            n_mid = 0
            for ci, ch in enumerate(chunks):
                paste(ch)
                if extra and gap and (ci + 1) % gap == 0 and ci + 1 < len(chunks):
                    if self._upload(page, frame, [extra[0]]):
                        page.keyboard.press('Enter')
                        n_mid += 1
                    extra.pop(0)
            photos[:] = extra
            self.log('✔ 본문' + (f' · 사진 {n_mid}장 문단 사이에' if n_mid else ''))
        page.keyboard.press('Control+End')
        page.keyboard.press('Enter')
        if job.get('card'):
            if self._upload(page, frame, [job['card']]):
                page.keyboard.press('Enter')
                self.log('✔ 매물정보표')
        if photos:
            if self._upload(page, frame, photos):
                self.log(f"✔ 남은 매물 사진 {len(photos)}장(맨 끝)")
        time.sleep(2)
        if self._upfail:   # 2026-12-18 썸네일·사진 업로드가 실패한 채로는 저장하지 않는다
            self.log('⛔ 사진 올리기에 실패해 임시저장을 하지 않았습니다: ' + ', '.join(self._upfail[:3]))
            done(False, '검토 필요 · 사진 올리기 실패 · ' + ', '.join(self._upfail[:3]))
            return
        if bad_slots:   # 2026-12-17 사진 매칭 오류 — 저장 차단(미리 점검에서 걸러지지만 마지막으로 한 번 더)
            self.log('⛔ 사진 자리와 맞는 파일이 없어 임시저장을 하지 않았습니다: ' + ', '.join(bad_slots[:3]))
            done(False, '검토 필요 · 사진 매칭 오류 · 파일명 불일치 ' + ', '.join(bad_slots[:3]))
            return
        page.mouse.move(0, 0)
        before = self._draft_count(page, frame)
        if self._click_any(frame, SAVE_SELS, 5000) or self._click_any(page, SAVE_SELS, 5000):
            time.sleep(3)
            self._saved = True
            after = self._draft_count(page, frame)
            if before is not None and after is not None:
                ok = after > before
                note = f'저장 {before}→{after}'
            else:
                ok, note = None, '저장 개수 확인 불가'
            if ok is False:   # 눌렀는데 개수가 안 늘었다 → 성공으로 치지 않는다
                self._saved = False
                self.log(f'⚠ 임시저장 개수가 늘지 않았습니다({note}) — 크롬 창에서 확인해 주세요')
                done(False, '저장 확인 실패 · ' + note)
                return
            self.log('💾 네이버 임시저장 ' + ('확인됨 (' + note + ')' if ok else '눌림 — 개수 확인 불가(미확인), 네이버 임시보관함에서 확인해 주세요') + ' — 발행은 대표님이 직접')
            job['verify'] = note if ok else '미확인 · ' + note
            done(True)
        else:
            self.log('⚠ 임시저장 버튼을 못 찾았습니다 — 크롬 창에서 직접 [저장]을 눌러 주세요')
            done(False)


# ───────────────────────── 화면 ─────────────────────────
class App:
    def __init__(self, root):
        self.root = root
        root.title(APP)
        root.geometry('980x640')
        try:
            root.iconbitmap(os.path.join(getattr(sys, '_MEIPASS', EXE_DIR), 'icon.ico'))
        except Exception:
            pass
        self.rows, self.cur, self.conf, self.lst = [], None, None, None
        self.busy, self.handled = False, set()
        self.naver = Naver(self.log)
        top = ttk.Frame(root, padding=8)
        top.pack(fill='x')
        self.who = ttk.Label(top, text='')
        self.who.pack(side='left')
        ttk.Button(top, text='원고 새로 받기', command=self.load).pack(side='right')
        ttk.Button(top, text='로그아웃', command=self.logout).pack(side='right', padx=6)
        mid = ttk.Panedwindow(root, orient='horizontal')
        mid.pack(fill='both', expand=True, padx=8)
        left = ttk.Frame(mid)
        self.tree = ttk.Treeview(left, columns=('st', 'kind', 'id', 'title'), show='headings', selectmode='browse')
        for c, t, w in (('st', '상태', 70), ('kind', '종류', 50), ('id', '매물', 70), ('title', '제목', 330)):
            self.tree.heading(c, text=t)
            self.tree.column(c, width=w, anchor='w')
        self.tree.pack(fill='both', expand=True)
        self.tree.bind('<<TreeviewSelect>>', lambda e: self.pick())
        mid.add(left, weight=3)
        right = ttk.Frame(mid, padding=(10, 0))
        mid.add(right, weight=2)
        self.title = ttk.Label(right, text='왼쪽에서 원고를 고르세요', wraplength=360, font=('맑은 고딕', 11, 'bold'))
        self.title.pack(anchor='w', pady=(0, 8))
        self.v_thumb, self.v_card, self.v_photo = tk.BooleanVar(value=True), tk.BooleanVar(value=True), tk.BooleanVar(value=True)
        ttk.Checkbutton(right, text='썸네일(대표 사진) 맨 위에', variable=self.v_thumb).pack(anchor='w')
        ttk.Checkbutton(right, text='매물정보표(중개대상물 명시사항) 넣기', variable=self.v_card).pack(anchor='w')
        ttk.Checkbutton(right, text='매물 사진 넣기(최대 10장, 워터마크)', variable=self.v_photo).pack(anchor='w')
        self.go = ttk.Button(right, text='네이버 임시저장', command=self.publish)
        self.go.pack(anchor='w', pady=(10, 4), ipadx=10, ipady=4)
        ttk.Button(right, text='발행 완료 표시', command=lambda: self.mark('옮김')).pack(anchor='w', pady=2)
        ttk.Button(right, text='보류', command=lambda: self.mark('보류')).pack(anchor='w', pady=2)
        self.logbox = tk.Text(root, height=8, state='disabled', bg='#f6f8fb')
        self.logbox.pack(fill='x', padx=8, pady=8)
        root.after(200, self.start)
        root.after(8000, self.poll)

    def log(self, msg):
        def f():
            self.logbox.config(state='normal')
            self.logbox.insert('end', time.strftime('%H:%M ') + msg + '\n')
            self.logbox.see('end')
            self.logbox.config(state='disabled')
        self.root.after(0, f)

    def bg(self, fn, then=None):
        def run():
            try:
                r = fn()
                if then:
                    self.root.after(0, lambda: then(r))
            except Exception as e:
                crash_log(traceback.format_exc())
                self.log(f'❌ {e}')
        threading.Thread(target=run, daemon=True).start()

    def start(self):
        if not CONF.get('gas_url'):
            messagebox.showerror(APP, '서버 주소 파일(breeze_blog_config.json)이 프로그램 옆에 없습니다.')
            return
        if not CONF.get('token'):
            self.login_dialog()
        else:
            self.who.config(text=f"ERP: {CONF.get('account', '')}")
            self.load()

    def login_dialog(self):
        d = tk.Toplevel(self.root)
        d.title('ERP 로그인')
        d.grab_set()
        ttk.Label(d, text='ERP 계정과 6자리 비밀번호', padding=10).pack()
        acc = ttk.Combobox(d, state='readonly', width=20)
        acc.pack(padx=12, pady=4)
        pw = ttk.Entry(d, show='●', width=22)
        pw.pack(padx=12, pady=4)
        msg = ttk.Label(d, text='', foreground='#c62828')
        msg.pack()
        def accounts():
            try:
                return post({'action': 'loginAccounts'}).get('result') or []
            except Exception:
                return []
        self.bg(accounts, lambda a: (acc.config(values=a), acc.set(a[0] if a else '')))
        def go():
            a, p = acc.get(), pw.get().strip()
            def run():
                return post({'action': 'login', 'account': a, 'password': p})
            def after(j):
                if not j.get('ok') or not j.get('token'):
                    msg.config(text=j.get('error') or '로그인 실패')
                    return
                CONF['token'], CONF['account'] = j['token'], a
                save_conf({'token': j['token'], 'account': a})
                d.destroy()
                self.who.config(text=f'ERP: {a}')
                self.load()
            self.bg(run, after)
        ttk.Button(d, text='로그인', command=go).pack(pady=10)
        pw.bind('<Return>', lambda e: go())

    def logout(self):
        CONF.pop('token', None)
        save_conf({})
        self.tree.delete(*self.tree.get_children())
        self.login_dialog()

    def load(self):
        self.log('원고 받는 중…')
        def run():
            rows = api('blogDrafts').get('rows') or []
            try:
                self.conf = api('blogConf')
            except Exception:
                self.conf = None
            return rows
        def after(rows):
            self.rows = rows
            self.tree.delete(*self.tree.get_children())
            order = {'새 원고': 0, '임시저장': 1, '옮김요청': 2, '보류': 3, '옮김': 4, '비공개': 5}
            for i, d in enumerate(sorted(rows, key=lambda x: (order.get(x.get('status'), 5), str(x.get('date', ''))), reverse=False)):
                st = '발행됨' if d.get('status') == '옮김' else ('임시저장됨' if d.get('status') == '임시저장' else d.get('status', ''))
                self.tree.insert('', 'end', iid=str(i), values=(st, d.get('kind', ''), d.get('listingId', ''), d.get('title', '')))
                self.tree.set(str(i), 'st', st)
                self.tree.item(str(i), tags=(d.get('fileId'),))
            self.log(f'원고 {len(rows)}편')
        self.bg(run, after)

    def sel(self):
        s = self.tree.selection()
        if not s:
            return None
        fid = self.tree.item(s[0], 'tags')[0]
        return next((d for d in self.rows if d.get('fileId') == fid), None)

    def pick(self):
        self.cur = self.sel()
        if self.cur:
            self.title.config(text=self.cur.get('title', ''))
            self.v_card.set(bool(self.cur.get('listingId')))
            self.v_photo.set(bool(self.cur.get('listingId')))

    def publish(self, d=None, auto=False):
        # 2026-12-15 대표 지시 — ERP [네이버 임시저장 요청] 버튼으로 오면 auto=True: 묻지 않고 바로 하고, 결과(성공·실패)를 ERP 에 남긴다
        d = d or self.cur
        if not d:
            messagebox.showinfo(APP, '원고를 먼저 고르세요')
            return
        if not auto:
            if d.get('status') in ('옮김', '비공개') and not messagebox.askyesno(APP, '이미 발행한 원고입니다. 그래도 다시 임시저장할까요?'):
                return
            # 2026-11-26 대표 지시 — 이미 네이버 임시저장을 누른 원고는 표시하고, 다시 하면 중복된다고 묻는다
            if d.get('status') == '임시저장' and not messagebox.askyesno(APP, '이미 네이버에 임시저장한 원고입니다.\n또 하면 네이버에 같은 글이 두 개 생깁니다. 그래도 할까요?'):
                return
        if not self.conf or not self.conf.get('id'):
            if auto:
                try:
                    self.conf = api('blogConf')
                except Exception:
                    self.conf = None
            if not self.conf or not self.conf.get('id'):
                if auto:
                    self.busy = False
                    self.mark_for(d, '임시저장실패', memo='네이버 블로그 설정을 못 받음')
                else:
                    messagebox.showerror(APP, '네이버 블로그 설정(블로그 아이디)을 못 받았습니다')
                return
        self.busy = True
        self.naver.unattended = bool(auto and str(d.get('memo') or '').startswith('자동 요청'))
        self.go.config(state='disabled')
        self.log(f"▶ {d.get('title', '')}")
        os.makedirs(TMP, exist_ok=True)
        for f in os.listdir(TMP):
            try:
                os.remove(os.path.join(TMP, f))
            except Exception:
                pass
        if auto:
            want_t, want_c, want_p = True, bool(d.get('listingId')), True   # 2026-12-17 단지·정보 글도 사진 폴더가 있으면 사진을 받는다
        else:
            want_t, want_c, want_p = self.v_thumb.get(), self.v_card.get(), self.v_photo.get()

        def prep():
            html = api('blogDraftGet', fileId=d['fileId']).get('html') or ''
            title, body = parse_draft(html)
            body, _nb0 = strip_blanks(body)   # 빈칸 [입력] 은 관문 점검 전에 줄째 지운다
            if auto:
                bad = gate_check(html, d, body)
                if bad:
                    raise RuntimeError('검토 필요 · ' + bad)
            job = {'title': title or d.get('title', ''), 'body': body}
            # 2026-11-26 대표 지시 — 해시태그(#…) 줄 바로 위에 홈페이지 주소를 넣는다(원고에 이미 있으면 그대로)
            job['body'] = add_chars(job['body'])
            job['body'], nblank = strip_blanks(job['body'])
            if nblank:
                self.log(f'🧹 빈칸 [입력] {nblank}곳을 줄째 지웠습니다')
            if '[입력]' in re.sub(r'<[^>]+>', '', re.sub(r'(?is)<div[^>]*data-photo=.*?</div>', '', job['body'])):
                raise RuntimeError('검토 필요 · 빈칸 [입력]이 문장 안에 있어 지우지 못함')
            HOME = 'https://eya170823-rgb.github.io/breeze/'
            if 'breeze-home-card' not in job['body']:
                hp = ((f'<p style="font-size:15px;margin:26px 0 10px;">브리즈부동산 홈페이지 <a href="{HOME}">{HOME}</a></p>') if 'github.io/breeze' not in job['body'] and 'breezejeju' not in job['body'] else '') + (
                      f'<table class="breeze-home-card" style="width:100%;border:1px solid #d9d2c3;border-collapse:collapse;"><tr><td style="padding:16px 18px;background:#f8f5ee;">'
                      f'<a href="{HOME}" style="text-decoration:none;color:#1f2f4d;"><b style="font-size:17px;">브리즈부동산중개 · 제주 원룸 매물 보기</b><br>'
                      f'<span style="font-size:14px;color:#555;">홈페이지에서 전체 매물과 사진을 확인하세요 → 바로가기</span></a></td></tr></table>')
                mt = None
                for mt in re.finditer(r'<p[^>]*>\s*#[^<]+</p>', job['body']):
                    pass
                job['body'] = (job['body'][:mt.start()] + hp + job['body'][mt.start():]) if mt else job['body'] + hp
            # 2026-11-26 대표 지시 — 매물 블로그에는 매물번호를 꼭 쓴다(원고에 없으면 첫 사진 자리 바로 뒤, 없으면 맨 앞에 한 줄)
            lid0 = str(d.get('listingId') or '').strip()
            vis0 = re.sub(r'<[^>]+>', '', re.sub(r'<div[^>]*data-photo="[^"]*"[^>]*>.*?</div>', '', job['body'], flags=re.S | re.I))   # 사진 자리 이름은 글에 안 보이므로 빼고 본다
            if lid0 and 'breeze-lid-banner' not in job['body']:   # 2026-12-17 대표 지시 — 본문에 이미 적혀 있어도 큰 글씨 매물번호 상자를 항상 넣는다
                line = (f'<table class="breeze-lid-banner" style="width:100%;border-collapse:collapse;margin:0 0 20px;"><tr><td style="padding:18px 10px;background:#1f2f4d;text-align:center;">'
                        f'<span style="font-size:15px;color:#e8dfc8;">매물번호</span><br><b style="font-size:34px;color:#ffffff;letter-spacing:2px;">{lid0}</b><br>'
                        f'<span style="font-size:14px;color:#e8dfc8;">매물번호를 알려주시면 빠르게 상담가능합니다.</span></td></tr></table>')
                m0 = re.search(r'<div[^>]*data-photo="[^"]*"[^>]*>.*?</div>', job['body'], re.S | re.I)
                job['body'] = (job['body'][:m0.end()] + line + job['body'][m0.end():]) if m0 and m0.start() < 50 else line + job['body']
            cat = (self.conf.get('cat') or {}).get(d.get('kind', ''), '')
            job['url'] = f"https://blog.naver.com/PostWriteForm.naver?blogId={urllib.parse.quote(self.conf['id'])}&Redirect=Write" + (f'&categoryNo={cat}' if cat else '')
            if want_t and d.get('thumbId'):
                g = api('blogThumbGet', thumbId=d['thumbId'])
                p = os.path.join(TMP, 'thumb.' + ('png' if 'png' in g.get('mime', '') else 'jpg'))
                open(p, 'wb').write(base64.b64decode(g['b64']))
                job['thumb'] = p
            lid = str(d.get('listingId') or '')
            if lid and want_c:
                row = next((x for x in listings() if str(x.get('id')) == lid), None)
                if row:
                    job['card'] = draw_info_card(row, os.path.join(TMP, f'매물정보표_{lid}.png'))
                else:
                    self.log('⚠ 매물장에서 매물을 못 찾아 매물정보표는 뺍니다')
            if (lid or auto) and want_p:
                try:
                    ph = api('blogPhotos', fileId=d['fileId']).get('photos') or []
                except Exception as e_ph:
                    if lid:
                        raise
                    ph = []   # 사진 폴더가 연결되지 않은 단지·정보 글 — 아래 점검이 자리 수와 비교해 막는다
                paths = []
                for i, x in enumerate(ph[:10]):
                    ext = '.png' if 'png' in x.get('mime', '') else '.jpg'
                    nm = re.sub(r'[\\/:*?"<>|]', '_', re.sub(r'\.[^.]+$', '', str(x.get('name') or '')))   # 2026-11-26 원래 파일 이름을 살려 [사진 자리] 이름과 맞춘다
                    p = os.path.join(TMP, f'{i + 1:02d}_{nm}{ext}' if nm else f'photo_{i + 1:02d}{ext}')
                    open(p, 'wb').write(base64.b64decode(x['b64']))
                    paths.append(p)
                job['photos'] = paths
                if not paths and lid:
                    if auto:
                        raise RuntimeError('검토 필요 · 사진 매칭 오류 · 사진 누락 · 사진 폴더에 사진 없음')
                    self.log('⚠ 이 매물 사진 폴더에 사진이 없습니다')
            # 2026-12-17 사진 매칭 사전 점검 — 하나라도 어긋나면 크롬을 열기 전에 막고 ERP 에 사유를 남긴다
            if auto or (lid and want_p):
                pbad = photo_match_check(job['body'], job.get('photos'), job.get('thumb'), want_t)
                if pbad:
                    raise RuntimeError('검토 필요 · 사진 매칭 오류 · ' + pbad)
            return job

        def after(job):
            self.log('크롬 여는 중…')
            self.naver.naver_id = str((self.conf or {}).get('id') or '')
            def fin(ok, why=''):
                self.busy = False
                self.root.after(0, lambda: self.go.config(state='normal'))
                hm = time.strftime('%m-%d %H:%M')
                if ok:   # 2026-11-26 임시저장까지 됐으면 원고 목록에 '임시저장됨' (2026-12-15 ERP 에 성공 시각·사진 수도 남긴다)
                    nph = len(job.get('photos') or [])
                    self.root.after(0, lambda: self.mark_for(d, '임시저장', memo=f'{hm} 임시저장 {"완료" if "→" in str(job.get("verify")) else "눌림(미확인)"} · {job.get("verify", "")} · 사진 {nph}장'))
                else:
                    self.root.after(0, lambda: self.mark_for(d, '임시저장실패', memo=f'{hm} 실패 · {why or "임시저장 버튼을 못 찾음"}'))
            self.naver.submit(self.naver.write, job, fin)
        def guard():
            try:
                return prep()
            except Exception as e:
                self.busy = False
                self.root.after(0, lambda: self.go.config(state='normal'))
                hm = time.strftime('%m-%d %H:%M')
                msg = (str(e).splitlines() or [type(e).__name__])[0]
                msg = msg[:240] if '사진 매칭 오류' in msg else msg[:80]
                self.root.after(0, lambda: self.mark_for(d, '임시저장실패', memo=f'{hm} 실패 · 준비 단계: {msg}'))
                raise
        self.bg(guard, after)

    # ── 2026-12-15 대표 지시: ERP [네이버 임시저장 요청]('옮김요청') 을 확인해 자동으로 실행 ──
    # ── 2026-12-17 대표 지시: 무인 운영 — ① 조회가 겹치지 않게(15초, 이전 조회가 끝나야 다음) ② 매일 정해진 시각에 '새 원고' N편을 스스로 요청 ──
    def auto_queue(self, rows):
        """breeze_blog_config.json 의 auto_time(기본 07:30) 이 지나면 하루 한 번, 오래된 '새 원고' auto_count(기본 3)편을 '옮김요청'으로 바꾼다"""
        if not CONF.get('auto_on', True):
            return
        hhmm = str(CONF.get('auto_time', '07:30'))
        n = int(CONF.get('auto_count', 0))   # 2026-12-17 사진 매칭 검증이 끝나기 전에는 자동 요청 보류(0) — breeze_blog_config.json 의 auto_count 로 켠다
        today = time.strftime('%Y-%m-%d')
        fp = os.path.join(APP_DIR, 'auto.json')
        try:
            last = json.load(open(fp, encoding='utf-8')).get('date')
        except Exception:
            last = ''
        # 2026-12-17 로그인 필요로 막혀 실패한 원고(예전 문구)는 한 번 다시 요청한다
        for r in rows:
            if r.get('status') == '임시저장실패' and '네이버 로그인 필요 — PC에서 한 번 로그인해 주세요' in str(r.get('memo', '')):
                api('blogDraftMark', fileId=r['fileId'], status='옮김요청', naverUrl='', memo='자동 요청 재시도 ' + time.strftime('%m-%d %H:%M'))
                r['status'] = '옮김요청'
        for r in rows:   # 빈칸 때문에 막혔던 원고는 빈칸 삭제 기능이 들어간 뒤 한 번 다시 요청
            if r.get('status') == '임시저장실패' and '본문에 [입력] 칸이 남아 있음' in str(r.get('memo', '')):
                api('blogDraftMark', fileId=r['fileId'], status='옮김요청', naverUrl='', memo='자동 요청 재시도(빈칸 삭제) ' + time.strftime('%m-%d %H:%M'))
                r['status'] = '옮김요청'
        # 2026-12-17 대표 지시: 임시저장은 비공개라 하루 횟수 제한 없이, 시작 시각 이후 계속 새 원고를 이어서 요청한다
        if time.strftime('%H:%M') < hhmm:
            return
        waiting = sum(1 for r in rows if r.get('status') == '옮김요청')
        # 2026-12-17 최근 auto_days(기본 3)일 이내 원고만 · 이미 임시저장·발행된 제목과 같은 원고, 같은 제목 중복은 제외 → 묵은 원고(거래완료 매물 등)를 되살려 저장하지 않는다
        days = int(CONF.get('auto_days', 14))
        def age(r):
            m = re.match(r'(\d{2,4})-(\d{1,2})-(\d{1,2})', str(r.get('date', '')).strip())
            if not m:
                return 999
            y = int(m.group(1)); y = y + 2000 if y < 100 else y
            try:
                return (time.mktime(time.strptime(today, '%Y-%m-%d')) - time.mktime((y, int(m.group(2)), int(m.group(3)), 0, 0, 0, 0, 0, -1))) / 86400
            except Exception:
                return 999
        done_t = {str(r.get('title', '')).strip() for r in rows if r.get('status') in ('임시저장', '옮김', '옮김요청', '비공개')}
        seen, cand = set(), []
        # 2026-12-17 대표 지시: 같은 매물번호의 글이 이미 임시저장·발행·요청 중이면 다른 원고는 요청하지 않는다(매물 글 중복 발행 방지)
        done_l = {str(r.get('listingId', '')).strip() for r in rows if r.get('status') in ('임시저장', '옮김', '옮김요청', '비공개') and str(r.get('listingId', '')).strip()}
        seen_l = set()
        # 2026-12-18 묵은 원고까지 쓰되 매물장에서 '접수·공실예정'인 매물만 대상(거래완료·계약완료·보류 매물 글은 제외) — 확인 실패 시 매물 글은 건너뜀
        act = getattr(self, '_act_cache', None)
        if not act or time.time() - act[0] > 600:
            try:
                act = (time.time(), {str(x.get('id', '')).strip(): str(x.get('status', '')).strip() for x in listings()})
            except Exception as e:
                crash_log('매물 상태 확인 실패: ' + (str(e).splitlines() or ['?'])[0])
                act = (time.time() - 540, None)
            self._act_cache = act
        stat = act[1]
        for r in sorted(rows, key=lambda r: age(r)):
            t = str(r.get('title', '')).strip()
            lid_ = str(r.get('listingId', '')).strip()
            if r.get('status') != '새 원고' or age(r) > days or t in done_t or t in seen or '임시저장 완료' in str(r.get('memo', '')):
                continue
            if lid_ and (lid_ in done_l or lid_ in seen_l):
                continue
            if lid_ and (stat is None or stat.get(lid_) not in ('접수', '공실예정')):
                continue
            if lid_:
                seen_l.add(lid_)
            seen.add(t)
            cand.append(r)
        md = time.strftime('%m-%d ')
        done_today = sum(1 for r in rows if r.get('status') == '임시저장' and str(r.get('memo', '')).startswith(md))
        pick = cand[:max(0, n - waiting - done_today)]   # 하루 auto_count 편까지(임시저장 완료 + 요청 대기 합계)
        for r in pick:
            api('blogDraftMark', fileId=r['fileId'], status='옮김요청', naverUrl='', memo='자동 요청 ' + time.strftime('%m-%d %H:%M'))
        if pick:
            self.log(f'⏰ 오늘 자동 요청 {len(pick)}편')
            crash_log(f'자동 요청 {len(pick)}편')

    def poll(self):
        def run():
            if self.busy or not CONF.get('token'):
                return None
            if not self.conf:
                self.conf = api('blogConf')
            rows = api('blogDrafts').get('rows') or []
            self.auto_queue(rows)
            self.sync_published(rows)
            for r in rows:   # 요청이 끝난(상태가 바뀐) 원고는 '이미 처리' 목록에서 뺀다 → 다시 요청하면 또 처리
                if r.get('status') != '옮김요청':
                    self.handled.discard(r.get('fileId'))
            todo = sorted([r for r in rows if r.get('status') == '옮김요청' and r.get('fileId') not in self.handled], key=lambda r: str(r.get('date', '')))
            return todo[0] if todo else None
        def after(d):
            if d:
                self.handled.add(d.get('fileId'))
                self.log(f"📨 ERP 요청 받음 — {d.get('title', '')}")
                self.publish(d, auto=True)
        def safe():
            try:
                r = run()
                if r:
                    self.root.after(0, lambda: after(r))
            except Exception as e:
                m = (str(e).splitlines() or ['poll'])[0]
                crash_log('요청 확인 실패: ' + m)
                self.log('⚠ ERP 확인 실패: ' + m[:60])
            finally:
                self.polling = False
        if not getattr(self, 'polling', False):
            self.polling = True
            threading.Thread(target=safe, daemon=True).start()
        self.root.after(15000, self.poll)

    def sync_published(self, rows):
        """2026-12-17 대표 지시 — 네이버에서 발행되면 ERP 에도 '발행됨'(→ 매물 블로그 광고 표시)이 되게 한다.
        내 블로그 공개 RSS 의 제목과 같은 '임시저장' 원고를 5분마다 찾아 '옮김'으로 표시. 읽기만 하고 네이버에는 아무것도 쓰지 않는다. 실패해도 다른 기능에 영향 없음"""
        if time.time() - getattr(self, '_rss_t', 0) < 300:
            return
        self._rss_t = time.time()
        pend = [r for r in rows if r.get('status') == '임시저장']
        if not pend or not (self.conf or {}).get('id'):
            return
        try:
            x = requests.get('https://rss.blog.naver.com/%s.xml' % urllib.parse.quote(self.conf['id']), timeout=20)
            x.raise_for_status()
            items = re.findall(r'<item>.*?<title>(.*?)</title>.*?<link>(.*?)</link>', x.text, re.S)
        except Exception as e:
            crash_log('발행 확인(RSS) 실패: ' + type(e).__name__)
            return
        def norm(t):
            return re.sub(r'\s+', '', _html.unescape(re.sub(r'<!\[CDATA\[|\]\]>', '', t)))
        pub = {norm(t): l.strip().split('?')[0] for t, l in items}
        for r in pend:
            link = pub.get(norm(str(r.get('title', ''))))
            if link:
                try:
                    api('blogDraftMark', fileId=r['fileId'], status='옮김', naverUrl=link, memo=time.strftime('%m-%d %H:%M') + ' 네이버 발행 확인(자동)')
                    r['status'] = '옮김'
                    self.log('✅ 네이버 발행 확인 → ERP 발행됨 표시: ' + str(r.get('title', ''))[:30])
                    crash_log('발행 확인 표시 ' + str(r.get('listingId') or r.get('kind')))
                except Exception as e:
                    crash_log('발행 표시 실패: ' + (str(e).splitlines() or ['?'])[0][:80])

    def mark(self, status):
        self.mark_for(self.cur, status)

    def mark_for(self, d, status, memo=None):
        if not d:
            return
        def run():
            kw = {'memo': memo} if memo is not None else {}
            return api('blogDraftMark', fileId=d['fileId'], status=status, naverUrl='', **kw)
        def after(_):
            d['status'] = status
            self.log(f"'{status}'(으)로 표시했습니다")
            self.load()
        self.bg(run, after)


UPDATE_URL = 'https://raw.githubusercontent.com/eya170823-rgb/crm/main/tools/blog-exe/breeze_blog.py'


def _self_update():
    """2026-12-17 자동 갱신 — 켤 때마다 GitHub(본인 저장소)의 최신 소스를 받아 문법이 맞으면 그것으로 실행. 실패하면 exe 안의 코드로 그대로 실행.
    실패 사유는 종류별로 오류기록.txt 에 남긴다(토큰·로그인 정보는 기록하지 않는다)"""
    try:
        try:
            r = requests.get(UPDATE_URL, timeout=10)
        except Exception as e:
            crash_log('자동 갱신 실패 · 다운로드 실패(' + type(e).__name__ + ') — 인터넷·방화벽·보안프로그램 확인 · 내장 코드로 실행')
            return False
        if r.status_code != 200:
            crash_log(f'자동 갱신 실패 · HTTP 응답 오류 {r.status_code} · 내장 코드로 실행')
            return False
        src = r.text
        if 'def main' not in src or 'BreezeBlogSingleInstance' not in src:
            crash_log(f'자동 갱신 실패 · 내려받은 파일이 프로그램 코드가 아님(길이 {len(src)}) · 내장 코드로 실행')
            return False
        mv = re.search(r"CODE_VERSION\s*=\s*'([^']+)'", src)
        if not mv:
            crash_log('자동 갱신 경고 · 버전 비교 실패(갱신본에 CODE_VERSION 없음) — 문법이 맞으면 그래도 적용')
            new_v = '알 수 없음'
        else:
            new_v = mv.group(1)
        try:
            code = compile(src, 'breeze_blog_update.py', 'exec')
        except SyntaxError as e:
            crash_log(f'자동 갱신 실패 · 갱신본 문법 오류(줄 {e.lineno}) · 내장 코드로 실행')
            return False
        os.makedirs(APP_DIR, exist_ok=True)
        open(os.path.join(APP_DIR, 'update_last.txt'), 'w', encoding='utf-8').write(time.strftime('%Y-%m-%d %H:%M:%S') + ' 갱신본 ' + new_v + ' 내장 ' + CODE_VERSION + ' 길이 ' + str(len(src)))
        crash_log(f'자동 갱신 적용 · 갱신본 버전 {new_v} · 내장 버전 {CODE_VERSION}' + (' (같음)' if new_v == CODE_VERSION else ' (다름)'))
    except Exception:
        crash_log('자동 갱신 실패 · 예상 밖 오류 · ' + traceback.format_exc().splitlines()[-1][:160] + ' · 내장 코드로 실행')
        return False
    try:   # 여기부터는 이미 프로그램이 실행된 뒤라, 오류가 나도 두 번 켜지 않는다
        exec(code, {'__name__': '__main__', '_UPDATED': True, '__file__': os.path.abspath(sys.argv[0])})
    except SystemExit:
        pass
    except Exception:
        crash_log('갱신본 실행 중 오류: ' + traceback.format_exc())
    return True


def main():
    if getattr(sys, 'frozen', False) and not globals().get('_UPDATED') and '--no-update' not in sys.argv:
        if _self_update():
            return
    def hook(t, v, tb):
        crash_log(''.join(traceback.format_exception(t, v, tb)))
    sys.excepthook = hook
    crash_log('시작 · 코드버전 ' + CODE_VERSION + ' · 자동갱신 ' + ('적용' if globals().get('_UPDATED') else '미적용(내장 코드)') + ' · 자동요청 한도 ' + str(CONF.get('auto_count', 0)))
    try:   # 이미 켜져 있으면 두 번 켜지 않는다(시작프로그램 + 바로가기 중복 방지)
        import ctypes
        h = ctypes.windll.kernel32.CreateMutexW(None, False, 'BreezeBlogSingleInstance')
        if ctypes.windll.kernel32.GetLastError() == 183:
            return
        globals()['_mtx'] = h
    except Exception:
        pass
    root = tk.Tk()
    try:
        ttk.Style().theme_use('vista')
    except Exception:
        pass
    # 2026-12-17 무인 운영 — 윈도우가 켜질 때 저절로 실행(현재 사용자 시작프로그램 등록, 이미 있으면 그대로), --min 이면 창을 내려 둔다
    try:
        if getattr(sys, 'frozen', False) and os.name == 'nt':
            import winreg
            k = winreg.CreateKey(winreg.HKEY_CURRENT_USER, r'Software\Microsoft\Windows\CurrentVersion\Run')
            winreg.SetValueEx(k, 'BreezeBlog', 0, winreg.REG_SZ, f'"{sys.executable}" --min')
            winreg.CloseKey(k)
    except Exception:
        crash_log('시작프로그램 등록 실패: ' + traceback.format_exc().splitlines()[-1])
    App(root)
    if '--min' in sys.argv:
        root.iconify()
    root.mainloop()


if __name__ == '__main__':
    main()
