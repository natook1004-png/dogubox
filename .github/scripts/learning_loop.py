#!/usr/bin/env python3
"""도구박스 학습 루프 (매일, GitHub Actions) — 2026-11-22

목표: 바꾼 것(PR)과 결과(페이지별 숫자)를 매일 이어 붙여, 어떤 종류의 작업이 실제로 효과가 있었는지
빨리 배우게 한다. AI 호출 없음(비용 0).

1. 모으기: 구글 서치콘솔 페이지·날짜별 노출·클릭, Cloudflare 경로·날짜별 페이지 보기
   (처음 실행 때 2026-09-01부터 거꾸로 채워서 몇 달치 학습 자료로 바로 시작한다)
2. 연결: main에 Merge된 PR마다 바뀐 파일 → 영향받은 페이지, 작업 종류(블로그·계산기·SEO·장부·화면·수정…)
3. 재기: Merge 전 7일 vs 뒤 3일(초기 신호)·7일·28일, 사이트 전체 변화로 보정한 상대 변화(lift)
4. 배우기: 작업 종류별 평균 효과·성공률 → data/learning.json, data/LEARNING.md
5. 다음: 노출은 많은데 클릭이 적은 페이지(제목·설명 개선 후보), 효과 좋은 작업 종류 → 다음 할 일 후보

저장: 이 저장소의 `learning-data` 브랜치(main과 배포에 영향 없음).
운영실: 비밀값 HQ_MCP_URL이 있으면 이번 달 노출·방문을 운영실 숫자로 저장한다. 없으면 건너뛴다.
측정 못 한 값은 0이 아니라 null(미측정)로 둔다.
"""
import datetime as dt, json, os, re, sys, urllib.parse, urllib.request, urllib.error

KST = dt.timezone(dt.timedelta(hours=9))
SITE = os.environ.get('GSC_SITE', 'sc-domain:dogubox.kr')
HOST = os.environ.get('SITE_HOST', 'dogubox.kr')
ACCOUNT = os.environ.get('CF_ACCOUNT_ID', '')
REPO = os.environ.get('GITHUB_REPOSITORY', 'natook1004-png/dogubox')
GH = os.environ.get('GITHUB_TOKEN', '')
DATA = os.environ.get('DATA_DIR', 'learning-data/data')
START = dt.date(2026, 9, 1)
MIN_SAMPLE = 10      # 앞뒤 합이 이보다 적으면 미측정
WIN, GOOD = 0.2, -0.2


def http(url, data=None, headers=None, method=None, timeout=60):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                                 headers={'content-type': 'application/json', 'user-agent': 'dogubox-learning-loop/1.0', **(headers or {})}, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read() or b'null')


def load(name, default):
    try:
        with open(os.path.join(DATA, name), encoding='utf-8') as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def save(name, obj):
    os.makedirs(DATA, exist_ok=True)
    with open(os.path.join(DATA, name), 'w', encoding='utf-8') as f:
        json.dump(obj, f, ensure_ascii=False, indent=0, sort_keys=True)


# ---------- 1. 모으기 ----------
def gsc_token():
    raw = os.environ.get('GSC_SA_JSON', '').strip()
    if not raw:
        return None
    from google.oauth2 import service_account
    from google.auth.transport.requests import Request
    cred = service_account.Credentials.from_service_account_info(json.loads(raw), scopes=['https://www.googleapis.com/auth/webmasters.readonly'])
    cred.refresh(Request())
    return cred.token


def norm_path(u):
    p = urllib.parse.urlparse(u).path if u.startswith('http') else u
    p = p or '/'
    return p if p.endswith('/') or '.' in p.rsplit('/', 1)[-1] else p + '/'


