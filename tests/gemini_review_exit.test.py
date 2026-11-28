# python3 tests/gemini_review_exit.test.py
# Gemini 검토: 비밀값 없음·키 거부·무료 한도는 실패로 끝내지 않는다. 키 값은 댓글에 없다.
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.abspath(os.path.join(HERE, "..", ".github", "scripts")))
import gemini_review as g  # noqa: E402

fails = []


def check(cond, msg):
    print(("통과" if cond else "실패") + ": " + msg)
    if not cond:
        fails.append(msg)


check(g.owner_action_failure([]) is False, "오류 없음은 소유자 조치 실패가 아님")
check(g.owner_action_failure(["`m`: HTTP 429: quota"]) is True, "429만이면 건너뜀")
check(g.owner_action_failure(["`m`: 무료 사용량 한도 초과(429). 유료 전환하지 않고 멈춤."]) is True, "한도 문구는 건너뜀")
check(g.owner_action_failure(["`m`: HTTP 401: unauthenticated"]) is True, "401은 건너뜀")
check(g.owner_action_failure(["`m`: HTTP 403: forbidden"]) is True, "403은 건너뜀")
check(g.owner_action_failure(["`m`: HTTP 503: high demand"]) is False, "503은 실패로 남김")
check(g.owner_action_failure(["`m`: HTTP 404: not found"]) is False, "404는 실패로 남김")
check(
    g.owner_action_failure(["`m`: HTTP 503: busy", "`n`: HTTP 429: quota"]) is False,
    "503과 429가 섞이면 실패로 남김",
)

quota = g.failure_comment("abc1234", ["`m`: 무료 사용량 한도 초과(429). 유료 전환하지 않고 멈춤."])
check("건너뜁니다" in quota and "실패" not in quota.split("\n")[0], "한도 댓글 제목은 건너뜀")
check("유료" in quota and "GEMINI_API_KEY" not in quota, "한도 댓글은 결제 금지만 적고 키 이름은 안 넣음")

rejected = g.failure_comment("abc1234", ["`m`: HTTP 401: bad"])
check("GEMINI_API_KEY" in rejected and "aistudio.google.com/apikey" in rejected, "401 댓글에 비밀값 이름과 발급 주소")
check("AIza" not in rejected, "401 댓글에 키 값 없음")

redacted = g.failure_comment("abc1234", ["`m`: HTTP 401: key AIzaSyDUMMYKEY0123456789abcdef"])
check("[redacted]" in redacted and "AIzaSyDUMMY" not in redacted, "댓글에 섞인 키 모양은 지움")
check(g.redact("name GEMINI_API_KEY stays") == "name GEMINI_API_KEY stays", "비밀값 이름은 유지")

missing = g.MISSING_KEY_COMMENT
check("GEMINI_API_KEY" in missing and "GEMINI_MODEL" in missing, "없는 키 안내문에 설정할 이름")
check("aistudio.google.com/apikey" in missing and "Repository secrets" in missing, "없는 키 안내문에 설정 위치")
check("AIza" not in missing and "billing" in missing, "안내문에 키 값은 없고 결제 금지가 있음")

hard = g.failure_comment("abc1234", ["`m`: HTTP 503: unavailable"])
check(hard.startswith("### Gemini 독립 검토 실패"), "503 댓글은 실패")

# 워크플로 식에 없는 함수(trim 등)를 다시 넣으면 Invalid workflow가 된다.
root = os.path.abspath(os.path.join(HERE, "..", ".github", "workflows"))
for name in os.listdir(root):
    if not name.endswith(".yml"):
        continue
    for i, line in enumerate(open(os.path.join(root, name), encoding="utf-8"), 1):
        stripped = line.lstrip()
        if stripped.startswith("#"):
            continue
        if "trim(" in line or "replace(" in line:
            check(False, f"{name}:{i} 워크플로 식에 없는 함수")
check(True, "워크플로 yml에 trim()/replace() 호출 없음")

review = open(os.path.join(root, "gemini-review.yml"), encoding="utf-8").read()
check("startsWith(github.event.comment.body, '/gemini-review')" in review, "검토 명령은 댓글 맨 앞")
check("github.event.issue.pull_request &&" not in review, "이슈 댓글도 잡이 켜져 이유를 남김")
check("secrets.GEMINI_API_KEY" in review, "비밀값 이름은 GEMINI_API_KEY")

sys.exit(1 if fails else 0)
