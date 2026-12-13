"""브랜치(사업부) 컨텍스트 UI 모듈 (이슈 #325)
ERP 및 전 화면 헤더에서 사업부 전환 기능 제공
"""

BRANCH_CSS = """
.yh-branch{position:relative;display:inline-flex;align-items:center;margin-left:6px;font-size:12px;vertical-align:middle}
.yh-branch-sel{appearance:none;-webkit-appearance:none;background:#f3f4f6;border:1px solid #d1d5db;border-radius:6px;padding:3px 22px 3px 8px;font-size:12px;font-weight:600;color:#374151;cursor:pointer;line-height:1.4}
.yh-branch-sel:focus{outline:2px solid #2563eb;outline-offset:1px}
.yh-branch::after{content:'';position:absolute;right:8px;top:50%;transform:translateY(-50%);border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid #6b7280;pointer-events:none}
@media(max-width:768px){.yh-branch{display:none}}
"""

def branch_menu(path):
    return (
        '<div class="yh-branch" id="yh-branch-root" title="사업부(브랜치) 전환">'
        '<select id="yh-branch-select" class="yh-branch-sel" aria-label="사업부 브랜치 선택">'
        '<option value="main">본점</option>'
        '<option value="branch1">지점 1</option>'
        '<option value="branch2">지점 2</option>'
        '</select>'
        '</div>'
    )
