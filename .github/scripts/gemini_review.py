#!/usr/bin/env python3
"""PR 변경 내용을 Gemini API(무료 사용량)에 보내 독립 검토를 받고 PR 댓글로 남긴다.

- PR 코드를 실행하지 않는다. GitHub REST로 diff만 받는다.
- EXCLUDE_PATHS(콤마 구분 접두사)에 걸리는 파일은 Gemini로 보내지 않는다.
- API 키는 헤더(x-goog-api-key)로만 보내고 출력하지 않는다.
- 429는 재시도하지 않고 다음 무료 공급자(Groq → Workers AI)로 넘긴다. 500/503·시간 초과는 한 번만 다시 시도한다.
- 비밀값 없음·키 거부(401/403)·무료 한도(429)는 댓글로 알리고 종료 코드 0이다(실패로 보이지 않음).
- 그 밖(503 소진, 404, GitHub API 오류)은 댓글 뒤 종료 코드 1이다.
"""
import json, os, re, sys, time, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import free_ai  # 무료 AI 3단 Fallback(Gemini → Groq → Workers AI)

REPO = os.environ.get("GITHUB_REPOSITORY", "")
PR = os.environ.get("PR_NUMBER", "")
GH = os.environ.get("GITHUB_TOKEN", "")
KEY = os.environ.get("GEMINI_API_KEY", "")
MODEL = free_ai.GEMINI_MODEL
EXCLUDE = [p.strip() for p in os.environ.get("EXCLUDE_PATHS", "").split(",") if p.strip()]
GUIDE = os.environ.get("REVIEW_GUIDE", "")
MAX_CHARS = 180_000
API = "https://generativelanguage.googleapis.com/v1beta"



def learned_rules():
    """learning-data 브랜치의 LEARNED_RULES.md(학습 루프가 매일 만듦). 없으면 빈 문자열."""
    import base64
    try:
        r = gh("/contents/data/LEARNED_RULES.md?ref=learning-data")
        return base64.b64decode(r.get("content", "")).decode("utf-8")[:8000]
    except Exception:
        return ""

