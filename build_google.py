"""구글에만 숨기는 쪽 (2026-12-25, 사장님 결정 "http 정리와 쪽 줄이기").

- 방법: 쪽 머리에 구글 전용 표시(meta name="googlebot" content="noindex")를 넣는다. 네이버·빙·다음이 읽는 robots 표시는 건드리지 않는다.
- 사이트에서는 그대로 쓸 수 있다(주소·메뉴·검색 유지). robots.txt 로 막지 않는다: 막으면 구글이 이 표시를 읽지 못한다.
- 숨기는 쪽: 번역 안쪽 쪽(언어별 첫 화면은 남김) + 아래 GOOGLE_HIDDEN_TOOLS.
- 되돌리기: 목록에서 이름을 지우면 다음 배포부터 표시가 빠진다.
"""

GOOGLE_TAG = '<meta name="googlebot" content="noindex">'

# 그 쪽만의 글이 600자 미만이고, 네이버 월 검색이 1,000회 미만이거나 더 나은 쪽이 이미 있는 도구(2026-12-25 확인)
GOOGLE_HIDDEN_TOOLS = [
    'cost-calculator', 'pdf-link-extractor', 'csv-export', 'tip-calculator', 'bitcoin-calculator', 'unit-options',
    'pokemon-sleep-score', 'slack-webhook', 'branch-ledger', 'inventory-reorder', 'email-notifier', 'file-size-converter', 'storage-tracker',
    'loan-repayment-plan',  # 대출이자 계산기(/loan-interest/)와 같은 상환표
    'cd-interest',          # 예적금 이자 계산기(/savings-interest/)와 같은 계산. 실제 은행 금리는 없음
    'hr-dashboard',         # 예시 직원 화면. 검색하는 사람은 근태 프로그램을 찾음
]


def google_hidden(path, lang_codes):
    """이 주소를 구글에서 숨기는지."""
    parts = [x for x in path.split('/') if x]
    if not parts:
        return False
    if parts[0] in lang_codes:
        return len(parts) > 1
    return len(parts) == 1 and parts[0] in GOOGLE_HIDDEN_TOOLS


def hide_from_google(pages, lang_codes):
    """pages 를 바로 고친다. 목록에 없는 쪽 이름이 있거나 넣을 자리가 없으면 빌드를 멈춘다."""
    missing = [s for s in GOOGLE_HIDDEN_TOOLS if f'/{s}/' not in pages]
    if missing:
        raise SystemExit('build_google.py 목록에 없는 쪽: ' + ', '.join(missing))
    at = '<meta name="description"'
    for path in pages:
        if not google_hidden(path, lang_codes):
            continue
        if at not in pages[path] or GOOGLE_TAG in pages[path]:
            raise SystemExit('구글 숨김 표시를 넣을 수 없음: ' + path)
        pages[path] = pages[path].replace(at, GOOGLE_TAG + at, 1)
