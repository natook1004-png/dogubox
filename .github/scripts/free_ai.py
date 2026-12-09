#!/usr/bin/env python3
"""무료 AI 3단 Fallback. 유료 전환·결제는 하지 않는다.

비밀값이 있는 단계만 호출한다. 오류·429·빈 응답이면 다음 단계로 간다.
로그에는 응답한 공급자 이름만 남기고 키 값은 남기지 않는다.

1) GEMINI_API_KEY → Google AI Studio. 모델은 GEMINI_MODEL, 기본 gemini-flash-latest.
   gemini-2.5-flash-lite 는 폐기되어 쓰지 않는다. 그 이름이 변수로 들어오면 gemini-flash-latest 로 바꾼다.
2) GROQ_API_KEY → Groq OpenAI 호환 API. 모델 이름은 GROQ_MODEL 한 곳(기본 qwen/qwen3.8-27b).
3) CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_AI_TOKEN → Workers AI REST.
   모델은 CF_AI_MODEL 한 곳. 기본 @cf/google/gemma-4-26b-a4b-it.
   @cf/meta/llama-3.1-8b-instruct 와 -fast·fp8-fast 는 2026-11-30 기준으로 카탈로그에서 빠졌다.
   gemma-4-26b-a4b-it 는 카탈로그에 있고, 유료 플랜 전용 목록(2026-07-28)에 없다. 하루 10,000 뉴런 무료 한도 안에서만 쓴다.
"""
import json, os, urllib.request, urllib.error

BROKEN_GEMINI = {"gemini-2.5-flash-lite"}
GEMINI_MODEL = (os.environ.get("GEMINI_MODEL") or "gemini-flash-latest").strip() or "gemini-flash-latest"
if GEMINI_MODEL in BROKEN_GEMINI:
    GEMINI_MODEL = "gemini-flash-latest"
GROQ_MODEL = (os.environ.get("GROQ_MODEL") or "qwen/qwen3.8-27b").strip() or "qwen/qwen3.8-27b"
CF_MODEL = (os.environ.get("CF_AI_MODEL") or "@cf/google/gemma-4-26b-a4b-it").strip() or "@cf/google/gemma-4-26b-a4b-it"
GROQ_KEY = os.environ.get("GROQ_API_KEY", "")
OPENROUTER_KEY = os.environ.get("OPENROUTER_API_KEY", "")
OPENROUTER_MODEL = (os.environ.get("OPENROUTER_MODEL") or "meta-llama/llama-3.3-70b-instruct:free").strip() or "meta-llama/llama-3.3-70b-instruct:free"
CF_ACCOUNT = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
CF_TOKEN = os.environ.get("CLOUDFLARE_AI_TOKEN", "")
GH_MODELS_KEY = os.environ.get("GITHUB_MODELS_TOKEN", "") or os.environ.get("GITHUB_TOKEN", "")
GH_MODELS_MODEL = (os.environ.get("GH_MODELS_MODEL") or "openai/gpt-4o-mini").strip() or "openai/gpt-4o-mini"
GROQ_MAX = 24_000   # 무료 등급 분당 토큰 한도 안
CF_MAX = 20_000     # 문맥 길이 안
CUT_NOTE = "\n\n[무료 대체 모델 입력 한도 때문에 여기서 잘림. 잘린 부분은 '확인 필요'로 적을 것]"


def has_fallback():
    return bool(GROQ_KEY or OPENROUTER_KEY or (CF_ACCOUNT and CF_TOKEN) or GH_MODELS_KEY)


def scrub(text, extra=""):
    """오류 글에 비밀값이 섞이면 지운다. 짧은 시험용 값은 본문을 망가뜨리지 않게 둔다."""
    out = str(text)
    for secret in (GROQ_KEY, OPENROUTER_KEY, CF_TOKEN, CF_ACCOUNT, GH_MODELS_KEY, extra, os.environ.get("GEMINI_API_KEY", "")):
        if secret and len(secret) >= 12:
            out = out.replace(secret, "[redacted]")
    return out


def _post(url, headers, payload, timeout=180):
    # User-Agent 필수: 없으면 Groq(Cloudflare 앞단)가 403 error code 1010 으로 막는다(2026-11-30 첫 실행)
    req = urllib.request.Request(url, data=json.dumps(payload).encode(), method="POST", headers={"Content-Type": "application/json", "User-Agent": "younghak-ai-review/1.0 (+github-actions)", **headers})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}: {scrub(e.read().decode('utf-8', 'replace')[:300])}")
    except (TimeoutError, OSError) as e:
        raise RuntimeError(f"응답 시간 초과·연결 오류: {e}")


def _cut(prompt, n):
    return prompt if len(prompt) <= n else prompt[:n] + CUT_NOTE


