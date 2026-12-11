"""큰 파일 규칙 시험(2026-12-11): 추적되는 소스 파일이 90 KB를 넘거나 상한(caps)을 넘으면 실패.
넘으면: 새 기능을 새 모듈(build_<영역>.py, src/<영역>/...)로 옮긴다. 설정은 large-files.json."""
import json, pathlib, subprocess

ROOT = pathlib.Path(__file__).resolve().parent.parent


def test_large_files():
    cfg = json.loads((ROOT / "large-files.json").read_text(encoding="utf-8"))
    files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines()
    bad = []
    for f in files:
        if any(f.startswith(x) or f == x for x in cfg["exclude"]) or not f.endswith(tuple(cfg["extensions"])):
            continue
        p = ROOT / f
        if not p.is_file():
            continue
        size, cap = p.stat().st_size, cfg["caps"].get(f, cfg["limit"])
        if size > cap:
            bad.append(f"{f} {size} B > {cap} B")
    assert not bad, "큰 파일 규칙 위반(새 모듈로 나누세요): " + "; ".join(bad)
