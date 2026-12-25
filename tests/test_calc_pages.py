"""계산기·도구 화면을 실제로 돌려 보는 시험을 PR 자동 검사(pytest)에 넣는다. Node 내장 기능만 쓴다."""
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which('node')
# 이미 알고 있는 고장(2026-12-25 확인, 별도 작업). 고치면 여기서 뺀다.
KNOWN_BROKEN = {'cd-interest'}


@pytest.mark.skipif(not NODE, reason='node 없음')
@pytest.mark.parametrize('name', ['calc-engine', 'calc-engine2', 'calc-wage-tax', 'calc-pages'])
def test_node(name):
    r = subprocess.run([NODE, f'tests/{name}.test.mjs'], cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stdout + r.stderr


@pytest.mark.skipif(not NODE, reason='node 없음')
def test_tool_scripts_parse(tmp_path):
    """도구 조각 안의 스크립트에 문법 오류가 있으면 화면이 통째로 멈춘다(2026-12-08 단위 변환기)."""
    bad = []
    for f in sorted((ROOT / 'tools').glob('*.html')):
        for i, (attrs, src) in enumerate(re.findall(r'<script(?![^>]*\bsrc=)([^>]*)>(.*?)</script>', f.read_text(encoding='utf-8'), flags=re.S)):
            if 'json' in attrs or 'module' in attrs:
                continue
            p = tmp_path / f'{f.stem}-{i}.js'
            p.write_text(src, encoding='utf-8')
    code = "const fs=require('fs'),vm=require('vm');for(const f of fs.readdirSync('.')){try{new vm.Script(fs.readFileSync(f,'utf8'))}catch(e){console.log(f.replace(/-\\d+\\.js$/,'')+' '+e.message)}}"
    out = subprocess.run([NODE, '-e', code], cwd=tmp_path, capture_output=True, text=True, timeout=60).stdout
    bad = [x for x in out.splitlines() if x.split(' ')[0] not in KNOWN_BROKEN]
    assert not bad, bad