def collect_gsc(tok, have, end):
    """have: {date: {path: [imp, clk]}}. 빠진 날짜만 채운다(최근 5일은 구글 자료가 바뀌므로 다시 받는다)."""
    first = START
    known = sorted(have)
    if known:
        first = min(dt.date.fromisoformat(known[-1]) - dt.timedelta(days=5), end)
    site = urllib.parse.quote(SITE, safe='')
    cur = first
    while cur <= end:
        stop = min(cur + dt.timedelta(days=29), end)
        start_row = 0
        while True:
            j = http(f'https://www.googleapis.com/webmasters/v3/sites/{site}/searchAnalytics/query',
                     {'startDate': cur.isoformat(), 'endDate': stop.isoformat(), 'dimensions': ['date', 'page'], 'rowLimit': 25000, 'startRow': start_row, 'dataState': 'all'},
                     {'authorization': 'Bearer ' + tok})
            rows = (j or {}).get('rows') or []
            for r in rows:
                d, page = r['keys']
                if HOST not in page:
                    continue
                have.setdefault(d, {})[norm_path(page)] = [int(r.get('impressions', 0)), int(r.get('clicks', 0)), round(float(r.get('position', 0)), 1)]
            if len(rows) < 25000:
                break
            start_row += 25000
        d = cur
        while d <= stop:  # 그날 행이 없으면 '측정했고 0' 으로 표시
            have.setdefault(d.isoformat(), {})
            d += dt.timedelta(days=1)
        cur = stop + dt.timedelta(days=1)
    return have


def collect_cf(have, end):
    tok = os.environ.get('CF_API_TOKEN', '').strip()
    if not tok or not ACCOUNT:
        return have, 'CF_API_TOKEN 없음'
    q = ('query($a:String!,$f:AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject){viewer{accounts(filter:{accountTag:$a})'
         '{rumPageloadEventsAdaptiveGroups(limit:10000,filter:$f){count sum{visits} dimensions{date requestPath}}}}}')
    known = sorted(have)
    first = max(START, dt.date.fromisoformat(known[-1]) - dt.timedelta(days=2)) if known else START
    first = max(first, end - dt.timedelta(days=89))  # 무료 요금제 보관 기간 안
    note = ''
    cur = first
    while cur <= end:
        stop = min(cur + dt.timedelta(days=6), end)
        f = {'date_geq': cur.isoformat(), 'date_leq': stop.isoformat(), 'requestHost': HOST}
        try:
            j = http('https://api.cloudflare.com/client/v4/graphql', {'query': q, 'variables': {'a': ACCOUNT, 'f': f}}, {'authorization': 'Bearer ' + tok})
        except Exception as e:  # noqa: BLE001
            note = 'Cloudflare 호출 실패: ' + str(e)[:120]
            break
        if j.get('errors'):
            note = 'Cloudflare 오류: ' + str(j['errors'])[:160]
            break
        groups = (((j.get('data') or {}).get('viewer') or {}).get('accounts') or [{}])[0].get('rumPageloadEventsAdaptiveGroups') or []
        d = cur
        while d <= stop:
            have[d.isoformat()] = {}
            d += dt.timedelta(days=1)
        for g in groups:
            dd = g['dimensions']['date']
            have.setdefault(dd, {})[norm_path(g['dimensions']['requestPath'])] = [int(g['count']), int((g.get('sum') or {}).get('visits') or 0)]
        cur = stop + dt.timedelta(days=1)
    return have, note


# ---------- 2. 연결 ----------
TYPE_RULES = [
    ('블로그', r'블로그|blog'),
    ('계산기', r'계산기|계산표|퇴직금|실업급여|calculator'),
    ('SEO', r'색인|사이트맵|noindex|SEO|구조화|FAQ|제목·설명|내부 ?링크|이웃|alternateName|IndexNow'),
    ('장부', r'장부|ledger|ERP|출퇴근|명세서|견적|발주'),
    ('화면', r'화면|반응형|UI|디자인|모바일|휴대폰|레이아웃'),
    ('새 도구', r'새 도구|추가: |도구 추가|신규'),
    ('수정', r'수정|오류|버그|고침|반영|fix'),
]


def change_types(title):
    t = [n for n, rx in TYPE_RULES if re.search(rx, title, re.I)]
    return t or ['기타']


