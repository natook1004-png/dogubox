#!/usr/bin/env python3
"""도구박스 주간 숫자 보고 (매주 월요일, GitHub Actions).

- 구글 노출·클릭: Search Console API (비밀값 GSC_SA_JSON = 서비스 계정 키 JSON)
- 구글 색인: URL Inspection API로 사이트맵 주소를 하나씩 확인 (하루 2,000건 한도 안)
- 방문: Cloudflare Web Analytics GraphQL (비밀값 CF_API_TOKEN, 권한 Account Analytics: Read)
- 비밀값이 없거나 실패한 항목은 0이 아니라 UNMEASURED로 적는다.
- 결과는 이 저장소에 이슈 1개로 남긴다(같은 주 이슈가 있으면 댓글로).
"""
import datetime as dt, json, os, re, sys, time, urllib.parse, urllib.request, urllib.error

KST = dt.timezone(dt.timedelta(hours=9))
SITE = os.environ.get('GSC_SITE', 'sc-domain:dogubox.kr')
HOST = os.environ.get('SITE_HOST', 'dogubox.kr')
ACCOUNT = os.environ.get('CF_ACCOUNT_ID', '')
REPO = os.environ['GITHUB_REPOSITORY']
GH = os.environ['GITHUB_TOKEN']
GOAL_IMP, GOAL_VISIT = 3000, 1000  # 12-31 판정 기준(월)


def http(url, data=None, headers=None, method=None, timeout=60):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                                 headers={'content-type': 'application/json', **(headers or {})}, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read() or b'null')


def gsc_token():
    raw = os.environ.get('GSC_SA_JSON', '').strip()
    if not raw:
        return None, '비밀값 GSC_SA_JSON 없음'
    try:
        from google.oauth2 import service_account
        from google.auth.transport.requests import Request
        cred = service_account.Credentials.from_service_account_info(
            json.loads(raw), scopes=['https://www.googleapis.com/auth/webmasters.readonly'])
        cred.refresh(Request())
        return cred.token, ''
    except Exception as e:
        return None, '구글 인증 실패: ' + str(e)[:120]


def gsc_perf(tok, start, end, dims=None, limit=10):
    body = {'startDate': start.isoformat(), 'endDate': end.isoformat(), 'rowLimit': limit, 'dataState': 'all'}
    if dims:
        body['dimensions'] = dims
    site = urllib.parse.quote(SITE, safe='')
    return http(f'https://www.googleapis.com/webmasters/v3/sites/{site}/searchAnalytics/query', body,
                {'authorization': 'Bearer ' + tok})


def sitemap_urls():
    # 기본 Python-urllib 표시는 Cloudflare 봇 차단에 걸려 403이 난다 → 이름을 밝힌 UA로 요청
    req = urllib.request.Request(f'https://{HOST}/sitemap.xml', headers={
        'user-agent': 'Mozilla/5.0 (compatible; dogubox-weekly-report/1.0; +https://github.com/natook1004-png/dogubox)',
        'accept': 'application/xml,text/xml;q=0.9,*/*;q=0.8'})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            xml = r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        raise RuntimeError(f'사이트맵 읽기 실패 HTTP {e.code}') from None
    return re.findall(r'<loc>([^<]+)</loc>', xml)


def gsc_index(tok, urls):
    out = {'PASS': 0, 'other': 0, 'error': 0}, {}
    counts, states = out
    for u in urls:
        try:
            j = http('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect',
                     {'inspectionUrl': u, 'siteUrl': SITE}, {'authorization': 'Bearer ' + tok})
            r = (j.get('inspectionResult') or {}).get('indexStatusResult') or {}
            v = r.get('verdict') or 'UNKNOWN'
            counts['PASS' if v == 'PASS' else 'other'] += 1
            st = r.get('coverageState') or v
            states[st] = states.get(st, 0) + 1
        except urllib.error.HTTPError as e:
            counts['error'] += 1
            if e.code == 429:
                break
        time.sleep(0.15)
    return counts, states


def cf_visits(start, end):
    tok = os.environ.get('CF_API_TOKEN', '').strip()
    if not tok or not ACCOUNT:
        return None, '비밀값 CF_API_TOKEN 없음'
    q = ('query($a:String!,$f:AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject){viewer{accounts(filter:{accountTag:$a})'
         '{rumPageloadEventsAdaptiveGroups(limit:1,filter:$f){count sum{visits}}}}}')
    f = {'datetime_geq': start.isoformat() + 'T00:00:00Z', 'datetime_lt': end.isoformat() + 'T00:00:00Z', 'requestHost': HOST}
    try:
        j = http('https://api.cloudflare.com/client/v4/graphql', {'query': q, 'variables': {'a': ACCOUNT, 'f': f}},
                 {'authorization': 'Bearer ' + tok})
        if j.get('errors'):
            return None, 'Cloudflare 오류: ' + str(j['errors'])[:150]
        g = (((j.get('data') or {}).get('viewer') or {}).get('accounts') or [{}])[0].get('rumPageloadEventsAdaptiveGroups') or []
        if not g:
            return {'visits': 0, 'pageviews': 0}, ''
        return {'visits': g[0]['sum']['visits'], 'pageviews': g[0]['count']}, ''
    except Exception as e:
        return None, 'Cloudflare 호출 실패: ' + str(e)[:120]


