import json, re, sys
lang = sys.argv[1]
jobs = json.load(open('jobs.json'))
tr = json.load(open(f'tr.{lang}.json'))
errs = []
tag = lambda s: sorted(re.findall(r'</?[a-zA-Z][^>]*>', s))
for j in jobs:
    k = str(j['id']); s = j['text']
    if k not in tr: errs.append(f'{k}: missing'); continue
    t = tr[k]
    if not isinstance(t, str): errs.append(f'{k}: not string'); continue
    if '\u2060' in t or '&nbsp;' in t and '&nbsp;' not in s: errs.append(f'{k}: no word-joiner/nbsp tricks')
    if re.search(r'[가-힣]', t): errs.append(f'{k}: still has Korean: {t[:60]}')
    if s[:1].isspace() and not t[:1].isspace() and s.strip(): errs.append(f'{k}: leading space differs: {s[:30]!r} -> {t[:30]!r}')
    if s[-1:].isspace() and not t[-1:].isspace() and s.strip(): errs.append(f'{k}: trailing space differs: {s[-30:]!r} -> {t[-30:]!r}')
    if tag(s) != tag(t): errs.append(f'{k}: html tags differ: {tag(s)} vs {tag(t)}')
    if s.count('\n') != t.count('\n'): errs.append(f'{k}: newline count differs')
extra = set(tr) - {str(j['id']) for j in jobs}
if extra: errs.append(f'extra ids: {sorted(extra)[:10]}')
print(f'{lang}: {len(jobs)} jobs, {len(tr)} translated, {len(errs)} problems')
for e in errs[:80]: print(' ', e)
sys.exit(1 if errs else 0)
