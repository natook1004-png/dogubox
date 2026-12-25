"""날짜·디데이·나이·평수·부가세 화면을 돌려 보고, 설명 속 숫자가 계산 결과와 같은지 PR 자동 검사(pytest)에서 확인한다."""
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
NODE = shutil.which('node')


@pytest.mark.skipif(not NODE, reason='node 없음')
def test_calc_pages2():
    r = subprocess.run([NODE, 'tests/calc-pages2.test.mjs'], cwd=ROOT, capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stdout + r.stderr


def test_power_of_attorney_example_is_usable():
    """주민등록표 등·초본은 법령 위임장 서식을 써야 하므로 일반 위임장의 작성 예시로 쓰지 않는다."""
    js = (ROOT / 'assets' / 'docsimple.js').read_text(encoding='utf-8')
    assert '등본 발급 신청' not in js
