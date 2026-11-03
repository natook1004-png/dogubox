#!/usr/bin/env python3
"""무료도구함 빌드: tools.json + tools/<slug>.html (+ <slug>.after.html) → dist/ 와 worker.js

새 도구 추가 방법
  1) tools/<slug>.html 에 도구 본체(스타일+HTML+스크립트) 작성
  2) (선택) tools/<slug>.after.html 에 사용법·FAQ 작성
  3) tools.json 의 tools 배열에 항목 추가 (slug, title, short, icon, category, desc, lead, card, added)
  4) python3 build.py  → dist/ 미리보기, worker.js 배포본 생성
"""
import json, html, os, re, pathlib

ROOT = pathlib.Path(__file__).parent
cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
site, tools = cfg['site'], cfg['tools']
C = site['color']

# 2026-11-03 파비콘: 네온 그라데이션 '도' (블랙한산스 OFL 윤곽선, 작은 크기용)
FAV = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a45"/><stop offset=".55" stop-color="#ff3b5c"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="#111827"/><rect x="8" y="8" width="84" height="84" rx="14" fill="none" stroke="url(#f)" stroke-width="6"/><path d="M39.136842105263156 44.282548476454295V34.9202216066482H74.29916897506925V24.199999999999996H25.700831024930743V55.00277008310249H74.29916897506925V44.282548476454295ZM57.43268698060942 65.0797783933518V57.146814404432135H43.996675900277005V65.0797783933518H24.27146814404432V75.8H75.72853185595568V65.0797783933518Z" fill="url(#f)"/></svg>'
# 2026-11-03 로고: 네온 그라데이션 도장형(도구/박스 2×2, 블랙한산스 OFL 윤곽선). 헤더·번역 페이지 공통
LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="30" height="30" aria-hidden="true" focusable="false"><defs><linearGradient id="dgbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a45"/><stop offset=".55" stop-color="#ff3b5c"/><stop offset="1" stop-color="#ffffff"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="#111827"/><rect x="9" y="9" width="82" height="82" rx="12" fill="none" stroke="url(#dgbg)" stroke-width="3.5"/><path d="M28.439870967741932 30.836774193548383V26.475741935483867H44.81870967741935V21.482193548387094H22.181290322580644V35.83032258064516H44.81870967741935V30.836774193548383ZM36.96219354838709 40.524258064516125V36.829032258064515H30.703612903225803V40.524258064516125H21.51548387096774V45.5178064516129H45.48451612903226V40.524258064516125Z" fill="url(#dgbg)"/><path d="M71.57677419354839 26.00967741935484V32.26825806451613H77.46916129032257L77.80206451612904 21.016129032258064H55.19793548387097V26.00967741935484ZM69.61264516129032 39.75858064516129V45.983870967741936H63.354064516129036V39.75858064516129H54.53212903225807V34.765032258064515H78.46787096774193V39.75858064516129Z" fill="url(#dgbg)"/><path d="M43.903225806451616 53.84967741935485H37.67793548387097V69.99548387096775H43.903225806451616V64.50258064516129H46.4V59.50903225806452H43.903225806451616ZM20.599999999999998 54.182580645161295V69.6625806451613H35.4141935483871V54.182580645161295H29.18890322580645V57.07883870967743H26.85858064516129V54.182580645161295ZM26.85858064516129 64.66903225806452V62.0723870967742H29.18890322580645V64.66903225806452ZM43.903225806451616 79.15032258064517V71.32709677419355H21.265806451612903V76.32064516129033H37.67793548387097V79.15032258064517Z" fill="url(#dgbg)"/><path d="M66.5 63.90335483870968Q64.66903225806452 66.36683870967742 61.92258064516129 67.86490322580646Q59.17612903225806 69.36296774193549 55.847096774193545 69.62929032258066L54.51548387096774 64.96864516129033Q57.04554838709677 64.80219354838711 59.00967741935484 63.40400000000001Q60.9738064516129 62.00580645161291 62.12232258064516 59.658838709677426Q63.27083870967742 57.31187096774194 63.370709677419356 54.349032258064526H69.62929032258064Q69.72916129032258 57.31187096774194 70.87767741935484 59.658838709677426Q72.0261935483871 62.00580645161291 73.99032258064517 63.40400000000001Q75.95445161290323 64.80219354838711 78.48451612903226 64.96864516129033L77.15290322580645 69.62929032258066Q73.82387096774193 69.36296774193549 71.0774193548387 67.86490322580646Q68.33096774193548 66.36683870967742 66.5 63.90335483870968ZM54.51548387096774 78.65096774193549V73.65741935483871H78.48451612903226V78.65096774193549Z" fill="url(#dgbg)"/></svg>'

CSS = """
:root{--c:%s;--ink:#1f2328;--muted:#5d6570;--line:#e3e6ea}
*{box-sizing:border-box}
body{margin:0;background:#fafafa;color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;line-height:1.6}
a{color:inherit}
.yh-top{background:#fff;border-bottom:1px solid var(--line)}
.yh-top .in{max-width:960px;margin:0 auto;padding:12px 16px;display:flex;align-items:center;gap:12px}
.yh-logo{display:flex;align-items:center;gap:8px;text-decoration:none;font-weight:800;font-size:18px}
.yh-logo i{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--c);color:#fff;font-style:normal;font-size:15px}
.yh-top nav{margin-left:auto;font-size:14px}
.yh-top nav a{text-decoration:none;color:var(--muted);margin-left:14px;white-space:nowrap}.yh-top nav a:hover{color:var(--c)}
@media(max-width:420px){.yh-top nav a{margin-left:9px;font-size:13px}.yh-logo{font-size:16px}}
main{max-width:960px;margin:0 auto;padding:22px 16px 40px}
.yh-head{max-width:760px;margin:0 auto}
h1{font-size:26px;margin:0 0 6px;line-height:1.35}
.lead{color:var(--muted);margin:0 0 6px}
.yh-after{max-width:760px;margin:0 auto}
.yh-after h2{font-size:19px;margin:28px 0 8px}
.yh-after li{margin:4px 0}
.yh-after .warn{background:#fff7e6;border:1px solid #f3d9a4;border-radius:10px;padding:12px 14px;font-size:14px}
.yh-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px;margin-top:12px}
.yh-card{display:flex;gap:12px;align-items:flex-start;background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px;text-decoration:none;transition:border-color .15s,transform .15s}
.yh-card:hover{border-color:var(--c);transform:translateY(-1px)}
.yh-card i{flex:0 0 40px;height:40px;border-radius:10px;display:grid;place-items:center;background:#fff4f3;color:var(--c);font-style:normal;font-weight:800;font-size:18px}
.yh-card b{display:block;font-size:15px}
.yh-card span{display:block;font-size:13px;color:var(--muted);line-height:1.5;margin-top:2px}
.yh-more{max-width:760px;margin:36px auto 0}
.yh-more h2{font-size:17px;margin:0}
.yh-cat{font-size:18px;margin:28px 0 0}.yh-cat small{font-size:13px;color:var(--muted);font-weight:400;margin-left:4px}
.yh-after code{background:#f1f2f4;border-radius:4px;padding:1px 5px;font-size:.92em}
.yh-after a{color:var(--c)}
.yh-bc{font-size:13px;color:var(--muted);margin:0 0 8px}.yh-bc a{color:var(--muted);text-decoration:none}.yh-bc a:hover{text-decoration:underline}.yh-bc span{margin:0 6px}
.g-art{max-width:760px;margin:0 auto}.g-art h1{font-size:28px}.g-art h2{font-size:21px;margin:34px 0 10px;scroll-margin-top:12px}.g-art h3{font-size:17px;margin:22px 0 6px}.g-art p,.g-art li{font-size:16px}.g-art li{margin:6px 0}
.g-meta{font-size:13px;color:var(--muted);margin:4px 0 16px}.g-meta span+span:before{content:" · "}
.g-sum{background:#fff;border:1px solid var(--line);border-left:5px solid var(--c);border-radius:12px;padding:16px 18px;margin:8px 0 18px}.g-sum-t{font-weight:800;margin:0 0 4px}.g-sum ol{margin:6px 0 10px;padding-left:22px}
.g-facts{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 12px;padding:0}.g-facts span{font-size:13px;background:#f4f5f7;border-radius:999px;padding:3px 10px;color:var(--muted)}
.g-cta{display:inline-block;background:var(--c);color:#fff!important;text-decoration:none!important;font-weight:800;padding:11px 18px;border-radius:10px}.g-cta:hover{filter:brightness(.95)}
.g-toc{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 18px;margin:0 0 8px}.g-toc p{margin:0 0 4px;font-weight:700;font-size:14px}.g-toc ol{margin:0;padding-left:20px}.g-toc li{font-size:14px;margin:2px 0}.g-toc a{text-decoration:none}
.g-art figure{margin:16px 0}.g-art figure img{display:block;width:100%%;height:auto;border-radius:10px;border:1px solid var(--line);background:#fff}.g-art figcaption{font-size:13px;color:var(--muted);margin-top:6px}
.g-ba{display:grid;grid-template-columns:1.4fr 1fr;gap:12px;align-items:start}.g-ba figure{margin:0}
.g-checker img{background-color:#fff;background-image:linear-gradient(45deg,#e9ebee 25%%,transparent 25%%),linear-gradient(-45deg,#e9ebee 25%%,transparent 25%%),linear-gradient(45deg,transparent 75%%,#e9ebee 75%%),linear-gradient(-45deg,transparent 75%%,#e9ebee 75%%);background-size:20px 20px;background-position:0 0,0 10px,10px -10px,-10px 0}
.g-tblw{overflow-x:auto;margin:12px 0}.g-tbl{width:100%%;border-collapse:collapse;font-size:15px;background:#fff;min-width:520px}.g-tbl th,.g-tbl td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}.g-tbl th{background:#f6f7f8;white-space:nowrap}
.g-art a{color:var(--c)}.g-art .warn{background:#fff7e6;border:1px solid #f3d9a4;border-radius:10px;padding:12px 14px;font-size:15px}
.g-art .tip{background:#eef8f1;border:1px solid #cfe9d8;border-radius:10px;padding:12px 14px;font-size:15px}
.g-art kbd{font-family:inherit;font-size:.85em;border:1px solid #cfd3d8;border-bottom-width:2px;border-radius:5px;padding:0 5px;background:#fff}
.g-end{margin:34px 0 0;text-align:center;background:#fff;border:1px solid var(--line);border-radius:12px;padding:18px}
.g-rel{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 16px;margin:18px 0 0;font-size:15px}.g-rel b{margin-right:6px}
@media(max-width:600px){.g-ba{grid-template-columns:1fr}.g-art h1{font-size:24px}}
.yh-search{margin:16px 0 4px;position:relative}.yh-search input{width:100%%;font:inherit;font-size:17px;padding:14px 16px;border:2px solid var(--line);border-radius:14px;background:#fff;outline:none}.yh-search input:focus{border-color:var(--c)}
.yh-hint{font-size:13px;color:var(--muted);margin:6px 2px 0}.yh-hint a{color:var(--muted);margin-right:8px}
.yh-sec-btn{font:inherit;font-size:12px;font-weight:400;color:var(--muted);background:none;border:1px solid var(--line);border-radius:999px;padding:2px 10px;margin-left:8px;cursor:pointer;vertical-align:middle}
.yh-none{background:#fff;border:1px dashed var(--line);border-radius:12px;padding:14px;color:var(--muted);font-size:14px;margin-top:12px}
.yh-cat a{text-decoration:none}.yh-cat a:hover{color:var(--c)}.yh-tips{margin:14px 0 0;padding-left:20px}.yh-tips li{margin:3px 0}.yh-tips a{color:var(--c)}
footer{border-top:1px solid var(--line);background:#fff;font-size:13px;color:var(--muted)}
footer .in{max-width:960px;margin:0 auto;padding:18px 16px}
footer nav{margin-top:6px}footer nav a{color:var(--muted);margin-right:12px;white-space:nowrap}
.yh-lic{width:100%%;border-collapse:collapse;font-size:14px;background:#fff}.yh-lic th,.yh-lic td{border:1px solid var(--line);padding:7px 9px;text-align:left;vertical-align:top}.yh-lic th{background:#f6f7f8}
@media(max-width:600px){.yh-lic,.yh-lic tbody,.yh-lic tr,.yh-lic td{display:block;width:100%%}.yh-lic thead{display:none}.yh-lic tr{border:1px solid var(--line);border-radius:8px;margin-bottom:8px}.yh-lic td{border:0;padding:4px 10px}}
/* ---- 2026-10-12 시인성 개편 (A50+B50): 네이비 헤더·밝은 배경·큰 제목 ---- */
:root{--navy:#111827;--bg:#f6f8fc;--ink:#172033;--muted:#475569;--line:#dde3ec}
body{background:var(--bg);font-family:Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif}
.yh-top{background:var(--navy);border-bottom:0;position:sticky;top:0;z-index:20}
.yh-top .in{max-width:1200px;padding:10px 16px}
.yh-logo{color:#fff}
.yh-top nav{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}.yh-top nav::-webkit-scrollbar{display:none}
.yh-top nav a{color:#cbd5e1;margin:0;padding:7px 10px;border-radius:8px;font-size:14px;font-weight:600}
.yh-top nav a:hover,.yh-top nav a:focus-visible{color:#fff;background:rgba(255,255,255,.1)}
.yh-top nav a.k{color:#fff;background:var(--c)}.yh-top nav a.k:hover{filter:brightness(1.08);background:var(--c)}
@media(max-width:720px){.yh-top .in{flex-wrap:wrap;gap:6px}.yh-top nav{margin-left:0;width:100%%}.yh-top nav a{font-size:13px;padding:6px 9px}}
.yh-logo{flex:0 0 auto;white-space:nowrap}
@media(max-width:1100px){.yh-top .in{flex-wrap:wrap;gap:6px}.yh-top nav{margin-left:0;width:100%%;order:2}.yh-top .yh-lang{order:1;margin-left:auto}}
main.wide{max-width:1200px}
h1{font-size:30px;letter-spacing:-.02em}
.yh-card{border-color:var(--line);box-shadow:0 1px 2px rgba(16,24,40,.04)}
.yh-card:hover{box-shadow:0 6px 18px rgba(16,24,40,.08)}
.yh-cat{font-size:21px;letter-spacing:-.01em}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid #2563eb;outline-offset:2px}
footer .in{max-width:1200px}
@media(prefers-reduced-motion:reduce){*{transition:none!important;scroll-behavior:auto!important}}
""" % C


