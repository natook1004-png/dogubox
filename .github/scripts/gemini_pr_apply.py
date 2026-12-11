"""/gemini-pr: Gemini가 만든 변경 계획(JSON)을 검사한 뒤 gemini/* 브랜치에 커밋하고 PR을 연다.

원본: Gemini 번들 gemini_unified_pr_upgrade_bundle.zip(2026-11-26). Claude가 검토하며 다음을 고쳤다.
- 경로 정리: lstrip("./")는 ".github" 같은 이름의 앞 글자까지 지운다 → 앞의 "./"만 떼고 normpath로 확인
- 모든 저장소에서 막는 경로: .github/ (워크플로 권한 상승 방지), .git/, wrangler.*, .dev.vars, .env*, 비밀키·인증서 파일
- tis는 주문 경로·위험 한도·키·스위치 관련 경로와, 바뀐 줄 속 owner-gate 단어를 추가로 막는다(주문 코드 Merge는 소유자만)
- 브랜치 이름 형식·이미 있는 브랜치 덮어쓰기 금지, 파일 수·크기 제한
- 커밋 작성자를 소유자 이름이 아닌 봇으로(누가 썼는지 섞이지 않게)
- PR만 만든다. Merge·강제 푸시는 하지 않는다.
"""
import datetime
import difflib
import json
import os
import posixpath
import re
import subprocess
import urllib.request

MAX_FILES = 10
MAX_FILE_BYTES = 100_000
BRANCH_RE = re.compile(r"^(gemini|groq|openrouter|github-models|cerebras|mistral|ollama-cloud|ollama|workers-ai)/[A-Za-z0-9][A-Za-z0-9._\-/]{0,79}$")

# 모든 저장소에서 금지
BLOCKED_ALL_RE = re.compile(
    r"(^|/)\.github/|^\.git/|(^|/)\.git$|(^|/)wrangler\.(jsonc?|toml)$|(^|/)\.dev\.vars|(^|/)\.env($|\.)"
    r"|(^|/)[^/]*(secret|credential|private[-_]?key)[^/]*$|\.(pem|key|p12|pfx)$",
    re.I,
)
# tis 추가 금지(주문 경로·위험 한도·키·스위치)
BLOCKED_TIS_RE = re.compile(
    r"^src/trading/|^test/trading|^test/crypto-paper|(^|/)[^/]*(risk|switch|order|kiwoom|broker)[^/]*$",
    re.I,
)
# tis owner-gate.yml 과 같은 단어. GITHUB_TOKEN으로 연 PR에는 owner-gate가 돌지 않으므로 여기서 먼저 거절한다.
TIS_OWNER_WORDS_RE = re.compile(
    r"\b(submitOrder|placeOrder|cancelOrder|armedBroker|rejectingBroker|LIVE_TRADING_CONFIRM|TRADING_MODE|TRADING_HALT"
    r"|RISK_MAX_[A-Z_]+|KIWOOM_[A-Z_]+|TIS_TRADE_KEY|TICKER_ALLOWLIST|STRATEGY_ORDER_[A-Z_]+)\b"
)
SECRET_RE = re.compile(
    r"(sk_live_[A-Za-z0-9]{8,}|AIza[0-9A-Za-z_\-]{20,}|ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}"
    r"|xox[abp]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)"
)
# 이 문장 그대로 이슈에 한 번만 남긴다. docs/ai-log PR로 바꾸지 않는다.
GITHUB_LOCAL_COMMENT = "`.github/` 수정은 로컬 직접 PR 필요"
TITLE_SIMILARITY = 0.85
# .github/workflows 에만 있는 파일. 이슈가 이 이름을 고치라고 하면 가드가 거절할 작업이다.
GITHUB_WORKFLOW_NAMES = (
    "blog-ingest.yml",
    "gemini-pr-guard-test.yml",
    "gemini-review.yml",
    "gemini-unified.yml",
    "hq-log.yml",
    "index-diagnose.yml",
    "learning-loop.yml",
    "weekly-report.yml",
)


def normalize_title(title: str) -> str:
    """소문자, [태그]·문장부호·공백을 뺀 비교용 제목."""
    s = str(title or "").lower()
    s = re.sub(r"\[[^\]]*\]", " ", s)
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    s = re.sub(r"\s+", "", s)
    return s


