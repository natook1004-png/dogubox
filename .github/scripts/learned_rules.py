#!/usr/bin/env python3
"""LEARNED_RULES.md 만들기 (최대 40개, AI 호출 없음)

출처 3가지
1) 숫자 학습: learning-data의 learning.json (작업 종류별 효과, 측정 10건 이상만 — 배포기록128 기준)
2) 경험 규칙: main의 docs/learning/rules.jsonl (AI가 PR로 한 줄씩 추가)
3) 운영실 D1: HQ_MCP_URL이 있으면 최근 90일 완료·취소·막힘 업무 결과 속 '규칙:' 줄
형식: [태그] IF <조건> -> <행동> (출처, 날짜). 40개를 넘으면 오래된 경험 규칙부터 뺀다(원본은 남음).
"""
import datetime as dt, json, os, re, urllib.request

CAP = 40
DATA = os.environ.get('DATA_DIR', 'learning-data/data')
SRC = os.environ.get('RULES_SRC', 'docs/learning/rules.jsonl')
OUT = os.environ.get('RULES_OUT', os.path.join(DATA, 'LEARNED_RULES.md'))
TODAY = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date()


def data_rules():
    p = os.path.join(DATA, 'learning.json')
    if not os.path.exists(p): return []
    L = json.load(open(p, encoding='utf-8'))
    out = []
    for r in L.get('rules', []):
        if r.get('measured', 0) < 10 or r.get('median_lift') is None: continue
        pct = round(r['median_lift'] * 100)
        g = r.get('measured_google', 0)
        if g < 10:  # 구글 근거가 10건 미만이면 CF(시험 방문 섞임) 신호뿐 → 늘리거나 줄이는 규칙으로 만들지 않는다
            act = '효과 판단 보류(구글 근거 부족, CF 신호뿐)'
        else:
            act = '계속 우선한다' if r['score'] > 0.05 else ('효과가 확인될 때까지 줄이고 원인을 본다' if r['score'] < -0.05 else '효과 판단 보류, 다른 작업과 같이 본다')
        out.append({'tag': '숫자', 'if': f"'{r['type']}' 작업을 할 때", 'then': f"{act} (측정 {r['measured']}건·구글 {g}건, 중앙 변화 {pct:+d}%, 좋아짐 {r['good']}·나빠짐 {r['bad']})", 'src': '학습 루프', 'date': L.get('updated', '')})
    return out[:8]


def file_rules():
    if not os.path.exists(SRC): return []
    out = []
    for line in open(SRC, encoding='utf-8'):
        line = line.strip()
        if not line: continue
        try:
            r = json.loads(line)
            if r.get('if') and r.get('then'): out.append(r)
        except ValueError:
            pass
    return out


def hq_call(url, name, args):
    req = urllib.request.Request(url, data=json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': 'tools/call', 'params': {'name': name, 'arguments': args}}).encode(),
                                 headers={'content-type': 'application/json', 'accept': 'application/json, text/event-stream', 'user-agent': 'dogubox-learned-rules/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        out = json.loads(r.read().decode('utf-8', 'replace'))
    res = out.get('result') or {}
    return res.get('structuredContent') or json.loads((res.get('content') or [{}])[0].get('text') or '{}')


def hq_rules():
    url = os.environ.get('HQ_MCP_URL', '').strip()
    if not url: return [], 'HQ_MCP_URL 없음 — 운영실 규칙 건너뜀'
    since = (TODAY - dt.timedelta(days=90)).isoformat()
    tasks = [t for t in hq_call(url, 'younghak_list_tasks', {}).get('tasks', [])
             if t.get('hasResult') and t.get('status') in ('완료', '취소', '막힘') and (t.get('updatedAt') or '')[:10] >= since]
    tasks.sort(key=lambda t: t.get('updatedAt') or '', reverse=True)
    out = []
    for t in tasks[:60]:
        full = hq_call(url, 'younghak_get_task', {'id': t['id']})
        for m in re.finditer(r'(?m)^\s*[-*]?\s*규칙\s*[:：]\s*(.+)$', full.get('result') or ''):
            text = m.group(1).strip()[:300]
            out.append({'tag': '운영실', 'if': f"'{t['title'][:60]}' 같은 일을 할 때", 'then': text, 'src': '운영실 업무', 'date': (t.get('updatedAt') or '')[:10]})
    return out, f'운영실 업무 {len(tasks[:60])}건에서 규칙 {len(out)}개'


def norm(s): return re.sub(r'\W', '', s)


def build():
    d, f = data_rules(), file_rules()
    try:
        h, note = hq_rules()
    except Exception as e:  # 운영실이 안 돼도 나머지는 만든다
        h, note = [], f'운영실 읽기 실패: {type(e).__name__}'
    seen, exp = set(), []
    for r in sorted(f + h, key=lambda r: r.get('date', ''), reverse=True):
        k = norm(r['then'])
        if k in seen: continue
        seen.add(k); exp.append(r)
    keep = d + exp[:CAP - len(d)]
    dropped = len(exp) - (CAP - len(d)) if len(exp) > CAP - len(d) else 0
    lines = ['# LEARNED_RULES — 도구박스가 실제로 배운 규칙', '',
             f'자동 생성 {TODAY} · {len(keep)}개(상한 {CAP}) · AI 호출 없음. 원본: `docs/learning/rules.jsonl`(PR로 추가), 학습 루프 숫자, 운영실 업무의 `규칙:` 줄.',
             f'{note}.' + (f' 오래된 규칙 {dropped}개는 상한 때문에 빠짐(원본에는 남음).' if dropped else ''), '',
             '작업·검토 전에 먼저 읽고, 어긋나는 변경이면 PR 본문에 이유를 쓴다.', '']
    for i, r in enumerate(keep, 1):
        lines.append(f"{i}. [{r.get('tag','일반')}] IF {r['if']} -> {r['then']} ({r.get('src','')}, {r.get('date','')})")
    os.makedirs(os.path.dirname(OUT) or '.', exist_ok=True)
    open(OUT, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
    return len(keep), note


if __name__ == '__main__':
    n, note = build()
    print(f'- LEARNED_RULES: {n}개 ({note})')