# 2026-11-03 4대 메뉴 개편(분석7): 문서 도구 · 업무 서식 · 키워드 분석 · 가이드
FORM_CORE = ['quotation', 'transaction-statement', 'purchase-order', 'business-nameplate', 'resignation-letter', 'leave-request', 'incident-report', 'employment-certificate', 'career-certificate', 'loan-agreement', 'power-of-attorney', 'written-apology', 'certified-letter']
NAV4 = [('t', '/tools/', '문서 도구'), ('f', '/forms/', '업무 서식'), ('k', '/realtime/', '키워드 분석'), ('g', '/blog/', '가이드')]
def main_nav(path):
    seg = (path or '/').strip('/').split('/')[0]
    t = BYSLUG0.get(seg) if 'BYSLUG0' in globals() else None
    on = ('f' if seg == 'forms' or (t and t['category'] == '문서') else 'k' if seg in ('keyword', 'realtime') else
          'g' if seg in ('guide', 'blog', 'qna') else 't' if seg == 'tools' or seg.endswith('-tools') or t else '')
    return (''.join(f'<a class="m{" on" if k == on else ""}" href="{h}"' + (' aria-current="page"' if h == path else '') + f'>{n}</a>' for k, h, n in NAV4)
            + '<a class="s" href="/qna/">Q&amp;A</a><a class="s" href="/keyword/saved/">☆ 관심</a>')
NAV_CSS = ('.yh-top nav a.m{color:#e2e8f0;font-size:15px;font-weight:700;padding:7px 12px}.yh-top nav a.m.on{color:#fff;background:var(--c)}'
           '.yh-top nav a.s{color:#94a3b8;font-weight:500;font-size:13px}.yh-top nav a.m+a.s{margin-left:8px}'
           '@media(max-width:720px){.yh-top nav a.m{font-size:14px;padding:6px 10px}}'
           '.c4{margin:18px 0 8px}.c4-h{font-size:21px;margin:0 0 12px;letter-spacing:-.01em}.c4-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}'
           '.c4-c{background:#fff;border:1px solid var(--line);border-radius:14px;padding:18px;display:flex;flex-direction:column;gap:10px;box-shadow:0 1px 2px rgba(16,24,40,.04)}'
           '.c4-c.hl{border:2px solid var(--c);padding:17px}.c4-m{display:block;text-decoration:none;color:inherit}'
           '.c4-m i{display:inline-grid;place-items:center;width:40px;height:40px;border-radius:10px;background:#fdecea;color:var(--c);font-style:normal;font-weight:800;font-size:17px}'
           '.c4-c.hl .c4-m i{background:var(--c);color:#fff}.c4-new{float:right;background:var(--c);color:#fff;font-size:12px;font-weight:700;border-radius:999px;padding:3px 9px}'
           '.c4-m b{display:block;font-size:18px;margin:10px 0 4px}.c4-m span{display:block;font-size:14px;color:var(--muted);line-height:1.45}'
           '.c4-x{margin:0;display:flex;flex-wrap:wrap;gap:6px}.c4-x a{font-size:13px;border:1px solid var(--line);border-radius:999px;padding:4px 10px;color:var(--ink);text-decoration:none;background:#f8fafc}'
           '.c4-x a:hover{border-color:var(--c);color:var(--c)}.c4-go{margin-top:auto;font-size:14px;font-weight:700;color:var(--c);text-decoration:none}'
           '@media(max-width:1000px){.c4-g{grid-template-columns:1fr 1fr}}'
           '@media(max-width:600px){.c4-g{gap:10px}.c4-c{padding:14px;gap:6px}.c4-c.hl{padding:13px}.c4-x{display:none}.c4-m b{font-size:16px;margin:8px 0 2px}.c4-m span{font-size:13px}.c4-m i{width:34px;height:34px;font-size:15px}.c4-h{font-size:19px}.c4-go{font-size:13px}}'
           '.fm-jump{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0 0}.fm-jump a{font-size:14px;border:1px solid var(--line);border-radius:999px;padding:6px 12px;background:#fff;color:var(--ink);text-decoration:none}.fm-jump a:hover{border-color:var(--c);color:var(--c)}'
           '.fm-off{list-style:none;margin:12px 0 0;padding:0;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden}'
           '.fm-off li{display:flex;align-items:center;gap:16px;padding:14px 18px;border-top:1px solid var(--line)}.fm-off li:first-child{border-top:0}'
           '.fm-off .o{flex:0 0 110px;font-size:13px;color:var(--muted);font-weight:600}.fm-off .d{flex:1;min-width:0}.fm-off .d b{display:block;font-size:16px}.fm-off .d span{display:block;font-size:14px;color:var(--muted);margin-top:2px}'
           '.fm-off a{flex:0 0 auto;color:var(--c);font-weight:700;font-size:14px;text-decoration:none;white-space:nowrap}'
           '@media(max-width:600px){.fm-off li{flex-wrap:wrap;gap:4px 10px;padding:12px 14px}.fm-off .o{flex-basis:100%}.fm-off .d{flex-basis:calc(100% - 90px)}}'
           '.fm-next{display:flex;flex-wrap:wrap;gap:10px;list-style:none;margin:12px 0 0;padding:0}.fm-next li{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px}.fm-next b{display:block;font-size:15px}.fm-next span{font-size:12px;color:var(--muted)}')
FOOT_DEFAULT = '무료 도구(PDF·이미지·도장 등)는 브라우저 안에서 처리되어 파일과 입력한 글이 서버로 전송·저장되지 않습니다. 키워드 분석은 입력한 키워드만 네이버 API 조회에 사용합니다.'

LEGAL = [('about', '도구박스 소개', '도구박스 운영자(바르고오르다)와 운영 원칙: 파일을 서버에 올리지 않는 무료 도구 33개, 키워드 분석 데이터 출처, 블로그 작성 방식, 문의 방법을 안내합니다.'),
         ('privacy', '개인정보처리방침', '도구박스 도구는 파일과 입력한 글을 서버로 보내지 않습니다(키워드 분석 제외). 어떤 정보를 처리하고 처리하지 않는지 안내합니다.'),
         ('terms', '이용약관', '도구박스 무료 도구의 이용 조건, 결과물 확인, 책임 범위, 금지하는 이용을 안내합니다.'),
         ('licenses', '오픈소스 고지', '도구박스가 사용하는 공개 소프트웨어와 글꼴의 라이선스 목록입니다.')]


SEO = json.loads((ROOT / 'seo.json').read_text(encoding='utf-8'))
ORIGIN = 'https://' + site['primaryHost']
OG = ORIGIN + '/og.png'
HUB_OF = {h['cat']: h for h in SEO['hubs']}
GUIDES_RAW = json.loads((ROOT / 'guides.json').read_text(encoding='utf-8')) if (ROOT / 'guides.json').exists() else []
GUIDES = GUIDES_RAW
GUIDE_NAV = '<a href="/guide/">가이드</a>' if GUIDES else ''
exec((ROOT / 'i18n' / 'lang_head.py').read_text(encoding='utf-8'))


