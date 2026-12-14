# python3 tests/free_ai.test.py — 무료 AI 3단 Fallback 순서 시험(네트워크 없이)
import os as _os_rr; _os_rr.environ.pop("GITHUB_RUN_NUMBER", None)  # 순환 시작점을 0으로 고정(GitHub Actions 실행 번호 영향 제거)
import os, sys, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(ROOT, ".github", "scripts"))
os.environ.pop("GEMINI_MODEL", None)
os.environ.pop("GROQ_MODEL", None)
os.environ.pop("CF_AI_MODEL", None)
os.environ.update({"GROQ_API_KEY": "g", "CLOUDFLARE_ACCOUNT_ID": "a", "CLOUDFLARE_AI_TOKEN": "t", "GEMINI_API_KEY": ""})
import free_ai as f
importlib.reload(f)

def gem_fail(code, calls):
    def fn(prompt, model):
        calls.append(model)
        raise RuntimeError(f"HTTP {code}: x")
    return fn

calls = []
# 1) Gemini 첫 모델 성공. 폐기 모델은 호출하지 않는다.
text, used, errs = f.review_chain("p", lambda p, m: "좋음", "k", "gemini-flash-latest")
assert text == "좋음" and used == "Google AI Studio gemini-flash-latest" and errs == [], (text, used, errs)
# 2) 503 이면 Gemini 는 한 번만 시도하고 Groq 으로
calls.clear()
f.groq = lambda p: "groq 결과"
text, used, errs = f.review_chain("p", gem_fail(503, calls), "k", "gemini-flash-latest")
assert calls == ["gemini-flash-latest"], calls
assert used == "Groq qwen/qwen3.8-27b" and text == "groq 결과" and len(errs) == 1, (used, errs)
assert f.GROQ_MODEL == "qwen/qwen3.8-27b"
# 3) 변수로 폐기 모델이 들어오면 gemini-flash-latest 만 호출
calls.clear()
text, used, errs = f.review_chain("p", lambda p, m: calls.append(m) or "우회", "k", "gemini-2.5-flash-lite")
assert calls == ["gemini-flash-latest"] and used == "Google AI Studio gemini-flash-latest", (calls, used)
# 4) 401 이면 Groq 실패(429) 뒤 Cloudflare. 빈 응답도 실패로 보고 넘긴다.
calls.clear()
f.groq = lambda p: "   "
f.cf_ai = lambda p: "cf 결과"
text, used, errs = f.review_chain("p", gem_fail(401, calls), "k", "gemini-flash-latest")
assert calls == ["gemini-flash-latest"] and text == "cf 결과", (calls, text, errs)
assert used == "Cloudflare Workers AI @cf/google/gemma-4-26b-a4b-it", used
# 5) 키 없음 → 바로 대체, 모두 실패하면 None
def cfail(p):
    raise RuntimeError("HTTP 500: x")
f.cf_ai = cfail
text, used, errs = f.review_chain("p", gem_fail(503, calls), "", "gemini-flash-latest")
assert text is None and used is None and any("GEMINI_API_KEY 없음" in e for e in errs), errs
# 6) 입력 자르기·대체 키 있음
assert f._cut("a" * 30, 10).startswith("a" * 10) and "잘림" in f._cut("a" * 30, 10)
assert f.has_fallback()
# 7) 비밀값 없음 글에 빠진 이름. Groq 키가 없으면 Groq 를 호출하지 않는다.
f.CF_TOKEN = ""
f.GROQ_KEY = ""
groq_called = []
f.groq = lambda p: groq_called.append(1) or "no"
_, _, errs = f.review_chain("p", gem_fail(503, calls), "", "gemini-flash-latest")
assert groq_called == [], groq_called
assert any("CLOUDFLARE_AI_TOKEN" in e and "CLOUDFLARE_ACCOUNT_ID" not in e for e in errs), errs
assert any("GROQ_API_KEY" in e for e in errs)
# 8) Groq 404 는 다른 Groq 모델로 가지 않고 Workers AI 로
importlib.reload(f)
posted = []
def fake_post(url, headers, payload, timeout=180):
    posted.append((url, payload.get("model")))
    if "api.groq.com" in url:
        raise RuntimeError("HTTP 404: model_not_found")
    return {"success": True, "result": {"response": "cf ok"}}
