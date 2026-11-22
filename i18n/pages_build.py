# 다국어 실제 번역 페이지 생성 (2026-10-17). build.py 가 dist 생성 직전에 exec 함.
# /en/ /ja/ /zh-cn/ /zh-tw/ /es/ × (홈 + 도구 8개). 도구 화면 문구는 assets/<pdf|img>-tools.<언어>.js (i18n/apply.mjs 로 생성)
# 도구 화면 문구: Worker가 원본 JS에 교체 목록(i18n/edits.<언어>.json)을 적용해 /assets/<pdf|img>-tools.<언어>.js 로 제공 (용량 절약)
def _u16(t): return len(t.encode('utf-16-le')) // 2
# 원본 JS가 바뀌어도 번역이 맞는 자리에 들어가도록: edits_src.json(교체 대상 문자열 원문, 순서 동일)을 현재 파일에서 순서대로 찾아 위치를 다시 계산.
# 찾지 못한 문구(원문이 바뀐 곳)는 건너뜀 → 그 자리만 한국어로 남고 나머지 번역·문법은 유지.
_ESRC = json.loads((ROOT / 'i18n' / 'edits_src.json').read_text(encoding='utf-8'))
def _remap(raw, f, lst):
    # 각 문구를 '예상 위치'(원래 위치 + 지금까지의 밀림) 가장 가까운 곳에서 찾음. 4000자 넘게 떨어져 있으면 바뀐 문구로 보고 건너뜀
    src = _ESRC.get(f)
    assert src and len(src) == len(lst), 'edits_src.json 과 edits 개수가 다름: ' + f
    out, pos, u, drift = [], 0, 0, 0
    for (a, b, lit), s in zip(lst, src):
        exp, best, k = a + drift, -1, raw.find(s, pos)
        while k >= 0:
            if best < 0 or abs(k - exp) < abs(best - exp): best = k
            if k > exp: break
            k = raw.find(s, k + 1)
        if best < 0 or abs(best - exp) > 4000: continue
        u += _u16(raw[pos:best]); a2 = u; u += _u16(s); pos = best + len(s); drift = best - a
        out.append([a2, u, lit])
    return out
I18N_JS = {}
for _code, *_r in LANGS:
    _ed = json.loads((ROOT / 'i18n' / f'edits.{_code}.json').read_text(encoding='utf-8'))
    for _f, _list in _ed.items():
        _raw = (ROOT / 'assets' / _f).read_text(encoding='utf-8')
        _list = _remap(_raw, _f, _list)
        _subs = [(_u16(_raw[:m.start()]), _u16(_raw[:m.end()]), len('/assets/' + m.group(1) + '?v=' + ASSET_VER[m.group(1)]) - (m.end() - m.start())) for m in _pat.finditer(_raw)]
        _adj = []
        for a, b, lit in _list:
            assert not any(x < b and a < y for x, y, _ in _subs), 'edit overlaps asset ref'
            sh = sum(dl for x, y, dl in _subs if y <= a)
            _adj.append([a + sh, b + sh, lit])
        _name = _f.replace('.js', f'.{_code}.js')
        ASSET_VER[_name] = hashlib.sha256((ASSET_VER[_f] + json.dumps(_list, ensure_ascii=False)).encode()).hexdigest()[:8]
        I18N_JS['/assets/' + _name] = ['/assets/' + _f, _adj]
L10N = {code: json.loads((ROOT / 'i18n' / f'pages.{code}.json').read_text(encoding='utf-8')) for code, *_ in LANGS}
PDF_SET = L10N_SLUGS[:11]
CONV_SET = L10N_SLUGS[11:16]
IMG_SET = L10N_SLUGS[16:]
SET_OF = {s: g for g in (PDF_SET, CONV_SET, IMG_SET) for s in g}