def page(title, desc, body, path, kind='tool', extra_ld=None, tail='', foot=None, wide=False):
    t = html.escape(title)
    d = html.escape(desc)
    if kind == 'home':
        ld = json.dumps({"@context": "https://schema.org", "@type": "WebSite", "name": site['name'], "alternateName": ["도구박스.kr", "dogubox"], "url": ORIGIN + '/', "inLanguage": "ko", "description": desc}, ensure_ascii=False)
    elif kind == 'guide':
        ld = None
    elif kind == 'doc':
        ld = json.dumps({"@context": "https://schema.org", "@type": "WebPage", "name": title, "description": desc}, ensure_ascii=False)
    else:
        ld = json.dumps({"@context": "https://schema.org", "@type": "WebApplication", "name": title, "description": desc,
                         "url": ORIGIN + path, "inLanguage": "ko", "isAccessibleForFree": True, "browserRequirements": "Requires JavaScript",
                         "publisher": {"@type": "Organization", "name": site.get('operator') or site['name']},
                         "applicationCategory": "UtilitiesApplication", "operatingSystem": "Any",
                         "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}}, ensure_ascii=False)
    lds = ([ld] if ld else []) + [json.dumps(x, ensure_ascii=False) for x in (extra_ld or [])]
    ld_html = ''.join(f'<script type="application/ld+json">{x}</script>' for x in lds)
    return f"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{t}</title>
<meta name="description" content="{d}">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#111827">
<meta property="og:type" content="{'article' if kind == 'guide' else 'website'}"><meta property="og:site_name" content="{html.escape(site['name'])}"><meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:locale" content="ko_KR">
{hreflang_links(path)}
<meta property="og:image" content="{OG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
{ld_html}
<style>{CSS}{NAV_CSS}{LANG_CSS}</style>
</head><body>
<header class="yh-top"><div class="in"><a class="yh-logo" href="/">{LOGO_SVG}{html.escape(site['name'])}</a><nav aria-label="주 메뉴">{main_nav(path)}</nav>{lang_menu(path)}</div></header>
<main{' class="wide"' if wide or kind == 'home' else ''}>
{body}
</main>
<footer><div class="in">{foot or FOOT_DEFAULT} · {html.escape(site['name'])} · 운영 {html.escape(site.get('operator', ''))}
<nav><a href="/about/">소개·문의</a><a href="/blog/">블로그</a><a href="/qna/">Q&amp;A</a><a href="/privacy/"><b>개인정보처리방침</b></a><a href="/terms/">이용약관</a><a href="/licenses/">오픈소스 고지</a></nav></div></footer>
{tail}{LANG_JS}</body></html>
"""


def card(t):
    return (f'<a class="yh-card" href="/{t["slug"]}/"><i>{html.escape(t["icon"])}</i>'
            f'<div><b>{html.escape(t["short"])}</b><span>{html.escape(t.get("card") or t["desc"])}</span></div></a>')


def crumbs(items):
    """items: [(name, path or None)] -> (html, BreadcrumbList ld)"""
    parts = []
    for i, (n, p) in enumerate(items):
        parts.append(f'<a href="{p}">{html.escape(n)}</a>' if p and i < len(items) - 1 else html.escape(n))
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": ORIGIN + p} for i, (n, p) in enumerate(items) if p]}
    return '<nav class="yh-bc" aria-label="현재 위치">' + '<span>›</span>'.join(parts) + '</nav>', ld


def faq_ld(after_html):
    qs = []
    for q, a in re.findall(r'<p><b>((?:(?!</?p[ >]).)+?)</b><br>((?:(?!</?p[ >]).)+?)</p>', after_html, flags=re.S):
        qt = re.sub(r'<[^>]+>', '', q).strip(); at = re.sub(r'<[^>]+>', '', a).strip()
        if qt and at: qs.append({"@type": "Question", "name": qt, "acceptedAnswer": {"@type": "Answer", "text": at}})
    return {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": qs} if qs else None


import hashlib
ASSETS, ASSET_VER = {}, {}
MIME = {'.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8'}
_raw = {f.name: f for f in sorted((ROOT / 'assets').glob('*'))} if (ROOT / 'assets').exists() else {}
_txt = {n: f.read_text(encoding='utf-8') for n, f in _raw.items()}
_pat = re.compile(r'\{\{asset:([\w.-]+)\}\}')
for n in sorted(_txt, key=lambda n: bool(_pat.search(_txt[n]))):   # 참조 없는 파일 먼저
    txt = _pat.sub(lambda m: '/assets/' + m.group(1) + '?v=' + ASSET_VER[m.group(1)], _txt[n])
    ASSET_VER[n] = hashlib.sha256(txt.encode()).hexdigest()[:8]
    ASSETS['/assets/' + n] = [MIME.get(_raw[n].suffix, 'text/plain; charset=utf-8'), txt]

pages = {}
# 홈
cats = site.get('categories') or []
for t in tools:
    if t['category'] not in cats: cats.append(t['category'])
def cat_head(c):
    h = HUB_OF.get(c)
    return f'<a href="/{h["slug"]}/">{html.escape(c)} 도구</a>' if h else f'{html.escape(c)} 도구'
sections = ''.join(
    f'<h2 class="yh-cat">{cat_head(c)} <small>{sum(1 for t in tools if t["category"] == c)}개</small></h2>'
    f'<div class="yh-cards">{"".join(card(t) for t in tools if t["category"] == c)}</div>'
    for c in cats if any(t['category'] == c for t in tools))
def gcard_home(g):
    return (f'<a class="yh-card" href="/guide/{g["slug"]}/"><i>i</i><div><b>{html.escape(g["h1"])}</b><span>{html.escape(g.get("card") or g["desc"])}</span></div></a>')
BYSLUG0 = {t['slug']: t for t in tools}
RECENT_JS = "<script>try{var k='dgb_recent',s=%s,a=JSON.parse(localStorage.getItem(k)||'[]');a=[s].concat(a.filter(function(x){return x!==s})).slice(0,8);localStorage.setItem(k,JSON.stringify(a))}catch(e){}</script>"
IDX = [{"s": t['slug'], "t": t['title'], "sh": t['short'], "i": t['icon'], "c": t.get('card') or t['desc'], "d": t['desc'], "cat": t['category'],
        "kw": SEO['tools'].get(t['slug'], {}).get('kw', []), "rel": SEO['tools'].get(t['slug'], {}).get('rel', [])} for t in tools]
HOME_JS = r"""<script>(function(){
var T=__IDX__,by={};T.forEach(function(x){by[x.s]=x;});
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function card(x){return '<a class="yh-card" href="/'+x.s+'/"><i>'+esc(x.i)+'</i><div><b>'+esc(x.sh)+'</b><span>'+esc(x.c)+'</span></div></a>';}
function norm(s){return String(s).toLowerCase().replace(/\s+/g,'');}
function score(x,q,loose){var toks=q.toLowerCase().split(/\s+/).filter(Boolean),hay=[norm(x.sh),norm(x.t)],kws=x.kw.map(norm),desc=norm(x.c+' '+x.d),tot=0,ok=true;
 toks.forEach(function(tk){var t=norm(tk),s=0;
  if(hay.some(function(h){return h.indexOf(t)>=0;}))s=10;
  else if(kws.some(function(k){return k.indexOf(t)>=0||(k.length>=2&&t.indexOf(k)>=0);}))s=8;
  else if(desc.indexOf(t)>=0)s=4;
  if(!s)ok=false;tot+=s;});
 if(!ok&&!loose)return 0;var nq=norm(q);if(hay.some(function(h){return h.indexOf(nq)>=0;}))tot+=5;if(kws.indexOf(nq)>=0)tot+=6;return tot;}
var q=document.getElementById('yh-q'),sr=document.getElementById('yh-sr'),list=document.getElementById('yh-sr-list'),relh=document.getElementById('yh-sr-relh'),rel=document.getElementById('yh-sr-rel'),none=document.getElementById('yh-sr-none'),first=null;
function run(){var v=q.value.trim();first=null;
 try{history.replaceState(null,'',v?('?q='+encodeURIComponent(v)):location.pathname);}catch(e){}
 if(!v){sr.hidden=true;return;}
 function rank(loose){var r=T.map(function(x){return[x,score(x,v,loose)];}).filter(function(p){return p[1]>0;}).sort(function(a,b){return b[1]-a[1];});var top=r.length?r[0][1]:0;return r.filter(function(p){return p[1]>=top*0.5;}).map(function(p){return p[0];});}
 var r=rank(false);if(!r.length)r=rank(true);r=r.slice(0,8);
 sr.hidden=false;none.hidden=r.length>0;list.innerHTML=r.map(card).join('');first=r[0]||null;
 var seen={},out=[];r.forEach(function(x){seen[x.s]=1;});
 r.slice(0,3).forEach(function(x){x.rel.forEach(function(s){if(!seen[s]&&by[s]){seen[s]=1;out.push(by[s]);}});});
 if(r[0])T.forEach(function(x){if(out.length<6&&!seen[x.s]&&x.cat===r[0].cat){seen[x.s]=1;out.push(x);}});
 out=out.slice(0,6);relh.hidden=rel.hidden=!out.length;rel.innerHTML=out.map(card).join('');}
q.addEventListener('input',run);
q.addEventListener('keydown',function(e){if(e.key==='Enter'&&first){location.href='/'+first.s+'/';}});
[].forEach.call(document.querySelectorAll('[data-q]'),function(a){a.addEventListener('click',function(e){e.preventDefault();q.value=a.getAttribute('data-q');run();q.focus();});});
try{var v0=new URLSearchParams(location.search).get('q');if(v0){q.value=v0;run();}}catch(e){}
try{var rc=JSON.parse(localStorage.getItem('dgb_recent')||'[]').filter(function(s){return by[s];});
 if(rc.length){document.getElementById('yh-rc-list').innerHTML=rc.map(function(s){return card(by[s]);}).join('');document.getElementById('yh-rc').hidden=false;}
 document.getElementById('yh-rc-clear').addEventListener('click',function(){try{localStorage.removeItem('dgb_recent');}catch(e){}document.getElementById('yh-rc').hidden=true;});
}catch(e){}
})();</script>"""
HOME_JS = HOME_JS.replace('__IDX__', json.dumps(IDX, ensure_ascii=False).replace('</', '<\\/'))
POP = [BYSLUG0[x] for x in SEO.get('popular', []) if x in BYSLUG0]
H = SEO['home']
KXCSS = '/assets/kx.css?v=' + ASSET_VER['kx.css']
KXJS = '/assets/kwlib.js?v=' + ASSET_VER['kwlib.js']
def kxsub(t): return t.replace('__KXCSS__', KXCSS).replace('__KXJS__', KXJS)
def _tl(slug):
    t = BYSLUG0[slug]; return f'<li><a href="/{slug}/">{html.escape(t["short"])}</a></li>'
FLOWS = [('서류 제출 한 번에', ['dojang', 'pdf-sign', 'pdf-compress']),
         ('휴대폰 사진 정리', ['heic-to-jpg', 'image-resize', 'exif-remove']),
         ('한글·워드 문서 보내기', ['hwp-to-pdf', 'pdf-merge', 'pdf-protect'])]
RANK_CATS = [('50000003', '디지털/가전'), ('50000000', '패션의류'), ('50000001', '패션잡화'), ('50000002', '화장품/미용'), ('50000004', '가구/인테리어'), ('50000005', '출산/육아'), ('50000006', '식품'), ('50000007', '스포츠/레저'), ('50000008', '생활/건강'), ('50000009', '여가/생활편의'), ('50005542', '도서')]
EXKW = ['캠핑의자', '가습기', '텀블러', '다이어트 도시락', '전기요금']
CAT_TILES = ''.join(f'<a class="yh-card" href="{u}"><i>{i}</i><div><b>{n}</b><span>{sum(1 for t in tools if t["category"] == c)}개<em> · {d}</em></span></div></a>'
    for c, i, n, u, d in [('PDF', '合', 'PDF', '/pdf-tools/', '합치기·용량'), ('이미지', '▣', '이미지', '/image-tools/', '변환·용량·자르기'),
                          ('변환', '⇄', '변환', '/convert-tools/', '워드·엑셀·한글'), ('문서', '印', '도장·서명', '/stamp-sign-tools/', '도장·전자서명'),
                          ('글쓰기', '가', '글쓰기', '/char-count/', '글자수 세기')] if any(t['category'] == c for t in tools))
# 2026-10-26 ui-craft-check: 모바일 홈 6,434px → 도구 목록 2칸 압축·설명 숨김, 추천 칩 6개·랭킹 5위까지, 빈 비교 상자 숨김, 중복 메뉴 제거
HOME_CSS = ('<style>'
    # 2026-11-03 홈 상단 축소 (사용자: 캡처가 너무 큼): 제목 한 줄·검색 탭을 제목 옆으로·입력칸 48px·추천어 한 줄
    '.kx-hero{padding:20px 24px 16px;border-radius:16px;margin:0 0 14px}.kx-top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 20px;margin:0 0 12px}'
    '.kx-hero h1{font-size:28px;line-height:1.25;margin:0 0 4px}.kx-hero .sub{font-size:15px;margin:0}.kx-hero .kx-mode{margin:0;flex:none}'
    '.kx-hero .kx-mode button{font-size:14px;min-height:36px;padding:7px 14px}'
    '.kx-hero .kx-sf input,.kx-hero .kx-sf select,.kx-hero .kx-sf button,.kx-hero #yh-q{height:48px;font-size:16px;border-radius:12px}.kx-hero .kx-sf button{padding:0 22px}'
    '.kx-hero .kx-chips{margin:10px 0 0;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}.kx-hero .kx-chips::-webkit-scrollbar{display:none}.kx-hero .kx-chips>*{flex:none;white-space:nowrap}'
    '@media(max-width:600px){.kx-hero{padding:14px 14px 12px;border-radius:14px}.kx-top{margin:0 0 10px;gap:8px}.kx-hero h1{font-size:21px}.kx-hero .sub{font-size:13.5px}'
    '.kx-hero .kx-mode button{font-size:13px;min-height:34px;padding:6px 11px}.kx-hero .kx-sf{gap:6px}.kx-hero .kx-sf input{flex:1 1 100%;height:46px}'
    '.kx-hero .kx-sf select,.kx-hero .kx-sf button{flex:1 1 0;height:44px}.kx-hero #yh-q{height:46px}}'
    '@media(max-width:600px){#all .yh-cards{grid-template-columns:1fr 1fr;gap:8px}'
    '#all .yh-card{padding:10px;gap:8px;align-items:center}#all .yh-card span{display:none}#all .yh-card b{font-size:14px;line-height:1.3}'
    '#all .yh-card i{flex:0 0 32px;height:32px;font-size:15px;border-radius:8px}#all .yh-cat{margin-top:22px}'
    '#hk-chips a:nth-of-type(n+7){display:none}#rk-o tbody tr:nth-child(n+6){display:none}'
    '.kx-flow{gap:8px}.kx-flow .f{padding:12px 14px}.kx-flow .f b{font-size:15px;margin-bottom:6px}}</style>')
def _c4x(x):
    if isinstance(x, tuple): return f'<a href="{x[1]}">{html.escape(x[0])}</a>'
    t = BYSLUG0.get(x); return f'<a href="/{x}/">{html.escape(t["short"])}</a>' if t else ''
C4 = [('/tools/', '문', '문서 도구', 'PDF·사진·글자 작업을 설치 없이 브라우저에서 바로', ['pdf-merge', 'pdf-compress', 'image-compress', 'char-count'], '문서 도구 전체', False),
      ('/forms/', '서', '업무 서식', '견적서·사직서·재직증명서·차용증 등 서식을 바로 작성해 PDF·워드·엑셀로 저장', ['quotation', 'transaction-statement', 'resignation-letter', 'employment-certificate', 'loan-agreement', 'leave-request'], '서식 센터', True),
      ('/realtime/', '키', '키워드 분석', '검색량과 블로그·쇼핑·유튜브 랭킹 비교', [('검색량 조회', '/keyword/'), ('블로그 랭킹', '/keyword/blog-rank/'), ('쇼핑 랭킹', '/keyword/rank/'), ('유튜브 랭킹', '/realtime/youtube/')], '키워드 분석', False),
      ('/blog/', '가', '가이드', '도구 사용법·업무 팁 블로그와 Q&A 게시판', [('블로그 글', '/blog/'), ('Q&A 게시판', '/qna/')], '가이드 보기', False)]
C4_HTML = ('<section class="c4" aria-labelledby="c4-h"><h2 class="c4-h" id="c4-h">필요한 작업을 선택하세요</h2><div class="c4-g">'
    + ''.join(f'<div class="c4-c{" hl" if hl else ""}"><a class="c4-m" href="{u}">' + ('<em class="c4-new">NEW</em>' if hl else '')
              + f'<i aria-hidden="true">{i}</i><b>{n}</b><span>{html.escape(d)}</span></a><p class="c4-x">{"".join(_c4x(x) for x in ex)}</p><a class="c4-go" href="{u}">{go} →</a></div>'
              for u, i, n, d, ex, go, hl in C4) + '</div></section>')
home_body = (
    '<link rel="stylesheet" href="__KXCSS__">' + HOME_CSS +
    '<section class="kx-hero"><div class="kx-top"><div><h1>검색은 쉽게, <em>분석은 깊이 있게.</em></h1>'
    '<p class="sub">키워드 분석부터 PDF·이미지 도구, 업무 서식까지. 가입 없이 바로 씁니다.</p></div>'
    '<div class="kx-mode" role="tablist" aria-label="검색 종류"><button type="button" role="tab" id="hm-k" aria-selected="true" aria-controls="hp-k">키워드 분석</button><button type="button" role="tab" id="hm-t" aria-selected="false" aria-controls="hp-t">무료 도구 찾기</button></div></div>'
    '<div id="hp-k" role="tabpanel"><form class="kx-sf" action="/keyword/" method="get" role="search" autocomplete="off">'
    '<input name="q" maxlength="30" required placeholder="분석할 키워드 (예: 캠핑의자)" aria-label="분석할 키워드">'
    '<select name="m" aria-label="분석 목적"><option value="blog">블로그·글감</option><option value="shop">쇼핑·상품</option></select>'
    '<button type="submit">분석하기</button></form>'
    '<div class="kx-chips" id="hk-chips"><span>예시</span>' + ''.join(f'<a href="/keyword/?q={k}">{html.escape(k)}</a>' for k in EXKW) + '</div></div>'
    '<div id="hp-t" role="tabpanel" hidden><div class="yh-search"><input id="yh-q" type="search" placeholder="어떤 작업을 하시나요?  예) PDF 합치기, 도장, 용량 줄이기, 한글" autocomplete="off" aria-label="도구 검색"></div>'
    '<div class="kx-chips"><span>자주 찾는</span><a href="?q=합치기" data-q="합치기">합치기</a><a href="?q=용량" data-q="용량">용량 줄이기</a><a href="?q=한글" data-q="한글">한글(HWP)</a><a href="?q=도장" data-q="도장">도장</a><a href="?q=엑셀" data-q="엑셀">엑셀</a><a href="?q=아이폰" data-q="아이폰">아이폰 사진</a></div></div>'
    '</section>' + C4_HTML +
    '<section id="yh-sr" hidden><h2 class="yh-cat" style="margin-top:4px">검색 결과</h2><div class="yh-cards" id="yh-sr-list"></div>'
    '<p class="yh-none" id="yh-sr-none" hidden>찾는 도구가 없습니다. 다른 말로 검색해 보세요. 예) 합치기, 용량, 한글, 도장, 사진 크기</p>'
    '<h2 class="yh-cat" id="yh-sr-relh">함께 쓰면 좋은 도구</h2><div class="yh-cards" id="yh-sr-rel"></div></section>'
    '<div class="kx-grid">'
    '<section class="kx-panel" aria-labelledby="rk-h"><div class="kx-rhead"><h2 id="rk-h">쇼핑 키워드 랭킹 <small>분야별 클릭 순위</small></h2>'
    '<select id="rk-c" aria-label="쇼핑 분야">' + ''.join(f'<option value="{c}">{n}</option>' for c, n in RANK_CATS) + '</select></div>'
    '<div class="kx-tabs" role="tablist" aria-label="랭킹 기간"><button type="button" role="tab" aria-selected="true" data-r="d">일간</button><button type="button" role="tab" aria-selected="false" data-r="w">주간</button><button type="button" role="tab" aria-selected="false" data-r="m">월별</button></div>'
    '<div id="rk-o"><div class="kx-status">순위를 불러오는 중…</div></div>'
    '<p class="kx-note"><span id="rk-m"></span> 도구박스 집계(네이버 쇼핑인사이트 분야 내 클릭 추이) · 네이버 공식 순위 아님 · <a href="/keyword/rank/" id="rk-more" style="color:var(--c);font-weight:700">30위까지 보기 →</a></p></section>'
'<section class="kx-panel kx-cmpbox" aria-labelledby="cm-h" id="hc-box" hidden><h2 id="cm-h">키워드 비교 <small><b id="hc-n">0</b>/10 · 이 기기에 저장</small></h2>'
    '<p class="kx-meta">분석 화면에서 ＋ 비교 담기를 누르면 여기에 모입니다. 최대 10개를 표로, 5개까지 추세 그래프로 비교합니다.</p>'
    '<div class="chips" id="hc-l"><span class="kx-empty">아직 담은 키워드가 없습니다.</span></div>'
    '<div class="kx-row"><a class="kx-btn sm" href="/keyword/compare/">비교하기</a><a class="kx-btn2" href="/keyword/saved/">☆ 관심 목록</a></div></section>'
    '</div>'
    '<section id="yh-rc" hidden><h2 class="yh-cat">최근 사용한 도구 <button type="button" class="yh-sec-btn" id="yh-rc-clear">기록 지우기</button></h2><div class="yh-cards" id="yh-rc-list"></div></section>'
    f'<h2 class="yh-cat">바로 쓰는 무료 도구 <small>설치·가입·업로드 없음</small> <a href="#all" style="font-size:14px;font-weight:600;color:var(--c);margin-left:8px">전체 {len(tools)}개 보기 ↓</a></h2><div class="yh-cards">{"".join(card(o) for o in POP)}</div>'
    '<h2 class="yh-cat">한 번에 끝내기 <small>자주 이어서 쓰는 도구</small></h2><div class="kx-flow">'
    + ''.join(f'<div class="f"><b>{html.escape(n)}</b><ol>{"".join(_tl(x) for x in sl)}</ol></div>' for n, sl in FLOWS) + '</div>'
    '<!--BLOG_LATEST-->'
    f'<div id="all"><h2 class="yh-cat">카테고리별 전체 도구 <small>{len(tools)}개</small></h2><div class="yh-cards kx-cattiles">{CAT_TILES}</div>{sections}</div>'
    + (f'<h2 class="yh-cat"><a href="/guide/">사용 가이드</a> <small>{len(GUIDES)}개</small></h2><div class="yh-cards">' + ''.join(gcard_home(g) for g in GUIDES) + '</div>' if GUIDES else '') +
    '<p class="lead" style="margin-top:18px;font-size:14px">새 도구가 계속 추가됩니다.</p>')
home_body = kxsub(home_body)
HOME_KX_JS = ('<script src="__KXJS__"></script><script>(function(){'
  'var mk=document.getElementById("hm-k"),mt=document.getElementById("hm-t"),pk=document.getElementById("hp-k"),pt=document.getElementById("hp-t");'
  'function sw(t){mk.setAttribute("aria-selected",!t);mt.setAttribute("aria-selected",!!t);pk.hidden=!!t;pt.hidden=!t;}'
  'mk.onclick=function(){sw(false);pk.querySelector("input").focus();};mt.onclick=function(){sw(true);document.getElementById("yh-q").focus();};'
  'try{if(new URLSearchParams(location.search).get("q"))sw(true);}catch(e){}'
  'var K0=window.KX,RC={},rp="d",rs=document.getElementById("rk-c"),ro=document.getElementById("rk-o");'
  'function rdraw(){var j=RC[rs.value];if(!j)return;var rows=(j[K0.PER[rp][0]]||[]).slice(0,10);ro.innerHTML=rows.length?K0.rankTable(rows):"<p class=kx-empty>집계된 키워드가 없습니다.</p>";document.getElementById("rk-m").textContent=j.name+" · "+K0.PER[rp][2]+" · 기준일 "+j.asOf+" ·";document.getElementById("rk-more").href="/keyword/rank/?cid="+rs.value+"&p="+rp;}'
  'function rload(){if(RC[rs.value])return rdraw();ro.innerHTML="<div class=kx-status>순위를 집계하는 중…</div>";fetch("/api/rank?cid="+rs.value).then(function(r){return r.json()}).then(function(j){if(j.state!=="OK"){ro.innerHTML="<div class=kx-status>순위를 가져오지 못했습니다. 잠시 후 다시 시도하세요.</div>";return;}RC[j.cid]=j;rdraw();}).catch(function(){ro.innerHTML="<div class=kx-status>순위를 가져오지 못했습니다.</div>";});}'
  'if(K0&&K0.liveChips)K0.liveChips(document.getElementById("hk-chips"),"shop");'
  'if(K0){rs.onchange=rload;[].forEach.call(document.querySelectorAll("[data-r]"),function(b){b.onclick=function(){rp=b.getAttribute("data-r");[].forEach.call(document.querySelectorAll("[data-r]"),function(x){x.setAttribute("aria-selected",x===b)});rdraw();};});rload();}'
  'var K=window.KX;if(K){var a=K.cmp();document.getElementById("hc-n").textContent=a.length;if(a.length)document.getElementById("hc-box").hidden=false;if(a.length)document.getElementById("hc-l").innerHTML=a.map(function(k){return \'<span class="kx-chip"><a style="text-decoration:none;color:inherit" href="/keyword/?q=\'+encodeURIComponent(k)+\'">\'+K.esc(k)+"</a></span>"}).join("");}'
  '})();</script>')
HOME_KX_JS = kxsub(HOME_KX_JS)
pages['/'] = page(H['title'], H['desc'], home_body, '/', kind='home', tail=HOME_JS + HOME_KX_JS)

for t in tools:
    frag = (ROOT / 'tools' / f'{t["slug"]}.html').read_text(encoding='utf-8')
    frag = re.sub(r'\{\{asset:([\w.-]+)\}\}', lambda m: '/assets/' + m.group(1) + '?v=' + ASSET_VER[m.group(1)], frag)
    after_p = ROOT / 'tools' / f'{t["slug"]}.after.html'
    after = after_p.read_text(encoding='utf-8') if after_p.exists() else ''
    _rel = [BYSLUG0[x] for x in SEO['tools'].get(t['slug'], {}).get('rel', []) if x in BYSLUG0]
    _seen = {t['slug']} | {o['slug'] for o in _rel}
    others = (_rel + [o for o in tools if o['slug'] not in _seen and o['category'] == t['category']] +
              [o for o in tools if o['slug'] not in _seen and o['category'] != t['category']])[:8]
    more = (f'<div class="yh-more"><h2>함께 쓰면 좋은 도구</h2><div class="yh-cards">{"".join(card(o) for o in others)}</div></div>') if others else ''
    S = SEO['tools'].get(t['slug'], {})
    hub = HUB_OF.get(t['category'])
    bc_html, bc_ld = crumbs([('홈', '/')] + ([('업무 서식', '/forms/')] if t['slug'] in FORM_CORE else [(hub['name'], f'/{hub["slug"]}/')] if hub else []) + [(t['short'], f'/{t["slug"]}/')])
    uses = ''.join(f'<li>{html.escape(u)}</li>' for u in S.get('uses', []))
    uses = f'<h2>이럴 때 쓰세요</h2><ul>{uses}</ul>' if uses else ''
    gl = [g for g in GUIDES if g['tool'] == t['slug'] or t['slug'] in g.get('related', [])]
    if gl: uses = '<div class="g-rel"><b>자세한 방법</b>' + ' · '.join(f'<a href="/guide/{g["slug"]}/">{html.escape(g["h1"])}</a>' for g in gl) + '</div>' + uses
    body = (f'<div class="yh-head">{bc_html}<h1>{html.escape(t["title"])}</h1><p class="lead">{html.escape(t["lead"])}</p></div>'
            f'{frag}<div class="yh-after">{uses}{after}</div>{more}')
    extra = [bc_ld] + ([faq_ld(after)] if faq_ld(after) else [])
    pages[f'/{t["slug"]}/'] = page(f'{S.get("title") or t["title"]} | {site["name"]}', t['desc'], body, f'/{t["slug"]}/', extra_ld=extra, tail=RECENT_JS % json.dumps(t['slug']))

# 카테고리 허브
BYSLUG = {t['slug']: t for t in tools}
for h in SEO['hubs']:
    bc_html, bc_ld = crumbs([('홈', '/'), (h['name'], f'/{h["slug"]}/')])
    tips = ''.join(f'<li><a href="/{s}/">{html.escape(n)}</a></li>' for n, s in h.get('tips', []))
    items = [BYSLUG[s] for s in h['tools'] if s in BYSLUG]
    body = (f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>{html.escape(h["h1"])}</h1><p class="lead">{html.escape(h["intro"])}</p>'
            f'{"<h2 class=yh-cat>자주 찾는 작업</h2><ul class=yh-tips>" + tips + "</ul>" if tips else ""}</div>'
            f'<h2 class="yh-cat">{html.escape(h["name"])} {len(items)}개</h2><div class="yh-cards">{"".join(card(o) for o in items)}</div>')
    il = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": ORIGIN + f'/{o["slug"]}/', "name": o['title']} for i, o in enumerate(items)]}
    pages[f'/{h["slug"]}/'] = page(f'{h["title"]} | {site["name"]}', h['desc'], body, f'/{h["slug"]}/', kind='doc', extra_ld=[bc_ld, il])

# 가이드
BYSLUG = {t['slug']: t for t in tools}
def gcard(g):
    return (f'<a class="yh-card" href="/guide/{g["slug"]}/"><i>i</i><div><b>{html.escape(g["h1"])}</b>'
            f'<span>{html.escape(g.get("card") or g["desc"])}</span></div></a>')
for g in GUIDES:
    art = (ROOT / 'guides' / f'{g["slug"]}.html').read_text(encoding='utf-8')
    path = f'/guide/{g["slug"]}/'
    bc_html, bc_ld = crumbs([('홈', '/'), ('가이드', '/guide/'), (g['h1'], path)])
    tool = BYSLUG.get(g['tool'])
    rel = [BYSLUG[s] for s in [g['tool']] + g.get('related', []) if s in BYSLUG]
    more = f'<div class="yh-more"><h2>함께 쓰면 좋은 도구</h2><div class="yh-cards">{"".join(card(o) for o in rel)}</div></div>'
    meta = f'<p class="g-meta"><span>도구박스 가이드</span><span>{g["updated"]} 업데이트</span><span>{g.get("minutes", 5)}분 읽기</span></p>'
    body = (f'<article class="g-art">{bc_html}<h1>{html.escape(g["h1"])}</h1><p class="lead">{html.escape(g["sub"])}</p>{meta}'
            f'{art}</article>{more}')
    art_ld = {"@context": "https://schema.org", "@type": "Article", "headline": g['h1'], "description": g['desc'],
              "image": [ORIGIN + g['image']] if g.get('image') else [OG], "datePublished": g['published'], "dateModified": g['updated'],
              "inLanguage": "ko", "mainEntityOfPage": ORIGIN + path,
              "author": {"@type": "Organization", "name": site['name'], "url": ORIGIN + '/'},
              "publisher": {"@type": "Organization", "name": site.get('operator') or site['name']}}
    extra = [bc_ld] + ([faq_ld(art)] if faq_ld(art) else [])
    pages[path] = page(f'{g["title"]} | {site["name"]}', g['desc'], body, path, kind='guide', extra_ld=[art_ld] + extra)
if GUIDES:
    bc_html, bc_ld = crumbs([('홈', '/'), ('가이드', '/guide/')])
    body = (f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>도구박스 사용 가이드</h1>'
            f'<p class="lead">문서·PDF·사진 작업을 무료 도구로 끝내는 방법을 실제 결과 이미지와 함께 단계별로 설명합니다.</p><p class="fm-jump"><a href="/blog/">블로그 글 보기 →</a><a href="/qna/">Q&amp;A 게시판 →</a></p></div>'
            f'<div class="yh-cards">{"".join(gcard(g) for g in GUIDES)}</div>')
    il = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "url": ORIGIN + f'/guide/{g["slug"]}/', "name": g['h1']} for i, g in enumerate(GUIDES)]}
    pages['/guide/'] = page(f'도구박스 사용 가이드 — 문서·PDF·사진 작업 방법 모음 | {site["name"]}', '도장 배경 지우기, PDF 용량 줄이기, 한글 파일 변환 등 자주 하는 문서·사진 작업을 무료 도구로 끝내는 방법을 단계별로 정리했습니다.', body, '/guide/', kind='doc', extra_ld=[bc_ld, il])

# 2026-11-03 4대 메뉴: 문서 도구 전체(/tools/) · 업무 서식 센터(/forms/)
bc_html, bc_ld = crumbs([('홈', '/'), ('문서 도구', '/tools/')])
_doc = [t for t in tools if t['category'] != '문서']
body = (f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>무료 문서 도구 <small>{len(_doc)}개</small></h1>'
        '<p class="lead">PDF 합치기·용량 줄이기, 사진 변환·압축, 한글·워드·엑셀 변환, 글자수 세기까지. 설치·회원가입 없이 브라우저에서 바로 처리하고 파일은 서버로 보내지 않습니다.</p>'
        '<p class="fm-jump"><a href="/pdf-tools/">PDF</a><a href="/image-tools/">이미지</a><a href="/convert-tools/">변환</a><a href="/char-count/">글자수 세기</a><a href="/forms/">업무 서식 →</a></p></div>'
        + ''.join(f'<h2 class="yh-cat">{cat_head(c)} <small>{sum(1 for t in _doc if t["category"] == c)}개</small></h2><div class="yh-cards">{"".join(card(t) for t in _doc if t["category"] == c)}</div>'
                  for c in cats if any(t['category'] == c for t in _doc)))
il = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
    {"@type": "ListItem", "position": i + 1, "url": ORIGIN + f'/{o["slug"]}/', "name": o['title']} for i, o in enumerate(_doc)]}
pages['/tools/'] = page(f'무료 문서 도구 모음 — PDF·사진·한글 변환·글자수 | {site["name"]}', f'PDF 합치기, PDF 용량 줄이기, 사진 용량 줄이기, HEIC 변환, 한글(HWP)·워드·엑셀 PDF 변환, 글자수 세기 등 무료 문서 도구 {len(_doc)}개. 설치·가입 없이 브라우저에서 바로 씁니다.', body, '/tools/', kind='doc', extra_ld=[bc_ld, il])

FORM_GROUPS = [('fm-trade', '견적·거래', '사업자등록증 PDF·사진을 올리면 공급자·공급받는자 칸이 자동으로 채워집니다', ['quotation', 'transaction-statement', 'purchase-order', 'business-nameplate']),
               ('fm-hr', '인사·근태', '사직서·휴가신청서·경위서·시말서, 재직·경력증명서를 바로 작성해 PDF·한글·워드·엑셀로 저장합니다', ['resignation-letter', 'leave-request', 'incident-report', 'written-apology', 'employment-certificate', 'career-certificate']),
               ('fm-life', '개인·계약', '차용증·위임장, 상대에게 공식적으로 알릴 때 쓰는 내용증명', ['loan-agreement', 'power-of-attorney', 'certified-letter']),
               ('fm-seal', '도장·서명', '서식에 넣을 도장·서명 이미지를 만들고 PDF에 바로 넣습니다', ['dojang', 'sign', 'pdf-sign', 'stamp-transparent'])]
FORM_OFFICIAL = [('고용노동부', '표준 근로계약서·표준 취업규칙', '2025년 3월 7일 게시된 개정본(한글 파일)을 받을 수 있습니다', 'https://www.moel.go.kr/info/etc/dataroom/view.do?bbs_seq=20250300356'),
                 ('고용24', '실업급여·육아휴직·출산전후휴가 신청', '빈 양식을 받기보다 온라인으로 신청하는 서비스가 많습니다', 'https://www.work24.go.kr'),
                 ('국세청', '사업자등록 신청 때 내는 서류', '개인·법인별 제출 서류와 주요 서식 작성 요령', 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7778&mi=2334'),
                 ('정부24', '주민등록등본·초본 등 민원 서류', '각종 민원 서류를 온라인으로 신청·발급합니다', 'https://www.gov.kr'),
                 ('국세청 홈택스', '사업자등록증명 PDF', '자동 채우기에 가장 정확한 원본. 홈택스에서 PDF로 발급받아 올리세요', 'https://www.hometax.go.kr'),
                 ('국세청 홈택스', '전자세금계산서 발행', '견적·거래가 끝난 뒤 세금계산서는 홈택스에서 발행합니다', 'https://www.hometax.go.kr')]
FORM_NEXT = [('이력서', '64,600'), ('자기소개서', '11,590'), ('업무일지', '1,650'), ('합의서', '1,600'), ('인수인계서', '1,260')]
bc_html, bc_ld = crumbs([('홈', '/'), ('업무 서식', '/forms/')])
_fg = [(a, n, d, [BYSLUG0[s] for s in sl if s in BYSLUG0]) for a, n, d, sl in FORM_GROUPS]
body = (f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>무료 업무 서식</h1>'
        '<p class="lead">견적서·거래명세서·발주서, 사직서·휴가신청서·경위서, 재직·경력증명서, 차용증·위임장을 무료로 작성하고 PDF·워드·엑셀로 저장하세요. 입력한 내용과 파일은 서버로 보내지 않습니다.</p>'
        '<p class="fm-jump">' + ''.join(f'<a href="#{a}">{n}</a>' for a, n, d, it in _fg if it) + '<a href="#fm-gov">정부·공공 서식</a><a href="#fm-next">준비 중인 서식</a><a href="/forms/download/" style="border-color:var(--c);color:var(--c);font-weight:700">빈 양식 한 번에 받기 (한글·PDF·워드·엑셀) →</a></p></div>'
        + ''.join(f'<h2 class="yh-cat" id="{a}">{n} <small>{len(it)}개</small></h2><p class="lead" style="font-size:15px;margin:0 0 10px">{html.escape(d)}</p><div class="yh-cards">{"".join(card(o) for o in it)}</div>' for a, n, d, it in _fg if it)
        + '<h2 class="yh-cat" id="fm-gov">정부·공공 공식 서식 <a href="/forms/gov/" style="font-size:14px;font-weight:600;color:var(--c);margin-left:8px">찾는 법 자세히 →</a></h2><p class="lead" style="font-size:15px;margin:0">법정·공공 양식은 기관 공식 사이트의 원본을 쓰세요. 도구박스는 해당 기관과 관계없으며 바로가기만 안내합니다.</p><ul class="fm-off">'
        + ''.join(f'<li><span class="o">{html.escape(o)}</span><div class="d"><b>{html.escape(t)}</b><span>{html.escape(d)}</span></div><a href="{u}" rel="noopener" target="_blank">공식 사이트 ↗</a></li>' for o, t, d, u in FORM_OFFICIAL)
        + '</ul><h2 class="yh-cat" id="fm-next">준비 중인 서식</h2><p class="lead" style="font-size:15px;margin:0">찾는 사람이 많은 순서(네이버 월간 검색수, 2026년 11월 도구박스 조회)대로 만들고 있습니다. 필요한 서식은 <a href="/qna/">Q&amp;A</a>에 남겨 주세요.</p><ul class="fm-next">'
        + ''.join(f'<li><b>{n}</b><span>월 {v}회 검색</span></li>' for n, v in FORM_NEXT) + '</ul>')
_fl = [o for a, n, d, it in _fg for o in it]
il = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
    {"@type": "ListItem", "position": i + 1, "url": ORIGIN + f'/{o["slug"]}/', "name": o['title']} for i, o in enumerate(_fl)]}
pages['/forms/'] = page(f'무료 업무 서식 — 견적서·사직서·재직증명서·차용증 작성, PDF·워드 저장 | {site["name"]}', '견적서·거래명세서·발주서, 사직서·휴가신청서·경위서, 재직·경력증명서, 차용증·위임장 양식을 무료로 작성하고 PDF·워드·엑셀로 저장하세요. 정부 공식 서식 바로가기도 함께 안내합니다.', body, '/forms/', kind='doc', extra_ld=[bc_ld, il])

# 2026-11-03 정부·공공 서식 찾는 법 (공식 출처 확인: 정부24 공지 2019-07-31, 고용노동부 2025-03-07 게시, 국세청 제출서류 안내, 고용24)
GOV_SRC = [('정부24', 'https://www.gov.kr', '주민등록표 등본·초본 등 민원 신청·발급', '행정안전부가 2019년 7월 31일 "국민이 자주 찾는 민원서식 100종" 모음을 정부24 자료실(고객센터 › 자료실)에 올렸다고 공지했습니다. 오래된 자료이므로 제출 전에 지금도 같은 서식을 쓰는지 꼭 확인하세요.', 'https://www.gov.kr/portal/ntcItm/61000?Mcode=2300&srchPortalYn=Y'),
           ('고용노동부', 'https://www.moel.go.kr', '표준 근로계약서·표준 취업규칙', '2025년 3월 7일 개정 표준 근로계약서와 표준 취업규칙을 게시했고, 한글(HWP) 파일로 받을 수 있습니다. 표준 양식이라도 실제 근로조건과 다른 내용은 고쳐 써야 합니다.', 'https://www.moel.go.kr/info/etc/dataroom/view.do?bbs_seq=20250300356'),
           ('고용24', 'https://www.work24.go.kr', '실업급여·육아휴직·출산전후휴가', '신청 절차와 온라인 신청을 안내합니다. 모든 서비스가 빈 양식을 내려받는 방식은 아니고, 사업주가 내는 확인서와 본인이 내는 신청서가 나뉘는 경우가 많습니다.', 'https://www.work24.go.kr'),
           ('국세청', 'https://www.nts.go.kr', '사업자등록·세금 신고 서식', '사업자등록 신청 때 내는 서류(사업자등록신청서, 임차한 경우 임대차계약서 사본, 인허가 사업은 허가·등록·신고증 사본, 공동사업자는 동업계약서 등)와 주요 서식 작성 요령을 안내합니다. 신청과 증명 발급은 홈택스에서 합니다.', 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7778&mi=2334'),
           ('국가법령정보센터', 'https://www.law.go.kr', '법령에 붙은 별지 서식', '법령·시행규칙에 첨부된 공식 서식(별지)을 원문으로 확인할 수 있습니다.', 'https://www.law.go.kr')]
bc_html, bc_ld = crumbs([('홈', '/'), ('업무 서식', '/forms/'), ('정부 서식 찾는 법', '/forms/gov/')])
body = (f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>정부 서식 찾는 법</h1><p class="lead">민원 서류, 근로계약서, 실업급여 신청서, 사업자등록 서류처럼 기관에 내는 공식 서식은 해당 기관 사이트의 최신 원본을 써야 합니다. 어디서 찾는지와 내기 전에 확인할 것을 정리했습니다.</p></div>'
        '<div class="yh-after"><div class="g-art">'
        + ''.join(f'<h2 id="g{i}">{i + 1}. {html.escape(o)} — {html.escape(t)}</h2><p>{html.escape(d)}</p><p class="fm-jump"><a href="{src}" rel="noopener" target="_blank">관련 공식 페이지 ↗</a><a href="{u}" rel="noopener" target="_blank">{html.escape(o)} 바로가기 ↗</a></p>' for i, (o, u, t, d, src) in enumerate(GOV_SRC))
        + '<h2 id="check">내기 전에 꼭 확인할 것</h2><ol><li>지금도 쓰는 최신 서식인지 (예전에 받은 파일은 바뀌었을 수 있습니다)</li><li>제출 기관이 정한 서식인지</li><li>온라인 제출인지, 방문 제출인지</li><li>첨부 서류와 수수료가 있는지</li><li>서명·날인 칸을 빠뜨리지 않았는지</li></ol>'
        '<h2 id="company">회사 안에서 쓰는 서식은 따로입니다</h2><p>사직서·휴가(연차·병가)신청서·경위서·재직증명서는 정부 공식 서식이 아니라 회사가 정한 내부 서식입니다. 회사 규정이나 결재 절차에 맞게 쓰면 됩니다. 도구박스에서 바로 작성할 수 있습니다: '
        + ' · '.join(f'<a href="/{s2}/">{html.escape(BYSLUG0[s2]["short"])}</a>' for s2 in ['resignation-letter', 'leave-request', 'incident-report', 'employment-certificate', 'career-certificate', 'written-apology', 'loan-agreement', 'power-of-attorney', 'certified-letter'] if s2 in BYSLUG0)
        + '. 병가 신청에는 건강 정보를 회사가 요구하는 범위에서 최소한으로만 적으세요.</p>'
        '<p class="g-meta" style="margin-top:18px"><span>확인일: 2026년 11월 3일 · 도구박스는 위 기관과 관계없으며 바로가기만 안내합니다.</span></p></div></div>')
pages['/forms/gov/'] = page(f'정부 서식 찾는 법 — 정부24·고용노동부·고용24·국세청 공식 양식 | {site["name"]}', '민원 서류는 정부24, 표준 근로계약서는 고용노동부, 실업급여·육아휴직은 고용24, 사업자등록 서류는 국세청. 공식 서식을 어디서 받는지와 제출 전에 확인할 것을 정리했습니다.', body, '/forms/gov/', kind='doc', extra_ld=[bc_ld])

# 2026-11-03 서식 자료실: 빈 양식을 한글(HWPX)·PDF·워드·엑셀로 바로 받기 (assets/docsimple.js 라이브러리 모드, 브라우저에서 파일 생성)
DL_GROUPS = [('견적·거래', [('b_quote', '견적서', 'quotation'), ('b_statement', '거래명세서', 'transaction-statement'), ('b_order', '발주서', 'purchase-order'), ('b_receipt', '영수증', None)]),
             ('회사·총무', [('b_approval', '품의서', None), ('b_expense', '지출결의서', None), ('b_minutes', '회의록', None)]),
             ('인사·근태', [('resignation', '사직서', 'resignation-letter'), ('leave', '휴가신청서 (연차·반차·병가)', 'leave-request'), ('incident', '경위서', 'incident-report'), ('apology', '시말서', 'written-apology'), ('employment', '재직증명서', 'employment-certificate'), ('career', '경력증명서', 'career-certificate')]),
             ('개인·계약', [('loan', '차용증', 'loan-agreement'), ('poa', '위임장', 'power-of-attorney'), ('certified', '내용증명', 'certified-letter')])]
# 2026-11-03 공식 원본 파일 바로 받기 (기관 서버의 파일로 직접 연결, 2026-11-03 링크 확인)
OFFICIAL_FILES = [('고용노동부', '표준 근로계약서 (2025년 개정)', 'HWP', 'https://www.moel.go.kr/common/downloadFile.do?file_seq=20250800411&bbs_seq=20250300356&bbs_id=29&file_ext=hwp', 'https://www.moel.go.kr/info/etc/dataroom/view.do?bbs_seq=20250300356'),
                  ('고용노동부', '표준 취업규칙 (2025년 개정)', 'HWP', 'https://www.moel.go.kr/common/downloadFile.do?file_seq=20250800410&bbs_seq=20250300356&bbs_id=29&file_ext=hwp', 'https://www.moel.go.kr/info/etc/dataroom/view.do?bbs_seq=20250300356')]
DL_FMT = [('hwpx', '한글', 'h'), ('pdf', 'PDF', ''), ('docx', '워드', 'w'), ('xlsx', '엑셀', 'x')]
DL_CSS = ('<style>.dl-g{background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;margin:10px 0 0}.dl-r{display:flex;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid var(--line)}.dl-r:first-child{border-top:0}'
          '.dl-r b{flex:1;font-size:16px;min-width:0}.dl-r b a{font-size:13px;font-weight:600;color:var(--c);margin-left:8px;text-decoration:none;white-space:nowrap}.dl-f{display:flex;gap:6px;flex-wrap:wrap}'
          '#df-lib-msg{position:sticky;bottom:0;background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-top:14px;min-height:0}#df-lib-msg:empty{display:none}'
          '@media(max-width:600px){.dl-r{flex-wrap:wrap;gap:8px}.dl-r b{flex-basis:100%}}</style>')
bc_html, bc_ld = crumbs([('홈', '/'), ('업무 서식', '/forms/'), ('서식 자료실', '/forms/download/')])
body = (DL_CSS + f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>서식 자료실 <small>빈 양식 무료 다운로드</small></h1>'
        '<p class="lead">자주 쓰는 업무 서식을 한글(HWPX)·PDF·워드(DOCX)·엑셀(XLSX)로 바로 받으세요. 회원가입 없이 무료이고, 파일은 누르는 순간 내 브라우저에서 만들어집니다. 내용을 채워서 받으려면 "바로 작성"을 누르세요.</p>'
        '<p class="fm-jump"><a href="#official">정부·공공 공식 서식 원본</a><a href="/forms/">업무 서식 센터</a></p></div>'
        '<div id="yh-df" data-mode="library"></div><div data-msg="df-lib-msg">'
        + ''.join(f'<h2 class="yh-cat">{html.escape(g)} <small>{len(items)}종</small></h2><div class="dl-g">'
                  + ''.join(f'<div class="dl-r"><b>{html.escape(n)}' + (f'<a href="/{sl}/">바로 작성 →</a>' if sl and sl in BYSLUG0 else '') + '</b><span class="dl-f">'
                            + ''.join(f'<button type="button" class="df-fb {c}" data-blank="{k}" data-fmt="{f}" aria-label="{html.escape(n)} 빈 양식 {t}로 받기">{t}</button>' for f, t, c in DL_FMT) + '</span></div>' for k, n, sl in items)
                  + '</div>' for g, items in DL_GROUPS)
        + '<p class="df-msg" id="df-lib-msg" role="status" aria-live="polite"></p></div>'
        '<h2 class="yh-cat" id="official">정부·공공 공식 서식 원본</h2><p class="lead" style="font-size:15px;margin:0">기관에 내는 법정·공식 서식은 기관이 수시로 고치므로 도구박스에 복사해 두지 않고, 최신 원본을 받는 공식 페이지로 바로 연결합니다. <a href="/forms/gov/">찾는 법 자세히 →</a></p><ul class="fm-off">'
        + ''.join(f'<li><span class="o">{html.escape(o)}</span><div class="d"><b>{html.escape(t)}</b><span>{html.escape(d)}</span></div><a href="{src}" rel="noopener" target="_blank">원본 받기 ↗</a></li>' for o, u, t, d, src in GOV_SRC)
        + '</ul><h3 style="margin:18px 0 6px;font-size:17px">공식 원본 파일 바로 받기</h3><ul class="fm-off">'
        + ''.join(f'<li><span class="o">{html.escape(o)}</span><div class="d"><b>{html.escape(t)}</b><span>{fx} 파일 · 기관 서버에서 바로 내려받습니다 · <a href="{pg}" rel="noopener" target="_blank" style="color:inherit">게시 글 보기</a></span></div><a href="{u}" rel="noopener" target="_blank">{fx} 받기 ↓</a></li>' for o, t, fx, u, pg in OFFICIAL_FILES)
        + '</ul><div class="yh-after" style="margin-top:18px"><div class="g-art"><h2 id="faq">자주 묻는 질문</h2>'
        '<p><b>한글 파일(HWPX)은 어떤 버전에서 열리나요?</b><br>HWPX는 한글 2014 이후 버전과 한컴오피스 웹·모바일에서 열립니다. 예전 한글이라면 워드(DOCX) 파일을 받아 여세요.</p>'
        '<p><b>정말 무료인가요?</b><br>무료이고 회원가입도 없습니다. 받은 서식은 회사·개인 업무에 자유롭게 고쳐 써도 됩니다.</p>'
        '<p><b>엑셀 파일은 계산이 되나요?</b><br>칸과 테두리를 맞춘 빈 양식입니다. 합계 칸에는 직접 SUM 수식을 넣어 쓰세요. 자동 계산이 필요하면 견적서·거래명세서·발주서는 바로 작성 화면을 쓰세요.</p>'
        '<p><b>정부 공식 서식도 여기서 받을 수 있나요?</b><br>공식 서식은 위 "원본 받기"로 기관 사이트에서 최신본을 받으세요. 오래된 서식을 내면 반려될 수 있습니다.</p></div></div>'
        f'<script src="/assets/docsimple.js?v={ASSET_VER["docsimple.js"]}" defer></script>')
il = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n} for i, (k, n, sl) in enumerate([x for g, it in DL_GROUPS for x in it])]}
pages['/forms/download/'] = page(f'서식 자료실 — 빈 양식 무료 다운로드 (한글·PDF·워드·엑셀) | {site["name"]}', '견적서·거래명세서·발주서·영수증, 품의서·지출결의서·회의록, 사직서·휴가신청서·경위서·재직·경력증명서, 차용증·위임장 빈 양식을 한글(HWPX)·PDF·워드·엑셀로 무료 다운로드. 회원가입 없음.', body, '/forms/download/', kind='doc', extra_ld=[bc_ld, il, {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": "한글 파일(HWPX)은 어떤 버전에서 열리나요?", "acceptedAnswer": {"@type": "Answer", "text": "HWPX는 한글 2014 이후 버전과 한컴오피스 웹·모바일에서 열립니다. 예전 한글이라면 워드(DOCX) 파일을 받아 여세요."}}, {"@type": "Question", "name": "정부 공식 서식도 여기서 받을 수 있나요?", "acceptedAnswer": {"@type": "Answer", "text": "공식 서식은 기관 사이트에서 최신본을 받으세요. 오래된 서식을 내면 반려될 수 있습니다."}}]}])

for slug, title, desc in LEGAL:
    frag = (ROOT / 'legal' / f'{slug}.html').read_text(encoding='utf-8')
    body = f'<div class="yh-head"><h1>{html.escape(title)}</h1></div><div class="yh-after">{frag}</div>'
    pages[f'/{slug}/'] = page(f'{title} | {site["name"]}', desc, body, f'/{slug}/', kind='doc')

# 실시간 분석 (/realtime/) — 허브 + 블로그 키워드 분석. 데이터는 /api/kw (NAVER API HUB + 네이버 검색광고 API)에서 받음
RT_FOOT = '무료 도구는 브라우저 안에서 동작하며 파일·글을 서버로 보내지 않습니다. 실시간 분석은 입력한 키워드만 네이버 API 조회에 사용합니다.'
RT_CATS = [('블로그 키워드 분석·랭킹', '주제 10개 키워드 순위 + 키워드 하나 자세히(검색수·경쟁률·연관 100)', '/keyword/blog-rank/', '블'),
           ('쇼핑 키워드 분석·랭킹', '분야 11개 클릭 순위 + 상품 키워드 분석(광고 클릭·입찰가·성별·연령)', '/keyword/rank/', '쇼'),
           ('유튜브 키워드 분석·랭킹', '분야 14개 급상승 키워드 순위 + 키워드 분석(쇼츠/롱폼·구독자 대비 성과)', '/realtime/youtube/', '유'),
           ('선택 비교', '랭킹에서 고른 키워드 최대 20개를 블로그·쇼핑·유튜브 지표로 순위 비교', '/keyword/compare/', '⚖')]
def _rtcard(t, d, href, ic):
    if href:
        return f'<a class="yh-card" href="{href}"><i>{ic}</i><div><b>{html.escape(t)}</b><span>{html.escape(d)}</span></div></a>'
    return f'<div class="yh-card" style="opacity:.6;cursor:default"><i>{ic}</i><div><b>{html.escape(t)} <small style="font-weight:400;color:var(--muted)">준비 중</small></b><span>{html.escape(d)}</span></div></div>'
bc_html, bc_ld = crumbs([('홈', '/'), ('실시간 분석', '/realtime/')])
pages['/realtime/'] = page(f'실시간 분석 — 키워드·트렌드 데이터 | {site["name"]}', '키워드 월 검색수(PC·모바일), 블로그 경쟁률, 기회 점수, 연관 키워드와 블로그·쇼핑·유튜브 키워드 랭킹을 무료로 확인하세요.',
    f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>실시간 분석</h1><p class="lead">글감·상품·영상 주제를 고를 때 쓰는 키워드 데이터 도구입니다. 블로그·쇼핑·유튜브 키워드 분석과 랭킹, 선택 비교를 무료로 쓸 수 있습니다.</p></div>'
    f'<div class="yh-cards">{"".join(_rtcard(*c) for c in RT_CATS)}</div>', '/realtime/', kind='doc', extra_ld=[bc_ld], foot=RT_FOOT)
# 메인 화면 '많이 찾는 도구' 아래 실시간 분석 영역 (2026-10-12 영학님 요청). JS 없이 GET 폼으로 각 분석 페이지로 이동
RT_HOME = ('<h2 class="yh-cat"><a href="/realtime/">실시간 분석</a> <small>네이버 데이터 · 무료</small></h2>'
    '<form class="yh-rt" action="/keyword/blog-rank/" method="get" role="search">'
    '<input name="q" maxlength="30" required placeholder="키워드 입력 (예: 캠핑의자)" aria-label="분석할 키워드">'
    '<button type="submit" formaction="/keyword/blog-rank/">블로그 키워드 분석</button>'
    '<button type="submit" formaction="/keyword/rank/" class="b2">쇼핑 키워드 분석</button></form>'
    f'<div class="yh-cards">{"".join(_rtcard(*c) for c in RT_CATS if c[2])}</div>')
RT_HOME_CSS = ('<style>.yh-rt{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.yh-rt input{flex:1 1 220px;min-width:0;font:inherit;font-size:16px;padding:12px 14px;border:2px solid var(--line);border-radius:12px;background:#fff;outline:none}'
    '.yh-rt input:focus{border-color:var(--c)}.yh-rt button{font:inherit;font-weight:800;font-size:15px;border:0;border-radius:12px;background:var(--c);color:#fff;padding:12px 16px;cursor:pointer}'
    '.yh-rt button.b2{background:#1d6fd6}@media(max-width:520px){.yh-rt button{flex:1 1 40%}}</style>')
# 채널별 '키워드 분석·랭킹' 한 페이지 (2026-10-18): 블로그 = 블로그 랭킹 + 키워드 분석(블로그), 쇼핑 = 쇼핑 랭킹 + 키워드 분석(쇼핑)
KW_NAV = [('b', '/keyword/blog-rank/', '블로그 키워드'), ('s', '/keyword/rank/', '쇼핑 키워드'), ('y', '/realtime/youtube/', '유튜브 키워드'), ('c', '/keyword/compare/', '선택 비교')]
def kw_rnav(on):
    return ''   # 2026-10-22: 상단 메뉴와 같은 링크가 두 번 나와 화면만 복잡 → 제거 (점검2)
    return '<nav class="kx-rnav" aria-label="키워드 메뉴">' + ''.join(f'<a href="{h}"' + (' class="on" aria-current="page"' if k == on else '') + f'>{t}</a>' for k, h, t in KW_NAV) + '</nav>'
def _split(part):
    i = part.index('<script>')
    return part[:i], part[i:]
def detail_part(path, mode):
    t = (ROOT / 'src/keyword/detail.body.html').read_text(encoding='utf-8')
    t = t.replace('<link rel="stylesheet" href="__KXCSS__">\n', '', 1).replace('<script src="__KXJS__"></script>\n', '', 1)
    t = re.sub(r'<p class="yh-bc"[^\n]*</p>\n<h1[^\n]*</h1>\n', '', t, count=1)
    t = t.replace('<div class="kx-hero" style="padding:22px 24px 20px">', '<div class="kx-hero" style="padding:18px 20px 16px">', 1)
    t = t.replace('action="/keyword/" method="get"', f'action="{path}" method="get"', 1)
    t = t.replace('<input id="kq" name="q"', '<input type="hidden" name="view" value="kw"><input id="kq" name="q"', 1)
    t = t.replace('<select id="km" name="m"', '<select id="km" name="m" hidden', 1)
    t = t.replace("'/keyword/?q='", f"'{path}?view=kw&q='")
    if mode == 'shop':
        assert "m=P.get('m')==='shop'?'shop':'blog'" in t
        t = t.replace("m=P.get('m')==='shop'?'shop':'blog'", "m=P.get('m')==='blog'?'blog':'shop'", 1)
    return t
VIEW_CSS = ('<style>@media(max-width:600px){.yh-head .yh-bc,.yh-head h1 small{display:none}.yh-head h1{font-size:22px;margin:4px 0 0}'
    '.kx-vtabs button{padding:8px 14px;font-size:14px}.kx-hasq #kchips,.kx-hasq .kx-dz-tip{display:none}.kx-hero{padding:14px!important}}'
    '.kx-vtabs{display:flex;gap:6px;margin:12px 0 0;flex-wrap:wrap}.kx-vtabs button{font:inherit;font-size:15px;font-weight:800;padding:10px 18px;border-radius:12px;border:2px solid var(--line);background:#fff;color:var(--muted);cursor:pointer}'
    '.kx-vtabs button[aria-selected="true"]{border-color:var(--ink);color:#fff;background:var(--ink)}.kx-view{margin-top:14px}</style>')
VIEW_JS = ("<script>(function(){var P=new URLSearchParams(location.search),v=P.get('view')||(P.get('q')?'kw':'rank'),done={};if(P.get('q'))document.body.classList.add('kx-hasq');"
    "function show(x){v=x;document.getElementById('v-rank').hidden=x!=='rank';document.getElementById('v-kw').hidden=x!=='kw';"
    "[].forEach.call(document.querySelectorAll('.kx-vtabs button'),function(b){b.setAttribute('aria-selected',b.getAttribute('data-v')===x)});"
    "try{var u=new URL(location.href);u.searchParams.set('view',x);history.replaceState(null,'',u)}catch(e){}"
    "if(x==='rank'&&!done.r){done.r=1;window.dispatchEvent(new Event('yh-rank'));}}"
    "[].forEach.call(document.querySelectorAll('.kx-vtabs button'),function(b){b.onclick=function(){show(b.getAttribute('data-v'))}});"
    "document.getElementById('v-rank').hidden=v!=='rank';document.getElementById('v-kw').hidden=v!=='kw';if(v==='rank')done.r=1;"
    "[].forEach.call(document.querySelectorAll('.kx-vtabs button'),function(b){b.setAttribute('aria-selected',b.getAttribute('data-v')===v)});})();</script>")
def kw_page(path, on, h1, small, lead, rank_part_file, mode):
    rh, rs = _split((ROOT / rank_part_file).read_text(encoding='utf-8'))
    dh, ds = _split(detail_part(path, mode))
    body = ('<link rel="stylesheet" href="__KXCSS__">' + VIEW_CSS +
        f'<div class="yh-head" style="max-width:none"><p class="yh-bc"><a href="/">홈</a><span>›</span>{html.escape(h1)}</p>'
        f'<h1>{html.escape(h1)} <small style="font-size:16px;color:var(--muted);font-weight:500">{html.escape(small)}</small></h1>'
        '<div class="kx-vtabs" role="tablist" aria-label="화면"><button type="button" role="tab" data-v="rank">키워드 랭킹</button><button type="button" role="tab" data-v="kw">키워드 분석</button></div></div>'
        f'<div id="v-rank" class="kx-view">{rh}</div><div id="v-kw" class="kx-view" hidden>{dh}</div>'
        '<script src="__KXJS__"></script>' + VIEW_JS + rs + ds)
    return kxsub(body)
pages['/keyword/blog-rank/'] = page(f'블로그 키워드 분석·랭킹 — 주제별 키워드 순위와 검색수·경쟁률 분석 무료 | {site["name"]}',
    '생활·맛집·여행·건강·육아·뷰티·IT·재테크·자동차·반려동물 10개 주제에서 검색은 많고 블로그 글은 적은 키워드 순위와, 키워드 하나의 월 검색수·블로그 경쟁률·1년 추세·연관 키워드 100개를 한 페이지에서 봅니다.',
    kw_page('/keyword/blog-rank/', 'b', '블로그 키워드 분석·랭킹', '주제 10개 · 검색은 많고 글은 적은 순',
        '위에서 <b>키워드 랭킹</b>(주제별 30위)과 <b>키워드 분석</b>(키워드 하나 자세히)을 바꿔 봅니다. 랭킹에서 체크한 키워드는 <a href="/keyword/compare/">선택 비교</a>에 모입니다.',
        'src/keyword/blog-rank.part.html', 'blog'), '/keyword/blog-rank/', kind='tool', foot=RT_FOOT, wide=True)
pages['/keyword/rank/'] = page(f'쇼핑 키워드 분석·랭킹 — 분야별 클릭 순위와 상품 키워드 분석 무료 | {site["name"]}',
    '네이버 쇼핑 11개 분야의 일간·주간·월별 클릭 순위와, 상품 키워드 하나의 검색수·광고 클릭·예상 입찰가·성별·연령 클릭 비율·상품 소싱을 한 페이지에서 봅니다.',
    kw_page('/keyword/rank/', 's', '쇼핑 키워드 분석·랭킹', '분야 11개 · 일간·주간·월별 클릭 순위',
        '위에서 <b>키워드 랭킹</b>(분야별 30위)과 <b>키워드 분석</b>(상품 키워드 하나 자세히)을 바꿔 봅니다. 랭킹에서 체크한 키워드는 <a href="/keyword/compare/">선택 비교</a>에 모입니다.',
        'src/keyword/shop-rank.part.html', 'shop'), '/keyword/rank/', kind='tool', foot=RT_FOOT, wide=True)
pages['/keyword/compare/'] = page(f'선택 키워드 비교·랭킹 — 최대 20개 블로그·쇼핑·유튜브 지표 비교 | {site["name"]}',
    '블로그·쇼핑·유튜브 랭킹에서 고른 키워드를 최대 20개까지 모아 월 검색수, 블로그 기회 지수, 광고 클릭, 유튜브 하루 조회수로 순위를 매기고 표와 추세 그래프로 비교합니다.',
    kxsub((ROOT / 'src/keyword/compare.body.html').read_text(encoding='utf-8').replace('__RNAV__', kw_rnav('c'))), '/keyword/compare/', kind='tool', foot=RT_FOOT, wide=True)
pages['/keyword/saved/'] = page(f'관심 키워드 목록 | {site["name"]}', '저장한 관심 키워드와 메모를 이 기기 브라우저에서 확인하고 비교·분석으로 이어갑니다.',
    kxsub((ROOT / 'src/keyword/saved.body.html').read_text(encoding='utf-8')), '/keyword/saved/', kind='doc', foot=RT_FOOT, wide=True)
pages['/realtime/youtube/'] = page(f'유튜브 키워드 분석·랭킹 — 급상승 키워드·쇼츠·구독자 대비 성과 무료 | {site["name"]}', '한국 유튜브 인기 급상승 영상에서 뽑은 키워드 순위(분야별·일간·주간·쇼츠/롱폼)와, 키워드별 상위 영상 조회수·하루 조회수·구독자 대비 성과·경쟁도·기회 점수, 네이버 월 검색수를 무료로 확인합니다.',
    kxsub((ROOT / 'src/realtime/youtube.body.html').read_text(encoding='utf-8').replace('__RNAV__', kw_rnav('y'))), '/realtime/youtube/', kind='tool', foot='유튜브 데이터는 YouTube Data API로 조회하며 영상 정보는 30일 안에만 보관합니다. 입력한 키워드는 저장하지 않습니다.', wide=True)

exec((ROOT / 'i18n' / 'pages_build.py').read_text(encoding='utf-8'))

# dist 미리보기
dist = ROOT / 'dist'
for p, h in pages.items():
    out = dist / p.strip('/') / 'index.html' if p != '/' else dist / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(h, encoding='utf-8')
(dist / 'favicon.svg').write_text(FAV, encoding='utf-8')
for k, (_, txt) in ASSETS.items():
    (dist / k.lstrip('/')).parent.mkdir(parents=True, exist_ok=True)
    (dist / k.lstrip('/')).write_text(txt, encoding='utf-8')

# 바이너리 (og 이미지)
import base64
BIN = {}
BMIME = {'.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json'}
for f in sorted((ROOT / 'bin').rglob('*')) if (ROOT / 'bin').exists() else []:
    if f.suffix not in BMIME: continue
    rel = f.relative_to(ROOT / 'bin').as_posix()
    BIN['/' + rel] = [BMIME[f.suffix], base64.b64encode(f.read_bytes()).decode()]
    (dist / rel).parent.mkdir(parents=True, exist_ok=True); (dist / rel).write_bytes(f.read_bytes())
LASTMOD = site.get('lastmod', '')

# worker.js
worker = """// %s — 정적 페이지 Worker. 공개 페이지는 저장·로그 없음. 외부 호출은 /api/kw·cmp·img·rank(NAVER API HUB·검색광고 API, 캐시), /admin/(운영자 로그인 후 Cloudflare 통계), 블로그(cron·운영자 요청 때 Gemini·IndexNow, 글은 KV BLOG)뿐. build.py로 생성됨. 직접 수정하지 말 것.
const PAGES = %s;
const FAV = %s;
const PRIMARY = %s;
const ALIAS = %s;
const VERIFY = %s;
const ASSETS = %s;
const BIN = %s;
const LASTMOD = %s;
const REDIR = %s;
const H = {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin'};
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (ALIAS.includes(url.hostname)) return Response.redirect('https://' + PRIMARY + url.pathname + url.search, 301);
    const o = url.origin, p = url.pathname;
    if (p === '/admin/qna' || p.startsWith('/admin/qna/')) return handleQnaAdmin(request, env || {}, url);
    if (p === '/qna' || p.startsWith('/qna/')) return handleQna(request, env || {}, url, ctx);
    if (p === '/admin' || p.startsWith('/admin/')) return handleAdmin(request, env || {}, url);
    if (p.startsWith('/auth/') || p.startsWith('/api/user/')) return handleUser(request, env || {}, url);
    if (p === '/api/kw') return handleKw(request, env || {}, url);
    if (p === '/api/kw-week') return handleKwWeek(request, env || {}, url);
    if (p === '/api/kw-recent') return handleKwRecent(request, env || {}, url);
    if (p === '/api/shop') return handleShop(request, env || {}, url);
    if (p === '/api/cmp') return handleCmp(request, env || {}, url);
    if (p === '/api/img') return handleImg(request, env || {}, url);
    if (p === '/api/rank') return handleRank(request, env || {}, url);
    if (p === '/api/blog-rank') return handleBlogRank(request, env || {}, url);
    if (p === '/api/yt-rank') return handleYtRank(request, env || {}, url);
    if (p === '/api/yt-kw') return handleYtKw(request, env || {}, url);
    if (p === '/keyword-channels/' || p === '/keyword-channels') return Response.redirect('https://dogubox.kr/keyword/compare/', 301);
    if (p === '/keyword/' || p === '/keyword' || p === '/realtime/keyword/' || p === '/realtime/shopping/') {
      const q = url.searchParams.get('q'), shop = p === '/realtime/shopping/' || url.searchParams.get('m') === 'shop';
      return Response.redirect('https://dogubox.kr' + (shop ? '/keyword/rank/' : '/keyword/blog-rank/') + '?view=kw' + (q ? '&q=' + encodeURIComponent(q) : '') + (url.searchParams.get('tab') ? '&tab=' + encodeURIComponent(url.searchParams.get('tab')) : ''), 301);
    }
    if (p === '/blog' || p.startsWith('/blog/')) return handleBlog(request, env || {}, url);
    if (p === '/' + BLOG_IDXN_KEY + '.txt') return new Response(BLOG_IDXN_KEY, {headers: {'content-type': 'text/plain; charset=utf-8'}});
    if (ASSETS[p]) return new Response(ASSETS[p][1], {headers: {'content-type': ASSETS[p][0], 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff'}});
    if (REDIR[p]) return Response.redirect(o + REDIR[p][0], REDIR[p][1]);
    if (BIN[p]) return new Response(Uint8Array.from(atob(BIN[p][1]), c => c.charCodeAt(0)), {headers: {'content-type': BIN[p][0], 'cache-control': 'public, max-age=86400'}});
    if (VERIFY[p]) return new Response(VERIFY[p], {headers: {'content-type': 'text/html; charset=utf-8'}});
    if (p === '/robots.txt') return new Response('User-agent: *\\nAllow: /\\nDisallow: /admin/\\nDisallow: /blog/draft/\\nDisallow: /blog/_review/\\nSitemap: ' + o + '/sitemap.xml\\n\\n#DaumWebMasterTool:da7d966be04ad9ef85cc54b327536e12e63670ef762ba3b03a69c77a66e83285:rxMAIPpDJGq/yeiwYrtIMA==\\n', {headers: {'content-type': 'text/plain; charset=utf-8'}});
    if (p === '/sitemap.xml') { const bp = await blogPublicIndex(env || {}); let lm = {}; try { lm = await seoLastmod(env || {}); } catch (e) {} return new Response('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + Object.keys(PAGES).filter(k => !['en', 'ja', 'zh-cn', 'zh-tw', 'es', 'pt', 'id', 'hi'].includes(k.split('/')[1])).filter(k => !k.startsWith('/admin')).map(k => '<url><loc>' + o + k + '</loc><lastmod>' + ((lm[k] || [])[1] || LASTMOD) + '</lastmod></url>').join('') + blogSitemapXml(o, bp) + (await qnaSitemapXml(env || {}, o)) + '</urlset>', {headers: {'content-type': 'application/xml; charset=utf-8'}}); }
    if (p === '/favicon.svg' || p === '/favicon.ico') return new Response(FAV, {headers: {'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400'}});
    if (p === '/') { let hb = ''; try { hb = await blogHomeSection(env || {}); } catch (e) {} return new Response(PAGES['/'].replace('<!--BLOG_LATEST-->', () => hb).replace('</title>', '</title>\\n<link rel="canonical" href="' + o + '/"><meta property="og:url" content="' + o + '/">'), {headers: H}); }
    if (PAGES[p]) return new Response(PAGES[p].replace('</title>', '</title>\\n<link rel="canonical" href="' + o + p + '"><meta property="og:url" content="' + o + p + '">'), {headers: H});
    if (PAGES[p + '/']) return Response.redirect(o + p + '/', 301);
    return new Response(PAGES['/'].replace(/<main[^>]*>/, '$&<p style="max-width:960px;margin:0 auto 12px;color:#b42318">찾는 페이지가 없어 전체 도구 목록을 보여드립니다.</p>'), {status: 404, headers: {...H, 'cache-control': 'no-store'}});
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => { if (new Date(event.scheduledTime || Date.now()).getUTCHours() === 8) { try { await seoDaily(env || {}); } catch (e) {} } const r = await blogRun(env || {}, {}); try { await bIndexNowSite(env || {}, false); } catch (e) {} try { await ytCron(env || {}); } catch (e) {} try { await qnaCron(env || {}); } catch (e) {} return r; })());
  }
};
""" % (site['name'], json.dumps(pages, ensure_ascii=False), json.dumps(FAV, ensure_ascii=False), json.dumps(site.get('primaryHost', '')), json.dumps(site.get('aliasHosts', [])), json.dumps(site.get('verifyFiles', {}), ensure_ascii=False), json.dumps(ASSETS, ensure_ascii=False), json.dumps(BIN), json.dumps(LASTMOD), json.dumps(site.get('redirects', {})))
# 블로그(/blog/) 런타임 템플릿·도구 목록 (글은 Worker KV BLOG, 화면은 blog.js가 채움)
BLOG_SHELL = page('@@T@@', '@@D@@', '@@B@@', '/blog/', kind='guide')
QNA_SHELL = page('@@T@@', '@@D@@', '<link rel="stylesheet" href="' + KXCSS + '">@@B@@', '/qna/', kind='doc')
BLOG_TOOLS = [{k: t.get(k, '') for k in ('slug', 'short', 'desc', 'icon', 'card')} for t in tools]
BLOG_EXIST = sorted({re.sub(r'\s*\|.*$', '', m) for m in re.findall(r'<title>([^<]+)</title>', '\n'.join(pages.values()))})
BLOG_IDXN_KEY = '60de6820f1dc308838f2d3179741607e'
# 운영자 전용 방문 통계(/admin/) 번들: Codex 통계 모듈 2개 + 관리 라우트 + 화면
def _mod(path):
    t = (ROOT / path).read_text(encoding='utf-8')
    t = re.sub(r'^import [^\n]*\n', '', t, flags=re.M)
    return re.sub(r'^export (?=(?:async )?(?:const|function) )', '', t, flags=re.M)
ADMIN_BUNDLE = '\n'.join([
    '// ---- admin: src/admin/dogubox-funnel.js ----', _mod('src/admin/dogubox-funnel.js'),
    '// ---- admin: src/admin/dogubox-analytics.js ----', _mod('src/admin/dogubox-analytics.js'),
    'const ADMIN_CSS = ' + json.dumps((ROOT / 'src/admin/ui.css').read_text(encoding='utf-8'), ensure_ascii=False) + ';',
    'const ADMIN_UI_FUNNEL = ' + json.dumps((ROOT / 'src/admin/ui-funnel.js').read_text(encoding='utf-8'), ensure_ascii=False).replace('</', '<\\/') + ';',
    'const ADMIN_UI_ANALYTICS = ' + json.dumps((ROOT / 'src/admin/ui-analytics.js').read_text(encoding='utf-8'), ensure_ascii=False).replace('</', '<\\/') + ';',
    '// ---- admin: src/admin/admin.js ----', (ROOT / 'src/admin/admin.js').read_text(encoding='utf-8'),
    '// ---- qna: src/qna/qna.js ----', (ROOT / 'src/qna/qna.js').read_text(encoding='utf-8'),
    '// ---- user: src/user/user-api.js ----', (ROOT / 'src/user/user-api.js').read_text(encoding='utf-8'),
    (ROOT / 'src/realtime/kw-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/shop-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/rank-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/yt-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/brank-api.js').read_text(encoding='utf-8'),
    'const BLOG_SHELL = ' + json.dumps(BLOG_SHELL, ensure_ascii=False).replace('</', '<\\/') + ';',
    'const QNA_SHELL = ' + json.dumps(QNA_SHELL, ensure_ascii=False).replace('</', '<\\/') + ';',
    'const BLOG_TOOLS = ' + json.dumps(BLOG_TOOLS, ensure_ascii=False) + ';',
    'const BLOG_EXIST = ' + json.dumps(BLOG_EXIST, ensure_ascii=False) + ';',
    'const BLOG_IDXN_KEY = ' + json.dumps(BLOG_IDXN_KEY) + ';',
    (ROOT / 'src/blog/blog.js').read_text(encoding='utf-8'),
    'const PAGE_HASH = ' + json.dumps({k: hashlib.sha1(v.encode('utf-8')).hexdigest()[:12] for k, v in pages.items() if not k.startswith('/admin')}, ensure_ascii=False) + ';',
    (ROOT / 'src/seo/seo.js').read_text(encoding='utf-8'), ''])
assert worker.count('export default {') == 1
worker = worker.replace('export default {', ADMIN_BUNDLE + 'export default {', 1)
I18N_RT = ('const I18N_JS = ' + json.dumps(I18N_JS, ensure_ascii=False) + ';\nconst I18N_CACHE = {};\n'
    'function i18nAsset(p) { let t = I18N_CACHE[p]; if (!t) { const [base, ed] = I18N_JS[p], src = ASSETS[base][1]; const out = []; let i = 0;'
    ' for (const [a, b, lit] of ed) { out.push(src.slice(i, a), lit); i = b; } out.push(src.slice(i)); t = I18N_CACHE[p] = out.join("").replace(/toLocaleString\\(\'ko-KR\'\\)/g, "toLocaleString()"); }'
    ' return new Response(t, {headers: {"content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff"}}); }\n')
worker = worker.replace('export default {', I18N_RT + 'export default {', 1)
worker = worker.replace("    if (ASSETS[p]) return", "    if (I18N_JS[p]) return i18nAsset(p);\n    if (ASSETS[p]) return", 1)
(ROOT / 'deploy').mkdir(exist_ok=True); (ROOT / 'deploy' / 'worker.js').write_text(worker, encoding='utf-8')
print('pages:', list(pages.keys()), 'worker bytes:', len(worker.encode('utf-8')))