f._post = fake_post
text, used, _ = f.review_chain("p", gem_fail(503, calls), "", "gemini-flash-latest")
assert [p[1] for p in posted] == ["qwen/qwen3.8-27b", None], posted
assert "/ai/run/@cf/google/gemma-4-26b-a4b-it" in posted[1][0], posted
assert used == "Cloudflare Workers AI @cf/google/gemma-4-26b-a4b-it" and text == "cf ok", (used, text)
# 9) Gemini 429 도 한 번만
importlib.reload(f)
calls.clear()
f.groq = lambda p: "groq"
_, used, _ = f.review_chain("p", gem_fail(429, calls), "k", "gemini-flash-latest")
assert calls == ["gemini-flash-latest"] and used == "Groq qwen/qwen3.8-27b", (calls, used)
# 10) 오류 글에 긴 비밀값이 남지 않는다
os.environ["GROQ_API_KEY"] = "gsk_test_key_should_not_leak_123456"
os.environ["CLOUDFLARE_ACCOUNT_ID"] = "account-should-not-leak"
os.environ["CLOUDFLARE_AI_TOKEN"] = "cf_token_should_not_leak_123456"
importlib.reload(f)
def leak(p):
    raise RuntimeError("bad " + f.GROQ_KEY + " " + f.CF_TOKEN)
f.groq = leak
f.cf_ai = leak
_, _, errs = f.review_chain("p", gem_fail(503, calls), "", "gemini-flash-latest")
blob = "\n".join(errs)
assert "gsk_test_key_should_not_leak" not in blob and "cf_token_should_not_leak" not in blob, blob
assert "[redacted]" in blob
# 11) 모듈을 다시 읽어도 폐기 모델이 기본값이 되지 않는다
os.environ["GEMINI_MODEL"] = "gemini-2.5-flash-lite"
os.environ["GROQ_API_KEY"] = "g"
os.environ["CLOUDFLARE_ACCOUNT_ID"] = "a"
os.environ["CLOUDFLARE_AI_TOKEN"] = "t"
importlib.reload(f)
assert f.GEMINI_MODEL == "gemini-flash-latest"
assert not hasattr(f, "GEMINI_FALLBACKS")
# 12) 워크플로 YAML·권한·폐기 모델을 호출 목록으로 쓰지 않는다
review_yml = open(os.path.join(ROOT, ".github", "workflows", "gemini-review.yml"), encoding="utf-8").read()
try:
    import yaml
except ImportError:
    yaml = None
if yaml:
    doc = yaml.safe_load(review_yml)
    assert doc["permissions"] == {"contents": "read", "pull-requests": "write", "issues": "write"}, doc["permissions"]
    # YAML 1.1 에서 on: 은 true 로 읽힌다
    trigger = doc.get("on", doc.get(True))
    assert trigger["issue_comment"]["types"] == ["created"]
    assert "workflow_dispatch" in trigger
else:
    assert "contents: read" in review_yml and "pull-requests: write" in review_yml and "issues: write" in review_yml
    assert "id-token:" not in review_yml and "contents: write" not in review_yml
script = open(os.path.join(ROOT, ".github", "scripts", "free_ai.py"), encoding="utf-8").read()
assert 'GROQ_MODEL = (os.environ.get("GROQ_MODEL") or "qwen/qwen3.8-27b")' in script
assert "gemini-2.5-flash-lite" in script and "BROKEN_GEMINI" in script
assert script.count("gemini-2.5-flash-lite") <= 3
seo = open(os.path.join(ROOT, "seo.json"), encoding="utf-8").read()
import json
pages = json.loads(seo)["pages"]["contact"]
assert pages["title"] == "문의" and pages["desc"] and "전화" in pages["desc"]
print("free_ai: OK")

# OpenRouter(:free) 단계 — Groq 다음, Workers AI 앞 (2026-12-09)
f.OPENROUTER_KEY = "or-key"
f.OPENROUTER_MODEL = "meta-llama/llama-3.3-70b-instruct:free"
def _bad(p): raise RuntimeError("HTTP 429: x")
f.groq = _bad
f.openrouter = lambda p: "openrouter 결과"
text, used, errs = f.review_chain("p", gem_fail(503, []), "k", "gemini-flash-latest")
assert used.startswith("OpenRouter") and text == "openrouter 결과", (used, errs)
f.OPENROUTER_MODEL = "openai/gpt-4o"
importlib.reload(f)
f.OPENROUTER_MODEL = "openai/gpt-4o"
try:
    f.openrouter("p"); raise AssertionError("유료 모델은 막혀야 함")
