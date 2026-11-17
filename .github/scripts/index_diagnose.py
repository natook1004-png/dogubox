#!/usr/bin/env python3
"""도구박스 색인 원인 진단 (GitHub Actions, 읽기 전용).

1) 홈부터 사이트 안 링크를 따라 크롤링 → 주소마다 상태·제목·대표주소·noindex·본문 글자 수·받는 내부 링크 수
2) 사이트맵 주소마다 구글 URL 검사 API → 색인 상태·마지막 크롤링·구글이 고른 대표주소
3) 서치콘솔 사이트맵 API → 구글이 사이트맵을 언제 읽었는지
결과: 원인표 CSV(작업 결과물) + 이슈 댓글 요약. 아무것도 바꾸지 않는다.
"""
import collections, csv, datetime as dt, html.parser, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request

SITE = os.environ.get('GSC_SITE', 'sc-domain:dogubox.kr')
HOST = os.environ.get('SITE_HOST', 'dogubox.kr')
ORIGIN = os.environ.get('SITE_ORIGIN', f'https://{HOST}')
MAX_PAGES = int(os.environ.get('MAX_PAGES', '600'))
SKIP_GSC = os.environ.get('SKIP_GSC') == '1'
OUT = os.environ.get('OUT_CSV', 'index-diagnose.csv')
UA = 'Mozilla/5.0 (compatible; dogubox-index-diagnose/1.0; +https://github.com/natook1004-png/dogubox)'
THIN = 600  # 본문 글자 수(공백 제외) 이 아래면 얇은 페이지로 본다
SKIP_PREFIX = ('/api/', '/admin', '/cdn-cgi/', '/assets/', '/ledger/app')