def file_pages(path, status):
    """바뀐 파일 → 영향받은 페이지. '*'는 사이트 전체."""
    m = re.match(r'tools/([\w-]+)\.html$', path)
    if m:
        return ['/' + m.group(1) + '/'], status == 'added'
    if re.match(r'assets/ledger', path):
        return ['/ledger/'], False
    m = re.match(r'assets/([\w-]+)\.js$', path)
    if m and m.group(1) in ('attend', 'photo-sheet', 'labor-contract', 'calc', 'kwlib'):
        return ['/' + {'calc': 'calculators', 'kwlib': 'keyword/rank'}.get(m.group(1), m.group(1)) + '/'], False
    if path.startswith('src/qna/'):
        return ['/qna/'], False
    if path.startswith('src/blog/'):
        return ['/blog/'], False
    if path in ('build.py', 'site.json') or path.startswith(('assets/common', 'assets/search', 'assets/paste', 'assets/draft', 'src/worker')):
        return ['*'], False
    return [], False


def collect_changes(have):
    """main에 Merge된 PR. 이미 받은 PR은 다시 받지 않는다."""
    if not GH:
        return have
    hdr = {'authorization': 'Bearer ' + GH, 'accept': 'application/vnd.github+json'}
    api = f'https://api.github.com/repos/{REPO}'
    page = 1
    while page <= 10:
        prs = http(f'{api}/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100&page={page}', headers=hdr) or []
        if not prs:
            break
        for pr in prs:
            if not pr.get('merged_at') or str(pr['number']) in have:
                continue
            files = []
            fp = 1
            while fp <= 5:
                fl = http(f'{api}/pulls/{pr["number"]}/files?per_page=100&page={fp}', headers=hdr) or []
                files += fl
                if len(fl) < 100:
                    break
                fp += 1
            pages, new_pages = set(), set()
            for f in files:
                ps, added = file_pages(f['filename'], f.get('status'))
                pages.update(ps)
                if added:
                    new_pages.update(ps)
            merged = dt.datetime.fromisoformat(pr['merged_at'].replace('Z', '+00:00')).astimezone(KST).date()
            body = pr.get('body') or ''
            mo = re.search(r'^owner:\s*(\w+)', body, re.M)
            have[str(pr['number'])] = {'n': pr['number'], 'title': pr['title'][:160], 'merged': merged.isoformat(), 'owner': mo.group(1) if mo else 'claude',
                                       'types': change_types(pr['title']), 'pages': sorted(pages), 'new': sorted(new_pages), 'files': len(files)}
        page += 1
    return have


# ---------- 3. 재기 ----------
def window_sum(daily, page, start, end, idx):
    """[start, end] 날짜 합. 그 기간 날짜가 하나라도 자료에 없으면 None(미측정)."""
    tot, d = 0, start
    while d <= end:
        day = daily.get(d.isoformat())
        if day is None:
            return None
        if page == '*':
            tot += sum(v[idx] for v in day.values())
        else:
            v = day.get(page)
            tot += v[idx] if v else 0
        d += dt.timedelta(days=1)
    return tot


def lift(daily, page, merged, after_days, idx):
    b = window_sum(daily, page, merged - dt.timedelta(days=7), merged - dt.timedelta(days=1), idx)
    a = window_sum(daily, page, merged + dt.timedelta(days=1), merged + dt.timedelta(days=after_days), idx)
    if b is None or a is None:
        return None
    a = a * 7 / after_days  # 7일 기준으로 맞춤
    sb = window_sum(daily, '*', merged - dt.timedelta(days=7), merged - dt.timedelta(days=1), idx)
    sa = window_sum(daily, '*', merged + dt.timedelta(days=1), merged + dt.timedelta(days=after_days), idx) * 7 / after_days
    site = (sa - a + 1) / (sb - b + 1) if page != '*' else 1.0  # 그 페이지를 뺀 나머지 사이트 변화로 보정
    raw = (a + 1) / (b + 1)
    return {'before': b, 'after': round(a, 1), 'lift': round(raw / site - 1, 3), 'site': round(site - 1, 3), 'sample': b + a}


def verdict(m):
    if m is None:
        return '측정 대기'
    if m['sample'] < MIN_SAMPLE or m['before'] < 5:  # 전 기간이 거의 0이면 '새로 생긴 흐름'이라 배율이 의미 없다
        return '미측정(표본 적음)'
    if m['lift'] >= WIN:
        return '효과 있음'
    if m['lift'] <= GOOD:
        return '나빠짐'
    return '변화 없음'