def titles_similar(a: str, b: str, threshold: float = TITLE_SIMILARITY) -> bool:
    na, nb = normalize_title(a), normalize_title(b)
    if not na or not nb:
        return False
    if na == nb:
        return True
    return difflib.SequenceMatcher(None, na, nb).ratio() >= threshold


def parse_github_time(value):
    if not value or not isinstance(value, str):
        return None
    s = value.strip()
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    try:
        dt = datetime.datetime.fromisoformat(s)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt


def _pr_head_ref(pr: dict) -> str:
    head = pr.get("head") if isinstance(pr, dict) else None
    if isinstance(head, dict):
        return str(head.get("ref") or "")
    return str(head or "")


def find_duplicate_pr(prs, branch: str = "", titles=None, now=None, hours: int = 24):
    """열린 같은 브랜치, 또는 열린 PR·24시간 안 머지된 PR 중 제목이 같거나 비슷한 것. 없으면 None."""
    now = now or datetime.datetime.now(datetime.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=datetime.timezone.utc)
    window = datetime.timedelta(hours=hours)
    want_branch = str(branch or "").strip()
    want_titles = [t for t in (titles or []) if str(t or "").strip()]
    branch_hit = None
    title_hits = []
    for pr in prs or []:
        if not isinstance(pr, dict):
            continue
        state = pr.get("state")
        merged_at = parse_github_time(pr.get("merged_at"))
        if want_branch and state == "open" and _pr_head_ref(pr) == want_branch:
            branch_hit = pr
            break
        recent_merge = merged_at is not None and datetime.timedelta(0) <= (now - merged_at) <= window
        if state != "open" and not recent_merge:
            continue
        if any(titles_similar(t, pr.get("title") or "") for t in want_titles):
            title_hits.append(pr)
    if branch_hit:
        return branch_hit
    if not title_hits:
        return None
    title_hits.sort(key=lambda pr: (pr.get("state") == "open", int(pr.get("number") or 0)), reverse=True)
    return title_hits[0]


def request_needs_github_edit(text: str) -> bool:
    """요청이 .github/ 파일을 고쳐야 하면 True. 가드가 그 경로를 거절한다."""
    blob = str(text or "")
    if re.search(r"\.github\b", blob, re.I):
        return True
    for name in GITHUB_WORKFLOW_NAMES:
        if re.search(r"(?:^|[^\w.-])" + re.escape(name) + r"(?:$|[^\w.-])", blob, re.I):
            return True
    return False


def path_is_github(path: str) -> bool:
    p = str(path or "").strip().replace("\\", "/")
    while p.startswith("./"):
        p = p[2:]
    return p == ".github" or p.startswith(".github/") or "/.github/" in "/" + p + "/"


def plan_file_paths(files) -> list:
    out = []
    for entry in files or []:
        raw = entry.get("path") if isinstance(entry, dict) else entry
        p = str(raw or "").strip().replace("\\", "/")
        while p.startswith("./"):
            p = p[2:]
        if p:
            out.append(p)
    return out


def plan_is_only_ai_log(files) -> bool:
    paths = plan_file_paths(files)
    return bool(paths) and all(p.startswith("docs/ai-log/") for p in paths)


def should_refuse_github_plan(request_text: str, plan: dict) -> bool:
    """가드가 거절할 .github 변경이거나, 그 요청을 docs/ai-log 질문 PR로 바꾼 경우."""
    if not isinstance(plan, dict):
        return False
    paths = plan_file_paths(plan.get("files"))
    if any(path_is_github(p) for p in paths):
        return True
    blob = "\n".join([request_text or "", str(plan.get("title") or ""), str(plan.get("body") or "")])
    return plan_is_only_ai_log(plan.get("files")) and request_needs_github_edit(blob)


def comment_bodies(comments) -> list:
    out = []
    for c in comments or []:
        if isinstance(c, dict):
            out.append(c.get("body") or "")
        else:
            out.append(str(c or ""))
    return out


def has_exact_comment(comments, text: str) -> bool:
    want = str(text or "").strip()
    if not want:
        return False
    return any(body.strip() == want for body in comment_bodies(comments))


