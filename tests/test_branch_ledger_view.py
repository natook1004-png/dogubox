"""지점 장부(branch-ledger) ?branch= 지점 전환 시험 (PR #328 대신 작은 변경)."""
import json
import pathlib
import re
import shutil
import subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML = (ROOT / "tools" / "branch-ledger.html").read_text(encoding="utf-8")


def _pick_fn():
    m = re.search(r"function pickBranch\(search, count\)\{.*?\n  \}", HTML, re.S)
    assert m, "pickBranch 함수가 있어야 함"
    return m.group(0)


def test_view_selector_present():
    assert 'id="bl-view-sel"' in HTML
    assert 'id="bl-view-link"' in HTML
    assert "history.replaceState" in HTML
    assert "searchParams.set('branch'" in HTML


def test_no_storage_or_transmission():
    for bad in ("localStorage", "sessionStorage", "fetch(", "XMLHttpRequest", "sendBeacon", "document.cookie"):
        assert bad not in HTML, bad
    # 주소에는 줄 번호만: 이름을 주소에 넣는 코드가 없어야 함
    assert "searchParams.set('branch', String(viewIdx + 1))" in HTML


def test_names_escaped_in_output():
    assert "function esc(" in HTML
    assert "'<td>' + item.name" not in HTML
    assert "esc(item.name)" in HTML


def test_pick_branch_behavior():
    node = shutil.which("node")
    assert node, "node 필요 (GitHub ubuntu-latest 기본 포함)"
    cases = [
        ("", 2, -1),
        ("?branch=1", 2, 0),
        ("?branch=2", 2, 1),
        ("?branch=3", 2, -1),
        ("?branch=0", 2, -1),
        ("?x=1&branch=2", 3, 1),
        ("?branch=2&y=1", 3, 1),
        ("?branch=abc", 2, -1),
        ("?branch=1%3Cscript", 2, -1),
        ("?mybranch=1", 2, -1),
    ]
    js = _pick_fn() + "\nconsole.log(JSON.stringify(" + json.dumps(cases) + ".map(function(c){return pickBranch(c[0], c[1]);})));"
    out = subprocess.run([node, "-e", js], capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == [c[2] for c in cases]