def groq(prompt):
    j = _post("https://api.groq.com/openai/v1/chat/completions", {"Authorization": "Bearer " + GROQ_KEY},
              {"model": GROQ_MODEL, "temperature": 0.2, "messages": [{"role": "user", "content": _cut(prompt, GROQ_MAX)}]})
    text = (((j.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
    if not text:
        raise RuntimeError("빈 응답")
    return text


def openrouter(prompt):
    """OpenRouter 무료(:free) 모델. 2026-12-09 추가. 유료 모델 이름은 쓰지 않는다."""
    if not OPENROUTER_MODEL.endswith(":free"):
        raise RuntimeError("OpenRouter 유료 모델은 쓰지 않음(:free 만)")
    j = _post("https://openrouter.ai/api/v1/chat/completions", {"Authorization": "Bearer " + OPENROUTER_KEY},
              {"model": OPENROUTER_MODEL, "temperature": 0.2, "max_tokens": 2048, "messages": [{"role": "user", "content": _cut(prompt, GROQ_MAX)}]})
    text = (((j.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
    if not text:
        raise RuntimeError("빈 응답")
    return text


def _cf_text(res):
    if isinstance(res, str):
        return res.strip()
    if not isinstance(res, dict):
        return ""
    text = str(res.get("response") or "").strip()
    if text:
        return text
    choice = (res.get("choices") or [{}])[0]
    if isinstance(choice, dict):
        return str(((choice.get("message") or {}).get("content") or choice.get("text") or "")).strip()
    return ""


def cf_ai(prompt):
    j = _post(f"https://api.cloudflare.com/client/v4/accounts/{CF_ACCOUNT}/ai/run/{CF_MODEL}", {"Authorization": "Bearer " + CF_TOKEN},
              {"messages": [{"role": "user", "content": _cut(prompt, CF_MAX)}], "max_tokens": 2048, "temperature": 0.2})
    if not j.get("success", True):
        raise RuntimeError("Workers AI 오류: " + scrub(json.dumps(j.get("errors", []), ensure_ascii=False)[:300]))
    text = _cf_text(j.get("result"))
    if not text:
        raise RuntimeError("빈 응답")
    return text


def github_models(prompt):
    j = _post("https://models.github.ai/inference/chat/completions", {"Authorization": "Bearer " + GH_MODELS_KEY},
              {"model": GH_MODELS_MODEL, "temperature": 0.2, "max_tokens": 2048, "messages": [{"role": "user", "content": _cut(prompt, GROQ_MAX)}]})
    text = (((j.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
    if not text:
        raise RuntimeError("빈 응답")
    return text


def _step(name, fn, prompt, redact):
    try:
        text = (fn(prompt) or "").strip()
        if not text:
            raise RuntimeError("빈 응답")
        print(f"provider answered: {name}", flush=True)
        return text, None
    except Exception as e:
        msg = redact(scrub(f"`{name}`: {str(e)[:300]}"))
        print(f"{name} failed: {msg}", flush=True)
        return None, msg


def review_chain(prompt, gemini_fn, gemini_key, primary, redact=lambda s: s):
    """(글, '공급자 모델', 오류 목록). 셋 다 실패하면 글은 None."""
    errors = []
    model = (primary or GEMINI_MODEL).strip() or GEMINI_MODEL
    if model in BROKEN_GEMINI:
        print("gemini-2.5-flash-lite 는 폐기된 모델이라 gemini-flash-latest 로 바꿉니다.", flush=True)
        model = "gemini-flash-latest"
    if gemini_key:
        text, err = _step(f"Google AI Studio {model}", lambda p: gemini_fn(p, model), prompt, redact)
        if text:
            return text, f"Google AI Studio {model}", errors
        errors.append(err)
    else:
        errors.append("Google AI Studio: GEMINI_API_KEY 없음")
    if GROQ_KEY:
        text, err = _step(f"Groq {GROQ_MODEL}", groq, prompt, redact)
        if text:
            return text, f"Groq {GROQ_MODEL}", errors
        errors.append(err)
    else:
        errors.append("Groq: 비밀값 없음(GROQ_API_KEY) — 저장소 Settings > Secrets and variables > Actions > Repository secrets 에 이 이름으로")
    if OPENROUTER_KEY:
        text, err = _step(f"OpenRouter {OPENROUTER_MODEL}", openrouter, prompt, redact)
        if text:
            return text, f"OpenRouter {OPENROUTER_MODEL}", errors
        errors.append(err)
    else:
        errors.append("OpenRouter: 비밀값 없음(OPENROUTER_API_KEY)")
    if CF_ACCOUNT and CF_TOKEN:
        text, err = _step(f"Cloudflare Workers AI {CF_MODEL}", cf_ai, prompt, redact)
        if text:
            return text, f"Cloudflare Workers AI {CF_MODEL}", errors
        errors.append(err)
    else:
        miss = [n for n, v in (("CLOUDFLARE_ACCOUNT_ID", CF_ACCOUNT), ("CLOUDFLARE_AI_TOKEN", CF_TOKEN)) if not v]
        errors.append(f"Cloudflare Workers AI: 비밀값 없음({', '.join(miss)}) — 저장소 Settings > Secrets and variables > Actions > Repository secrets 에 이 이름으로")
    if GH_MODELS_KEY:
        text, err = _step(f"GitHub Models {GH_MODELS_MODEL}", github_models, prompt, redact)
        if text:
            return text, f"GitHub Models {GH_MODELS_MODEL}", errors
        errors.append(err)
    else:
        errors.append("GitHub Models: GITHUB_TOKEN 없음")
    return None, None, errors