def duplicate_pr_comment(number) -> str:
    return f"같은 작업의 PR이 이미 있습니다: #{number}\n<!-- gemini-pr-dup:{number} -->"


def has_duplicate_notice(comments, number) -> bool:
    marker = f"<!-- gemini-pr-dup:{number} -->"
    return any(marker in body for body in comment_bodies(comments))


def preflight_github_request(request_text: str, comments):
    """('stop', 댓글 또는 None) 또는 ('go', None). 같은 댓글이 있으면 댓글은 None."""
    if not request_needs_github_edit(request_text):
        return ("go", None)
    if has_exact_comment(comments, GITHUB_LOCAL_COMMENT):
        return ("stop", None)
    return ("stop", GITHUB_LOCAL_COMMENT)


NOOP_QUESTION_TITLE_RE = re.compile(
    r"^\s*(질문\s*:|구현\s*안\s*함\s*:)|(\(\s*구현\s*안\s*함\s*\)|구현\s*전\s*(확인|질문)|확인\s*질문|전체\s*내용\s*확인|시험\s*구조\s*확인\s*필요)",
    re.I,
)
NOOP_BRANCH_RE = re.compile(r"-(question|clarification|skip)$", re.I)
QUESTION_NOOP_COMMENT = "구현 코드 없이 질문·미구현 안내만 담은 PR 계획이라 생성을 중단합니다. 필요한 파일 경로나 스펙을 이슈 본문에 보강한 뒤 다시 실행해 주세요."


def is_question_or_noop_plan(plan: dict) -> bool:
    if not isinstance(plan, dict):
        return False
    title = str(plan.get("title") or "").strip()
    branch = str(plan.get("branch") or "").strip()
    return bool(NOOP_QUESTION_TITLE_RE.search(title) or NOOP_BRANCH_RE.search(branch))


def gate_new_pr(request_text: str, plan: dict, prs, comments, now=None):
    """PR을 만들기 전에 거절·중복을 가른다. ('stop', 댓글|None) 또는 ('go', None)."""
    if should_refuse_github_plan(request_text, plan):
        if has_exact_comment(comments, GITHUB_LOCAL_COMMENT):
            return ("stop", None)
        return ("stop", GITHUB_LOCAL_COMMENT)
    if is_question_or_noop_plan(plan):
        if has_exact_comment(comments, QUESTION_NOOP_COMMENT):
            return ("stop", None)
        return ("stop", QUESTION_NOOP_COMMENT)
    first = str(request_text or "").split("\n", 1)[0]
    titles = [plan.get("title") if isinstance(plan, dict) else "", first]
    dup = find_duplicate_pr(prs, (plan or {}).get("branch") if isinstance(plan, dict) else "", titles, now=now)
    if not dup:
        return ("go", None)
    number = dup.get("number")
    if has_duplicate_notice(comments, number):
        return ("stop", None)
    return ("stop", duplicate_pr_comment(number))


def normalize_path(raw: str) -> str:
    p = str(raw or "").strip().replace("\\", "/")
    while p.startswith("./"):
        p = p[2:]
    if not p or p.startswith("/") or "\x00" in p:
        raise ValueError(f"invalid path: {raw!r}")
    norm = posixpath.normpath(p)
    if norm != p or norm.startswith("..") or "/../" in "/" + norm + "/":
        raise ValueError(f"invalid path: {raw!r}")
    return norm



def expand_edits(plan: dict, base_dir: str = ".") -> dict:
    """files[].edits 를 현재 파일에 적용해 content 로 바꾼다."""
    files = plan.get("files") if isinstance(plan, dict) else None
    if not isinstance(files, list):
        return plan
    out = []
    for entry in files:
        if not isinstance(entry, dict) or "content" in entry or not isinstance(entry.get("edits"), list):
            out.append(entry)
            continue
        path = str(entry.get("path") or "")
        target = os.path.join(base_dir, path)
        if ".." in path or not os.path.isfile(target):
            raise ValueError(f"edits 대상 파일이 없습니다: {path}")
        with open(target, "r", encoding="utf-8", errors="replace") as f:
            text = f.read()
        for i, ed in enumerate(entry["edits"]):
            old, new = (ed or {}).get("old"), (ed or {}).get("new")
            if not isinstance(old, str) or not isinstance(new, str) or not old:
                raise ValueError(f"edits 형식 오류: {path} #{i + 1}")
            n = text.count(old)
            if n != 1:
                raise ValueError(f"edits old 가 {n}번 나옵니다(정확히 1번이어야 함): {path} #{i + 1}")
            text = text.replace(old, new, 1)
        out.append({"path": path, "content": text})
    return {**plan, "files": out}


