"""Gemini 가 막히면 무료 대체 AI(Groq → Workers AI → GitHub Models)로 넘어가는지. 네트워크 없이 함수만 바꿔 시험."""
import os as _os_rr; _os_rr.environ.pop("GITHUB_RUN_NUMBER", None)  # 순환 시작점을 0으로 고정(GitHub Actions 실행 번호 영향 제거)
import os, sys, importlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", ".github", "scripts"))
for k in ("GROQ_API_KEY", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_AI_TOKEN", "GITHUB_TOKEN", "GITHUB_MODELS_TOKEN"):
    os.environ.pop(k, None)

import gemini_unified_task as g


def reload_with(env):
    for k, v in env.items():
        os.environ[k] = v
    import free_ai
    importlib.reload(free_ai)
    return free_ai


def test_order_and_skip_missing_keys():
    reload_with({})
    assert g.free_fallbacks() == []
    reload_with({"GROQ_API_KEY": "x" * 10, "CLOUDFLARE_ACCOUNT_ID": "acc", "CLOUDFLARE_AI_TOKEN": "y" * 10, "GITHUB_TOKEN": "z" * 10})
    names = [n.split(":")[0] for n, _ in g.free_fallbacks()]
    assert names == ["groq", "workers-ai"], names  # 2026-12-14 GitHub Models 서비스 종료로 제거


def test_gemini_fail_then_groq():
    free_ai = reload_with({"GROQ_API_KEY": "x" * 10})
    g._call_gemini_retry_only = lambda *a, **k: (_ for _ in ()).throw(RuntimeError("HTTP 429 quota"))
    free_ai.groq = lambda prompt: '{"branch":"gemini/x"}'
    text, used = g.call_gemini_retry("key", "m", "p", json_mode=True)
    assert used.startswith("groq:") and "gemini/x" in text


def test_all_fail_message_has_no_key():
    for k in ("CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_AI_TOKEN", "GITHUB_TOKEN"):
        os.environ.pop(k, None)
    free_ai = reload_with({"GROQ_API_KEY": "secret-groq-key-123"})
    g._call_gemini_retry_only = lambda *a, **k: (_ for _ in ()).throw(RuntimeError("HTTP 503"))
    free_ai.groq = lambda prompt: (_ for _ in ()).throw(RuntimeError("HTTP 429"))
    os.environ.pop("GITHUB_TOKEN", None)
    try:
        g.call_gemini_retry("key", "m", "p")
        assert False
    except RuntimeError as e:
        assert "모두 실패" in str(e) and "secret-groq-key-123" not in str(e)


if __name__ == "__main__":
    test_order_and_skip_missing_keys(); test_gemini_fail_then_groq(); test_all_fail_message_has_no_key()
    print("ok - gemini free fallback")

# 순환: 부를 때마다 시작 AI 가 한 칸씩
import gemini_unified_task as _g2
_g2._RR_CALLS = 0
_g2._call_gemini_retry_only = lambda k, m, p, j=False: ("gem", "gemini")
_g2.free_fallbacks = lambda: [("groq:x", lambda p: "groq"), ("github-models:y", lambda p: "gh")]
_order = [_g2.call_gemini_retry("k", "m", "p")[1] for _ in range(4)]
assert _order == ["gemini", "groq:x", "github-models:y", "gemini"], _order
print("rr ok")

# 순환으로 다른 AI 가 깨진 JSON 을 주면(json_mode) 다음 AI 로 넘어감 (2026-12-09 #555)
_g2._RR_CALLS = 1   # groq 부터 시작
_g2.free_fallbacks = lambda: [("groq:x", lambda p: "{plan: 깨짐}"), ("github-models:y", lambda p: '{"title":"ok","files":[]}')]
_t, _u = _g2.call_gemini_retry("k", "m", "p", json_mode=True)
assert _u == "github-models:y" and _t.startswith("{"), (_u, _t)
assert _g2._json_ok("```json\n{\"a\":1}\n```") and not _g2._json_ok("{a:1}")
print("bad json skip ok")

# PR 계획(json_mode)은 Gemini 부터(순환 예외)
_g2._RR_CALLS = 2
_g2._call_gemini_retry_only = lambda k, m, p, j=False: ('{"title":"g"}', "gemini")
_g2.free_fallbacks = lambda: [("groq:x", lambda p: '{"title":"q"}')]
assert _g2.call_gemini_retry("k", "m", "p", json_mode=True)[1] == "gemini"
print("json gemini-first ok")