def fmt(n):
    return 'UNMEASURED' if n is None else f'{n:,}'


def main():
    today = dt.datetime.now(KST).date()
    week = today.isocalendar()
    title = f'주간 숫자 {today.isoformat()} ({week[0]}-W{week[1]:02d})'
    lines, notes = [], []

    tok, why = gsc_token()
    imp7 = clk7 = imp28 = clk28 = None
    top = []
    idx = None
    if tok:
        try:
            e = today - dt.timedelta(days=3)  # 구글 자료는 2~3일 늦음
            r7 = (gsc_perf(tok, e - dt.timedelta(days=6), e).get('rows') or [{}])[0]
            r28 = (gsc_perf(tok, e - dt.timedelta(days=27), e).get('rows') or [{}])[0]
            imp7, clk7 = int(r7.get('impressions', 0)), int(r7.get('clicks', 0))
            imp28, clk28 = int(r28.get('impressions', 0)), int(r28.get('clicks', 0))
            top = gsc_perf(tok, e - dt.timedelta(days=27), e, ['query'], 10).get('rows') or []
        except Exception as ex:
            notes.append('구글 실적 조회 실패: ' + str(ex)[:120])
        try:
            urls = [u for u in sitemap_urls() if u.startswith('https://' + HOST)]
            counts, states = gsc_index(tok, urls)
            idx = (counts, states, len(urls))
        except Exception as ex:
            notes.append('구글 색인 조회 실패: ' + str(ex)[:120])
    else:
        notes.append('구글: ' + why)

    v7, w7 = cf_visits(today - dt.timedelta(days=7), today)
    v30, w30 = cf_visits(today - dt.timedelta(days=30), today)
    if w7:
        notes.append('방문: ' + w7)

    lines.append(f'## {title}\n')
    lines.append('| 항목 | 최근 7일 | 최근 28~30일 | 12-31 목표(월) |')
    lines.append('|---|---|---|---|')
    lines.append(f'| 구글 노출 | {fmt(imp7)} | {fmt(imp28)} | {GOAL_IMP:,} |')
    lines.append(f'| 구글 클릭 | {fmt(clk7)} | {fmt(clk28)} | |')
    lines.append(f'| 방문(Cloudflare) | {fmt(v7 and v7["visits"])} | {fmt(v30 and v30["visits"])} | {GOAL_VISIT:,} |')
    lines.append(f'| 페이지 보기 | {fmt(v7 and v7["pageviews"])} | {fmt(v30 and v30["pageviews"])} | |')
    if idx:
        counts, states, n = idx
        lines.append(f'\n**구글 색인:** 사이트맵 {n}개 중 색인됨 {counts["PASS"]}개, 아님 {counts["other"]}개, 조회 실패 {counts["error"]}개')
        lines.append('\n' + '\n'.join(f'- {k}: {v}' for k, v in sorted(states.items(), key=lambda x: -x[1])))
    else:
        lines.append('\n**구글 색인:** UNMEASURED')
    if top:
        lines.append('\n**구글 검색어 상위 10 (28일, 노출순)**\n')
        lines.append('| 검색어 | 노출 | 클릭 | 평균 순위 |\n|---|---|---|---|')
        for r in top:
            lines.append(f'| {r["keys"][0]} | {int(r["impressions"])} | {int(r["clicks"])} | {r["position"]:.1f} |')
    lines.append('\n**네이버:** API가 없어 서치어드바이저 화면으로 사람이 확인(콘텐츠 노출/클릭, 사이트 진단 색인 수).')
    if notes:
        lines.append('\n**측정 못 한 것:**\n' + '\n'.join('- ' + n for n in notes))
    lines.append('\n<sub>자동 생성: .github/workflows/weekly-report.yml · 측정 못 한 값은 0이 아니라 UNMEASURED</sub>')
    body = '\n'.join(lines)
    print(body)

    api = f'https://api.github.com/repos/{REPO}'
    hdr = {'authorization': 'Bearer ' + GH, 'accept': 'application/vnd.github+json'}
    if os.environ.get('DRY_RUN') == '1':
        return
    found = http(f'{api}/issues?state=all&labels=weekly-report&per_page=10', headers=hdr)
    same = [i for i in (found or []) if i.get('title', '').endswith(f'W{week[1]:02d})')]
    if same:
        http(f'{api}/issues/{same[0]["number"]}/comments', {'body': body}, hdr)
    else:
        http(f'{api}/issues', {'title': title, 'body': body, 'labels': ['weekly-report']}, hdr)


if __name__ == '__main__':
    main()
