"""learned_rules.py 시험: 상한 40, 중복 제거, 숫자 규칙 표본 기준, 운영실 '규칙:' 줄 추출."""
import importlib.util, json, os, sys, tempfile
d = tempfile.mkdtemp()
spec = importlib.util.spec_from_file_location('lr', os.path.join(os.path.dirname(__file__), '..', '.github', 'scripts', 'learned_rules.py'))
os.environ['DATA_DIR'] = d; os.environ['RULES_SRC'] = os.path.join(d, 'r.jsonl'); os.environ['HQ_MCP_URL'] = 'http://x'
lr = importlib.util.module_from_spec(spec); spec.loader.exec_module(lr)
json.dump({'updated': '2026-11-23', 'rules': [{'type': '화면', 'measured': 12, 'median_lift': -0.6, 'score': -0.4, 'good': 0, 'bad': 5},
                                             {'type': '장부', 'measured': 11, 'measured_google': 10, 'median_lift': -0.5, 'score': -0.4, 'good': 0, 'bad': 6},
                                             {'type': '계산기', 'measured': 6, 'median_lift': 0.5, 'score': 0, 'good': 0, 'bad': 0}]}, open(os.path.join(d, 'learning.json'), 'w'))
with open(os.environ['RULES_SRC'], 'w') as f:
    for i in range(50): f.write(json.dumps({'date': f'2026-10-{i % 28 + 1:02d}', 'tag': 't', 'if': f'조건{i}', 'then': f'행동{i}'}, ensure_ascii=False) + '\n')
    f.write(json.dumps({'date': '2026-11-30', 'tag': 't', 'if': 'x', 'then': '행동1'}, ensure_ascii=False) + '\n')  # 중복
    f.write('깨진 줄\n')
def fake(url, name, args):
    if name == 'younghak_list_tasks':
        return {'tasks': [{'id': 'a', 'title': '정비', 'status': '완료', 'hasResult': True, 'updatedAt': lr.TODAY.isoformat()}]}
    return {'result': '점검 끝\n- 규칙: 배포 전에 health를 본다\n그 외'}
lr.hq_call = fake
n, note = lr.build()
md = open(os.path.join(d, 'LEARNED_RULES.md'), encoding='utf-8').read()
fails = []
def check(c, m):
    print(('통과' if c else '실패') + ': ' + m)
    if not c: fails.append(m)
import re
check(n == 40, f'상한 40 ({n})')
check("'화면' 작업" in md and "'계산기'" not in md, '숫자 규칙은 측정 10건 이상만')
check(re.search(r"'화면' 작업을 할 때 -> 효과 판단 보류\(구글 근거 부족", md) is not None, '구글 근거 10건 미만(CF뿐)이면 줄이기 규칙 안 만듦')
check(re.search(r"'장부' 작업을 할 때 -> 효과가 확인될 때까지 줄이고", md) is not None, '구글 근거 10건 이상이면 숫자 규칙 그대로')
import re
check(len(re.findall(r'-> 행동1 \(', md)) == 1, '같은 행동 중복 제거')
check('배포 전에 health를 본다' in md, '운영실 규칙: 줄 추출')
check('IF ' in md and ' -> ' in md, '형식 [태그] IF -> ')
sys.exit(1 if fails else 0)