def gh(path, accept="application/vnd.github+json", data=None, method="GET"):
    req = urllib.request.Request(
        f"https://api.github.com/repos/{REPO}{path}", method=method,
        data=json.dumps(data).encode() if data is not None else None,
        headers={"Authorization": f"Bearer {GH}", "Accept": accept,
                 "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "gemini-review"})
    with urllib.request.urlopen(req, timeout=60) as r:
        body = r.read().decode("utf-8", "replace")
    return body if accept.endswith("diff") else json.loads(body or "null")


MISSING_KEY_COMMENT = """### Gemini 독립 검토를 건너뜁니다

저장소 Actions 비밀값 `GEMINI_API_KEY`가 없습니다. 키 값은 댓글·로그·코드에 넣지 않습니다.

소유자가 할 일 (결제는 켜지 않습니다):
1. https://aistudio.google.com/apikey 에서 API 키를 만듭니다. 무료 등급이면 됩니다.
2. GitHub → 이 저장소 → Settings → Secrets and variables → Actions → Repository secrets → New repository secret
3. Name: `GEMINI_API_KEY`  /  Value: 방금 만든 키
4. (선택) 같은 화면 Variables에 Name `GEMINI_MODEL` 을 두면 그 모델을 씁니다. 없으면 `gemini-flash-latest` 입니다.

키를 바꿀 때는 같은 이름 `GEMINI_API_KEY`를 다시 저장하면 됩니다. 유료 결제(billing)는 켜지 마세요. 무료 한도(HTTP 429)면 검토만 건너뛰고 이 워크플로는 실패로 두지 않습니다.
"""

KEY_REJECTED_COMMENT = """### Gemini 독립 검토를 건너뜁니다

저장소 비밀값 `GEMINI_API_KEY`가 거부되었습니다(HTTP 401 또는 403). 키 값은 로그에 없습니다.

소유자가 할 일: https://aistudio.google.com/apikey 에서 키를 새로 만든 뒤, GitHub 저장소 Settings → Secrets and variables → Actions → Repository secrets 의 `GEMINI_API_KEY`를 그 값으로 다시 저장하세요. 결제는 켜지 마세요.
"""

NOT_A_PR_COMMENT = """### Gemini 독립 검토를 건너뜁니다

`/gemini-review` 는 **PR 댓글** 맨 앞(앞 공백 없이)에 달 때만 실행됩니다. 이 번호는 PR이 아닙니다.
수동 실행이면 Actions → Gemini Review → Run workflow 에 PR 번호를 넣으세요.
"""

QUOTA_COMMENT_TAIL = (
    "\n\n무료 사용량 한도(HTTP 429)라 검토를 건너뜁니다. 유료 결제는 켜지 않습니다. "
    "나중에 다시 `/gemini-review` 를 달면 됩니다. 이 워크플로는 실패로 두지 않습니다."
)


def comment(text):
    gh(f"/issues/{PR}/comments", data={"body": text}, method="POST")


def note(text):
    """Actions 로그와 잡 요약에만 남긴다. 비밀값은 넣지 않는다."""
    print(text, flush=True)
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as f:
            f.write(text + "\n")


def owner_action_failure(errors):
    """비밀값 거부·무료 한도만으로 끝났으면 True. 503·404가 섞이면 False(실패로 남긴다)."""
    if not errors:
        return False

    def soft(err):
        return ("HTTP 401" in err or "HTTP 403" in err or "HTTP 429" in err or "한도 초과" in err)

    return all(soft(err) for err in errors)


def redact(text):
    """로그·댓글에 키가 섞여 나가지 않게 한다. 이름(GEMINI_API_KEY)은 그대로 둔다."""
    return re.sub(r"AIza[0-9A-Za-z_\-]{20,}", "[redacted]", text)


def failure_comment(head, errors):
    body = "".join(f"- {redact(x)}\n" for x in errors)
    if not owner_action_failure(errors):
        return f"### Gemini 독립 검토 실패\n- 커밋 `{head}`\n" + body
    if any("HTTP 401" in e or "HTTP 403" in e for e in errors):
        return KEY_REJECTED_COMMENT + "\n" + body
    return (
        f"### Gemini 독립 검토를 건너뜁니다\n- 커밋 `{head}`\n"
        + body
        + QUOTA_COMMENT_TAIL
    )


def split_diff(diff):
    kept, skipped = [], []
    for block in re.split(r"(?m)^(?=diff --git )", diff):
        if not block.strip():
            continue
        m = re.match(r"diff --git a/(\S+) b/(\S+)", block)
        path = m.group(2) if m else "?"
        if any(path == p.rstrip("/") or path.startswith(p) for p in EXCLUDE):
            skipped.append(path)
        else:
            kept.append(block)
    return "".join(kept), skipped


def gemini(prompt, model):
    body = json.dumps({"contents": [{"role": "user", "parts": [{"text": prompt}]}],
                       "generationConfig": {"temperature": 0.2}}).encode()
    last = ""
    for attempt in range(2):  # 500/503·시간 초과만 한 번 더. 429는 바로 다음 공급자.
        req = urllib.request.Request(f"{API}/models/{model}:generateContent", data=body, method="POST",
                                     headers={"x-goog-api-key": KEY, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=480) as r:
                j = json.loads(r.read())
            parts = (j.get("candidates") or [{}])[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts).strip()
            if not text:
                raise RuntimeError("빈 응답: " + json.dumps(j.get("promptFeedback", {}), ensure_ascii=False))
            return text
        except urllib.error.HTTPError as e:
            msg = free_ai.scrub(e.read().decode("utf-8", "replace")[:500], KEY)
            last = f"HTTP {e.code}: {msg}"
            if e.code == 404:
                raise LookupError(f"모델 '{model}' 없음: {last}")
            if e.code == 429:
                raise RuntimeError("무료 사용량 한도 초과(429). 유료 전환하지 않고 다음 공급자로 넘김.")
            if e.code not in (500, 503) or attempt >= 1:
                raise RuntimeError(last)
            time.sleep(5)
        except (TimeoutError, OSError) as e:
            last = f"응답 시간 초과·연결 오류: {e}"
            if attempt >= 1:
                break
    raise RuntimeError(last)


def review_marker(sha: str) -> str:
    return f"<!-- gemini-review sha={sha} -->"


def review_already_posted(comments, sha: str) -> bool:
    needle = review_marker(sha) if sha else ""
    if not sha or "sha=" not in needle:
        return False
    for c in comments or []:
        body = c.get("body") if isinstance(c, dict) else str(c or "")
        if needle in (body or ""):
            return True
    return False


def load_review_comments():
    """이 스크립트가 다는 이슈 댓글. 실패하면 None(검토는 계속)."""
    out = []
    try:
        for page in range(1, 4):
            batch = gh(f"/issues/{PR}/comments?per_page=100&page={page}")
            if not isinstance(batch, list) or not batch:
                break
            out.extend(batch)
            if len(batch) < 100:
                break
    except Exception:
        note("댓글 목록을 읽지 못했습니다. 검토 댓글은 그대로 답니다.")
        return None
    return out


def load_pull(number):
    """PR이 아니면 GitHub이 404를 준다. 그때는 None."""
    try:
        return gh(f"/pulls/{number}")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def main():
    if not KEY and not free_ai.has_fallback():
        comment(MISSING_KEY_COMMENT)
        note("건너뜀: 비밀값 GEMINI_API_KEY 없음. 워크플로는 실패로 끝내지 않습니다.")
        return
    pr = load_pull(PR)
    if not pr or not pr.get("head"):
        comment(NOT_A_PR_COMMENT)
        note("건너뜀: /gemini-review 대상이 PR이 아닙니다.")
        return
    diff = gh(f"/pulls/{PR}", accept="application/vnd.github.v3.diff")
    sent, skipped = split_diff(diff)
    truncated = len(sent) > MAX_CHARS
    sent = sent[:MAX_CHARS]
    guide = ""
    if GUIDE and os.path.exists(GUIDE):
        guide = open(GUIDE, encoding="utf-8").read()[:20_000]
    rules = learned_rules()
    if rules:
        guide = "[배운 규칙 — 먼저 확인]\n" + rules + "\n\n" + guide
    prompt = f"""당신은 이 저장소의 독립 코드 검토자입니다. 작성자는 다른 AI(Claude 등)입니다.
아래 PR 변경 내용(diff)을 검토하고 한국어로 짧고 구체적으로 답하세요.

검토 순서:
1. 버그·계산 오류·경계값(0, null, 빈 값, 날짜) 문제 — 파일명과 줄을 적을 것
2. 보안: 비밀값 노출, 외부 전송, 권한 우회, 주입 위험
3. 저장소 규칙 위반 (아래 규칙 참고)
4. 시험이 빠진 부분
5. 결론: "Merge 가능" / "고친 뒤 Merge" / "Merge 불가" 중 하나와 이유 한 줄

확실하지 않은 것은 "확인 필요"로 적고 추측으로 단정하지 마세요. 문제가 없으면 없다고 짧게 쓰세요.

[저장소 규칙]
{guide or '(없음)'}

[PR] #{PR} {pr.get('title','')}
{(pr.get('body') or '')[:3000]}

[diff{' — 길이 제한으로 뒷부분 잘림' if truncated else ''}]
{sent or '(보낼 변경 없음)'}
"""
    head_full = pr["head"]["sha"]
    head = head_full[:7]
    existing = load_review_comments()
    if existing is not None and review_already_posted(existing, head_full):
        note(f"건너뜀: 커밋 {head} 검토 댓글이 이미 있습니다.")
        return
    review, used, errors = free_ai.review_chain(prompt, gemini, KEY, MODEL, redact)
    if review is None:
        comment(failure_comment(head, errors))
        if owner_action_failure(errors):
            note("건너뜀: 키 거부(401/403) 또는 무료 한도(429). 유료 전환하지 않습니다.")
            return
        sys.exit(1)
    note = []
    if skipped:
        note.append("보내지 않은 파일(규칙상 제외): " + ", ".join(f"`{s}`" for s in skipped))
    if truncated:
        note.append("diff가 길어 뒷부분은 보내지 않음")
    comment(f"**사용한 무료 모델: `{used}`**\n\n### AI 독립 검토 (무료 3단 Fallback)\n- 커밋 `{head}` · 유료 전환 없음\n"
            + "".join(f"- {n}\n" for n in note) + "\n" + review
            + "\n\n<sub>참고 의견입니다. Merge 결정은 Claude 검증과 소유자 판단으로 합니다.</sub>\n"
            + review_marker(head_full))


if __name__ == "__main__":
    main()