def validate_pr_plan(plan: dict, repo_full_name: str = "") -> dict:
    """계획을 검사하고 정리된 사본을 돌려준다. 문제가 있으면 ValueError."""
    if not isinstance(plan, dict):
        raise ValueError("plan must be an object")
    branch = str(plan.get("branch", "")).strip()
    if not BRANCH_RE.match(branch) or ".." in branch or branch.endswith((".lock", "/")) or "//" in branch:
        raise ValueError("branch must look like gemini/<short-name>")
    files = plan.get("files")
    if not isinstance(files, list) or not files:
        raise ValueError("files must be a non-empty list")
    if len(files) > MAX_FILES:
        raise ValueError(f"too many files ({len(files)} > {MAX_FILES})")
    is_tis = repo_full_name.lower().endswith("/tis")
    clean, seen = [], set()
    for entry in files:
        if not isinstance(entry, dict):
            raise ValueError("each file must be an object")
        path = normalize_path(entry.get("path", ""))
        content = entry.get("content")
        if path in seen:
            raise ValueError(f"duplicate path: {path}")
        seen.add(path)
        if BLOCKED_ALL_RE.search(path):
            raise ValueError(f"blocked path: {path}")
        if is_tis and BLOCKED_TIS_RE.search(path):
            raise ValueError(f"forbidden tis path (owner only): {path}")
        if not isinstance(content, str):
            raise ValueError(f"content must be text: {path}")
        if len(content.encode("utf-8")) > MAX_FILE_BYTES:
            raise ValueError(f"file too large: {path}")
        if SECRET_RE.search(content):
            raise ValueError(f"secret-like pattern in {path}")
        clean.append({"path": path, "content": content})
    title = str(plan.get("title") or f"gemini: {branch}").strip()[:200]
    body = str(plan.get("body") or "").strip()
    if not body.startswith("owner: gemini"):
        body = "owner: gemini\n\n" + body
    return {"branch": branch, "title": title, "body": body[:20000], "files": clean}


def parse_plan_text(text: str) -> dict:
    """Gemini 응답에서 JSON 계획을 꺼낸다(```json 블록 또는 맨 바깥 중괄호)."""
    m = re.search(r"```(?:json)?\s*(\{.*\})\s*```", text or "", re.S)
    raw = m.group(1) if m else (text or "")[(text or "").find("{"): (text or "").rfind("}") + 1]
    try:
        # strict=False: 파일 내용에 줄바꿈·탭이 이스케이프 없이 들어와도 받는다(2026-11-30 dogubox#205 'Invalid control character' 중단)
        return json.loads(raw, strict=False)
    except Exception as exc:
        raise ValueError(f"plan is not valid JSON: {exc}") from exc


def check_tis_owner_words(plan: dict, base_dir: str = ".") -> None:
    """tis: 새로 들어가거나 바뀐 줄에 주문·위험 한도·키·스위치 단어가 있으면 거절(소유자만 다루는 영역)."""
    for entry in plan["files"]:
        old = ""
        target = os.path.join(base_dir, entry["path"])
        if os.path.isfile(target):
            with open(target, "r", encoding="utf-8", errors="replace") as f:
                old = f.read()
        old_lines = set(old.splitlines())
        for line in entry["content"].splitlines():
            if line not in old_lines and TIS_OWNER_WORDS_RE.search(line):
                raise ValueError(f"tis owner-only word in changed line of {entry['path']} (소유자만 Merge하는 주문·위험 한도 영역)")


def _git(args, cwd):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout

# 기존 파일을 통째로 다시 쓰다 잘린 내용으로 덮어쓰는 사고 막기 (dogubox #247: tools.json 도구 73→6, 2026-12-09)
SHRINK_MIN_LINES = 40
SHRINK_KEEP_RATIO = 0.7


