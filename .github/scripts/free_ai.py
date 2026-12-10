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
import json, os, re, urllib.request, urllib.error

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
    return bool(GROQ_KEY or OPENROUTER_KEY or (CF_ACCOUNT and CF_TOKEN) or GH_MODELS_KEY or os.environ.get("CEREBRAS_API_KEY", ""))


def scrub(text, extra=""):
    """오류 글에 비밀값이 섞이면 지운다. 짧은 시험용 값은 본문을 망가뜨리지 않게 둔다."""
    out = str(text)
    for secret in (GROQ_KEY, OPENROUTER_KEY, CF_TOKEN, CF_ACCOUNT, GH_MODELS_KEY, extra, os.environ.get("GEMINI_API_KEY", ""), os.environ.get("CEREBRAS_API_KEY", "")):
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


OPENROUTER_MAX = 120_000  # 2026-12-10: 큰 코드 계획도 넣을 수 있게
_OR_PICKED = []


def openrouter_free_models():
    """OpenRouter 목록에서 0원 :free 모델을 문맥 긴 순으로. 2026-12-10: 고정 모델(llama-3.3-70b:free)이 404로 사라짐."""
    req = urllib.request.Request("https://openrouter.ai/api/v1/models", headers={"User-Agent": "younghak-ai-review/1.0 (+github-actions)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read()).get("data") or []
    out = []
    for m in data:
        mid = str(m.get("id") or "")
        pr = m.get("pricing") or {}
        if mid.endswith(":free") and str(pr.get("prompt", "1")) in ("0", "0.0") and str(pr.get("completion", "1")) in ("0", "0.0"):
            out.append((int(m.get("context_length") or 0), mid))
    return [mid for _, mid in sorted(out, reverse=True)]


def openrouter(prompt):
    """OpenRouter 무료(:free) 모델. 2026-12-09 추가. 정한 모델이 없으면(404) 지금 있는 0원 무료 모델로 바꿔 다시."""
    if not OPENROUTER_MODEL.endswith(":free"):
        raise RuntimeError("OpenRouter 유료 모델은 쓰지 않음(:free 만)")
    models = [_OR_PICKED[0]] if _OR_PICKED else [OPENROUTER_MODEL]
    last = None
    for _ in range(3):
        model = models[0]
        try:
            j = _post("https://openrouter.ai/api/v1/chat/completions", {"Authorization": "Bearer " + OPENROUTER_KEY},
                      {"model": model, "temperature": 0.2, "max_tokens": 8192, "messages": [{"role": "user", "content": _cut(prompt, OPENROUTER_MAX)}]})
            text = (((j.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
            if not text:
                raise RuntimeError("빈 응답")
            return text
        except RuntimeError as e:
            last = e
            if "HTTP 404" not in str(e) and "HTTP 400" not in str(e):
                raise
            try:
                free = [m for m in openrouter_free_models() if m != model]
            except Exception:
                raise e
            if not free:
                raise
            _OR_PICKED[:] = [free[0]]
            models = free
    raise last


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


CEREBRAS_KEY = os.environ.get("CEREBRAS_API_KEY", "")
CEREBRAS_MODEL = os.environ.get("CEREBRAS_MODEL") or ""  # 비우면 계정에서 쓸 수 있는 모델 목록의 첫 번째(모델 이름이 자주 바뀜)


def cerebras_models():
    """모델 순서: 코드 > 큰 모델 > 기타 > 8b > 생각 모델(긴 입력에서 빈 답, 2026-12-10)."""
    if CEREBRAS_MODEL:
        return [CEREBRAS_MODEL]
    req = urllib.request.Request("https://api.cerebras.ai/v1/models", headers={"Authorization": "Bearer " + CEREBRAS_KEY, "User-Agent": "younghak-ai-review/1.0 (+github-actions)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read()).get("data") or []
    ids = [str(m.get("id") or "") for m in data if m.get("id")]
    if not ids:
        raise RuntimeError("Cerebras 모델 목록이 비어 있음")

    def rank(i):
        if re.search(r"gpt-oss|thinking|reason|\br1\b", i, re.I):
            return 4
        if re.search(r"coder", i, re.I):
            return 0
        if re.search(r"70b|235b|480b|32b|scout|maverick", i, re.I):
            return 1
        if re.search(r"8b", i, re.I):
            return 3
        return 2
    return sorted(ids, key=rank)


def cerebras_model():
    return cerebras_models()[0]


def cerebras(prompt):
    """Cerebras 무료(큰 입력 6만 자). 최대 3개 모델 차례로 — 빈 답이면 다음. gpt-oss 는 reasoning_effort=low."""
    last = None
    for model in cerebras_models()[:3]:
        payload = {"model": model, "temperature": 0.2, "max_tokens": 8192, "messages": [{"role": "user", "content": _cut(prompt, 60_000)}]}
        if "gpt-oss" in model:
            payload["reasoning_effort"] = "low"
        try:
            j = _post("https://api.cerebras.ai/v1/chat/completions", {"Authorization": "Bearer " + CEREBRAS_KEY}, payload)
            text = (((j.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()
            if not text:
                raise RuntimeError("빈 응답")
            return text
        except Exception as exc:
            last = exc
            print(f"provider=cerebras model={model} status=retry reason={type(exc).__name__}", flush=True)
    raise last or RuntimeError("Cerebras 빈 응답")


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
    """(글, '공급자 모델', 오류 목록). 모두 실패하면 글은 None.
    2026-12-09: 무료 AI 순환 — GitHub 실행 번호마다 시작 AI 가 한 칸씩, 실패하면 다음 AI(한 바퀴)."""
    errors = []
    model = (primary or GEMINI_MODEL).strip() or GEMINI_MODEL
    if model in BROKEN_GEMINI:
        print("gemini-2.5-flash-lite 는 폐기된 모델이라 gemini-flash-latest 로 바꿉니다.", flush=True)
        model = "gemini-flash-latest"
    miss_cf = [n for n, v in (("CLOUDFLARE_ACCOUNT_ID", CF_ACCOUNT), ("CLOUDFLARE_AI_TOKEN", CF_TOKEN)) if not v]
    steps = [
        (bool(gemini_key), f"Google AI Studio {model}", lambda p: gemini_fn(p, model), "Google AI Studio: GEMINI_API_KEY 없음"),
        (bool(GROQ_KEY), f"Groq {GROQ_MODEL}", groq, "Groq: 비밀값 없음(GROQ_API_KEY) — 저장소 Settings > Secrets and variables > Actions > Repository secrets 에 이 이름으로"),
        (bool(OPENROUTER_KEY), f"OpenRouter {OPENROUTER_MODEL}", openrouter, "OpenRouter: 비밀값 없음(OPENROUTER_API_KEY)"),
        (bool(CEREBRAS_KEY), f"Cerebras {CEREBRAS_MODEL or 'auto'}", cerebras, "Cerebras: 비밀값 없음(CEREBRAS_API_KEY)"),  # 2026-12-10 검토도 /gemini-pr 와 같은 공급자
        (bool(CF_ACCOUNT and CF_TOKEN), f"Cloudflare Workers AI {CF_MODEL}", cf_ai, f"Cloudflare Workers AI: 비밀값 없음({', '.join(miss_cf)}) — 저장소 Settings > Secrets and variables > Actions > Repository secrets 에 이 이름으로"),
        (bool(GH_MODELS_KEY), f"GitHub Models {GH_MODELS_MODEL}", github_models, "GitHub Models: GITHUB_TOKEN 없음"),
    ]
    k = int(os.environ.get("GITHUB_RUN_NUMBER", "0") or 0) % len(steps)
    for ok, label, fn, missing in steps[k:] + steps[:k]:
        if not ok:
            errors.append(missing)
            continue
        text, err = _step(label, fn, prompt, redact)
        if text:
            return text, label, errors
        errors.append(err)
    return None, None, errors