JUDGED = ('효과 있음', '나빠짐', '변화 없음')


def basis_metric(e):
    return e['imp7'] if e.get('basis') == '구글' else e['views7']


def measure(changes, gsc, cf):
    """같은 날 같은 페이지를 바꾼 PR은 하나의 사건으로 묶는다(결과를 여러 번 세지 않게).
    사이트 전체만 바꾼 PR('*')은 비교군이 없어 학습에서 뺀다."""
    ev = {}
    for c in sorted(changes.values(), key=lambda c: c['n']):
        for p in [p for p in c['pages'] if p != '*']:
            e = ev.setdefault((c['merged'], p), {'prs': [], 'titles': [], 'types': set(), 'new': False})
            e['prs'].append(c['n']); e['titles'].append(c['title']); e['types'].update(c['types']); e['new'] = e['new'] or p in c['new']
    out = []
    for (merged_s, p), e in sorted(ev.items()):
        merged = dt.date.fromisoformat(merged_s)
        if True:
            row = {'pr': e['prs'][-1], 'prs': e['prs'], 'title': ' / '.join(t[:40] for t in e['titles'][:3]) + (f' 외 {len(e["titles"]) - 3}건' if len(e['titles']) > 3 else ''),
                   'merged': merged_s, 'types': sorted(e['types']), 'page': p, 'new': e['new']}
            for key, daily, idx in (('views', cf, 0), ('imp', gsc, 0), ('clk', gsc, 1)):
                for n in (3, 7, 28):
                    m = lift(daily, p, merged, n, idx)
                    row[f'{key}{n}'] = m
            # 구글 노출로 판정할 수 있으면 구글을 쓴다(운영자·AI 시험 방문이 섞이지 않음). 아니면 Cloudflare 페이지 보기 = '신호'
            if verdict(row['imp7']) in JUDGED:
                row['basis'], main = '구글', row['imp7']
            else:
                row['basis'], main = 'CF', row['views7']
            row['verdict'] = verdict(main)
            row['early'] = verdict(row['views3'])
            out.append(row)
    return out