except RuntimeError as e:
    assert ":free" in str(e)
print("openrouter step ok")

# 무료 AI 순환(2026-12-09): 실행 번호마다 시작 AI 가 한 칸씩
import os as _os
f3 = importlib.reload(importlib.import_module("free_ai"))
f3.GROQ_KEY, f3.OPENROUTER_KEY, f3.CF_ACCOUNT, f3.CF_TOKEN, f3.GH_MODELS_KEY, f3.CEREBRAS_KEY = "q", "o", "a", "t", "g", "c"
f3.OPENROUTER_MODEL = "m:free"
f3.groq = lambda p: "groq"; f3.openrouter = lambda p: "or"; f3.cf_ai = lambda p: "cf"; f3.github_models = lambda p: "gh"; f3.cerebras = lambda p: "cb"
seen = []
for run in range(0, 7):
    _os.environ["GITHUB_RUN_NUMBER"] = str(run)
    _t, used, _e = f3.review_chain("p", lambda p, m: "gem", "k", "gemini-flash-latest")
    seen.append(used.split(" ")[0])
_os.environ.pop("GITHUB_RUN_NUMBER", None)
assert seen == ["Google", "Groq", "OpenRouter", "Cerebras", "Cloudflare", "Google", "Groq"], seen  # 2026-12-14 GitHub Models 제거
print("round robin ok")

# 2026-12-10: OpenRouter 고정 무료 모델 404 → 0원 무료 모델로 바꿔 재시도, 큰 계획은 24,000자로 자르지 않음
import importlib as _il, free_ai as _f3
_il.reload(_f3)
_f3.OPENROUTER_KEY = "o"
_seen = []
def _or_post(url, headers, payload, timeout=180):
    _seen.append(payload["model"])
    if payload["model"].startswith("meta-llama/llama-3.3"):
        raise RuntimeError("HTTP 404: model not found")
    assert len(payload["messages"][0]["content"]) > 24_000
    return {"choices": [{"message": {"content": "ok"}}]}
_f3._post = _or_post
_f3.openrouter_free_models = lambda: ["big/model:free"]
assert _f3.openrouter("x" * 50_000) == "ok" and _seen[-1] == "big/model:free"
print("openrouter 404 fallback ok")


def test_cerebras_in_fallbacks():
    """2026-12-10: CEREBRAS_API_KEY 가 있으면 /gemini-pr 무료 대체 목록에 Cerebras 가 들어간다."""
    import importlib, os as _os, sys as _sys
    _os.environ["CEREBRAS_API_KEY"] = "test-cerebras-key-000000"
    _os.environ["CEREBRAS_MODEL"] = "m-test"
    _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", ".github", "scripts"))
    import free_ai as fa
    importlib.reload(fa)
    import gemini_unified_task as gu
    names = [n for n, _ in gu.free_fallbacks()]
    assert any(n.startswith("cerebras:m-test") for n in names), names
    assert fa.has_fallback()
    del _os.environ["CEREBRAS_API_KEY"], _os.environ["CEREBRAS_MODEL"]
    importlib.reload(fa)


if __name__ == "__main__":
    test_cerebras_in_fallbacks()
    print("ok - cerebras fallback")


def test_cerebras_empty_next_model():
    """2026-12-10: Cerebras 빈 답이면 다음 모델, gpt-oss 는 reasoning_effort=low."""
    import importlib, os as _os, sys as _sys
    _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), "..", ".github", "scripts"))
    import free_ai as fa
    importlib.reload(fa)
    fa.CEREBRAS_KEY = "c"
    fa.cerebras_models = lambda: ["llama-x", "gpt-oss-x"]
    calls = []
    def p5(url, headers, payload, timeout=180):
        calls.append((payload["model"], payload.get("reasoning_effort")))
        return {"choices": [{"message": {"content": "" if payload["model"] == "llama-x" else "두번째"}}]}
    fa._post = p5
    assert fa.cerebras("x") == "두번째" and calls == [("llama-x", None), ("gpt-oss-x", "low")], calls
    importlib.reload(fa)


if __name__ == "__main__":
    test_cerebras_empty_next_model()
    print("ok - cerebras empty next model")
