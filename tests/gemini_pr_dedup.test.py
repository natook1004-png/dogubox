# python3 tests/gemini_pr_dedup.test.py — /gemini-pr 중복·제목 유사·.github 감지, 검토 댓글 마커
import datetime
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", ".github", "scripts")))
import gemini_pr_apply as g  # noqa: E402
import gemini_review as review  # noqa: E402

NOW = datetime.datetime(2026, 11, 30, 12, 0, tzinfo=datetime.timezone.utc)


def pr(number, title, state="open", branch="", merged_at=None):
    return {"number": number, "title": title, "state": state, "merged_at": merged_at, "head": {"ref": branch}}


def hours_ago(h):
    return (NOW - datetime.timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:%SZ")


# 제목 정규화: 소문자, [태그], 문장부호, 공백
assert g.normalize_title("[도구박스] 문의-페이지!") == g.normalize_title("문의 페이지")
assert g.normalize_title("Foo!! Bar") == "foobar"
assert g.titles_similar("[도구박스] 문의 페이지", "문의-페이지")
assert g.titles_similar("무료 AI Fallback 보강 작업", "무료 AI Fallback 보강작업")
assert not g.titles_similar("문의 페이지", "블로그 편집기 사진")
assert not g.titles_similar("", "문의")
assert g.titles_similar("문의 페이지를 추가합니다", "문의 페이지를 추가합니")
assert not g.titles_similar("gemini review fallback", "블로그 키워드 순위")

# 같은 열린 브랜치
dup = g.find_duplicate_pr(
    [pr(10, "다른 제목", branch="gemini/other"), pr(11, "완전 다름", branch="gemini/same")],
    branch="gemini/same",
    titles=["새 제목"],
    now=NOW,
)
assert dup["number"] == 11

# 열린 PR 제목이 비슷하면 브랜치가 달라도 중복. 더 큰 번호를 고른다.
dup = g.find_duplicate_pr(
    [pr(3, "[문서] 문의 페이지 추가", branch="gemini/a"), pr(8, "문의 페이지 추가", branch="gemini/b")],
    branch="gemini/new",
    titles=["문의-페이지 추가"],
    now=NOW,
)
assert dup["number"] == 8

# 24시간 안 머지된 PR
dup = g.find_duplicate_pr(
    [pr(4, "문의 페이지 추가", state="closed", merged_at=hours_ago(2))],
    branch="gemini/new",
    titles=["[도구박스] 문의 페이지 추가"],
    now=NOW,
)
assert dup["number"] == 4

# 24시간이 지난 머지, 머지되지 않은 닫힌 PR은 제목이 같아도 제외
old = g.find_duplicate_pr(
    [
        pr(5, "문의 페이지 추가", state="closed", merged_at=hours_ago(30)),
        pr(6, "문의 페이지 추가", state="closed", merged_at=None),
    ],
    branch="gemini/new",
    titles=["문의 페이지 추가"],
    now=NOW,
)
assert old is None

# .github 요청은 문서 PR로 바꾸지 않는다
assert g.request_needs_github_edit("`.github/workflows/gemini-review.yml` 폴백을 고쳐 주세요")
assert g.request_needs_github_edit("gemini-unified.yml 동시 실행을 줄여 주세요")
assert not g.request_needs_github_edit("legal/contact.html 문구만 고칩니다")
assert g.GITHUB_LOCAL_COMMENT == "`.github/` 수정은 로컬 직접 PR 필요"

action, msg = g.preflight_github_request(".github/scripts/gemini_review.py 를 수정", [])
assert action == "stop" and msg == g.GITHUB_LOCAL_COMMENT
action, msg = g.preflight_github_request(".github/scripts/gemini_review.py 를 수정", [{"body": g.GITHUB_LOCAL_COMMENT}])
assert action == "stop" and msg is None
action, msg = g.preflight_github_request("문의 페이지를 만듭니다", [])
assert action == "go" and msg is None

# 가드가 거절할 계획, 그리고 .github 요청을 docs/ai-log 로만 바꾼 계획
assert g.should_refuse_github_plan("도구 수정", {"files": [{"path": ".github/workflows/gemini-review.yml", "content": "x"}]})
assert g.should_refuse_github_plan("도구 수정", {"files": [{"path": "./.github/scripts/free_ai.py", "content": "x"}]})
assert g.should_refuse_github_plan(
    ".github/ 워크플로를 고쳐 주세요",
    {"title": "질문", "body": "제한 때문에 기록만 남김", "files": [{"path": "docs/ai-log/q.md", "content": "# q"}]},
)
assert not g.should_refuse_github_plan(
    "계산기 설명을 물어 봅니다",
    {"title": "질문", "body": "계산식 확인", "files": [{"path": "docs/ai-log/q.md", "content": "# q"}]},
)
assert not g.plan_is_only_ai_log([{"path": "docs/ai-log/q.md"}, {"path": "legal/about.html"}])

# 중복이면 댓글 한 번. 같은 마커가 있으면 다시 달지 않는다.
plan = {"branch": "gemini/contact", "title": "문의 페이지 추가", "files": [{"path": "legal/contact.html", "content": "x"}]}
action, msg = g.gate_new_pr("문의 페이지\n본문", plan, [pr(21, "문의 페이지 추가", branch="gemini/old")], [])
assert action == "stop" and "#21" in msg and "<!-- gemini-pr-dup:21 -->" in msg
action, msg = g.gate_new_pr("문의 페이지\n본문", plan, [pr(21, "문의 페이지 추가")], [{"body": msg}])
assert action == "stop" and msg is None
log_plan = {"branch": "gemini/q", "title": "질문", "body": ".github 수정 제한", "files": [{"path": "docs/ai-log/q.md", "content": "# q"}]}
action, msg = g.gate_new_pr(".github/workflows/gemini-review.yml 을 고쳐 주세요\n본문", log_plan, [], [])
assert action == "stop" and msg == g.GITHUB_LOCAL_COMMENT

# 검토 댓글 마커: 같은 커밋만 건너뛴다
sha = "abc123def456"
marker = review.review_marker(sha)
assert marker == "<!-- gemini-review sha=abc123def456 -->"
assert review.review_already_posted([{"body": "검토\n" + marker}], sha)
assert not review.review_already_posted([{"body": "검토\n" + marker}], "other")
assert not review.review_already_posted([], sha)
assert not review.review_already_posted([{"body": marker}], "")

# 검토 워크플로: 같은 PR만 묶이고, 권한은 그대로, 진행 중 실행은 취소
root = os.path.abspath(os.path.join(HERE, ".."))
yml = open(os.path.join(root, ".github", "workflows", "gemini-review.yml"), encoding="utf-8").read()
assert "cancel-in-progress: true" in yml
assert "github.event.pull_request.number || github.event.issue.number || inputs.pr || github.ref" in yml
assert "contents: read" in yml and "pull-requests: write" in yml and "issues: write" in yml
assert "id-token:" not in yml and "contents: write" not in yml
unified = open(os.path.join(root, ".github", "workflows", "gemini-unified.yml"), encoding="utf-8").read()
assert "contents: write" in unified and "checks:" not in unified

print("gemini_pr_dedup.test.py OK")
