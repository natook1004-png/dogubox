"""구글에만 숨기는 쪽(build_google.py)이 의도한 쪽에만 붙고, 네이버·빙·다음과 사이트 이용에는 영향이 없는지 확인 (2026-12-25)."""
import json
import pathlib
import re
import shutil
import subprocess
import sys

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
TAG = '<meta name="googlebot" content="noindex">'
LANGS = ['en', 'ja', 'zh-cn', 'zh-tw', 'es', 'pt', 'id', 'hi']
# 2026-12-25 서치콘솔에서 색인돼 있던 8쪽. 여기에 표시가 붙으면 남은 색인까지 잃는다.
INDEXED = ['/', '/en/', '/ja/', '/pt/', '/es/', '/dojang/', '/sign/', '/gif-maker/']
CORE = ['/pdf-merge/', '/pdf-compress/', '/pdf-split/', '/pdf-to-word/', '/word-to-pdf/', '/pdf-sign/', '/stamp-transparent/', '/quotation/',
        '/ledger/', '/labor-contract/', '/severance-pay/', '/tools/', '/pdf-tools/', '/calculators/', '/forms/', '/keyword/rank/', '/about/']
# 검색이 많아 숨기지 않고 내용을 채우기로 한 얇은 도구 13쪽
KEEP = ['/salary-calculator/', '/date-calculator/', '/dday-calculator/', '/age-calculator/', '/pyeong-calculator/', '/vat-calculator/', '/resume-builder/',
        '/unit-converter/', '/bmi-calorie/', '/power-of-attorney/', '/bg-cutout/', '/written-apology/', '/incident-report/']

RUN = r"""
import {pathToFileURL} from 'node:url';
globalThis.caches = {default: {match: async () => undefined, put: async () => {}}};
globalThis.fetch = async () => { throw new Error('외부 요청 금지'); };
const mod = await import(pathToFileURL(process.argv[2]).href);
const out = {};
for (const p of JSON.parse(process.argv[3])) {
  const r = await mod.default.fetch(new Request('https://dogubox.kr' + p), {}, {waitUntil() {}});
  out[p] = {status: r.status, robots: r.headers.get('x-robots-tag') || '', body: await r.text()};
}
console.log(JSON.stringify(out));
"""


@pytest.fixture(scope='module')
def built(tmp_path_factory):
    subprocess.run(['python3', '-W', 'ignore', 'build.py'], cwd=ROOT, check=True, capture_output=True)
    worker = (ROOT / 'deploy' / 'worker.js').read_text(encoding='utf-8')
    pages = json.loads(re.search(r'^const PAGES = (\{.*\});$', worker, re.M).group(1))
    tmp = tmp_path_factory.mktemp('worker')
    (tmp / 'worker.mjs').write_text(worker, encoding='utf-8')
    (tmp / 'run.mjs').write_text(RUN, encoding='utf-8')

    def ask(*paths):
        res = subprocess.run([shutil.which('node'), str(tmp / 'run.mjs'), str(tmp / 'worker.mjs'), json.dumps(paths)], capture_output=True, text=True)
        assert res.returncode == 0, res.stderr[-800:]
        return json.loads(res.stdout)
    return pages, ask


def lang_of(path):
    first = path.strip('/').split('/')[0]
    return first if first in LANGS else ''


def test_only_intended_pages_are_hidden(built):
    from build_google import GOOGLE_HIDDEN_TOOLS
    pages, _ = built
    hidden = {p for p, h in pages.items() if TAG in h}
    inner = {p for p in pages if lang_of(p) and p != f'/{lang_of(p)}/'}
    assert len(inner) == 232 and len(GOOGLE_HIDDEN_TOOLS) == 16
    assert hidden == inner | {f'/{s}/' for s in GOOGLE_HIDDEN_TOOLS}
    assert all(h.count(TAG) == 1 for p, h in pages.items() if p in hidden)


def test_indexed_core_and_kept_pages_stay_open(built):
    pages, _ = built
    for p in INDEXED + [f'/{c}/' for c in LANGS] + CORE + KEEP:
        assert TAG not in pages[p] and 'noindex' not in pages[p], p


def test_other_search_engines_see_no_change(built):
    pages, ask = built
    general = {p for p, h in pages.items() if re.search(r'<meta name="robots" content="[^"]*noindex', h)}
    assert general == {'/attend/', '/keyword/saved/'}, '모든 검색엔진용 noindex 는 늘리지 않는다'
    r = ask('/robots.txt', '/en/pdf-merge/', '/cost-calculator/')
    disallow = {x.split(':', 1)[1].strip() for x in r['/robots.txt']['body'].splitlines() if x.startswith('Disallow')}
    assert disallow == {'/admin/', '/api/', '/auth/', '/blog/draft/', '/blog/_review/', '/*?demo='}, 'robots.txt 로 막으면 구글이 표시를 못 읽는다'
    for p in ('/en/pdf-merge/', '/cost-calculator/'):
        assert r[p]['status'] == 200 and TAG in r[p]['body'] and not r[p]['robots'], p


def test_language_pairs_do_not_point_at_hidden_pages(built):
    pages, ask = built
    for p, h in pages.items():
        links = re.findall(r'<link rel="alternate" hreflang="[^"]+" href="https://dogubox\.kr([^"]*)"', h)
        if p == '/' or p.strip('/') in LANGS:
            assert sorted(links) == sorted(['/', '/'] + [f'/{c}/' for c in LANGS]), p
        else:
            assert not links, p
    xml = ask('/sitemap.xml')['/sitemap.xml']['body']
    alts = re.findall(r'<xhtml:link [^>]*href="https://dogubox\.kr([^"]*)"', xml)
    assert sorted(alts) == sorted(['/', '/'] + [f'/{c}/' for c in LANGS])


def test_sitemap_keeps_korean_addresses(built):
    """사이트맵은 네이버·빙도 읽는다. 구글에만 숨기는 쪽을 여기서 빼면 다른 검색엔진까지 영향을 받는다."""
    from build_google import GOOGLE_HIDDEN_TOOLS
    pages, ask = built
    xml = ask('/sitemap.xml')['/sitemap.xml']['body']
    locs = set(re.findall(r'<loc>https://dogubox\.kr([^<]*)</loc>', xml))
    skip = {'/slack-webhook/', '/crm-erp-sync/', '/schema-validator/', '/attend/', '/keyword/saved/'}
    assert {p for p in pages if not lang_of(p)} - skip <= locs
    assert {f'/{s}/' for s in GOOGLE_HIDDEN_TOOLS} - skip <= locs
    assert not [p for p in locs if lang_of(p)]


def test_admin_list_does_not_ask_to_index_hidden_pages():
    src = (ROOT / 'src/seo/seo.js').read_text(encoding='utf-8')
    names = '\n'.join(re.findall(r'^const (?:SEO_LANG|seoHidden|seoCore) = .*$', src, re.M))
    js = ('const PAGES = {"/a/": "<head>", "/b/": ' + json.dumps(TAG) + ', "/en/": ""}; const PAGE_HASH = {"/a/": 1, "/b/": 1, "/en/": 1, "/qna/": 1};\n'
          + names + '\nconsole.log(JSON.stringify(seoCore()))')
    out = subprocess.run([shutil.which('node'), '-e', js], capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == ['/a/', '/qna/']
