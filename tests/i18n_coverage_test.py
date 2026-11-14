# 다국어 도구 화면 번역이 원본 JS와 어긋나지 않았는지 확인 (2026-11-14, 이슈 #62)
# 1) i18n/pages_build.py 의 _remap 이 edits_src 문구를 하나도 건너뛰지 않아야 함
#    (원문이 바뀌면 그 자리부터 외국어 화면에 한국어가 남음 — #62의 실제 원인)
# 2) 원본 JS의 한국어 문구는 모두 edits_src 에 있어야 함 (새 문구를 넣고 번역을 빠뜨리지 않게)
# 고치는 법: 새 문구를 8개 언어로 번역해 i18n/jobs.json·tr.<언어>.json 에 넣고 edits 를 다시 만든다.
import ast, json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
code = (ROOT / 'i18n' / 'pages_build.py').read_text(encoding='utf-8')
mod = ast.parse(code)
ns = {'json': json, 'ROOT': ROOT}
for node in mod.body:
    if isinstance(node, ast.FunctionDef) and node.name in ('_u16', '_remap'):
        exec(compile(ast.Module([node], []), 'pages_build.py', 'exec'), ns)
ESRC = json.loads((ROOT / 'i18n' / 'edits_src.json').read_text(encoding='utf-8'))
ns['_ESRC'] = ESRC
LANGS = ['en', 'ja', 'zh-cn', 'zh-tw', 'es', 'pt', 'id', 'hi']
# 번역하지 않는 한국어: 워드·엑셀 파일 안에 들어가는 XML·서식 문자열
KEEP_KO = re.compile(r'^(<\?xml|yyyy|원$)')
errs = []
for f, src in ESRC.items():
    raw = (ROOT / 'assets' / f).read_text(encoding='utf-8')
    for lang in LANGS:
        ed = json.loads((ROOT / 'i18n' / f'edits.{lang}.json').read_text(encoding='utf-8'))[f]
        got = ns['_remap'](raw, f, ed)
        if len(got) != len(src):
            errs.append(f'{lang} {f}: 번역 {len(src)}곳 중 {len(src) - len(got)}곳이 원본과 어긋나 건너뜀')
    have = {s[1:-1] for s in src}
    for m in re.finditer(r"'((?:\\.|[^'\\\n])*)'", raw):
        s = m.group(1)
        line = raw[raw.rfind('\n', 0, m.start()) + 1:m.start()]
        if '//' in line and not re.search(r"['\"][^'\"]*//", line): continue  # 주석 안의 따옴표
        if re.search('[가-힣]', s) and s not in have and not KEEP_KO.match(s):
            errs.append(f'{f}: 번역 목록에 없는 한국어 문구: {s[:70]}')
print(f'i18n coverage: {len(errs)} problems')
for e in errs[:40]: print(' ', e)
sys.exit(1 if errs else 0)