L10N_EXTRA_CSS = '.l-badge{display:inline-block;background:#eef8f1;border:1px solid #cfe9d8;color:#166534;border-radius:999px;padding:4px 12px;font-size:13px;font-weight:700;margin:6px 0 4px}\n.l-why{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:12px}.l-why div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px}.l-why b{display:block;margin-bottom:4px}.l-why p{margin:0;font-size:14px;color:var(--muted)}\n.l-hero{max-width:860px;margin:10px auto 6px;text-align:center}.l-hero h1{font-size:34px;line-height:1.25}.l-hero p{color:var(--muted);font-size:17px;margin:6px 0}\n.l-ko{background:#fff;border:1px dashed var(--line);border-radius:12px;padding:14px 16px;margin-top:26px;font-size:14px;color:var(--muted)}.l-ko a{color:var(--c);font-weight:700}\n@media(max-width:600px){.l-hero h1{font-size:26px}}'
_l10n_css = CSS + LANG_CSS + L10N_EXTRA_CSS + TOOL_ICON_CSS
ASSETS['/assets/l10n.css'] = ['text/css; charset=utf-8', _l10n_css]
L10N_CSS_URL = '/assets/l10n.css?v=' + hashlib.sha256(_l10n_css.encode()).hexdigest()[:8]


def lcard(code, slug):
    T = L10N[code]['tools'][slug]
    return (f'<a class="yh-card" href="/{code}/{slug}/">{tool_icon(BYSLUG0[slug])}'
            f'<div><b>{html.escape(T["short"])}</b><span>{html.escape(T["card"])}</span></div></a>')


