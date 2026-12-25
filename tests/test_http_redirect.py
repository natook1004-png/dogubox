"""http 주소를 https로 넘기는지, 넘기면 안 되는 요청은 그대로인지 확인 (2026-12-25).

빌드된 deploy/worker.js 를 node 로 실제 실행해 응답을 본다. 저장소(KV·D1)는 연결하지 않고 외부 요청은 막는다.
"""
import json
import pathlib
import shutil
import subprocess

import pytest

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = 'http://dogubox.kr'

RUN = r"""
import {pathToFileURL} from 'node:url';
globalThis.caches = {default: {match: async () => undefined, put: async () => {}}};
globalThis.fetch = async () => { throw new Error('외부 요청 금지'); };
const mod = await import(pathToFileURL(process.argv[2]).href);
const out = [];
for (const c of JSON.parse(process.argv[3])) {
  const req = new Request(c.url, {method: c.method || 'GET', headers: c.headers || {}, body: c.body});
  const r = await mod.default.fetch(req, {}, {waitUntil() {}});
  out.push({status: r.status, location: r.headers.get('location') || '', robots: r.headers.get('x-robots-tag') || ''});
}
console.log(JSON.stringify(out));
"""


@pytest.fixture(scope='module')
def ask(tmp_path_factory):
    node = shutil.which('node')
    assert node, 'node 필요 (GitHub ubuntu-latest 기본 포함)'
    subprocess.run(['python3', '-W', 'ignore', 'build.py'], cwd=ROOT, check=True, capture_output=True)
    tmp = tmp_path_factory.mktemp('worker')
    shutil.copy(ROOT / 'deploy' / 'worker.js', tmp / 'worker.mjs')
    (tmp / 'run.mjs').write_text(RUN, encoding='utf-8')

    def go(*cases):
        res = subprocess.run([node, str(tmp / 'run.mjs'), str(tmp / 'worker.mjs'), json.dumps(cases)], capture_output=True, text=True)
        assert res.returncode == 0, res.stderr[-800:]
        return json.loads(res.stdout)
    return go


def test_http_pages_move_to_https_with_path_and_query(ask):
    paths = ['/', '/pdf-merge/', '/pdf-merge', '/en/pdf-sign/', '/?q=%EB%8F%84%EC%9E%A5', '/keyword/rank/?view=kw&q=a%26b',
             '/robots.txt', '/sitemap.xml', '/ads.txt', '/blog/', '/keyword/', '/guide/', '/no-such-page/']
    for path, r in zip(paths, ask(*[{'url': SITE + p} for p in paths])):
        assert (r['status'], r['location']) == (301, 'https://dogubox.kr' + path), path


def test_no_loop_and_https_unchanged(ask):
    first, = ask({'url': SITE + '/pdf-merge/?a=1'})
    second, page, forwarded = ask({'url': first['location']}, {'url': 'https://dogubox.kr/'},
                                  {'url': SITE + '/pdf-merge/', 'headers': {'x-forwarded-proto': 'https'}})
    assert second['status'] == 200 and page['status'] == 200
    assert forwarded['status'] == 200, 'https 로 온 방문을 다시 넘기면 되돌이가 생긴다'


def test_alias_hosts_go_to_primary_in_one_hop(ask):
    hosts = ['www.dogubox.kr', 'xn--2e0b83jnsenyc.kr', 'www.xn--2e0b83jnsenyc.kr']
    cases = [{'url': f'{s}://{h}/pdf-merge/?a=1'} for h in hosts for s in ('http', 'https')]
    for c, r in zip(cases, ask(*cases)):
        assert (r['status'], r['location']) == (301, 'https://dogubox.kr/pdf-merge/?a=1'), c['url']


def test_post_keeps_method_and_https_api_is_untouched(ask):
    plain, secure = ask({'url': SITE + '/api/blog/ingest', 'method': 'POST', 'body': '{}'},
                        {'url': 'https://dogubox.kr/api/blog/ingest', 'method': 'POST', 'body': '{}'})
    assert (plain['status'], plain['location']) == (308, 'https://dogubox.kr/api/blog/ingest')
    assert secure['status'] not in (301, 302, 307, 308)


def test_preview_and_certificate_paths_stay(ask):
    preview, cert = ask({'url': 'http://abc-dogubox.example.workers.dev/pdf-merge/'},
                        {'url': SITE + '/.well-known/acme-challenge/x'})
    assert preview['status'] == 200 and 'noindex' in preview['robots']
    assert cert['status'] == 404 and not cert['location']