def merge_tools_json(plan: dict, base_dir: str = ".") -> None:
    """tools.json은 AI가 전체를 볼 수 없으므로(800줄), 계획 안의 새 slug 항목만 기존 파일 끝에 붙인다.
    기존 항목은 그대로 둔다(#247: 잘린 tools.json으로 덮어써 도구 67개 삭제)."""
    target = os.path.join(base_dir, "tools.json")
    if not os.path.isfile(target):
        return
    for entry in plan["files"]:
        if entry["path"] != "tools.json":
            continue
        try:
            proposed = json.loads(entry["content"])
        except ValueError as exc:
            raise ValueError(f"tools.json is not valid JSON: {exc}") from exc
        with open(target, encoding="utf-8") as f:
            current = json.load(f)
        have = {t.get("slug") for t in current.get("tools", [])}
        new = [t for t in (proposed.get("tools") or []) if isinstance(t, dict) and t.get("slug") and t["slug"] not in have]
        if not new:
            raise ValueError("tools.json: 새 도구 항목이 없음(기존 slug만 있음)")
        current["tools"].extend(new)
        entry["content"] = json.dumps(current, ensure_ascii=False, indent=2) + "\n"


def check_no_big_shrink(plan: dict, base_dir: str = ".") -> None:
    root = os.path.realpath(base_dir)
    for entry in plan["files"]:
        target = os.path.realpath(os.path.join(root, entry["path"]))
        if not os.path.isfile(target):
            continue
        with open(target, encoding="utf-8", errors="replace") as f:
            old = f.read()
        old_n = len(old.splitlines())
        new_n = len(entry["content"].splitlines())
        if old_n >= SHRINK_MIN_LINES and new_n < old_n * SHRINK_KEEP_RATIO:
            raise ValueError(f"existing file would shrink {old_n}→{new_n} lines: {entry['path']} (기존 내용을 잘라 덮어쓴 것으로 보여 PR을 만들지 않음. 기존 줄은 그대로 두고 필요한 부분만 추가할 것)")
        if entry["path"] == "tools.json":
            try:
                old_t = len(json.loads(old).get("tools", []))
                new_t = len(json.loads(entry["content"]).get("tools", []))
            except ValueError as exc:
                raise ValueError(f"tools.json is not valid JSON: {exc}") from exc
            if new_t < old_t:
                raise ValueError(f"tools.json tools would drop {old_t}→{new_t} (도구 항목 삭제 금지)")


def create_pr_from_plan(plan: dict, repo_full_name: str, token: str, base_dir: str = ".", base: str = "main") -> dict:
    p = validate_pr_plan(plan, repo_full_name=repo_full_name)
    if repo_full_name.lower().endswith("/tis"):
        check_tis_owner_words(p, base_dir)
    merge_tools_json(p, base_dir)
    check_no_big_shrink(p, base_dir)
    branch = p["branch"]
    if _git(["ls-remote", "--heads", "origin", branch], base_dir).strip():
        raise ValueError(f"branch already exists: {branch}")

    _git(["config", "user.name", "gemini-bot"], base_dir)
    _git(["config", "user.email", "41898282+github-actions[bot]@users.noreply.github.com"], base_dir)
    _git(["checkout", "-b", branch], base_dir)
    root = os.path.realpath(base_dir)
    for entry in p["files"]:
        target = os.path.realpath(os.path.join(root, entry["path"]))
        if not target.startswith(root + os.sep):
            raise ValueError(f"path escapes repository: {entry['path']}")
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "w", encoding="utf-8") as f:
            f.write(entry["content"])
        _git(["add", "--", entry["path"]], base_dir)
    if not _git(["diff", "--cached", "--name-only"], base_dir).strip():
        raise ValueError("no changes against main")
    _git(["commit", "-m", p["title"]], base_dir)
    _git(["push", "origin", f"HEAD:refs/heads/{branch}"], base_dir)

    req = urllib.request.Request(
        f"https://api.github.com/repos/{repo_full_name}/pulls",
        data=json.dumps({"title": p["title"], "body": p["body"], "head": branch, "base": base}).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "Content-Type": "application/json",
            "X-GitHub-Api-Version": "2022-11-28",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))
