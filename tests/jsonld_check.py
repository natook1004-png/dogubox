#!/usr/bin/env python3
"""빌드된 dist HTML 의 JSON-LD 가 깨지지 않았는지, FAQ 가 화면에 있는지 확인한다."""
import html as htmlmod, json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
SCRIPT = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)
TAG = re.compile(r'<[^>]+>')

def main():
    if not DIST.exists():
        print('dist 가 없습니다. python3 build.py 를 먼저 실행하세요.', file=sys.stderr)
        return 1
    files = sorted(DIST.rglob('index.html'))
    if not files:
        print('dist 에 HTML 이 없습니다.', file=sys.stderr)
        return 1
    n_script = 0
    homes = 0
    apps = 0
    faqs = 0
    errors = []
    for f in files:
        html = f.read_text(encoding='utf-8')
        rel = f.relative_to(DIST).as_posix()
        blocks = SCRIPT.findall(html)
        if not blocks:
            errors.append(rel + ': JSON-LD 없음')
            continue
        types = set()
        visible = htmlmod.unescape(TAG.sub(' ', html))
        for i, raw in enumerate(blocks):
            n_script += 1
            if '<' in raw:
                errors.append(rel + f': JSON-LD {i} 에 이스케이프되지 않은 <')
                continue
            try:
                data = json.loads(raw)
            except json.JSONDecodeError as e:
                errors.append(rel + f': JSON 오류 {e}')
                continue
            if not isinstance(data, dict) or data.get('@context') != 'https://schema.org' or not data.get('@type'):
                errors.append(rel + f': JSON-LD {i} 형식')
                continue
            types.add(data['@type'])
            if data['@type'] == 'WebApplication':
                apps += 1
                offers = data.get('offers') or {}
                if data.get('operatingSystem') != 'Web':
                    errors.append(rel + ': operatingSystem')
                if str(offers.get('price')) != '0' or offers.get('priceCurrency') != 'KRW':
                    errors.append(rel + ': offers')
                if not data.get('url') or not data.get('name') or not data.get('inLanguage'):
                    errors.append(rel + ': WebApplication 필드')
            if data['@type'] == 'FAQPage':
                faqs += 1
                for q in data.get('mainEntity') or []:
                    name = ((q or {}).get('name') or '').strip()
                    if not name or name not in visible:
                        errors.append(rel + ': FAQ 가 화면에 없음: ' + name[:40])
                    ans = (((q or {}).get('acceptedAnswer') or {}).get('text') or '').strip()
                    if not ans or ans not in visible:
                        errors.append(rel + ': FAQ 답이 화면에 없음')
        if rel in ('index.html',) or re.fullmatch(r'(en|ja|zh-cn|zh-tw|es|pt|id|hi)/index\.html', rel):
            homes += 1
            if 'WebSite' not in types or 'Organization' not in types:
                errors.append(rel + ': 홈에 WebSite·Organization 필요')
    print(f'pages {len(files)} scripts {n_script} apps {apps} faq {faqs} homes {homes}')
    if errors:
        print('\n'.join(errors[:40]), file=sys.stderr)
        print(f'실패 {len(errors)}건', file=sys.stderr)
        return 1
    if apps < 10 or faqs < 10 or homes < 9:
        print('JSON-LD 개수가 너무 적습니다.', file=sys.stderr)
        return 1
    return 0

if __name__ == '__main__':
    sys.exit(main())