def lpage(code, title, desc, body, ko_path, kind='tool', extra_ld=None, tail=''):
    U = L10N[code]['ui']
    _, name, hl, ogl, gt = next(x for x in LANGS if x[0] == code)
    t, d = html.escape(title), html.escape(desc)
    url = ORIGIN + lpath(code, ko_path)
    if kind == 'home':
        lds_obj = [
            {"@context": "https://schema.org", "@type": "WebSite", "name": U['brand'], "url": url, "inLanguage": hl, "description": desc},
            {"@context": "https://schema.org", "@type": "Organization", "name": U['brand'], "url": ORIGIN + '/', "logo": OG},
        ]
    else:
        lds_obj = [{"@context": "https://schema.org", "@type": "WebApplication", "name": title, "description": desc, "url": url, "inLanguage": hl,
                    "isAccessibleForFree": True, "browserRequirements": "Requires JavaScript", "applicationCategory": "UtilitiesApplication", "operatingSystem": "Web",
                    "publisher": {"@type": "Organization", "name": U['brand']}, "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}}]
    lds_obj += [x for x in (extra_ld or []) if x]
    lds = ''.join(f'<script type="application/ld+json">{ld_dump(x)}</script>' for x in lds_obj)
    alt = ''.join(f'<meta property="og:locale:alternate" content="{x[3]}">' for x in LANGS if x[0] != code) + '<meta property="og:locale:alternate" content="ko_KR">'
    return f"""<!doctype html>
<html lang="{hl}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t}</title>
<meta name="description" content="{d}">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#111827">
<meta property="og:type" content="website"><meta property="og:site_name" content="{html.escape(U['brand'])}"><meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:locale" content="{ogl}">{alt}
{hreflang_links(ko_path)}
<link rel="canonical" href="{ORIGIN}{lpath(code, ko_path)}"><meta property="og:url" content="{ORIGIN}{lpath(code, ko_path)}">
<meta property="og:image" content="{OG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
{lds}
<link rel="stylesheet" href="{L10N_CSS_URL}">
</head><body>
<header class="yh-top"><div class="in"><a class="yh-logo" href="/{code}/">{LOGO_SVG}{html.escape(U['brand'])}</a><nav aria-label="Menu"><a href="/{code}/#pdf">{html.escape(U['navPdf'])}</a><a href="/{code}/#conv">{html.escape(U['navConvert'])}</a><a href="/{code}/#img">{html.escape(U['navImage'])}</a><a href="/{code}/#all">{html.escape(U['navTools'])}</a></nav>{lang_menu(ko_path, code)}</div></header>
<main{' class="wide"' if kind == 'home' else ''}>
{body}
</main>
<footer><div class="in">{html.escape(U['footer'])} · {html.escape(U['brand'])} (dogubox.kr)
<nav><a href="/">한국어</a><a href="/privacy/"><b>{html.escape(U['privacy'])}</b></a><a href="/terms/">{html.escape(U['terms'])}</a></nav></div></footer>
{tail}{LANG_JS}</body></html>
"""


for code, name, hl, ogl, gt in LANGS:
    P = L10N[code]; U = P['ui']; Hm = P['home']
    ko_more = (f'<p class="l-ko">{html.escape(U["moreKo"])} <a href="{GT_HOST}/?_x_tr_sl=ko&amp;_x_tr_tl={gt}&amp;_x_tr_hl={gt}" rel="nofollow noopener">{html.escape(U["moreKoLink"])} →</a></p>')
    # 홈
    body = (f'<section class="l-hero"><h1>{html.escape(Hm["h1"])}</h1><p>{html.escape(Hm["sub"])}</p><span class="l-badge">{html.escape(U["badge"])}</span></section>'
            f'<div id="all"><h2 class="yh-cat" id="pdf">{html.escape(U["pdfTools"])} <small>{len(PDF_SET)}</small></h2><div class="yh-cards">{"".join(lcard(code, s) for s in PDF_SET)}</div>'
            f'<h2 class="yh-cat" id="conv">{html.escape(U["convertTools"])} <small>{len(CONV_SET)}</small></h2><div class="yh-cards">{"".join(lcard(code, s) for s in CONV_SET)}</div>'
            f'<h2 class="yh-cat" id="img">{html.escape(U["imageTools"])} <small>{len(IMG_SET)}</small></h2><div class="yh-cards">{"".join(lcard(code, s) for s in IMG_SET)}</div></div>'
            f'<div class="l-why">{"".join(f"<div><b>{html.escape(a)}</b><p>{html.escape(b)}</p></div>" for a, b in Hm["why"])}</div>{ko_more}')
    il = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": f'{ORIGIN}/{code}/{s}/', "name": P['tools'][s]['h1']} for i, s in enumerate(PDF_SET + CONV_SET + IMG_SET)]}
    pages[f'/{code}/'] = lpage(code, Hm['title'], Hm['desc'], body, '/', kind='home', extra_ld=[il])
    # 도구
    for slug in L10N_SLUGS:
        T = P['tools'][slug]
        frag = (ROOT / 'tools' / f'{slug}.html').read_text(encoding='utf-8')
        frag = re.sub(r'\{\{asset:(pdf-tools|img-tools)\.js\}\}', lambda m: '{{asset:' + m.group(1) + '.' + code + '.js}}', frag)
        frag = re.sub(r'\{\{asset:([\w.-]+)\}\}', lambda m: '/assets/' + m.group(1) + '?v=' + ASSET_VER[m.group(1)], frag)
        frag = frag.replace('이 도구는 자바스크립트가 필요합니다.', 'JavaScript is required.')
        bc = (f'<nav class="yh-bc" aria-label="Breadcrumb"><a href="/{code}/">{html.escape(U["home"])}</a><span>›</span>{html.escape(T["short"])}</nav>')
        bc_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": U['home'], "item": f'{ORIGIN}/{code}/'},
            {"@type": "ListItem", "position": 2, "name": T['short'], "item": f'{ORIGIN}/{code}/{slug}/'}]}
        fq = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in T['faq']]}
        steps = ''.join(f'<li>{html.escape(x)}</li>' for x in T['steps'])
        faqs = ''.join(f'<p><b>{html.escape(q)}</b><br>{html.escape(a)}</p>' for q, a in T['faq'])
        _g = SET_OF[slug]; _i = _g.index(slug)
        others = ([x for x in _g[_i + 1:] + _g[:_i]] + [x for x in L10N_SLUGS if x not in _g])[:8]
        body = (f'<div class="yh-head">{bc}<h1>{html.escape(T["h1"])}</h1><p class="lead">{html.escape(T["lead"])}</p><span class="l-badge">{html.escape(U["badge"])}</span></div>'
                f'{frag}<div class="yh-after"><h2>{html.escape(U["howTo"])}</h2><ol>{steps}</ol><h2>{html.escape(U["faq"])}</h2>{faqs}{ko_more}</div>'
                f'<div class="yh-more"><h2>{html.escape(U["related"])}</h2><div class="yh-cards">{"".join(lcard(code, s) for s in others)}</div></div>')
        pages[f'/{code}/{slug}/'] = lpage(code, T['title'] + ' | ' + U['brand'], T['desc'], body, f'/{slug}/', extra_ld=[bc_ld, fq])
