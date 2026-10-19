#!/usr/bin/env python3
"""src/img/*.js 조각을 순서대로 이어 assets/img-tools.js 를 만듭니다. (build.py 전에 실행)"""
import pathlib
D = pathlib.Path(__file__).parent
parts = sorted(p for p in D.glob('*.js'))
out = ''.join(p.read_text(encoding='utf-8') for p in parts)
(D.parent.parent / 'assets' / 'img-tools.js').write_text(out, encoding='utf-8')
print('assets/img-tools.js', len(out.encode()), 'bytes from', [p.name for p in parts])
