"""학습 루프 계산 시험 (네트워크 없음)"""
import datetime as dt, importlib.util, os, sys, tempfile, json
os.environ['DATA_DIR'] = tempfile.mkdtemp()
spec = importlib.util.spec_from_file_location('ll', os.path.join(os.path.dirname(__file__), '..', '.github', 'scripts', 'learning_loop.py'))
ll = importlib.util.module_from_spec(spec); spec.loader.exec_module(ll)
fails = 0
def ok(c, m):
    global fails
    print(('통과: ' if c else '실패: ') + m); fails += 0 if c else 1

# 파일 → 페이지
ok(ll.file_pages('tools/severance-pay.html', 'added') == (['/severance-pay/'], True), '새 도구 파일 → 새 페이지')
ok(ll.file_pages('assets/ledger.js', 'modified') == (['/ledger/'], False), '장부 파일 → /ledger/')
ok(ll.file_pages('build.py', 'modified')[0] == ['*'], 'build.py → 사이트 전체')
ok(ll.change_types('실업급여·퇴직금 계산표(SEO)') == ['계산기', 'SEO'], '작업 종류 분류')
ok(ll.norm_path('https://dogubox.kr/pdf-merge') == '/pdf-merge/', '주소 정리')

# 효과: /a/ 페이지는 Merge 뒤 3배, 사이트 나머지는 그대로
base = dt.date(2026, 10, 1)
cf, gsc = {}, {}
for i in range(40):
    d = (base + dt.timedelta(days=i)).isoformat()
    after = i > 15
    cf[d] = {'/a/': [30 if after else 10, 5], '/b/': [100, 50], '/c/': [2, 1], '/z/': [500, 100]}
    gsc[d] = {'/a/': [60 if after else 20, 0, 8.0], '/b/': [5, 1, 3.0]}
changes = {'1': {'n': 1, 'title': '계산기 새로', 'merged': (base + dt.timedelta(days=15)).isoformat(), 'types': ['계산기'], 'pages': ['/a/'], 'new': []},
           '2': {'n': 2, 'title': '화면 수정', 'merged': (base + dt.timedelta(days=15)).isoformat(), 'types': ['화면'], 'pages': ['/b/'], 'new': []},
           '3': {'n': 3, 'title': '블로그', 'merged': (base + dt.timedelta(days=15)).isoformat(), 'types': ['블로그'], 'pages': ['/c/'], 'new': []},
           '4': {'n': 4, 'title': '최근', 'merged': (base + dt.timedelta(days=38)).isoformat(), 'types': ['SEO'], 'pages': ['/a/'], 'new': []}}
eff = {e['pr']: e for e in ll.measure(changes, gsc, cf)}
ok(eff[1]['verdict'] == '효과 있음' and eff[1]['views7']['lift'] > 1, '3배 늘어난 페이지 = 효과 있음 ' + str(eff[1]['views7']['lift']))
ok(eff[2]['verdict'] == '나빠짐' or eff[2]['verdict'] == '변화 없음', '그대로인 페이지는 사이트 보정 뒤 효과 없음 → ' + eff[2]['verdict'])
ok(eff[3]['verdict'] == '변화 없음' or eff[3]['verdict'].startswith('미측정'), '표본 적은 페이지 → ' + eff[3]['verdict'])
ok(eff[4]['verdict'] == '측정 대기' and eff[4]['views28'] is None, '자료가 아직 없는 기간은 측정 대기(0 아님)')
same = {'5': {'n': 5, 'title': 'x', 'merged': (base + dt.timedelta(days=15)).isoformat(), 'types': ['장부'], 'pages': ['/a/', '*'], 'new': []}, '6': {'n': 6, 'title': 'y', 'merged': (base + dt.timedelta(days=15)).isoformat(), 'types': ['화면'], 'pages': ['/a/'], 'new': []}}
ev = ll.measure(same, gsc, cf)
ok(len(ev) == 1 and ev[0]['prs'] == [5, 6] and ev[0]['types'] == ['장부', '화면'], '같은 날 같은 페이지 PR 2건 → 사건 1개, 사이트 전체(*)는 뺌')
rules = ll.learn(list(eff.values()))
ok(rules[0]['type'] == '계산기' and rules[0]['good'] == 1, '작업 종류 순위 1위 = 계산기')
cands = ll.ctr_candidates(gsc, base + dt.timedelta(days=39))
ok(any(c['page'] == '/a/' for c in cands) and not any(c['page'] == '/b/' for c in cands), '노출 많고 클릭 0인 페이지만 후보')
md = ll.write_md(rules, list(eff.values()), cands, 'test', [])
ok('작업 종류별 효과' in md and '| 계산기 |' in md, '요약 문서 생성')

# 구글 노출로 판정 가능하면 구글이 근거, 아니면 CF(신호)
ok(eff[1]['basis'] == '구글', '구글 노출 20/일 → 구글 근거 ' + eff[1]['basis'])
g2 = {d: {'/a/': [0, 0, 0.0]} for d in gsc}
e2 = {e['pr']: e for e in ll.measure(changes, g2, cf)}
ok(e2[1]['basis'] == 'CF' and e2[1]['verdict'] == '효과 있음', '구글 노출 0 → CF 근거로 판정 ' + e2[1]['basis'])
r2 = ll.learn(list(e2.values()))
ok(all(r['measured_google'] == 0 for r in r2), '구글 근거 수 0으로 집계')
# 구글은 그대로인데 CF만 3배 → 구글 근거로 '효과 없음' (시험 방문이 판정을 끌지 않게)
g3 = {d: {'/a/': [20, 0, 8.0], '/b/': [20, 1, 3.0], '/z/': [50, 0, 5.0]} for d in gsc}
e3 = {e['pr']: e for e in ll.measure(changes, g3, cf)}
ok(e3[1]['basis'] == '구글' and e3[1]['verdict'] == '변화 없음', 'CF만 늘고 구글 그대로 → 구글 판정 변화 없음 ' + e3[1]['verdict'])
wk = ll.weekly(gsc, cf)
ok(len(wk) == 8 and wk[0]['src'] == '구글' and wk[0]['imp'] == 7 * 65 and wk[4]['views'] == 7 * 632, '주간 추이 4주 × 2출처 ' + str(wk[0]))
md2 = ll.write_md(r2, list(e2.values()), [], 'test', ['운영실 숫자 저장: 이번 달 노출 1, 방문 2'], ll.weekly(g2, cf))
ok('구글 노출 표본 부족' in md2 and '(신호)' in md2 and '주간 추이' in md2 and '수집·저장 상태' in md2, '구글 표본 부족 경고·CF 신호 표시·주간 추이')
print('실패 %d' % fails if fails else '모두 통과'); sys.exit(1 if fails else 0)
