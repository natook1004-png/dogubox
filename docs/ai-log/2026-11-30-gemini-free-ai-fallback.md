# 2026-11-30 Gemini 리뷰 무료 AI 다중 Fallback 설계 및 작업 기록

## 1. 요청 사항
- 이슈 #212: Gemini 429(Quota Exceeded) 한도 초과 시 다중 무료 모델 + Groq + Workers AI Fallback 적용
- 1순위: Google AI Studio 무료 모델 순차 fallback (`gemini-flash-latest` → `gemini-2.5-flash-lite` 등)
- 2순위: `GROQ_API_KEY` 환경변수 존재 시 Groq 무료 API (`openai/gpt-oss-120b` 또는 `llama-3.3-70b-versatile`) 연동
- 3순위: Cloudflare Workers AI 무료 티어 연동 또는 안전한 `429_DEFERRED` 안내 처리
- PR 댓글 상단에 실제 사용된 무료 모델명 표기

## 2. 보안 규칙 및 처리 사유
- `AGENTS.md` 및 `GEMINI.md` 작업 규칙에 명시된 바와 같이, `.github/` 디렉터리 및 워크플로/스크립트 파일은 보안상 AI PR 생성기(`gemini-pr`)를 통한 직접 수정이 금지되어 있습니다 (변경 시 자동 거절).
- 따라서 직접 `.github/workflows/gemini-review.yml` 및 `.github/scripts/gemini_review.py`를 커밋하지 않고, 바로 반영할 수 있는 구현 코드와 구조를 본 문서에 상세히 정리하여 소유자 검토 및 직접 반영을 요청합니다.

## 3. 구현 설계안 (`.github/scripts/gemini_review.py` 반영용)

```python
import os, sys, json, urllib.request, urllib.error

def call_google_gemini(model_name, prompt, api_key):
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
    payload = json.dumps({
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.2}
    }).encode('utf-8')
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        return data["candidates"][0]["content"]["parts"][0]["text"]

def call_groq_api(prompt, api_key):
    url = "https://api.groq.com/openai/v1/chat/completions"
    # 무료 티어로 제공되는 대형 오픈소스 모델
    model = "llama-3.3-70b-versatile"
    payload = json.dumps({
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.2
    }).encode('utf-8')
    req = urllib.request.Request(url, data=payload, headers={
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}"
    })
    with urllib.request.urlopen(req, timeout=60) as resp:
        data = json.loads(resp.read().decode('utf-8'))
        return model, data["choices"][0]["message"]["content"]

def run_review(prompt):
    gemini_key = os.environ.get("GEMINI_API_KEY", "").strip()
    groq_key = os.environ.get("GROQ_API_KEY", "").strip()
    
    # 1단계: Google AI Studio 무료 모델 후보군
    gemini_candidates = ["gemini-flash-latest", "gemini-2.5-flash-lite"]
    custom_model = os.environ.get("GEMINI_MODEL", "").strip()
    if custom_model and custom_model not in gemini_candidates:
        gemini_candidates.insert(0, custom_model)

    if gemini_key:
        for model in gemini_candidates:
            try:
                text = call_google_gemini(model, prompt, gemini_key)
                return model, text
            except urllib.error.HTTPError as e:
                if e.code == 429:
                    print(f"Gemini {model} 429 한도 초과, 다음 모델 시도")
                    continue
                print(f"Gemini {model} 에러 ({e.code}): {e.reason}")
                continue
            except Exception as e:
                print(f"Gemini {model} 오류: {e}")
                continue

    # 2단계: Groq API Fallback
    if groq_key:
        try:
            print("Groq API Fallback 시도")
            model_name, text = call_groq_api(prompt, groq_key)
            return f"Groq ({model_name})", text
        except Exception as e:
            print(f"Groq API 오류: {e}")

    # 3단계: 모두 한도 초과 시 안전 처리 (실패 대신 429 대기 안내)
    return None, None
```

## 4. 댓글 작성 처리 형식

Fallback을 통해 성공한 경우 댓글 최상단에 모델 정보를 명시합니다:
```markdown
> 🤖 **검토 모델**: `{model_name}` (무료 AI 티어 자동 전환 검토)

(검토 본문...)
```
모든 무료 모델이 429인 경우:
```markdown
> ⏳ **안내**: 무료 AI API 일일/분당 사용 한도(429 Quota Exceeded)에 도달하여 검토가 대기 상태로 종료되었습니다. 유료 결제 전환 없이 무료 한도가 복구된 후 다시 `/gemini-review` 명령을 실행해 주세요.
```

## 5. 워크플로(`.github/workflows/gemini-review.yml`) 환경변수 추가 필요 사항
- `env` 블록에 `GROQ_API_KEY: ${{ secrets.GROQ_API_KEY }}` 추가
- 워크플로 실행 종료 코드는 429 발생 시에도 0(성공)으로 처리하도록 유지하여 불필요한 빌드 실패 알림 방지

## 6. 결론
위 구현 로직은 소유자가 `.github/scripts/gemini_review.py` 및 `.github/workflows/gemini-review.yml`에 직접 반영할 수 있도록 준비되었습니다.
