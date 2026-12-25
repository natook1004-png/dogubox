# 다국어(2026-10-17): 언어 선택 메뉴 + hreflang. build.py 가 page() 정의 전에 exec 함.
# 실제 번역 페이지: L10N_SLUGS(홈 + 도구 8개) × LANGS. 나머지 페이지는 Google 번역(translate.goog)으로 연결.
LANGS = [  # (경로, 메뉴 이름, hreflang/html lang, og:locale, Google 번역 코드)
    ('en', 'English', 'en', 'en_US', 'en'),
    ('ja', '日本語', 'ja', 'ja_JP', 'ja'),
    ('zh-cn', '简体中文', 'zh-Hans', 'zh_CN', 'zh-CN'),
    ('zh-tw', '繁體中文', 'zh-Hant', 'zh_TW', 'zh-TW'),
    ('es', 'Español', 'es', 'es_ES', 'es'),
    ('pt', 'Português', 'pt-BR', 'pt_BR', 'pt'),
    ('id', 'Bahasa Indonesia', 'id', 'id_ID', 'id'),
    ('hi', 'हिन्दी', 'hi', 'hi_IN', 'hi'),
]
L10N_SLUGS = ['pdf-merge', 'pdf-split', 'pdf-organize', 'pdf-compress', 'pdf-sign', 'pdf-watermark', 'image-to-pdf', 'pdf-to-image', 'pdf-to-text', 'pdf-unlock', 'pdf-protect',
              'pdf-to-word', 'word-to-pdf', 'pdf-to-ppt', 'pdf-to-excel', 'excel-to-pdf',
              'heic-to-jpg', 'image-compress', 'image-resize', 'image-convert', 'image-crop', 'stamp-transparent', 'remove-background-color', 'image-watermark', 'exif-remove', 'image-dpi', 'svg-to-png', 'gif-maker', 'image-viewer']
L10N_PATHS = ['/'] + [f'/{s}/' for s in L10N_SLUGS]
# 언어 짝(hreflang) 표시는 첫 화면끼리만. 번역 안쪽 쪽은 구글에서 숨겨서(build_google.py) 가리키지 않는다(2026-12-25)
HREFLANG_PATHS = ['/']
GT_HOST = 'https://' + site['primaryHost'].replace('-', '--').replace('.', '-') + '.translate.goog'
GLOBE = ('<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">'
         '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/></svg>')
LANG_CSS = ('.yh-lang{position:relative;margin-left:8px;flex:0 0 auto}.yh-lang summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:5px;color:#e2e8f0;'
            'font-size:13px;font-weight:700;padding:7px 10px;border:1px solid rgba(255,255,255,.25);border-radius:8px;white-space:nowrap}'
            '.yh-lang summary::-webkit-details-marker{display:none}.yh-lang summary:after{content:"▾";font-size:11px;opacity:.8}'
            '.yh-lang[open] summary,.yh-lang summary:hover{background:rgba(255,255,255,.1);color:#fff}'
            '.yh-lang .m{position:absolute;right:0;top:calc(100% + 6px);background:#fff;border:1px solid var(--line);border-radius:12px;'
            'box-shadow:0 10px 30px rgba(16,24,40,.18);padding:6px;min-width:200px;z-index:40}'
            '.yh-lang .m a{display:flex;justify-content:space-between;gap:10px;color:var(--ink);text-decoration:none;padding:9px 12px;border-radius:8px;font-size:14px}'
            '.yh-lang .m a:hover{background:#f1f5f9}.yh-lang .m a[aria-current]{font-weight:800;color:var(--c)}'
            '.yh-lang .m small{color:var(--muted);font-size:11px;font-weight:400}'
            '@media(max-width:720px){.yh-lang{order:1;margin-left:auto}.yh-top nav{order:2}}')
LANG_JS = ("<script>(function(){var d=document.querySelector('.yh-lang');if(!d)return;"
           "document.addEventListener('click',function(e){if(d.open&&!d.contains(e.target))d.open=false;});"
           "document.addEventListener('keydown',function(e){if(e.key==='Escape')d.open=false;});"
           "[].forEach.call(d.querySelectorAll('a[data-tl]'),function(a){var t=a.getAttribute('data-tl');"
           "a.href='" + GT_HOST + "'+location.pathname+'?_x_tr_sl=ko&_x_tr_tl='+t+'&_x_tr_hl='+t;});})();</script>")


def lpath(code, ko_path):
    """번역 페이지 주소. code=None → 한국어 원본"""
    return ko_path if not code else f'/{code}{ko_path}'


def lang_menu(ko_path, cur=None):
    """언어 선택 메뉴. ko_path: 이 페이지의 한국어 주소. cur: 현재 언어 코드(None=한국어)"""
    real = ko_path in L10N_PATHS
    cur_label = {None: 'KO', 'en': 'EN', 'ja': 'JA', 'zh-cn': '简体', 'zh-tw': '繁體', 'es': 'ES', 'pt': 'PT', 'id': 'ID', 'hi': 'HI'}[cur]
    items = [f'<a href="{lpath(None, ko_path)}" hreflang="ko" lang="ko"' + (' aria-current="true"' if not cur else '') + '>한국어</a>']
    for code, name, hl, _, gt in LANGS:
        if real:
            items.append(f'<a href="{lpath(code, ko_path)}" hreflang="{hl}" lang="{hl}"' + (' aria-current="true"' if cur == code else '') + f'>{name}</a>')
        else:
            items.append(f'<a href="{GT_HOST}{ko_path}?_x_tr_sl=ko&amp;_x_tr_tl={gt}&amp;_x_tr_hl={gt}" data-tl="{gt}" rel="nofollow noopener" lang="{hl}">{name}<small>Google 번역</small></a>')
    return (f'<details class="yh-lang"><summary aria-label="Language / 언어">{GLOBE}<span>{cur_label}</span></summary>'
            f'<div class="m" role="menu">{"".join(items)}</div></details>')


def hreflang_links(ko_path):
    if ko_path not in HREFLANG_PATHS: return ''
    o = [f'<link rel="alternate" hreflang="ko" href="{ORIGIN}{ko_path}">']
    o += [f'<link rel="alternate" hreflang="{hl}" href="{ORIGIN}{lpath(code, ko_path)}">' for code, _, hl, _, _ in LANGS]
    o.append(f'<link rel="alternate" hreflang="x-default" href="{ORIGIN}{ko_path}">')
    return ''.join(o)