def get(url, timeout=30):
    req = urllib.request.Request(url, headers={'user-agent': UA, 'accept': 'text/html,application/xml;q=0.9,*/*;q=0.8'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.geturl(), r.headers.get('content-type', ''), r.headers.get('x-robots-tag', ''), r.read(3_000_000).decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, url, '', '', ''
    except Exception as e:
        return 0, url, '', '', str(e)[:80]


class Page(html.parser.HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title, self.canonical, self.robots, self.links, self.h1 = '', '', '', [], ''
        self._in, self._skip, self.text = None, 0, []

    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag == 'a' and a.get('href'):
            self.links.append(a['href'])
        elif tag == 'link' and (a.get('rel') or '').lower() == 'canonical':
            self.canonical = a.get('href') or ''
        elif tag == 'meta' and (a.get('name') or '').lower() == 'robots':
            self.robots = a.get('content') or ''
        elif tag in ('title', 'h1'):
            self._in = tag
        if tag in ('script', 'style', 'noscript', 'template'):
            self._skip += 1

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'noscript', 'template') and self._skip:
            self._skip -= 1
        if tag == self._in:
            self._in = None

    def handle_data(self, d):
        if self._in == 'title':
            self.title += d
        elif self._in == 'h1':
            self.h1 += d
        if not self._skip:
            self.text.append(d)


def norm(u, base):
    u = urllib.parse.urljoin(base, u.strip())
    p = urllib.parse.urlsplit(u)
    if p.scheme not in ('http', 'https') or p.netloc != urllib.parse.urlsplit(ORIGIN).netloc:
        return None
    path = p.path or '/'
    if path.startswith(SKIP_PREFIX) or re.search(r'\.(png|jpe?g|gif|webp|svg|ico|css|js|pdf|xml|txt|json|zip)$', path, re.I):
        return None
    return urllib.parse.urlunsplit((p.scheme, p.netloc, path, '', ''))  # 쿼리·조각 제거


def crawl(seeds):
    pages, inlinks = {}, collections.defaultdict(set)
    queue, seen = list(seeds), set(seeds)
    while queue and len(pages) < MAX_PAGES:
        u = queue.pop(0)
        st, final, ctype, xrobots, body = get(u)
        info = {'status': st, 'final': final, 'title': '', 'h1': '', 'canonical': '', 'noindex': 'noindex' in xrobots.lower(), 'chars': 0, 'outlinks': 0}
        if st == 200 and 'html' in ctype:
            p = Page()
            try:
                p.feed(body)
            except Exception:
                pass
            info.update(title=re.sub(r'\s+', ' ', p.title).strip(), h1=re.sub(r'\s+', ' ', p.h1).strip(),
                        canonical=p.canonical, noindex=info['noindex'] or 'noindex' in p.robots.lower(),
                        chars=len(re.sub(r'\s+', '', ''.join(p.text))))
            outs = {n for n in (norm(h, final) for h in p.links) if n and n != u}
            info['outlinks'] = len(outs)
            for n in outs:
                inlinks[n].add(u)
                if n not in seen:
                    seen.add(n)
                    queue.append(n)
        pages[u] = info
        time.sleep(0.2)
    return pages, inlinks


def sitemap_urls():
    st, _, _, _, xml = get(ORIGIN + '/sitemap.xml')
    if st != 200:
        raise RuntimeError(f'사이트맵 읽기 실패 HTTP {st}')
    urls = re.findall(r'<loc>([^<]+)</loc>', xml)
    out = []
    for u in urls:
        if '<sitemap>' in xml and u.endswith('.xml'):
            st2, _, _, _, x2 = get(u)
            out += re.findall(r'<loc>([^<]+)</loc>', x2) if st2 == 200 else []
        else:
            out.append(u)
    return [u for u in dict.fromkeys(out) if u.startswith(ORIGIN)]


def gsc_token():
    raw = os.environ.get('GSC_SA_JSON', '').strip()
    if not raw or SKIP_GSC:
        return None
    from google.oauth2 import service_account
    from google.auth.transport.requests import Request
    c = service_account.Credentials.from_service_account_info(json.loads(raw), scopes=['https://www.googleapis.com/auth/webmasters.readonly'])
    c.refresh(Request())
    return c.token


def api(url, tok, data=None):
    req = urllib.request.Request(url, data=json.dumps(data).encode() if data is not None else None,
                                 headers={'authorization': 'Bearer ' + tok, 'content-type': 'application/json'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b'{}')


def inspect(tok, urls):
    res = {}
    for u in urls:
        try:
            j = api('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', tok, {'inspectionUrl': u, 'siteUrl': SITE})
            r = (j.get('inspectionResult') or {}).get('indexStatusResult') or {}
            res[u] = {'coverage': r.get('coverageState', ''), 'lastCrawl': (r.get('lastCrawlTime') or '')[:10],
                      'fetch': r.get('pageFetchState', ''), 'googleCanonical': r.get('googleCanonical', ''),
                      'referring': len(r.get('referringUrls') or [])}
        except urllib.error.HTTPError as e:
            res[u] = {'coverage': f'API 오류 {e.code}'}
            if e.code == 429:
                break
        time.sleep(0.15)
    return res


def sitemaps_status(tok):
    try:
        j = api('https://www.googleapis.com/webmasters/v3/sites/' + urllib.parse.quote(SITE, safe='') + '/sitemaps', tok)
        out = []
        for s in j.get('sitemap', []):
            sub = sum(int(c.get('submitted', 0) or 0) for c in s.get('contents', []))
            out.append(f"{s.get('path')} · 마지막 읽음 {str(s.get('lastDownloaded', '-'))[:10]} · 제출 {sub} · 오류 {s.get('errors', 0)} · 경고 {s.get('warnings', 0)}")
        return out or ['등록된 사이트맵 없음']
    except Exception as e:
        return ['사이트맵 조회 실패: ' + str(e)[:80]]


def main():
    sm = sitemap_urls()
    pages, inlinks = crawl([ORIGIN + '/'])
    # 크롤로 못 닿은 사이트맵 주소도 상태를 보려고 직접 한 번씩 읽는다
    for u in sm:
        if u not in pages:
            st, final, ctype, xr, body = get(u)
            p = Page()
            try:
                p.feed(body)
            except Exception:
                pass
            pages[u] = {'status': st, 'final': final, 'title': re.sub(r'\s+', ' ', p.title).strip(), 'h1': '',
                        'canonical': p.canonical, 'noindex': 'noindex' in (xr + p.robots).lower(),
                        'chars': len(re.sub(r'\s+', '', ''.join(p.text))), 'outlinks': 0}
            time.sleep(0.2)
    tok = None
    try:
        tok = gsc_token()
    except Exception as e:
        print('구글 인증 실패:', str(e)[:100])
    ins = inspect(tok, sm) if tok else {}
    smaps = sitemaps_status(tok) if tok else ['UNMEASURED (구글 비밀값 없음)']

    titles = collections.Counter(pages[u]['title'] for u in sm if pages.get(u, {}).get('title'))
    rows = []
    for u in sm:
        p, g = pages.get(u, {}), ins.get(u, {})
        n_in = len(inlinks.get(u, ()))
        canon = p.get('canonical', '')
        canon_abs = urllib.parse.urljoin(u, canon) if canon else ''
        reasons = []
        if p.get('status') != 200:
            reasons.append(f"응답 {p.get('status')}")
        if p.get('final') and p.get('final') != u:
            reasons.append('넘겨주기(리디렉션)')
        if p.get('noindex'):
            reasons.append('noindex')
        if canon_abs and canon_abs != u:
            reasons.append('대표주소 다름')
        if n_in == 0 and u != ORIGIN + '/':
            reasons.append('내부 링크 0(고아)')
        elif n_in <= 2 and u != ORIGIN + '/':
            reasons.append(f'내부 링크 적음({n_in})')
        if p.get('chars', 0) < THIN:
            reasons.append(f"본문 얇음({p.get('chars', 0)}자)")
        if titles.get(p.get('title', ''), 0) > 1:
            reasons.append('제목 중복')
        if g.get('googleCanonical') and g['googleCanonical'] != u:
            reasons.append('구글이 다른 주소를 대표로 고름')
        rows.append({'url': u, 'coverage': g.get('coverage', 'UNMEASURED'), 'lastCrawl': g.get('lastCrawl', ''),
                     'inlinks': n_in, 'chars': p.get('chars', 0), 'status': p.get('status'), 'title': p.get('title', ''),
                     'canonical': canon, 'googleCanonical': g.get('googleCanonical', ''), 'reasons': ' / '.join(reasons)})

    with open(OUT, 'w', newline='', encoding='utf-8-sig') as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()) if rows else ['url'])
        w.writeheader()
        w.writerows(rows)

    # 요약
    cov = collections.Counter(r['coverage'] for r in rows)
    rc = collections.Counter()
    for r in rows:
        for x in r['reasons'].split(' / '):
            if x:
                rc[re.sub(r'\(\d+자?\)', '', x)] += 1
    by_cov = collections.defaultdict(collections.Counter)
    for r in rows:
        for x in r['reasons'].split(' / '):
            if x:
                by_cov[r['coverage']][re.sub(r'\(\d+자?\)', '', x)] += 1
    orphans = [r['url'].replace(ORIGIN, '') for r in rows if '고아' in r['reasons']]
    thin = sorted((r for r in rows if '얇음' in r['reasons']), key=lambda r: r['chars'])
    dup = [t for t, c in titles.items() if c > 1]
    lines = [f'## 색인 원인 진단 {dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")} KST', '',
             f'사이트맵 {len(sm)}개 · 크롤로 찾은 페이지 {sum(1 for u in pages if pages[u].get("status") == 200)}개 (홈에서 링크 따라감)', '',
             '**구글 사이트맵 상태**', *['- ' + s for s in smaps], '',
             '**구글 색인 상태**', *[f'- {k}: {v}' for k, v in cov.most_common()], '',
             '**원인 (주소 수, 한 주소에 여러 개 가능)**', *[f'- {k}: {v}' for k, v in rc.most_common()], '',
             '**색인 상태별 원인**']
    for c, cnt in by_cov.items():
        lines.append(f'- {c}: ' + ', '.join(f'{k} {v}' for k, v in cnt.most_common(4)))
    lines += ['', f'**고아 페이지 예시 ({len(orphans)}개 중 15개)**', ', '.join(orphans[:15]) or '없음', '',
              f'**가장 얇은 페이지 10개**', *[f"- {r['url'].replace(ORIGIN, '')} {r['chars']}자" for r in thin[:10]], '',
              f'**중복 제목 {len(dup)}종**: ' + (' / '.join(dup[:8]) or '없음'), '',
              '<sub>전체 원인표: 이 실행의 결과물(Artifacts) index-diagnose.csv · 읽기 전용 진단</sub>']
    md = '\n'.join(lines)
    print(md)
    with open(os.environ.get('SUMMARY_MD', 'index-diagnose.md'), 'w', encoding='utf-8') as f:
        f.write(md)


if __name__ == '__main__':
    main()
