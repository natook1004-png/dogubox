import json, re, sys
lang = sys.argv[1]
en = json.load(open('pages.en.json')); t = json.load(open(f'pages.{lang}.json'))
errs = []
def walk(a, b, p):
    if isinstance(a, dict):
        if not isinstance(b, dict): errs.append(p + ': not object'); return
        for k in a:
            if k not in b: errs.append(p + '.' + k + ': missing')
            else: walk(a[k], b[k], p + '.' + k)
    elif isinstance(a, list):
        if not isinstance(b, list) or len(a) != len(b): errs.append(p + ': list length differs'); return
        for i, (x, y) in enumerate(zip(a, b)): walk(x, y, f'{p}[{i}]')
    else:
        if not isinstance(b, str) or not b.strip(): errs.append(p + ': empty')
        elif re.search(r'[가-힣]', b): errs.append(p + ': has Korean')
walk(en, t, lang)
print(f'pages {lang}: {len(errs)} problems'); [print(' ', e) for e in errs[:50]]
sys.exit(1 if errs else 0)