# ---------- 4. 배우기 ----------
def learn(effects):
    by = {}
    for e in effects:
        for t in e['types']:
            s = by.setdefault(t, {'n': 0, 'measured': 0, 'google': 0, 'good': 0, 'bad': 0, 'lifts': []})
            s['n'] += 1
            m = basis_metric(e)
            if e['verdict'] in JUDGED:
                s['measured'] += 1
                s['google'] += e.get('basis') == '구글'
                s['lifts'].append(max(-1.0, min(3.0, m['lift'])))  # 한 건이 평균을 끌고 가지 않게 -100%~+300%로 자름
                s['good'] += e['verdict'] == '효과 있음'
                s['bad'] += e['verdict'] == '나빠짐'
    rules = []
    for t, s in by.items():
        ls = sorted(s['lifts'])
        med = ls[len(ls) // 2] if ls else None
        # 표본이 적을수록 0 쪽으로 당긴 점수(빠르게 배우되 한두 건에 휘둘리지 않게)
        score = round(med * len(ls) / (len(ls) + 3), 3) if ls else 0  # 중앙값 × 표본 가중
        rules.append({'type': t, 'changes': s['n'], 'measured': s['measured'], 'measured_google': s['google'], 'good': s['good'], 'bad': s['bad'], 'median_lift': med, 'score': score})
    rules.sort(key=lambda r: -r['score'])
    return rules


def ctr_candidates(gsc, end, days=28):
    tot = {}
    d = end - dt.timedelta(days=days - 1)
    while d <= end:
        for p, v in (gsc.get(d.isoformat()) or {}).items():
            t = tot.setdefault(p, [0, 0, 0.0])
            t[0] += v[0]; t[1] += v[1]; t[2] += v[2] * v[0]
        d += dt.timedelta(days=1)
    out = []
    for p, (imp, clk, pw) in tot.items():
        pos = pw / imp if imp else None
        if imp >= 20 and (clk / imp) < 0.02:
            out.append({'page': p, 'imp': imp, 'clk': clk, 'pos': round(pos, 1) if pos else None})
    return sorted(out, key=lambda x: -x['imp'])[:10]


def weekly(gsc, cf, weeks=4):
    """마지막 자료일부터 7일씩 거꾸로: 구글 노출·클릭, Cloudflare 보기·방문. 자료가 하루라도 없으면 None(미측정)."""
    out = []
    for src, daily, keys in (('구글', gsc, ('imp', 'clk')), ('CF', cf, ('views', 'visits'))):
        if not daily:
            continue
        end = dt.date.fromisoformat(max(daily))
        for w in range(weeks):
            e = end - dt.timedelta(days=7 * w)
            s = e - dt.timedelta(days=6)
            row = {'src': src, 'start': s.isoformat(), 'end': e.isoformat()}
            for i, k in enumerate(keys):
                row[k] = window_sum(daily, '*', s, e, i)
            out.append(row)
    return out


def write_md(rules, effects, cands, cover, notes, weeks=None):
    L = ['# 도구박스 학습 기록 (자동)', '', f'갱신: {dt.datetime.now(KST):%Y-%m-%d %H:%M} KST · 자료: {cover}', '']
    L += ['## 작업 종류별 효과 (Merge 전 7일 vs 뒤 7일, 사이트 전체 변화로 보정)', '',
          '| 종류 | 작업 | 측정됨 | 그중 구글 | 효과 있음 | 나빠짐 | 중앙 변화 | 점수 |', '|---|---|---|---|---|---|---|---|']
    for r in rules:
        L.append(f"| {r['type']} | {r['changes']} | {r['measured']} | {r.get('measured_google', 0)} | {r['good']} | {r['bad']} | {'미측정' if r['median_lift'] is None else format(r['median_lift'], '+.0%')} | {r['score']:+.2f} |")
    L += ['', '작업 = 같은 날 같은 페이지를 바꾼 PR을 묶은 사건 수. 점수 = 중앙 변화 × 측정 수/(측정 수+3): 표본이 적으면 0 쪽으로 당김.',
          '전 7일 페이지 보기가 5 미만이면 미측정(새로 생긴 흐름). 사이트 전체만 바꾼 PR은 비교군이 없어 뺌.',
          '판정 근거: 구글 노출로 판정할 수 있으면 구글, 아니면 Cloudflare 페이지 보기(CF). CF에는 운영자·AI 시험 방문이 섞여 있어(특히 /ledger/) CF만으로 난 판정은 **신호**로만 본다.', '']
    g28 = sum(r['imp'] or 0 for r in (weeks or []) if r['src'] == '구글')
    if weeks and g28 < 100:
        L += [f'> 구글 노출 표본 부족: 최근 4주 노출 {g28}회. 이 표의 판정은 거의 전부 CF 신호다. 확정 규칙으로 쓰지 말 것.', '']
    if weeks:
        L += ['## 주간 추이 (마지막 자료일부터 7일씩)', '', '| 출처 | 기간 | 노출/보기 | 클릭/방문 |', '|---|---|---|---|']
        for r in weeks:
            a, b = (r['imp'], r['clk']) if r['src'] == '구글' else (r['views'], r['visits'])
            L.append(f"| {r['src']} | {r['start'][5:]}~{r['end'][5:]} | {'미측정' if a is None else a} | {'미측정' if b is None else b} |")
        L.append('')
    rec = sorted([e for e in effects if e['verdict'] in ('효과 있음', '나빠짐')], key=lambda e: -abs(basis_metric(e)['lift']))[:12]
    if rec:
        L += ['## 효과가 뚜렷했던 작업', '', '| PR | 날짜 | 페이지 | 판정 | 근거 | 변화 | 전→후(7일) |', '|---|---|---|---|---|---|---|']
        for e in rec:
            m = basis_metric(e)
            v = e['verdict'] if e.get('basis') == '구글' else e['verdict'] + '(신호)'
            L.append(f"| {', '.join('#' + str(x) for x in e['prs'][:4])} {e['title'][:40]} | {e['merged']} | {e['page']} | {v} | {e.get('basis', 'CF')} | {m['lift']:+.0%} | {m['before']}→{m['after']} |")
        L.append('')
    early = [e for e in effects if e['verdict'] == '측정 대기' and e['early'] not in ('측정 대기',)]
    if early:
        L += ['## 초기 신호 (Merge 뒤 3일)', '']
        for e in early[:10]:
            L.append(f"- {', '.join('#' + str(x) for x in e['prs'][:4])} {e['page']}: {e['early']} ({e['views3']['lift']:+.0%})")
        L.append('')
    if cands:
        L += ['## 다음 할 일 후보: 노출은 많은데 클릭이 적은 페이지 (28일)', '', '| 페이지 | 노출 | 클릭 | 평균 순위 |', '|---|---|---|---|']
        for c in cands:
            L.append(f"| {c['page']} | {c['imp']} | {c['clk']} | {c['pos']} |")
        L.append('')
    if notes:
        L += ['## 수집·저장 상태', ''] + ['- ' + n for n in notes] + ['']
    return '\n'.join(L)


def hq_metrics(gsc, cf, today):
    url = os.environ.get('HQ_MCP_URL', '').strip()
    if not url:
        return 'HQ_MCP_URL 없음 — 운영실 숫자 저장 건너뜀'
    m0 = today.replace(day=1)
    imp = sum(v[0] for d, day in gsc.items() if d >= m0.isoformat() for v in day.values())
    vis = sum(v[1] for d, day in cf.items() if d >= m0.isoformat() for v in day.values())
    args = {'doguboxImpressionsMonth': imp}
    if cf:
        args['doguboxVisitsMonth'] = vis
    req = urllib.request.Request(url, data=json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call', 'params': {'name': 'younghak_set_metrics', 'arguments': args}}).encode(),
                                 headers={'content-type': 'application/json', 'accept': 'application/json, text/event-stream', 'user-agent': 'dogubox-learning-loop/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        out = json.loads(r.read().decode('utf-8', 'replace'))
    return '운영실 오류: ' + str(out['error'])[:160] if 'error' in out else f'운영실 숫자 저장: 이번 달 노출 {imp:,}, 방문 {vis:,}'


def main():
    today = dt.datetime.now(KST).date()
    notes = []
    gsc = load('gsc_page_daily.json', {})
    cf = load('cf_path_daily.json', {})
    changes = load('changes.json', {})
    try:
        tok = gsc_token()
        if tok:
            gsc = collect_gsc(tok, gsc, today - dt.timedelta(days=3))
        else:
            notes.append('구글: GSC_SA_JSON 없음')
    except Exception as e:  # noqa: BLE001
        notes.append('구글 수집 실패: ' + str(e)[:160])
    cf, why = collect_cf(cf, today - dt.timedelta(days=1))
    if why:
        notes.append(why)
    try:
        changes = collect_changes(changes)
    except Exception as e:  # noqa: BLE001
        notes.append('PR 수집 실패: ' + str(e)[:160])
    effects = measure(changes, gsc, cf)
    rules = learn(effects)
    cands = ctr_candidates(gsc, today - dt.timedelta(days=3)) if gsc else []
    cover = f"구글 {min(gsc) if gsc else '-'}~{max(gsc) if gsc else '-'}({len(gsc)}일), Cloudflare {min(cf) if cf else '-'}~{max(cf) if cf else '-'}({len(cf)}일), PR {len(changes)}건"
    try:
        notes.append(hq_metrics(gsc, cf, today))
    except Exception as e:  # noqa: BLE001
        notes.append('운영실 저장 실패: ' + str(e)[:160])
    save('gsc_page_daily.json', gsc)
    save('cf_path_daily.json', cf)
    save('changes.json', changes)
    save('effects.json', effects)
    weeks = weekly(gsc, cf)
    save('learning.json', {'updated': today.isoformat(), 'cover': cover, 'rules': rules, 'ctr_candidates': cands, 'weekly': weeks, 'notes': notes})
    md = write_md(rules, effects, cands, cover, notes, weeks)
    with open(os.path.join(DATA, 'LEARNING.md'), 'w', encoding='utf-8') as f:
        f.write(md)
    print(md)


if __name__ == '__main__':
    main()
