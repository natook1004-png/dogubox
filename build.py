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
# 2026-11-19 장부 ERP 안에서만 쓰는 화면: 페이지는 만들되(근로자 링크·장부 안 창) 도구 목록·업무 서식·검색·사이트맵에는 넣지 않는다
ERP_ONLY = {'attend'}
TOOLS_ALL = tools
tools = [t for t in tools if t['slug'] not in ERP_ONLY]
C = site['color']

# 2026-11-03 파비콘(6안 반짝 강조): 흰 타일·남색 테두리·남색 '도'·빨간 반짝 (블랙한산스 OFL 윤곽선)
FAV = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="1" y="1" width="98" height="98" rx="22" fill="#fff" stroke="#dde3ec" stroke-width="2"/><rect x="10" y="10" width="80" height="80" rx="13" fill="none" stroke="#111827" stroke-width="7"/><path d="M39.86 44.66V35.93H72.68V25.92H27.32V54.67H72.68V44.66ZM56.94 64.07V56.67H44.4V64.07H25.99V74.08H74.01V64.07Z" fill="#111827"/><path d="M79 8 l4-6 M88 13 l7-3" stroke="#d0281c" stroke-width="5" stroke-linecap="round"/></svg>'
# 2026-11-03 로고(6안 반짝 강조): 흰 타일·남색 테두리·남색 정자 도구/박스 2×2·빨간 반짝. 헤더·번역 페이지 공통
LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="30" height="30" aria-hidden="true" focusable="false"><rect x=".75" y=".75" width="98.5" height="98.5" rx="22" fill="#fff" stroke="#dde3ec" stroke-width="1.5"/><rect x="11" y="11" width="78" height="78" rx="11" fill="none" stroke="#111827" stroke-width="4.5"/><path d="M28.78 31.01V26.94H44.06V22.28H22.94V35.67H44.06V31.01ZM36.73 40.06V36.61H30.89V40.06H22.31V44.72H44.69V40.06Z" fill="#111827"/><path d="M69.24 26.51V32.35H74.74L75.05 21.85H53.95V26.51ZM67.41 39.34V45.15H61.56V39.34H53.33V34.68H75.67V39.34Z" fill="#111827"/><path d="M43.21 52.69H37.4V67.76H43.21V62.64H45.54V57.98H43.21ZM21.46 53V67.45H35.29V53H29.48V55.71H27.3V53ZM27.3 62.79V60.37H29.48V62.79ZM43.21 76.31V69.01H22.08V73.67H37.4V76.31Z" fill="#111827"/><path d="M64.5 62.08Q62.79 64.38 60.23 65.77Q57.66 67.17 54.56 67.42L53.31 63.07Q55.68 62.92 57.51 61.61Q59.34 60.31 60.41 58.11Q61.49 55.92 61.58 53.16H67.42Q67.51 55.92 68.59 58.11Q69.66 60.31 71.49 61.61Q73.32 62.92 75.69 63.07L74.44 67.42Q71.34 67.17 68.77 65.77Q66.21 64.38 64.5 62.08ZM53.31 75.84V71.18H75.69V75.84Z" fill="#111827"/><path d="M80 7 l4-6 M88.5 12 l7-3 M87 20 l8 1" stroke="#d0281c" stroke-width="3.6" stroke-linecap="round"/></svg>'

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
html{scroll-padding-top:72px}@media(max-width:760px){html{scroll-padding-top:150px}}
.yh-top .in{max-width:1200px;padding:10px 16px}
.yh-logo{color:#fff}
.yh-top nav{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}.yh-top nav::-webkit-scrollbar{display:none}
.yh-top nav a{color:#cbd5e1;margin:0;padding:7px 10px;border-radius:8px;font-size:14px;font-weight:600}
.yh-top nav a:hover,.yh-top nav a:focus-visible{color:#fff;background:rgba(255,255,255,.1)}
.yh-top nav a.k{color:#fff;background:var(--c)}.yh-top nav a.k:hover{filter:brightness(1.08);background:var(--c)}
@media(max-width:720px){.yh-top .in{flex-wrap:wrap;gap:6px}.yh-top nav{margin-left:0;width:100%%;flex-wrap:wrap;overflow:visible;row-gap:4px}.yh-top nav a{font-size:13px;padding:6px 9px}}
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
DRAFT_SKIP = {'ledger', 'attend'}
PASTE_SKIP = {'ledger', 'attend'}  # 2026-11-19 복사한 사진·파일 Ctrl+V 붙여넣기(assets/paste.js). 장부는 자체 붙여넣기  # 2026-11-18 무료 도구 임시저장(assets/draft.js). 장부는 자체 임시저장, 출퇴근은 현장 공용 휴대폰이라 뺀다
TOOL_FOOT = {'attend': '현장 설정과 출퇴근 기록(이름·사진·특이사항)은 브라우저에서 암호화된 뒤 암호문만 180일간 보관되고, 열쇠는 링크에만 있어 운영자도 읽을 수 없습니다. 위치(GPS)와 주민등록번호는 받지 않습니다.', 'labor-contract': '작성 내용은 브라우저 안에서 처리됩니다. 서명 링크를 만든 경우에만 계약서와 서명이 브라우저에서 암호화된 뒤 암호문만 30일간 보관되고, 열쇠는 링크에만 있어 운영자도 읽을 수 없습니다. 주민등록번호는 받지 않습니다.'}
FORM_CORE = ['ledger', 'quotation', 'transaction-statement', 'purchase-order', 'photo-sheet', 'business-nameplate', 'labor-contract', 'resignation-letter', 'leave-request', 'incident-report', 'employment-certificate', 'career-certificate', 'loan-agreement', 'power-of-attorney', 'written-apology', 'certified-letter']
NAV4 = [('e', '/ledger/', '장부 ERP'), ('f', '/forms/', '업무 서식'), ('t', '/tools/', '문서 도구'), ('k', '/realtime/', '키워드 분석'), ('g', '/blog/', '가이드')]
def main_nav(path):
    seg = (path or '/').strip('/').split('/')[0]
    t = BYSLUG0.get(seg) if 'BYSLUG0' in globals() else None
    on = ('e' if seg == 'ledger' else 'f' if seg == 'forms' or (t and t['category'] == '문서') else 'k' if seg in ('keyword', 'realtime') else
          'g' if seg in ('guide', 'blog') else 'q' if seg == 'qna' else 't' if seg == 'tools' or seg.endswith('-tools') or t else '')
    return (''.join(f'<a class="m{" on" if k == on else ""}" href="{h}"' + (' aria-current="page"' if h == path else '') + f'>{n}</a>' for k, h, n in NAV4)
            + '<a class="s' + (' on' if on == 'q' else '') + '" href="/qna/"' + (' aria-current="page"' if path == '/qna/' else '') + '>Q&amp;A</a><a class="s" href="/keyword/saved/">☆ 관심</a>')
NAV_CSS = ('.yh-top nav a.m{color:#e2e8f0;font-size:15px;font-weight:700;padding:7px 12px}.yh-top nav a.m.on{color:#fff;background:var(--c)}'
           '.yh-top nav a.s{color:#94a3b8;font-weight:500;font-size:13px}.yh-top nav a.s.on{color:#fff;font-weight:700;text-decoration:underline;text-underline-offset:4px}.yh-top nav a.m+a.s{margin-left:8px}'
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
SEARCH_CSS = ('.yh-sf{position:relative;display:flex;align-items:center;flex:0 1 460px;min-width:0;height:40px;margin:0 4px 0 10px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.16);border-radius:12px;transition:background .15s,border-color .15s}'
    '.yh-sf:focus-within{background:#fff;border-color:#fff}'
    '.yh-sf select{appearance:none;-webkit-appearance:none;font:inherit;font-size:13px;font-weight:600;color:#cbd5e1;background:transparent url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 10 6%27%3E%3Cpath d=%27M1 1l4 4 4-4%27 fill=%27none%27 stroke=%27%2394a3b8%27 stroke-width=%271.6%27/%3E%3C/svg%3E") no-repeat right 9px center/10px 6px;border:0;border-right:1px solid rgba(255,255,255,.16);height:100%;padding:0 26px 0 12px;cursor:pointer;border-radius:12px 0 0 12px;outline-offset:-3px}'
    '.yh-sf:focus-within select{color:#475569;border-right-color:#e2e8f0}.yh-sf select option{color:#172033}'
    '.yh-sf input{flex:1;min-width:0;height:100%;border:0;background:none;color:#fff;font:inherit;font-size:14px;padding:0 10px;outline:none}.yh-sf input::placeholder{color:#94a3b8}.yh-sf:focus-within input{color:#172033}'
    '.yh-sf input::-webkit-search-cancel-button{display:none}'
    '.yh-sf>button{display:grid;place-items:center;width:40px;height:100%;border:0;background:none;color:#cbd5e1;cursor:pointer;border-radius:0 12px 12px 0}.yh-sf:focus-within>button{color:#172033}'
    '.yh-sf svg,.yh-sbtn svg{width:18px;height:18px}'
    '.yh-sl{position:absolute;top:calc(100% + 8px);left:0;width:max(100%,min(480px,calc(100vw - 24px)));background:#fff;border:1px solid #e3e6ea;border-radius:16px;box-shadow:0 22px 50px rgba(15,23,42,.22);padding:8px;max-height:min(70vh,560px);overflow:auto;z-index:60;color:#172033;text-align:left}'
    '.yh-sl[hidden]{display:none}.yh-sl .gh{font-size:11.5px;font-weight:700;color:#8a93a3;margin:8px 10px 4px;letter-spacing:.04em}'
    '.it{display:flex;align-items:center;gap:11px;padding:8px 10px;border-radius:10px;text-decoration:none;color:#172033}.yh-sl .it.on,.yh-sl .it:hover,.srch-list .it:hover{background:#f3f4f6}'
    '.it .ic{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;flex:0 0 auto}.it .ic svg{width:18px;height:18px}'
    '.it .ic.erp{background:#e8edf9;color:#16213a}.it .ic.form{background:#fdeeeb;color:#c8321f}.it .ic.tool{background:#eaf0ff;color:#2f5bd3}.it .ic.kw{background:#e6f4ee;color:#13805c}.it .ic.guide{background:#fff3df;color:#b0600a}.it .ic.etc{background:#f1f2f4;color:#5d6570}'
    '.it .tx{flex:1;min-width:0;display:flex;flex-direction:column}.it .tx b{font-size:14.5px;font-weight:700}.it .tx small{font-size:12.5px;color:#6b7280;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    '.it .ct{font-size:11.5px;color:#6b7280;border:1px solid #e3e6ea;border-radius:999px;padding:1px 8px;white-space:nowrap}'
    '.yh-sl .ft{display:flex;align-items:center;gap:8px;padding:10px;margin-top:4px;border-top:1px solid #eef0f3;font-size:13.5px;font-weight:600;color:#2f5bd3;text-decoration:none;border-radius:10px}.yh-sl .ft svg:last-child{margin-left:auto}'
    '.yh-sl .ft.kw{color:#13805c;border-top:0;margin-top:0}.yh-sl .ft.on,.yh-sl .ft:hover{background:#f3f4f6}.yh-sl .none{font-size:13.5px;color:#6b7280;margin:10px}'
    '.yh-sbtn{display:none;place-items:center;width:38px;height:38px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:none;color:#e2e8f0;cursor:pointer;margin-left:auto}'
    '@media(max-width:1100px){.yh-sf{order:1;flex:1 1 280px}}'
    '@media(max-width:720px){.yh-sbtn{display:grid;order:1}.yh-top .yh-lang{margin-left:0!important}.yh-sf{display:none;order:3;flex:1 1 100%;margin:2px 0 0}.yh-top nav{order:4}.yh-top.yh-sopen .yh-sf{display:flex}.yh-sl{width:100%}.it .ct{display:none}}'
    # 터치 화면만: 누르는 칸 최소 40px (이슈 #83). 마우스 화면 모양은 그대로
    '@media(pointer:coarse){.yh-top nav a{display:inline-flex;align-items:center;min-height:40px}.yh-sbtn{width:40px;height:40px}html .hm-seg button{min-height:38px}footer nav a{display:inline-flex;align-items:center;min-height:40px}.kx-tbl input[type=checkbox]{width:22px;height:22px}}')
SEARCH_FORM = ('<form class="yh-sf" id="yh-sf" action="/search/" method="get" role="search" autocomplete="off" data-idx="/assets/sindex.json?v=__SIDX__">'
    '<select name="c" aria-label="검색 범위"><option value="">전체</option><option value="erp">장부</option><option value="form">업무 서식</option><option value="tool">문서 도구</option><option value="kw">키워드 분석</option><option value="guide">가이드</option></select>'
    '<input name="q" type="search" maxlength="40" placeholder="도구·서식 검색 (예: 견적서)" aria-label="사이트 전체 검색" role="combobox" aria-expanded="false" aria-controls="yh-sl" aria-autocomplete="list">'
    '<button type="submit" aria-label="검색"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg></button>'
    '<div class="yh-sl" id="yh-sl" role="listbox" aria-label="검색 결과" hidden></div></form>')
FOOT_DEFAULT = '무료 도구(PDF·이미지·도장 등)는 브라우저 안에서 처리되어 파일과 입력한 글이 서버로 전송·저장되지 않습니다. 키워드 분석은 입력한 키워드만 네이버 API 조회에 사용합니다.'

LEGAL = [('about', '도구박스 소개', '도구박스 운영자(바르고오르다)와 운영 원칙: 파일을 서버에 올리지 않는 무료 문서 도구 {{N_DOC}}개·계산기 {{N_CALC}}개·업무 서식 {{N_FORM}}종, 키워드 분석 데이터 출처, 블로그 작성 방식, 문의 방법을 안내합니다.'),
         ('privacy', '개인정보처리방침', '도구박스 도구는 파일과 입력한 글을 서버로 보내지 않습니다(키워드 분석 제외). 어떤 정보를 처리하고 처리하지 않는지 안내합니다.'),
         ('terms', '이용약관', '도구박스 무료 도구의 이용 조건, 결과물 확인, 책임 범위, 금지하는 이용을 안내합니다.'),
         ('licenses', '오픈소스 고지', '도구박스가 사용하는 공개 소프트웨어와 글꼴의 라이선스 목록입니다.')]


SEO = json.loads((ROOT / 'seo.json').read_text(encoding='utf-8'))
_contact_page = (SEO.get('pages') or {}).get('contact') or {}
if not str(_contact_page.get('title') or '').strip() or not str(_contact_page.get('desc') or '').strip():
    raise SystemExit('seo.json pages.contact 에 title 과 desc 가 필요합니다')
LEGAL.append(('contact', _contact_page['title'].strip(), _contact_page['desc'].strip()))
ORIGIN = 'https://' + site['primaryHost']
OG = ORIGIN + '/og.png'
HUB_OF = {h['cat']: h for h in SEO['hubs']}
GUIDES_RAW = json.loads((ROOT / 'guides.json').read_text(encoding='utf-8')) if (ROOT / 'guides.json').exists() else []
GUIDES = GUIDES_RAW
GUIDE_NAV = '<a href="/guide/">가이드</a>' if GUIDES else ''
exec((ROOT / 'i18n' / 'lang_head.py').read_text(encoding='utf-8'))


def ld_dump(obj):
    return json.dumps(obj, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')


HEAD_ANALYTICS = (
    '<script async src="https://www.googletagmanager.com/gtag/js?id=G-FD5SMHZZT3"></script>'
    '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}'
    'gtag("js",new Date());gtag("config","G-FD5SMHZZT3");</script>'
    '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5028864970655759" crossorigin="anonymous"></script>'
)


def page(title, desc, body, path, kind='tool', extra_ld=None, tail='', foot=None, wide=False):
    t = html.escape(title)
    d = html.escape(desc)
    if kind == 'home':
        lds_obj = [
            {"@context": "https://schema.org", "@type": "WebSite", "name": site['name'], "alternateName": ["dogubox.kr", "도구박스.kr", "도구박스 장부", "dogubox"], "url": ORIGIN + '/', "inLanguage": "ko", "description": desc},
            {"@context": "https://schema.org", "@type": "Organization", "name": site['name'], "url": ORIGIN + '/', "logo": OG},
        ]
    elif kind == 'guide':
        lds_obj = []
    elif kind == 'doc':
        lds_obj = [{"@context": "https://schema.org", "@type": "WebPage", "name": title, "description": desc, "url": ORIGIN + path, "inLanguage": "ko"}]
    else:
        lds_obj = [{"@context": "https://schema.org", "@type": "WebApplication", "name": title, "description": desc,
                    "url": ORIGIN + path, "inLanguage": "ko", "isAccessibleForFree": True, "browserRequirements": "Requires JavaScript",
                    "publisher": {"@type": "Organization", "name": site.get('operator') or site['name']},
                    "applicationCategory": "UtilitiesApplication", "operatingSystem": "Web",
                    "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"}}]
    lds_obj += [x for x in (extra_ld or []) if x]
    ld_html = ''.join(f'<script type="application/ld+json">{ld_dump(x)}</script>' for x in lds_obj)
    return f"""<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>if(/[?&]embed=1(&|$)/.test(location.search))document.documentElement.className+=" embed"</script><style>html.embed .yh-top,html.embed footer,html.embed .yh-bc,html.embed .yh-after,html.embed .g-toc{{display:none!important}}html.embed body{{background:#fff}}</style>
<title>{t}</title>
<link rel="canonical" href="{ORIGIN}{path}"><meta property="og:url" content="{ORIGIN}{path}">
<meta name="description" content="{d}">
<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest"><meta name="theme-color" content="#111827">
<meta property="og:type" content="{'article' if kind == 'guide' else 'website'}"><meta property="og:site_name" content="{html.escape(site['name'])}"><meta property="og:title" content="{t}"><meta property="og:description" content="{d}"><meta property="og:locale" content="ko_KR">
{hreflang_links(path)}
<meta property="og:image" content="{OG}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
{ld_html}
<style>{CSS}{NAV_CSS}{SEARCH_CSS}{LANG_CSS}{TOOL_ICON_CSS}</style>
{HEAD_ANALYTICS}
</head><body{' class="pg-home"' if kind == 'home' else ''}>
<header class="yh-top"><div class="in"><a class="yh-logo" href="/">{LOGO_SVG}{html.escape(site['name'])}</a>{SEARCH_FORM}<button type="button" class="yh-sbtn" aria-label="검색 열기" aria-controls="yh-sf" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg></button><nav aria-label="주 메뉴">{main_nav(path)}</nav>{lang_menu(path)}</div></header>
<main{' class="wide"' if wide or kind == 'home' else ''}>
{body}
</main>
<footer><div class="in">{foot or FOOT_DEFAULT} · {html.escape(site['name'])} · 운영 {html.escape(site.get('operator', ''))}
<nav><a href="/about/">소개</a><a href="/contact/">문의</a><a href="/blog/">블로그</a><a href="/qna/">Q&amp;A</a><a href="/privacy/"><b>개인정보처리방침</b></a><a href="/terms/">이용약관</a><a href="/licenses/">오픈소스 고지</a></nav></div></footer>
<script src="/assets/search.js?v={ASSET_VER['search.js']}" defer></script><script>(function(){{var h=document.querySelector('.yh-top'),d=document.documentElement;function s(){{if(h)d.style.scrollPaddingTop=(h.offsetHeight+8)+'px'}}s();addEventListener('resize',s);var id=location.hash.slice(1);if(id&&/^[\w-]+$/.test(id)){{var t=document.getElementById(id);if(t)t.scrollIntoView()}}}})()</script>{tail}{LANG_JS}</body></html>
"""


# ---- 2026-11-05 도구 아이콘: 한자·글자 → 픽토그램(선 아이콘) (사용자 요청 "한문 픽토로 변경") ----
_DOC = '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/>'
_IMG = '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m21 15.5-5-5L5.5 19.5"/>'
_LOCK = '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/>'
_DROP = '<path d="M12 3.5s-6 6.6-6 10.5a6 6 0 0 0 12 0c0-3.9-6-10.5-6-10.5z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>'
TOOL_PICTO = {
    'calc': '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><rect x="8" y="5.5" width="8" height="4" rx="1"/><path d="M8.5 13h.1M12 13h.1M15.5 13h.1M8.5 16.5h.1M12 16.5h.1M15.5 16.5h.1"/>',
    'ledger': '<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><path d="M8 3v18M11.5 8h5.5M11.5 12h5.5M11.5 16h3.5"/>',
    'dojang': '<path d="M9.5 3.5h5l-1 7h-3z"/><path d="M5 13.5h14a1 1 0 0 1 1 1V17H4v-2.5a1 1 0 0 1 1-1zM6 20.5h12"/>',
    'business-nameplate': '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M7 10.5h10M8.5 14h7"/><path d="M5 8.6v.1M19 8.6v.1M5 15.3v.1M19 15.3v.1"/>',
    'quotation': _DOC + '<rect x="8" y="11" width="8" height="7" rx="1"/><path d="M10 13.5h4M10 15.9h.1M12 15.9h.1M14 15.9h.1"/>',
    'transaction-statement': '<path d="M6 2.5h12v19l-3-2-3 2-3-2-3 2z"/><path d="M9 7.5h6M9 11.5h6M9 15.5h3.5"/>',
    'purchase-order': '<path d="M3 4h2.5l2 11h10.5l2-8H6.3"/><circle cx="9.5" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    'resignation-letter': '<path d="M13 3.5H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h7"/><path d="m16 8.5 4 3.5-4 3.5M20 12h-9"/>',
    'leave-request': '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/><path d="m9 14.5 2 2 4-4"/>',
    'incident-report': '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
    'employment-certificate': '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="2"/><path d="M5.5 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14 10h4M14 13.5h3"/>',
    'career-certificate': '<rect x="3" y="7.5" width="18" height="12.5" rx="2"/><path d="M8.5 7.5v-2A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5v2M3 12.5h18M10.5 12.5v2h3v-2"/>',
    'loan-agreement': '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
    'power-of-attorney': '<circle cx="7" cy="9" r="2.5"/><path d="M3 19c.5-2.6 2-4 4-4s3.5 1.4 4 4"/><circle cx="17" cy="9" r="2.5"/><path d="M13 19c.5-2.6 2-4 4-4s3.5 1.4 4 4M10 4.5h4.5M13 3l1.5 1.5L13 6"/>',
    'written-apology': '<path d="M4 5.5h16v10H9l-4 3.5V5.5z"/><path d="M8 9.5h8M8 12.5h5"/>',
    'certified-letter': '<path d="M21.5 11V7a2 2 0 0 0-2-2h-15a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2H12"/><path d="m3 6.5 9 6.5 9-6.5"/><path d="m15.5 18 2 2 4-4"/>',
    'char-count': '<path d="M3.5 18 7.5 6h1.5l4 12M5 14h6"/><path d="M16 6.5l-1 11M20 6.5l-1 11M14.5 10h6.5M14 14h6.5"/>',
    'sign': '<path d="M3 16c2.5-4 4-9 6-9 1.5 0-1 8 1 8 1.4 0 2.2-3 3.5-3 1 0 .8 2 2 2 .8 0 1.5-.6 2-1.2"/><path d="M3 20.5h18"/>',
    'pdf-merge': '<rect x="3" y="3" width="7.5" height="9.5" rx="1.2"/><rect x="13.5" y="3" width="7.5" height="9.5" rx="1.2"/><path d="M6.8 12.5v1.8a1.5 1.5 0 0 0 1.5 1.5h7.4a1.5 1.5 0 0 0 1.5-1.5v-1.8M12 15.8V21m-2.2-2.2L12 21l2.2-2.2"/>',
    'pdf-split': '<rect x="8" y="2.5" width="8" height="8.5" rx="1.2"/><path d="M12 11v2m0 0-5 3M12 13l5 3"/><rect x="3" y="16" width="7" height="5.5" rx="1"/><rect x="14" y="16" width="7" height="5.5" rx="1"/>',
    'pdf-organize': '<rect x="3.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.2"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.2"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.2"/>',
    'pdf-compress': '<path d="M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3M4 12h16"/>',
    'pdf-sign': '<path d="M13 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21H11"/><path d="M8.5 8h6M8.5 11.5h4"/><path d="m14 20 .5-2.5 5-5a1.4 1.4 0 0 1 2 2l-5 5z"/>',
    'pdf-watermark': _DROP,
    'image-to-pdf': _DOC + '<circle cx="9.7" cy="12.3" r="1.3"/><path d="m7.5 18 3.2-3.2 2 2 1.4-1.4L16.5 18"/>',
    'pdf-to-image': _IMG,
    'pdf-to-text': _DOC + '<path d="M8.5 11.5h7M12 11.5v6"/>',
    'pdf-unlock': _LOCK + '<path d="M8 10.5V7a4 4 0 0 1 7.6-1.7M12 14.5v2"/>',
    'pdf-protect': _LOCK + '<path d="M8 10.5V7a4 4 0 0 1 8 0v3.5M12 14.5v2"/>',
    'pdf-to-word': _DOC + '<path d="M8.5 12h7M8.5 15h7M8.5 18h4"/>',
    'word-to-pdf': _DOC + '<path d="M8 15h7.5M13 12.5l2.5 2.5-2.5 2.5"/>',
    'pdf-to-ppt': '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8.5 20.5h7M7 12.5l3-3 2.5 2 4-4"/>',
    'hwp-to-pdf': '<path d="M8 3.5h8.5L20 7v11a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 18V5A1.5 1.5 0 0 1 8 3.5z"/><path d="M6.5 7H5a1.5 1.5 0 0 0-1.5 1.5v11A1.5 1.5 0 0 0 5 21h9"/><path d="M10 10h6M10 13.5h6M10 17h3"/>',
    'pdf-to-excel': '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 4v16"/>',
    'excel-to-pdf': _DOC + '<path d="M8 11.5h8v6H8zM8 14.5h8M11.5 11.5v6"/>',
    'stamp-transparent': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5" stroke-dasharray="2 2.2"/>',
    'remove-background-color': '<path d="m4 20 10-10M13 9l2 2"/><path d="M17 3v3M15.5 4.5h3M20 9v2M19 10h2M10 4v2M9 5h2"/>',
    'image-convert': '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>',
    'heic-to-jpg': '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3M9.5 12l2-2 1.5 1.5 1-1 .8.8"/>',
    'image-viewer': '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
    'image-compress': '<path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"/>',
    'image-resize': '<path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6"/>',
    'image-crop': '<path d="M6 2.5V18h15.5M2.5 6H18v15.5"/>',
    'attend': '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 3h5M12 3v2.5"/>',
    'labor-contract': '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8 12h8M8 15.5h4"/><path d="M12.5 18.5c1-1.4 1.8-1.6 2.3-.6.4.8 1 .9 1.7.1"/>',
    'photo-sheet': '<rect x="3.5" y="3" width="17" height="18" rx="2"/><rect x="6.5" y="6" width="11" height="7" rx="1"/><path d="m7 12 3-3 2.5 2.5L14 10l3 3M6.5 16h11M6.5 18.5h7"/>',
    'image-dpi': '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M9 3.5v17M15 3.5v17M3.5 9h17M3.5 15h17"/>',
    'image-watermark': '<circle cx="12" cy="12" r="8.5"/><path d="M14.8 9.5a3.5 3.5 0 1 0 0 5"/>',
    'exif-remove': '<path d="M12 21s-6.5-5.7-6.5-11a6.5 6.5 0 0 1 13 0c0 5.3-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/><path d="M4 4l16 16"/>',
    'svg-to-png': '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M7.5 16.5l9-9M8 18h8a2 2 0 0 0 2-2V8"/>',
    'gif-maker': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4"/>',
    # 기타 카드(실시간 분석·가이드)
    '_blog': '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M13.5 8.5l3 3"/>',
    '_shop': '<path d="M5 8h14l-1.2 11.2a1.5 1.5 0 0 1-1.5 1.3H7.7a1.5 1.5 0 0 1-1.5-1.3z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    '_yt': '<rect x="2.5" y="5" width="19" height="14" rx="3.5"/><path d="M10 9v6l5-3z"/>',
    '_cmp': '<path d="M12 4v16M7 20h10M4 8h16M4 8l-2 6a3 3 0 0 0 4 0zM20 8l-2 6a3 3 0 0 0 4 0z"/>',
    '_guide': '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
}
TOOL_TONE = {'문서': 'tf', 'PDF': 'tp', '변환': 'tc', '이미지': 'ti', '글쓰기': 'tw', '계산기': 'ti'}
def tool_svg(key):
    return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" '
            f'aria-hidden="true" focusable="false">{TOOL_PICTO.get(key, TOOL_PICTO["_guide"])}</svg>')
def tool_icon(t):
    tone = 'te' if t['slug'] == 'ledger' else TOOL_TONE.get(t['category'], 'tf')
    return f'<i class="{tone}">{tool_svg("calc" if t["category"] == "계산기" and t["slug"] not in TOOL_PICTO else t["slug"])}</i>'
TOOL_ICON_CSS = ('.yh-card i svg{width:20px;height:20px}.yh-card i.tf{background:#fdeeeb;color:#c8321f}.yh-card i.tp{background:#eaf0ff;color:#2f5bd3}'
                 '.yh-card i.tc{background:#fff3df;color:#b0600a}.yh-card i.ti{background:#e6f4ee;color:#13805c}.yh-card i.tw{background:#f1edfb;color:#6c46c9}.yh-card i.te{background:#e8edf9;color:#16213a}'
                 'body.pg-home .yh-card i.tf{background:#fdeeeb;color:#c8321f}body.pg-home .yh-card i.tp{background:#eaf0ff;color:#2f5bd3}body.pg-home .yh-card i.tc{background:#fff3df;color:#b0600a}'
                 'body.pg-home .yh-card i.ti{background:#e6f4ee;color:#13805c}body.pg-home .yh-card i.tw{background:#f1edfb;color:#6c46c9}body.pg-home .yh-card i.te{background:#e8edf9;color:#16213a}')

def card(t):
    return (f'<a class="yh-card" href="/{t["slug"]}/">{tool_icon(t)}'
            f'<div><b>{html.escape(t["short"])}</b><span>{html.escape(t.get("card") or t["desc"])}</span></div></a>')


def crumbs(items):
    """items: [(name, path or None)] -> (html, BreadcrumbList ld)"""
    parts = []
    for i, (n, p) in enumerate(items):
        parts.append(f'<a href="{p}">{html.escape(n)}</a>' if p and i < len(items) - 1 else html.escape(n))
    ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": ORIGIN + p} for i, (n, p) in enumerate(items) if p]}
    return '<nav class="yh-bc" aria-label="현재 위치">' + '<span>›</span>'.join(parts) + '</nav>', ld


def seo_extras(after, S):
    """seo.json tools.<slug>의 intro·steps·faq를 사용법 본문에 넣는다.
    - intro·steps: 본문에 'N단계' 제목이 이미 있으면 넣지 않는다(같은 내용 중복 방지).
    - faq: 같은 질문(공백·문장부호 무시)이 없을 때만 '자주 묻는 질문' 끝에 붙인다 → faq_ld가 FAQPage에 함께 담는다."""
    if not S: return after
    norm = lambda x: re.sub(r'[\s?.!·,]', '', re.sub(r'<[^>]+>', '', x))
    has_steps = bool(re.search(r'<h2[^>]*>[^<]*\d단계', after))
    top = ''
    if S.get('intro') and not has_steps: top += f'<p>{S["intro"]}</p>'
    if S.get('steps') and not has_steps:
        top += '<h2 id="steps">사용 순서</h2><ol>' + ''.join(f'<li>{x}</li>' for x in S['steps']) + '</ol>'
    seen = {norm(q) for q in re.findall(r'<p><b>(.+?)</b><br>', after, flags=re.S)}
    items = ''.join(f'<p><b>{f["q"]}</b><br>{f["a"]}</p>' for f in S.get('faq', []) if f.get('q') and f.get('a') and norm(f['q']) not in seen)
    if items:
        i = after.find('<h2 id="faq">')
        if i < 0: after = after + '<h2 id="faq">자주 묻는 질문</h2>' + items
        else:
            j = after.find('<h2', i + 5)
            if j < 0: j = after.find('<div class="g-end"', i + 5)
            after = after + items if j < 0 else after[:j] + items + after[j:]
    return top + after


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
def cat_head(c, seal=False):
    # 2026-11-27: '문서' 분류는 업무 서식+도장·명판·서명 묶음이라 '문서 도구'(PDF·이미지 등)와 헷갈리지 않게 이름을 바꿔 보인다
    if c == '문서':
        return '<a href="/stamp-sign-tools/">도장·서명</a>' if seal else '<a href="/forms/">업무 서식·도장</a>'
    h = HUB_OF.get(c)
    return f'<a href="/{h["slug"]}/">{html.escape(c)} 도구</a>' if h else f'{html.escape(c)} 도구'
sections = ''.join(
    f'<h2 class="yh-cat">{cat_head(c)} <small>{sum(1 for t in tools if t["category"] == c)}개</small></h2>'
    f'<div class="yh-cards">{"".join(card(t) for t in tools if t["category"] == c)}</div>'
    for c in cats if any(t['category'] == c for t in tools))
def gcard_home(g):
    return (f'<a class="yh-card" href="/guide/{g["slug"]}/"><i class="tw">{tool_svg("_guide")}</i><div><b>{html.escape(g["h1"])}</b><span>{html.escape(g.get("card") or g["desc"])}</span></div></a>')
BYSLUG0 = {t['slug']: t for t in tools}
RECENT_JS = "<script>try{var k='dgb_recent',s=%s,a=JSON.parse(localStorage.getItem(k)||'[]');a=[s].concat(a.filter(function(x){return x!==s})).slice(0,8);localStorage.setItem(k,JSON.stringify(a))}catch(e){}</script>"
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
YT_CATS = [('0', '전체'), ('10', '음악'), ('20', '게임'), ('24', '엔터테인먼트'), ('17', '스포츠'), ('25', '뉴스·정치'), ('22', '인물·블로그'), ('23', '코미디'), ('26', '노하우·스타일'), ('27', '교육'), ('28', '과학기술'), ('1', '영화·애니'), ('2', '자동차'), ('15', '동물')]
BLOG_CATS = [('life', '생활·살림'), ('food', '맛집·요리'), ('travel', '여행'), ('health', '건강·운동'), ('parent', '육아·교육'), ('beauty', '뷰티·패션'), ('it', 'IT·디지털'), ('money', '재테크·경제'), ('car', '자동차'), ('pet', '반려동물')]
EXKW = ['캠핑의자', '가습기', '텀블러', '다이어트 도시락', '전기요금']
# ---- 2026-11-05 홈 개편 (사용자: 상단 검색창·왼쪽 카테고리 바·장부 가로 카드·4대 분류·픽토그램·쇼핑 TOP5, Grok 느낌) ----
PICTO = {
    'home': '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    'erp': '<rect x="3.5" y="3" width="17" height="18" rx="2.5"/><path d="M8 3v18M11.5 8h5.5M11.5 12h5.5M11.5 16h3.5"/>',
    'form': '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13h7M8.5 16.5h4.5"/>',
    'tool': '<path d="M3.5 9h17v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z"/><path d="M8.5 9V6.5A1.5 1.5 0 0 1 10 5h4a1.5 1.5 0 0 1 1.5 1.5V9M3.5 13.5h17M10.5 13.5v2h3v-2"/>',
    'kw': '<path d="M3.5 20.5h17"/><path d="M6.5 17v-4M11 17V8.5M15.5 17v-6M20 17V5"/>',
    'pdf': '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8 13.5h8M8 17h5"/>',
    'image': '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m21 15.5-5-5L5.5 19.5"/>',
    'convert': '<path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5"/>',
    'stamp': '<path d="M9.5 3.5h5l-1 7h-3z"/><path d="M5 13.5h14a1 1 0 0 1 1 1V17H4v-2.5a1 1 0 0 1 1-1zM6 20.5h12"/>',
    'text': '<path d="M5 19 10.5 5h3L19 19M7.5 13.5h9"/>',
    'star': '<path d="m12 3.5 2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/>',
    'qna': '<path d="M4 5.5h16v10H9l-4 3.5V5.5z"/><path d="M9.5 9a2.5 2.5 0 1 1 3 2.4c-.6.2-1 .7-1 1.3M11.5 14v.2"/>',
    'search': '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
    'menu': '<path d="M4 6h16M4 12h16M4 18h16"/>',
    'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'check': '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    'calc': '<rect x="5" y="2.5" width="14" height="19" rx="2.5"/><rect x="8" y="5.5" width="8" height="4" rx="1"/><path d="M8.5 13h.1M12 13h.1M15.5 13h.1M8.5 16.5h.1M12 16.5h.1M15.5 16.5h.1"/>',
    'fire': '<path d="M12 21c4 0 6.5-2.7 6.5-6.2 0-3.6-2.6-5.6-3.8-8.8-1.6 2-2 3.3-2.3 5-1.2-1.2-2-2.6-2.2-4.5C7.4 8.4 5.5 11 5.5 14.8 5.5 18.3 8 21 12 21z"/>',
}
def picto(k, cls='pi'):
    return (f'<svg class="{cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
            f'stroke-linejoin="round" aria-hidden="true" focusable="false">{PICTO.get(k, "")}</svg>')
CAT_PICTO = {'PDF': 'pdf', '이미지': 'image', '변환': 'convert', '문서': 'stamp', '글쓰기': 'text', '계산기': 'calc'}
_SEAL_N = sum(1 for s in ('dojang', 'sign') if any(t['slug'] == s for t in tools))
_FORM_N = sum(1 for s in FORM_CORE if s != 'ledger' and any(t['slug'] == s for t in tools))
CAT_TILES = ''.join(f'<a class="yh-card" href="{u}"><i>{picto(CAT_PICTO.get(c, "tool"))}</i><div><b>{n}</b><span>{(_SEAL_N if c == "문서" else sum(1 for t in tools if t["category"] == c))}개<em> · {d}</em></span></div></a>'
    for c, n, u, d in [('PDF', 'PDF', '/pdf-tools/', '합치기·용량'), ('이미지', '이미지', '/image-tools/', '변환·용량·자르기'),
                       ('변환', '변환', '/convert-tools/', '워드·엑셀·한글'), ('문서', '도장·서명', '/stamp-sign-tools/', '도장·전자서명'),
                       ('글쓰기', '글쓰기', '/char-count/', '글자수 세기'), ('계산기', '계산기', '/calculators/', '퇴직금·실업급여·4대보험')] if any(t['category'] == c for t in tools)) + (
    f'<a class="yh-card" href="/forms/"><i>{picto("form")}</i><div><b>업무 서식</b><span>{_FORM_N}종<em> · 견적서·근로계약서·사직서</em></span></div></a>')
HOME_JS = ("<script>(function(){var T=" + json.dumps({t['slug']: [t['short'], tool_icon(t), t.get('card') or t['desc']] for t in tools}, ensure_ascii=False).replace('</', '<\\/') + ";"
    "function esc(s){return String(s).replace(/[&<>\"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c];});}"
    "try{var rc=JSON.parse(localStorage.getItem('dgb_recent')||'[]').filter(function(s){return T[s];});"
    "if(rc.length){document.getElementById('yh-rc-list').innerHTML=rc.map(function(s){var x=T[s];return '<a class=\"yh-card\" href=\"/'+s+'/\">'+x[1]+'<div><b>'+esc(x[0])+'</b><span>'+esc(x[2])+'</span></div></a>';}).join('');document.getElementById('yh-rc').hidden=false;}"
    "document.getElementById('yh-rc-clear').addEventListener('click',function(){try{localStorage.removeItem('dgb_recent');}catch(e){}document.getElementById('yh-rc').hidden=true;});}catch(e){}"
    "})();</script>")
HOME_CSS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'
    '<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;600;700&display=swap" rel="stylesheet"><style>'
    'body.pg-home{background:#f5f4f0}body.pg-home main.wide{max-width:1280px;padding-top:18px}'
    '.hm{--hb:#f5f4f0;--hc:#fff;--hi:#1b1f27;--hm:#6b7280;--hl:#e8e5dd;--hl2:#efede7;--hp:#16213a;--hs:#111a2e;--hs2:#1a2540;--hst:#a9b3c7;--hr:#c8321f;--hrb:#fdeeeb;--hg:#13805c;--hgb:#e6f4ee;--ha:#b0600a;--hab:#fff3df;--hbl:#2f5bd3;--hbb:#eaf0ff;'
    '--sh:0 1px 2px rgba(17,24,39,.04),0 6px 20px rgba(17,24,39,.05);font-family:"IBM Plex Sans KR",-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;color:var(--hi);'
    'display:grid;grid-template-columns:232px minmax(0,1fr);gap:22px;align-items:start;letter-spacing:-.1px}'
    '.hm .pi{width:19px;height:19px;flex:0 0 auto}'
    # 왼쪽 카테고리 바
    '.hm-side{position:sticky;top:76px;background:var(--hs);color:var(--hst);border-radius:18px;padding:14px 10px;display:flex;flex-direction:column;gap:2px;max-height:calc(100vh - 92px);overflow:auto;box-shadow:var(--sh)}'
    '.hm-side .lab{font-size:11.5px;letter-spacing:.06em;color:#7c879d;padding:6px 12px 4px}'
    '.hm-side a{display:flex;align-items:center;gap:11px;padding:9px 12px;border-radius:10px;color:var(--hst);text-decoration:none;font-size:14.5px;font-weight:500;min-height:40px}'
    '.hm-side a:hover{background:var(--hs2);color:#fff}.hm-side a.on{background:#fff;color:var(--hp);font-weight:600}'
    '.hm-side a em{margin-left:auto;font-style:normal;font-size:10.5px;font-weight:700;background:var(--hr);color:#fff;border-radius:999px;padding:1px 7px}'
    '.hm-side .sub{display:flex;flex-direction:column;margin:0 0 4px 30px;border-left:1px solid #2a3655;padding-left:6px}'
    '.hm-side .sub a{font-size:13.5px;padding:5px 10px;min-height:32px;color:#8e99b0}.hm-side .sub a:hover{color:#fff}'
    '.hm-side .ft{margin-top:10px;padding-top:10px;border-top:1px solid #23304d}.hm-side .ft a{font-size:13.5px;min-height:36px}'
    '.hm-main{min-width:0;display:flex;flex-direction:column;gap:18px}'
    '.hm-hi h1{font-size:23px;margin:0;letter-spacing:-.6px;line-height:1.35}.hm-hi h1 em{font-style:normal;color:var(--hm);font-weight:500;font-size:17px;margin-left:6px}.hm-hi p{margin:2px 0 0;color:var(--hm);font-size:14.5px}'
    # 장부 가로 카드
    '.hm-erp{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:22px;align-items:center;background:linear-gradient(135deg,#16213a,#26375f);color:#fff;border-radius:22px;padding:26px 28px;box-shadow:0 16px 40px rgba(22,33,58,.22);overflow:hidden}'
    '.hm-erp .eb{display:inline-block;font-size:12.5px;font-weight:600;color:#ffd3c9;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:999px;padding:3px 11px}'
    '.hm-erp h2{font-size:28px;line-height:1.28;margin:12px 0 8px;letter-spacing:-.8px}.hm-erp p{margin:0 0 16px;color:#c4cde0;font-size:15px}'
    '.hm-erp .acts{display:flex;gap:8px;flex-wrap:wrap}.hm-b{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:10px 18px;border-radius:12px;font-weight:600;font-size:15px;text-decoration:none;border:1px solid rgba(255,255,255,.28);color:#fff}'
    '.hm-b.pri{background:#fff;color:var(--hp);border-color:#fff}.hm-b:hover{filter:brightness(1.06)}.hm-b .pi{width:17px;height:17px}'
    '.hm-erp ul{list-style:none;display:flex;flex-wrap:wrap;gap:6px 14px;margin:14px 0 0;padding:0;font-size:13px;color:#c4cde0}.hm-erp ul li{display:flex;align-items:center;gap:5px}.hm-erp ul .pi{width:15px;height:15px;color:#7fe0b4}'
    '.hm-mini{display:grid;grid-template-columns:38px minmax(0,1fr);background:var(--hb);border-radius:16px;overflow:hidden;color:var(--hi);text-decoration:none;box-shadow:0 20px 40px rgba(0,0,0,.25);transition:transform .2s}'
    '.hm-mini:hover{transform:translateY(-2px)}.hm-mini .rail{background:var(--hs);display:flex;flex-direction:column;gap:10px;padding:14px 10px}.hm-mini .rail i{display:block;height:16px;border-radius:5px;background:#2a3655}.hm-mini .rail i.on{background:#e8eefc}'
    '.hm-mini .bd{padding:12px 14px;display:flex;flex-direction:column;gap:9px;min-width:0}.hm-mini .top{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--hm)}.hm-mini .top b{color:var(--hi);font-size:13px}'
    '.hm-mini .top span{background:var(--hab);color:var(--ha);border-radius:999px;padding:0 8px;font-weight:600}'
    '.hm-mini .k3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.hm-mini .k3>span{display:block;background:#fff;border:1px solid var(--hl);border-radius:10px;padding:7px 9px;min-width:0}'
    '.hm-mini .k3 small{display:block;font-size:10.5px;color:var(--hm)}.hm-mini .k3 b{font-size:16px;letter-spacing:-.4px}.hm-mini .k3 b.r{color:var(--hr)}'
    '.hm-mini .ch{display:flex;align-items:flex-end;gap:7px;height:70px;background:#fff;border:1px solid var(--hl);border-radius:10px;padding:8px 10px 6px}.hm-mini .ch span{flex:1;display:flex;align-items:flex-end;gap:2px;height:100%}'
    '.hm-mini .ch i{flex:1;background:var(--hp);border-radius:3px 3px 0 0}.hm-mini .ch i.b{background:#e0a083}'
    '.hm-mini .td{display:flex;align-items:center;gap:8px;background:#fff;border:1px solid var(--hl);border-radius:10px;padding:7px 9px;font-size:12px}.hm-mini .td i{width:8px;height:8px;border-radius:50%;background:var(--hr);flex:0 0 auto}.hm-mini .td b{margin-left:auto;color:var(--hr)}'
    # 분류 카드
    '.hm-cats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}'
    '.hm-cat{background:var(--hc);border:1px solid var(--hl);border-radius:18px;padding:18px;box-shadow:var(--sh);display:flex;flex-direction:column;gap:10px;min-width:0;transition:box-shadow .2s,transform .2s}.hm-cat:hover{box-shadow:0 14px 34px rgba(17,24,39,.1);transform:translateY(-1px)}'
    '.hm-cat .m{display:flex;gap:12px;align-items:flex-start;text-decoration:none;color:inherit}.hm-ic{display:grid;place-items:center;width:46px;height:46px;border-radius:14px;flex:0 0 auto}.hm-ic .pi{width:23px;height:23px}'
    '.hm-ic.form{background:var(--hrb);color:var(--hr)}.hm-ic.tool{background:var(--hbb);color:var(--hbl)}.hm-ic.kw{background:var(--hgb);color:var(--hg)}'
    '.hm-cat h3{font-size:17.5px;margin:2px 0 3px;letter-spacing:-.4px}.hm-cat h3 small{font-size:12.5px;color:var(--hm);font-weight:500;margin-left:5px}.hm-cat p{margin:0;color:var(--hm);font-size:13.5px;line-height:1.5}'
    '.hm-cat .x{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:0}.hm-cat .x a{font-size:13px;border:1px solid var(--hl);border-radius:999px;padding:5px 11px;color:var(--hi);text-decoration:none;background:#fbfaf7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center}.hm-cat .x a:hover{border-color:var(--hp)}'
    '.hm-cat .hd{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.hm-cat .hd .m{align-items:center;min-width:0}.hm-cat .hd h3{margin:0;white-space:nowrap;line-height:1.2}.hm-cat .hd h3 small{display:block;margin:3px 0 0}'
    '.hm-cat .pick{font:inherit;font-size:13px;font-weight:600;color:var(--hp);height:34px;flex:0 1 128px;min-width:112px;border:1px solid #d9d5cb;border-radius:10px;padding:0 6px 0 10px;background:#fbfaf7;cursor:pointer}.hm-cat .pick:hover,.hm-cat .pick:focus{border-color:var(--hp);outline:none}'
    '.hm-cat p.d{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:3em}'
    '.hm-cat .go{margin-top:auto;display:flex;align-items:center;gap:5px;font-size:14px;font-weight:600;color:var(--hp);text-decoration:none}.hm-cat .go .pi{width:16px;height:16px}'
    # 키워드 랭킹 3열
    '.hm-r3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;min-width:0}'
    '.hm-rbox{background:var(--hc);border:1px solid var(--hl);border-radius:18px;padding:16px 18px;box-shadow:var(--sh);min-width:0;display:flex;flex-direction:column;gap:10px}'
    '.hm-rbox-h{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0;font-size:15.5px;font-weight:700;letter-spacing:-.35px;line-height:1.3}'
    '.hm-rbox-h .more{font-size:12px;font-weight:600;color:var(--hbl);text-decoration:none;border:1px solid #d6e0fb;background:#f3f6ff;border-radius:999px;padding:3px 9px;white-space:nowrap}.hm-rbox-h .more:hover{border-color:var(--hbl)}'
    '.hm-rbox-ctl{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.hm-rbox select{font:inherit;font-size:13px;height:36px;flex:1 1 120px;min-width:0;max-width:100%;border:1px solid #d9d5cb;border-radius:10px;padding:0 8px;background:#fff}'
    '.hm-seg{display:flex;background:#ebe8e0;border-radius:11px;padding:3px;flex:0 0 auto}.hm-seg button{font:inherit;font-size:12.5px;border:0;background:none;border-radius:8px;padding:5px 10px;cursor:pointer;color:#3d4452;min-height:30px}.hm-seg button[aria-selected=true]{background:#fff;font-weight:600;box-shadow:0 1px 3px rgba(17,24,39,.12)}'
    '.hm-rmeta{margin:0;font-size:11.5px;color:var(--hm);min-height:1.25em;line-height:1.45}'
    '.hm-rlist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;min-width:0}'
    '.hm-rlist a{display:grid;grid-template-columns:24px minmax(0,1fr) auto;gap:6px 8px;align-items:center;padding:7px 10px;border:1px solid var(--hl);border-radius:10px;text-decoration:none;color:var(--hi);background:#fbfaf7;font-size:13.5px;transition:border-color .15s,background .15s}'
    '.hm-rlist a:hover{border-color:var(--hp);background:#fff}.hm-rlist .n{font-weight:800;color:var(--hp);text-align:center;font-size:13px}'
    '.hm-rlist li:nth-child(n+4) .n{color:var(--hm)}.hm-rlist .kw{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    '.hm-rlist .mv{font-size:12px;color:var(--hm);white-space:nowrap}.hm-rlist .mv .kx-up,.hm-rlist .mv .kx-down,.hm-rlist .mv .kx-new,.hm-rlist .mv .kx-flat{font-size:12px}'
    '.hm-rsk{height:38px;border-radius:10px;background:linear-gradient(90deg,#efede7,#f7f6f2,#efede7);background-size:200% 100%;animation:hmsk 1.2s infinite}@keyframes hmsk{to{background-position:-200% 0}}'
    '.hm-rlist .hm-rerr{color:var(--hm);font-size:13.5px;padding:10px 4px;line-height:1.5}'
    '.hm-rnote{font-size:12.5px;color:var(--hm);margin:12px 0 0;line-height:1.55}'
    # 아래 영역 카드 톤 맞춤
    'body.pg-home .yh-card{border-color:#e8e5dd;border-radius:14px}body.pg-home .yh-card i{background:#f3f1ea;color:#16213a}body.pg-home .yh-card i .pi{width:20px;height:20px}'
    'body.pg-home .yh-cat{font-family:"IBM Plex Sans KR",sans-serif;letter-spacing:-.4px}body.pg-home .kx-panel{border-color:#e8e5dd;border-radius:18px}'
    '@media(max-width:1100px){.hm-erp{grid-template-columns:1fr}.hm-mini{max-width:560px}.hm-r3{gap:10px}.hm-rbox{padding:14px 12px}}'
    '@media(min-width:700px) and (max-width:1099px){.hm-r3{grid-template-columns:repeat(3,minmax(0,1fr))}.hm-rbox-h{font-size:14.5px}.hm-seg button{padding:5px 8px;font-size:12px}}'
    '@media(max-width:699px){.hm-r3{grid-template-columns:1fr}}'
    '@media(max-width:900px){.hm{grid-template-columns:1fr;gap:14px}.hm-side{position:static;max-height:none;flex-direction:row;overflow-x:auto;padding:8px;border-radius:14px;scrollbar-width:none}'
    '.hm-side::-webkit-scrollbar{display:none}.hm-side .lab,.hm-side .sub,.hm-side .ft{display:none}.hm-side .grp{display:contents}.hm-side a{flex:0 0 auto;padding:8px 12px;font-size:14px;white-space:nowrap}.hm-side{padding-right:28px;-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 32px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 32px),transparent)}.hm-cats{grid-template-columns:1fr}}'
    '@media(max-width:600px){.hm-erp{padding:20px 18px;border-radius:18px}.hm-erp h2{font-size:23px}.hm-mini{display:none}.hm-hi h1{font-size:20px}.hm-hi h1 em{display:block;margin:2px 0 0;font-size:14.5px}'
    '.hm-cat{padding:15px}'
    '#all .yh-cards{grid-template-columns:1fr 1fr;gap:8px}#all .yh-card{padding:10px;gap:8px;align-items:center}#all .yh-card span{display:none}#all .yh-card b{font-size:14px;line-height:1.3}#all .yh-card i{flex:0 0 32px;height:32px}'
    '.kx-flow{gap:8px}.kx-flow .f{padding:12px 14px}}'
    '@media(prefers-reduced-motion:reduce){.hm-rsk{animation:none}}'
    '</style>')
def _cx(x):
    if isinstance(x, tuple): return f'<a href="{x[1]}">{html.escape(x[0])}</a>'
    t = BYSLUG0.get(x); return f'<a href="/{x}/">{html.escape(t["short"])}</a>' if t else ''
_n_form = sum(1 for s in FORM_CORE if s in BYSLUG0 and s != 'ledger')
# 2026-11-27 도구 개수·명칭 통일(메인 상단·하단·/tools/·/about/ 같은 기준): 문서 도구 = PDF·이미지·변환·글쓰기 + 도장·서명
DOC_SEAL = [s for s in ('dojang', 'sign') if s in BYSLUG0]
DOC_TOOLS = [t for t in tools if t['category'] not in ('문서', '계산기')] + [BYSLUG0[s] for s in DOC_SEAL]
_n_tool = len(DOC_TOOLS)
COUNTS = {'N_DOC': _n_tool, 'N_FORM': _n_form, 'N_CALC': sum(1 for t in tools if t['category'] == '계산기'), 'N_SEAL': len(DOC_SEAL),
          'N_PDF': sum(1 for t in tools if t['category'] == 'PDF'), 'N_IMG': sum(1 for t in tools if t['category'] == '이미지'),
          'N_CONV': sum(1 for t in tools if t['category'] == '변환')}
def fill_counts(s):
    for k, v in COUNTS.items(): s = s.replace('{{' + k + '}}', str(v))
    return s
HCATS = [('form', '/forms/', '업무 서식', f'{_n_form}종', '견적서·거래명세서·사직서·재직증명서·차용증을 바로 작성해 PDF·한글·워드·엑셀로 저장',
          [('견적서', '/quotation/'), ('거래명세서', '/transaction-statement/'), ('사직서', '/resignation-letter/'), ('재직증명서', '/employment-certificate/')], '서식 센터'),
         ('tool', '/tools/', '문서 도구', f'{_n_tool}개', 'PDF 합치기·용량 줄이기, 사진 변환, 한글·워드 변환을 설치 없이 브라우저에서',
          [('PDF 합치기', '/pdf-merge/'), ('PDF 압축', '/pdf-compress/'), ('한글 → PDF', '/hwp-to-pdf/'), ('사진 압축', '/image-compress/')], '문서 도구 전체'),
         ('kw', '/realtime/', '키워드 분석', '4종', '검색량과 쇼핑·블로그·유튜브 랭킹으로 팔릴 상품과 쓸 글감을 찾습니다',
          [('검색량 조회', '/keyword/'), ('쇼핑 랭킹', '/keyword/rank/'), ('블로그 랭킹', '/keyword/blog-rank/'), ('유튜브 랭킹', '/realtime/youtube/')], '키워드 분석')]
HOME_SIDE = ('<aside class="hm-side" aria-label="카테고리"><span class="lab">카테고리</span>'
    f'<a class="on" href="/" aria-current="page">{picto("home")}<span>홈</span></a>'
    f'<a href="/ledger/">{picto("erp")}<span>장부 ERP</span><em>NEW</em></a>'
    f'<div class="grp"><a href="/forms/">{picto("form")}<span>업무 서식</span></a><div class="sub"><a href="/quotation/">견적서</a><a href="/transaction-statement/">거래명세서</a><a href="/purchase-order/">발주서</a><a href="/forms/download/">서식 자료실</a></div></div>'
    f'<div class="grp"><a href="/tools/">{picto("tool")}<span>문서 도구</span></a><div class="sub"><a href="/pdf-tools/">PDF</a><a href="/image-tools/">이미지</a><a href="/convert-tools/">파일 변환</a><a href="/stamp-sign-tools/">도장·서명</a></div></div>'
    f'<div class="grp"><a href="/realtime/">{picto("kw")}<span>키워드 분석</span></a><div class="sub"><a href="/keyword/">검색량 조회</a><a href="/keyword/rank/">쇼핑 랭킹</a><a href="/keyword/blog-rank/">블로그 랭킹</a><a href="/realtime/youtube/">유튜브 랭킹</a></div></div>'
    f'<div class="grp"><a href="/calculators/">{picto("calc")}<span>계산기</span><em>NEW</em></a><div class="sub"><a href="/severance-pay/">퇴직금</a><a href="/construction-severance/">건설 일용직 퇴직금</a><a href="/unemployment-benefit/">실업급여</a><a href="/four-insurance/">4대보험</a></div></div>'
    f'<div class="ft"><a href="/keyword/saved/">{picto("star")}<span>관심 키워드</span></a><a href="/qna/">{picto("qna")}<span>Q&amp;A</span></a><a href="/search/">{picto("menu")}<span>전체 메뉴</span></a></div></aside>')
_bars = [(48, 30), (62, 41), (55, 36), (74, 46), (68, 44), (86, 52)]
HOME_ERP = ('<section class="hm-erp" aria-labelledby="erp-h"><div class="t"><span class="eb">NEW · 1~5인 사업자용 무료 웹 ERP</span>'
    '<h2 id="erp-h">견적부터 수금까지,<br>장부 하나로.</h2><p>거래처·재고·받을 돈을 한 화면에서 관리하세요. 장부는 내 구글 드라이브에 저장됩니다.</p>'
    f'<div class="acts"><a class="hm-b pri" href="/ledger/">{picto("erp")}장부 시작하기</a><a class="hm-b" href="/ledger/?demo=1">예시로 둘러보기 {picto("arrow")}</a></div>'
    f'<ul><li>{picto("check")}견적 → 거래명세서 1클릭</li><li>{picto("check")}연체·재고 부족 자동 알림</li><li>{picto("check")}구글 시트·엑셀로 꺼내기</li></ul></div>'
    '<a class="hm-mini" href="/ledger/?demo=1" aria-label="장부 예시 화면 열기"><span class="rail"><i></i><i class="on"></i><i></i><i></i><i></i></span><span class="bd">'
    '<span class="top"><b>오늘의 장부</b><span>예시</span></span>'
    '<span class="k3"><span><small>이번 달 매출</small><b>2,510만</b></span><span><small>받을 돈</small><b class="r">751만</b></span><span><small>재고 금액</small><b>2,207만</b></span></span>'
    '<span class="ch">' + ''.join(f'<span><i style="height:{a}%"></i><i class="b" style="height:{b}%"></i></span>' for a, b in _bars) + '</span>'
    '<span class="td"><i></i>연체 · 한빛상사 · 15일 지남<b>61,000원</b></span></span></a></section>')
def _opt(x):
    if isinstance(x, tuple): return f'<option value="{x[1]}">{html.escape(x[0])}</option>'
    t = BYSLUG0.get(x); return f'<option value="/{x}/">{html.escape(t["short"])}</option>' if t else ''
def _og(label, items): return f'<optgroup label="{label}">' + ''.join(_opt(x) for x in items) + '</optgroup>'
_TG = [(c, n) for c, n in [('PDF', 'PDF'), ('변환', '파일 변환'), ('이미지', '이미지'), ('글쓰기', '글쓰기')]]
PICKS = {
    'form': ('서식 선택', _og('업무 서식', [x for x in FORM_CORE if x != 'ledger']) + _og('자료', [('서식 자료실', '/forms/download/'), ('정부 서식 찾는 법', '/forms/gov/'), ('서식 센터 전체', '/forms/')])),
    'tool': ('도구 선택', ''.join(_og(n, [t['slug'] for t in tools if t['category'] == c]) for c, n in _TG) + _og('도장·서명', ['dojang', 'sign'])),
    'kw': ('분석 선택', ''.join(_opt(x) for x in [('검색량 조회', '/keyword/'), ('쇼핑 키워드 랭킹', '/keyword/rank/'), ('블로그 키워드 랭킹', '/keyword/blog-rank/'),
                                                  ('유튜브 키워드 랭킹', '/realtime/youtube/'), ('키워드 비교', '/keyword/compare/'), ('관심 키워드', '/keyword/saved/')])),
}
HOME_CATS = ('<section class="hm-cats" aria-label="분류">' + ''.join(
    f'<div class="hm-cat"><div class="hd"><a class="m" href="{u}"><span class="hm-ic {k}">{picto(k)}</span><h3>{n}<small>{cnt}</small></h3></a>'
    f'<select class="pick" aria-label="{n} {PICKS[k][0]}" data-go><option value="">{PICKS[k][0]}</option>{PICKS[k][1]}</select></div>'
    f'<p class="d">{html.escape(d)}</p>'
    f'<p class="x">{"".join(_cx(x) for x in ex)}</p><a class="go" href="{u}">{go} {picto("arrow")}</a></div>' for k, u, n, cnt, d, ex, go in HCATS) + '</section>'
    '<script>[].forEach.call(document.querySelectorAll("select[data-go]"),function(s){s.addEventListener("change",function(){if(s.value)location.href=s.value;});});</script>')
_HM_RSK = '<li class="hm-rsk" aria-hidden="true"></li>'
HOME_RANK = ('<section class="hm-ranks" aria-label="키워드 랭킹 TOP 5"><div class="hm-r3">'
    '<article class="hm-rbox hm-rshop"><p class="hm-rbox-h">쇼핑 키워드 TOP 5<a href="/keyword/rank/" id="sh-more" class="more">30위까지 보기 →</a></p>'
    '<div class="hm-rbox-ctl"><select id="sh-c" aria-label="쇼핑 분야">' + ''.join(f'<option value="{c}">{html.escape(n)}</option>' for c, n in RANK_CATS) + '</select>'
    '<div class="hm-seg" id="sh-p" role="tablist" aria-label="쇼핑 랭킹 기간"><button type="button" role="tab" aria-selected="true" data-r="d">일간</button><button type="button" role="tab" aria-selected="false" data-r="w">주간</button><button type="button" role="tab" aria-selected="false" data-r="m">월별</button></div></div>'
    '<p class="hm-rmeta" id="sh-m">분야별 클릭 순위</p><ol class="hm-rlist" id="sh-o">' + _HM_RSK * 5 + '</ol></article>'
    '<article class="hm-rbox hm-ryt"><p class="hm-rbox-h">유튜브 키워드 TOP 5<a href="/realtime/youtube/" id="yt-more" class="more">30위까지 보기 →</a></p>'
    '<div class="hm-rbox-ctl"><select id="yt-c" aria-label="유튜브 분야">' + ''.join(f'<option value="{c}">{html.escape(n)}</option>' for c, n in YT_CATS) + '</select></div>'
    '<p class="hm-rmeta" id="yt-m"></p><ol class="hm-rlist" id="yt-o">' + _HM_RSK * 5 + '</ol></article>'
    '<article class="hm-rbox hm-rblog"><p class="hm-rbox-h">블로그 키워드 TOP 5<a href="/keyword/blog-rank/" id="bl-more" class="more">30위까지 보기 →</a></p>'
    '<div class="hm-rbox-ctl"><select id="bl-c" aria-label="블로그 주제">' + ''.join(f'<option value="{c}">{html.escape(n)}</option>' for c, n in BLOG_CATS) + '</select></div>'
    '<p class="hm-rmeta" id="bl-m"></p><ol class="hm-rlist" id="bl-o">' + _HM_RSK * 5 + '</ol></article>'
    '</div><p class="hm-rnote">쇼핑은 네이버 쇼핑인사이트 분야별 클릭 추이(공식 순위 아님) · 유튜브·블로그는 도구박스가 검색·영상·글 수를 모아 집계한 순위(각 플랫폼 공식 순위 아님)</p></section>')
home_body = (HOME_CSS + '<link rel="stylesheet" href="__KXCSS__"><div class="hm">' + HOME_SIDE + '<div class="hm-main">'
    '<div class="hm-hi"><h1>도구박스 <em>무료 장부 · 업무 서식 · 문서 도구 · 키워드 분석</em></h1><p>가입·설치 없이 브라우저에서 바로 씁니다. 파일은 서버로 보내지 않습니다.</p></div>'
    + HOME_ERP + HOME_RANK + HOME_CATS +
    '<section class="kx-panel kx-cmpbox" aria-labelledby="cm-h" id="hc-box" hidden><h2 id="cm-h">키워드 비교 <small><b id="hc-n">0</b>/10 · 이 기기에 저장</small></h2>'
    '<div class="chips" id="hc-l"><span class="kx-empty">아직 담은 키워드가 없습니다.</span></div>'
    '<div class="kx-row"><a class="kx-btn sm" href="/keyword/compare/">비교하기</a><a class="kx-btn2" href="/keyword/saved/">☆ 관심 목록</a></div></section>'
    '<section id="yh-rc" hidden><h2 class="yh-cat">최근 사용한 도구 <button type="button" class="yh-sec-btn" id="yh-rc-clear">기록 지우기</button></h2><div class="yh-cards" id="yh-rc-list"></div></section>'
    f'<section><h2 class="yh-cat" style="margin-top:0">바로 쓰는 무료 도구 <small>설치·가입·업로드 없음</small> <a href="#all" style="font-size:14px;font-weight:600;color:var(--c);margin-left:8px">전체 {len(tools)}개 보기 ↓</a></h2><div class="yh-cards">{"".join(card(o) for o in POP)}</div></section>'
    '<section><h2 class="yh-cat" style="margin-top:0">한 번에 끝내기 <small>자주 이어서 쓰는 도구</small></h2><div class="kx-flow">'
    + ''.join(f'<div class="f"><b>{html.escape(n)}</b><ol>{"".join(_tl(x) for x in sl)}</ol></div>' for n, sl in FLOWS) + '</div></section>'
    '<!--BLOG_LATEST-->'
    f'<div id="all"><h2 class="yh-cat" style="margin-top:0">카테고리별 전체 도구 <small>{len(tools)}개</small></h2><div class="yh-cards kx-cattiles">{CAT_TILES}</div>{sections}</div>'
    '</div></div>')
home_body = kxsub(home_body)
HOME_KX_JS = ('<script src="__KXJS__"></script><script>(function(){'
  'var K=window.KX;if(!K)return;'
  'var SK=new Array(6).join("<li class=hm-rsk aria-hidden=true></li>");'
  'function sk(el){el.innerHTML=SK;}function err(el){el.innerHTML="<li class=hm-rerr>순위를 가져오지 못했습니다</li>";}'
  'function empty(el){el.innerHTML="<li class=hm-rerr>집계된 키워드가 없습니다</li>";}'
  'function mv(r){if(r.prevRank!=null&&r.prevRank===r.rank)return "순위 유지";return K.move(r);}'
  'function mvy(r){return r.prevRank===undefined?"<span class=kx-flat title=\\"비교 기록 없음\\">·</span>":K.move(r);}'
  'function rows(el,href,list,mf){if(!list.length){empty(el);return;}el.innerHTML=list.map(function(r){return "<li><a href=\\""+href(r)+"\\"><span class=n>"+r.rank+"</span><span class=kw>"+K.esc(r.kw)+"</span><span class=mv>"+mf(r)+"</span></a></li>";}).join("");}'
  'var shC=document.getElementById("sh-c"),shO=document.getElementById("sh-o"),shM=document.getElementById("sh-m"),RC={},rp="d";'
  'function drawSh(){var j=RC[shC.value];if(!j)return;var list=(j[K.PER[rp][0]]||[]).slice(0,5);rows(shO,function(r){return "/keyword/rank/?view=kw&q="+encodeURIComponent(r.kw);},list,mv);'
  'shM.textContent=j.name+" · "+K.PER[rp][1]+" · 기준일 "+j.asOf;document.getElementById("sh-more").href="/keyword/rank/?cid="+shC.value+"&p="+rp;}'
  'function loadSh(){if(RC[shC.value])return drawSh();sk(shO);fetch("/api/rank?cid="+encodeURIComponent(shC.value)).then(function(r){return r.json()}).then(function(j){if(j.state!=="OK"){err(shO);return;}RC[j.cid]=j;drawSh();}).catch(function(){err(shO);});}'
  'shC.onchange=loadSh;[].forEach.call(document.querySelectorAll("#sh-p [data-r]"),function(b){b.onclick=function(){rp=b.getAttribute("data-r");[].forEach.call(document.querySelectorAll("#sh-p [data-r]"),function(x){x.setAttribute("aria-selected",x===b);});drawSh();};});'
  'var ytC=document.getElementById("yt-c"),ytO=document.getElementById("yt-o"),ytM=document.getElementById("yt-m"),YC={};'
  'function drawYt(){var j=YC[ytC.value];if(!j)return;var list=((j.all||{}).daily||[]).slice(0,5);rows(ytO,function(r){return "/realtime/youtube/?tab=kw&q="+encodeURIComponent(r.kw);},list,mvy);'
  'ytM.textContent=j.name+" · 오늘 · 전체 · 기준 "+j.asOf;document.getElementById("yt-more").href="/realtime/youtube/?cat="+encodeURIComponent(ytC.value);}'
  'function loadYt(){if(YC[ytC.value])return drawYt();sk(ytO);fetch("/api/yt-rank?cat="+encodeURIComponent(ytC.value)).then(function(r){return r.json()}).then(function(j){if(j.state!=="OK"){err(ytO);return;}YC[j.cat||ytC.value]=j;drawYt();}).catch(function(){err(ytO);});}'
  'ytC.onchange=loadYt;'
  'var blC=document.getElementById("bl-c"),blO=document.getElementById("bl-o"),blM=document.getElementById("bl-m"),BC={};'
  'function drawBl(){var j=BC[blC.value];if(!j)return;var list=j.rows.slice(0,5);rows(blO,function(r){return "/keyword/?q="+encodeURIComponent(r.kw);},list,mv);'
  'blM.textContent=j.name+" · 기회순 · 기준일 "+j.asOf+(j.prevAsOf?" (변동: "+j.prevAsOf+" 대비)":"");document.getElementById("bl-more").href="/keyword/blog-rank/?cat="+encodeURIComponent(blC.value);}'
  'function loadBl(){if(BC[blC.value])return drawBl();sk(blO);fetch("/api/blog-rank?cat="+encodeURIComponent(blC.value)).then(function(r){return r.json()}).then(function(j){if(j.state!=="OK"){err(blO);return;}BC[j.cat]=j;drawBl();}).catch(function(){err(blO);});}'
  'blC.onchange=loadBl;loadSh();loadYt();loadBl();'
  'var a=K.cmp();document.getElementById("hc-n").textContent=a.length;if(a.length){document.getElementById("hc-box").hidden=false;document.getElementById("hc-l").innerHTML=a.map(function(k){return \'<span class="kx-chip"><a style="text-decoration:none;color:inherit" href="/keyword/?q=\'+encodeURIComponent(k)+\'">\'+K.esc(k)+"</a></span>"}).join("");}'
  '})();</script>')
HOME_KX_JS = kxsub(HOME_KX_JS)
pages['/'] = page(H['title'], H['desc'], home_body, '/', kind='home', tail=HOME_JS + HOME_KX_JS)

for t in TOOLS_ALL:
    frag = (ROOT / 'tools' / f'{t["slug"]}.html').read_text(encoding='utf-8')
    frag = re.sub(r'\{\{asset:([\w.-]+)\}\}', lambda m: '/assets/' + m.group(1) + '?v=' + ASSET_VER[m.group(1)], frag)
    after_p = ROOT / 'tools' / f'{t["slug"]}.after.html'
    after = after_p.read_text(encoding='utf-8') if after_p.exists() else ''
    after = seo_extras(after, SEO['tools'].get(t['slug'], {}))
    _relids = list(SEO['tools'].get(t['slug'], {}).get('rel', []))
    _relids += [k for k, v in SEO['tools'].items() if t['slug'] in v.get('rel', []) and k not in _relids and k != t['slug']]  # 양방향: 나를 rel로 둔 도구도 함께
    _rel = [BYSLUG0[x] for x in _relids if x in BYSLUG0]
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
    pages[f'/{t["slug"]}/'] = page(f'{S.get("title") or t["title"]} | {site["name"]}', t['desc'], body, f'/{t["slug"]}/', extra_ld=extra, tail=RECENT_JS % json.dumps(t['slug']) + ('' if t['slug'] in DRAFT_SKIP else f'<script src="/assets/draft.js?v={ASSET_VER["draft.js"]}" defer></script>') + ('' if t['slug'] in PASTE_SKIP else f'<script src="/assets/paste.js?v={ASSET_VER["paste.js"]}" defer></script>'), foot=TOOL_FOOT.get(t['slug']))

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
    return (f'<a class="yh-card" href="/guide/{g["slug"]}/"><i class="tw">{tool_svg("_guide")}</i><div><b>{html.escape(g["h1"])}</b>'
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
_doc = DOC_TOOLS  # 2026-11-27: 도장·서명 2개 포함(메뉴 '문서 도구 > 도장·서명'과 같게)
body = (f'<div class="yh-head" style="max-width:960px">{bc_html}<h1>무료 문서 도구 <small>{len(_doc)}개</small></h1>'
        '<p class="lead">PDF 합치기·용량 줄이기, 사진 변환·압축, 한글·워드·엑셀 변환, 글자수 세기까지. 설치·회원가입 없이 브라우저에서 바로 처리하고 파일은 서버로 보내지 않습니다.</p>'
        '<p class="fm-jump"><a href="/pdf-tools/">PDF</a><a href="/image-tools/">이미지</a><a href="/convert-tools/">변환</a><a href="/char-count/">글자수 세기</a><a href="/calculators/">계산기</a><a href="/forms/">업무 서식 →</a></p></div>'
        + ''.join(f'<h2 class="yh-cat">{cat_head(c, seal=True)} <small>{sum(1 for t in _doc if t["category"] == c)}개</small></h2><div class="yh-cards">{"".join(card(t) for t in _doc if t["category"] == c)}</div>'
                  for c in cats if any(t['category'] == c for t in _doc)))
il = {"@context": "https://schema.org", "@type": "ItemList", "itemListElement": [
    {"@type": "ListItem", "position": i + 1, "url": ORIGIN + f'/{o["slug"]}/', "name": o['title']} for i, o in enumerate(_doc)]}
pages['/tools/'] = page(f'무료 문서 도구 모음 — PDF·사진·한글 변환·글자수 | {site["name"]}', f'PDF 합치기, PDF 용량 줄이기, 사진 용량 줄이기, HEIC 변환, 한글(HWP)·워드·엑셀 PDF 변환, 글자수 세기 등 무료 문서 도구 {len(_doc)}개. 설치·가입 없이 브라우저에서 바로 씁니다.', body, '/tools/', kind='doc', extra_ld=[bc_ld, il])

FORM_GROUPS = [('fm-trade', '견적·거래', '사업자등록증 PDF·사진을 올리면 공급자·공급받는자 칸이 자동으로 채워집니다', ['ledger', 'quotation', 'transaction-statement', 'purchase-order', 'photo-sheet', 'business-nameplate']),
               ('fm-hr', '인사·근태', '근로계약서를 링크로 보내 서명받고, 사직서·휴가신청서·경위서·시말서, 재직·경력증명서를 바로 작성해 PDF·한글·워드·엑셀로 저장합니다', ['labor-contract', 'resignation-letter', 'leave-request', 'incident-report', 'written-apology', 'employment-certificate', 'career-certificate']),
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
_fd_faq = faq_ld(body)
pages['/forms/download/'] = page(f'서식 자료실 — 빈 양식 무료 다운로드 (한글·PDF·워드·엑셀) | {site["name"]}', '견적서·거래명세서·발주서·영수증, 품의서·지출결의서·회의록, 사직서·휴가신청서·경위서·재직·경력증명서, 차용증·위임장 빈 양식을 한글(HWPX)·PDF·워드·엑셀로 무료 다운로드. 회원가입 없음.', body, '/forms/download/', kind='doc', extra_ld=[bc_ld, il] + ([_fd_faq] if _fd_faq else []))

for slug, title, desc in LEGAL:
    frag = fill_counts((ROOT / 'legal' / f'{slug}.html').read_text(encoding='utf-8'))
    body = f'<div class="yh-head"><h1>{html.escape(title)}</h1></div><div class="yh-after">{frag}</div>'
    extra = None
    if slug == 'contact':
        _mail_m = re.search(r'href="mailto:([^"?]+)"', frag)
        mail = _mail_m.group(1) if _mail_m else ''
        extra = [{"@context": "https://schema.org", "@type": "ContactPage", "name": title,
                  "description": fill_counts(desc), "url": ORIGIN + '/contact/', "inLanguage": "ko",
                  "mainEntity": {"@type": "Organization", "name": site.get('operator') or site['name'],
                                 "url": ORIGIN + '/', "email": mail}}]
    pages[f'/{slug}/'] = page(f'{title} | {site["name"]}', fill_counts(desc), body, f'/{slug}/', kind='doc', extra_ld=extra)

# 실시간 분석 (/realtime/) — 허브 + 블로그 키워드 분석. 데이터는 /api/kw (NAVER API HUB + 네이버 검색광고 API)에서 받음
RT_FOOT = '무료 도구는 브라우저 안에서 동작하며 파일·글을 서버로 보내지 않습니다. 실시간 분석은 입력한 키워드만 네이버 API 조회에 사용합니다.'
RT_CATS = [('블로그 키워드 분석·랭킹', '주제 10개 키워드 순위 + 키워드 하나 자세히(검색수·경쟁률·연관 100)', '/keyword/blog-rank/', tool_svg('_blog')),
           ('쇼핑 키워드 분석·랭킹', '분야 11개 클릭 순위 + 상품 키워드 분석(광고 클릭·입찰가·성별·연령)', '/keyword/rank/', tool_svg('_shop')),
           ('유튜브 키워드 분석·랭킹', '분야 14개 급상승 키워드 순위 + 키워드 분석(쇼츠/롱폼·구독자 대비 성과)', '/realtime/youtube/', tool_svg('_yt')),
           ('선택 비교', '랭킹에서 고른 키워드 최대 20개를 블로그·쇼핑·유튜브 지표로 순위 비교', '/keyword/compare/', tool_svg('_cmp'))]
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
def visible_faq(pairs):
    block = '<div class="yh-after"><h2 id="faq">자주 묻는 질문</h2>' + ''.join(
        f'<p><b>{html.escape(q)}</b><br>{html.escape(a)}</p>' for q, a in pairs) + '</div>'
    ld = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
        {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in pairs]}
    return block, ld

def kw_faq_block(kind):
    free = ('무료인가요? 가입해야 하나요?', '무료이고 회원가입 없이 바로 봅니다.')
    if kind == 'yt':
        up = ('파일을 서버에 올리나요?', '이 화면은 파일을 받지 않습니다. 입력한 키워드는 저장하지 않고, 영상 정보는 YouTube Data API로 조회합니다.')
        how = ('어떻게 쓰나요?', '분야를 고르거나 키워드를 입력하면 급상승 키워드와 상위 영상 지표가 나옵니다.')
    elif kind == 'cmp':
        up = ('파일을 서버에 올리나요?', '이 화면은 파일을 받지 않습니다. 비교에 쓰는 키워드 지표만 조회하고, 고른 목록은 이 브라우저에 남습니다.')
        how = ('어떻게 쓰나요?', '블로그·쇼핑·유튜브 랭킹에서 키워드를 고르면 최대 20개까지 한 표에서 비교합니다.')
    else:
        up = ('파일을 서버에 올리나요?', '이 화면은 파일을 받지 않습니다. 입력한 키워드만 네이버 API 조회에 쓰입니다.')
        how = ('어떻게 쓰나요?', '주제를 고르거나 키워드를 입력하면 순위와 검색 지표가 나옵니다. 체크한 키워드는 선택 비교로 모입니다.')
    return visible_faq([free, up, how])

def kw_page_ld(path, name, kind):
    faq_html, faq_ld_obj = kw_faq_block(kind)
    _, bc_ld = crumbs([('홈', '/'), ('실시간 분석', '/realtime/'), (name, path)])
    return faq_html, [bc_ld, faq_ld_obj]

# 2026-11-18 품질: 랭킹 표는 스크립트로 그려져 검색엔진이 보는 본문이 470자뿐(점검14) → 계산 방법·지표 뜻·활용 예를 서버 HTML로 넣는다(코드 주석의 실제 계산식 그대로)
def kw_guide(title, sections, faq):
    out = '<div class="yh-after" style="max-width:960px">'
    for h, body in sections:
        out += f'<h2>{html.escape(h)}</h2>' + body
    block, ld = visible_faq(faq)
    return out + '</div>' + block, ld
_BG_SECS = [
    ('블로그 키워드 랭킹은 이렇게 계산합니다', '<ol><li>주제 10개(생활·살림, 맛집·요리, 여행, 건강·운동, 육아·교육, 뷰티·패션, IT·디지털, 재테크·경제, 자동차, 반려동물)마다 대표 키워드 5개를 네이버 검색광고 키워드도구에 넣습니다.</li>'
     '<li>나온 연관 키워드 가운데 주제와 관계없는 말(날씨·로또·고객센터 같은 포털 검색어)을 빼고, 월 검색수가 많은 30개를 후보로 고릅니다.</li>'
     '<li>후보마다 네이버 블로그 글 수를 세어 <b>블로그 기회 지수</b>로 순위를 매깁니다.</li>'
     '<li>하루 한 번 주제별로 저장해 두고, 바로 전날 순위와 비교해 오르내림을 보여 줍니다(30일 보관).</li></ol>'
     '<p>네이버 공식 인기 검색어 순위가 아니라 도구박스가 공개한 방식으로 집계한 순위입니다. 사용자가 입력한 키워드는 저장하지 않습니다.</p>'),
    ('지표 뜻', '<div class="g-tblw"><table class="g-tbl"><thead><tr><th>지표</th><th>뜻</th><th>읽는 법</th></tr></thead><tbody>'
     '<tr><td>월 검색수</td><td>최근 한 달 PC+모바일 검색 횟수(네이버 검색광고 키워드도구)</td><td>클수록 찾는 사람이 많음</td></tr>'
     '<tr><td>블로그 글 수</td><td>그 키워드로 검색되는 네이버 블로그 글 개수</td><td>클수록 이미 쓴 사람이 많음</td></tr>'
     '<tr><td>경쟁률</td><td>블로그 글 수 ÷ 월 검색수</td><td>작을수록 검색에 비해 글이 적음</td></tr>'
     '<tr><td>기회 지수(0~100)</td><td>검색수 점수 40% + 글 1개당 검색수 점수 60%</td><td>높을수록 쓸 만한 후보</td></tr></tbody></table></div>'
     '<p>검색수 점수는 월 1,000회를 0, 10만 회 이상을 1로 놓고, 글 점수는 경쟁률 30 이상을 0, 0.1 이하를 1로 놓습니다(둘 다 로그 척도). 그래서 검색수 1만 회에 글 1,000개인 키워드(경쟁률 0.1)는 검색수 10만 회에 글 300만 개인 키워드(경쟁률 30)보다 기회 지수가 높게 나옵니다.</p>'),
    ('글감 고르는 순서 예시', '<ol><li>내 블로그 주제를 고르고 <b>기회순</b>으로 봅니다.</li><li>기회 지수가 높은 키워드 몇 개를 체크해 <a href="/keyword/compare/">선택 비교</a>에서 검색수·경쟁률을 한 표로 봅니다.</li>'
     '<li>마음에 드는 키워드는 위의 <b>키워드 분석</b> 탭에서 1년 추세와 연관 키워드를 확인하고, 시즌이 지난 키워드는 피합니다.</li></ol>'
     '<p>기회 지수는 후보를 비교하는 참고값이며 상위 노출이나 수익을 보장하지 않습니다.</p>')]
_BG_FAQ = [('기회 지수가 높으면 무조건 상위 노출되나요?', '아닙니다. 검색수와 글 수만으로 계산한 참고값이라 글의 품질, 블로그 이력, 검색 결과 구성은 반영하지 않습니다.'),
           ('순위는 언제 바뀌나요?', '주제별로 하루 한 번 새로 계산하고 전날 순위와 비교해 오르내림을 표시합니다.'),
           ('주제와 상관없는 키워드가 섞이지 않나요?', '날씨·로또·고객센터 같은 포털 검색어와 다른 주제에만 해당하는 말은 걸러 냅니다. 그래도 섞이면 표에서 체크하지 않으면 됩니다.'),
           ('무료인가요? 입력한 키워드를 저장하나요?', '무료이고 회원가입이 필요 없습니다. 입력한 키워드는 네이버 API 조회에만 쓰고 저장하지 않습니다.')]
_SG_SECS = [
    ('쇼핑 키워드 랭킹은 이렇게 계산합니다', '<ol><li>네이버 쇼핑 11개 분야마다 대표 키워드 5개를 네이버 검색광고 키워드도구에 넣고, 연관 키워드 가운데 월 검색수가 많은 것을 후보로 고릅니다.</li>'
     '<li>네이버 데이터랩 쇼핑인사이트의 <b>분야 내 키워드 클릭 추이</b>(일간)를 기준 키워드 1개와 함께 4개씩 조회합니다.</li>'
     '<li>모든 묶음을 기준 키워드 합계로 맞춰 같은 척도로 바꿉니다. 이것이 <b>클릭 지수</b>(1위=100)입니다.</li>'
     '<li>일간(기준일 하루)·주간(최근 7일)·월별(최근 30일) 합계로 순위를 매기고, 바로 앞 같은 기간과 비교해 순위 변화를 계산합니다. 분야에서 클릭이 0인 키워드는 뺍니다.</li></ol>'
     '<p>네이버 공식 인기 검색어 순위가 아니라 도구박스가 공개한 방식으로 집계한 순위입니다.</p>'),
    ('지표 뜻', '<div class="g-tblw"><table class="g-tbl"><thead><tr><th>지표</th><th>뜻</th></tr></thead><tbody>'
     '<tr><td>클릭 지수</td><td>분야 안에서 그 키워드로 쇼핑 결과를 누른 양을 1위=100으로 맞춘 상대값</td></tr>'
     '<tr><td>순위 변화</td><td>바로 앞 같은 기간(전날·직전 7일·직전 30일)과 비교한 순위 차이</td></tr>'
     '<tr><td>월 검색수·광고 클릭·경쟁·예상 입찰가</td><td>키워드 분석 탭에서 보는 네이버 검색광고 키워드도구 최근 한 달 값</td></tr>'
     '<tr><td>성별·연령·기기·요일 클릭 비율</td><td>데이터랩 쇼핑인사이트의 분야 내 클릭 비율</td></tr></tbody></table></div>'),
    ('상품 키워드 고르는 순서 예시', '<ol><li>판매할 분야를 고르고 <b>주간</b>이나 <b>월별</b>로 바꿔 꾸준히 클릭되는 키워드를 찾습니다(일간은 하루 사이 출렁임이 큼).</li>'
     '<li>순위가 오르는 키워드를 체크해 <a href="/keyword/compare/">선택 비교</a>로 모읍니다.</li>'
     '<li><b>키워드 분석</b> 탭에서 경쟁·예상 입찰가와 성별·연령 클릭 비율을 보고 상품명과 상세페이지 대상을 정합니다.</li></ol>')]
_SG_FAQ = [('네이버 쇼핑 인기 검색어와 같은가요?', '아닙니다. 네이버는 분야 전체 인기 검색어 API를 제공하지 않아, 데이터랩 쇼핑인사이트 클릭 추이를 같은 척도로 맞춰 도구박스가 집계한 순위입니다.'),
           ('클릭 지수 100은 몇 번 클릭인가요?', '실제 클릭 횟수가 아니라 분야 1위를 100으로 놓은 상대값입니다. 같은 분야·같은 기간 안에서만 비교하세요.'),
           ('일간·주간·월별 중 무엇을 보나요?', '상품 기획은 주간·월별이 안정적이고, 급하게 뜨는 키워드를 찾을 때만 일간을 봅니다.'),
           ('무료인가요? 입력한 키워드를 저장하나요?', '무료이고 회원가입이 필요 없습니다. 입력한 키워드는 네이버 API 조회에만 쓰고 저장하지 않습니다.')]
_b_faq, _b_ld = kw_page_ld('/keyword/blog-rank/', '블로그 키워드', 'naver')
_b_faq, _bq = kw_guide('블로그', _BG_SECS, _BG_FAQ); _b_ld = [_b_ld[0], _bq]
pages['/keyword/blog-rank/'] = page(f'블로그 키워드 분석·랭킹 — 주제별 키워드 순위와 검색수·경쟁률 분석 무료 | {site["name"]}',
    '생활·맛집·여행·건강·육아·뷰티·IT·재테크·자동차·반려동물 10개 주제에서 검색은 많고 블로그 글은 적은 키워드 순위와, 키워드 하나의 월 검색수·블로그 경쟁률·1년 추세·연관 키워드 100개를 한 페이지에서 봅니다.',
    kw_page('/keyword/blog-rank/', 'b', '블로그 키워드 분석·랭킹', '주제 10개 · 검색은 많고 글은 적은 순',
        '위에서 <b>키워드 랭킹</b>(주제별 30위)과 <b>키워드 분석</b>(키워드 하나 자세히)을 바꿔 봅니다. 랭킹에서 체크한 키워드는 <a href="/keyword/compare/">선택 비교</a>에 모입니다.',
        'src/keyword/blog-rank.part.html', 'blog') + _b_faq, '/keyword/blog-rank/', kind='tool', extra_ld=_b_ld, foot=RT_FOOT, wide=True)
_s_faq, _s_ld = kw_page_ld('/keyword/rank/', '쇼핑 키워드', 'naver')
_s_faq, _sq = kw_guide('쇼핑', _SG_SECS, _SG_FAQ); _s_ld = [_s_ld[0], _sq]
pages['/keyword/rank/'] = page(f'쇼핑 키워드 분석·랭킹 — 분야별 클릭 순위와 상품 키워드 분석 무료 | {site["name"]}',
    '네이버 쇼핑 11개 분야의 일간·주간·월별 클릭 순위와, 상품 키워드 하나의 검색수·광고 클릭·예상 입찰가·성별·연령 클릭 비율·상품 소싱을 한 페이지에서 봅니다.',
    kw_page('/keyword/rank/', 's', '쇼핑 키워드 분석·랭킹', '분야 11개 · 일간·주간·월별 클릭 순위',
        '위에서 <b>키워드 랭킹</b>(분야별 30위)과 <b>키워드 분석</b>(상품 키워드 하나 자세히)을 바꿔 봅니다. 랭킹에서 체크한 키워드는 <a href="/keyword/compare/">선택 비교</a>에 모입니다.',
        'src/keyword/shop-rank.part.html', 'shop') + _s_faq, '/keyword/rank/', kind='tool', extra_ld=_s_ld, foot=RT_FOOT, wide=True)
_c_faq, _c_ld = kw_page_ld('/keyword/compare/', '선택 비교', 'cmp')
pages['/keyword/compare/'] = page(f'선택 키워드 비교·랭킹 — 최대 20개 블로그·쇼핑·유튜브 지표 비교 | {site["name"]}',
    '블로그·쇼핑·유튜브 랭킹에서 고른 키워드를 최대 20개까지 모아 월 검색수, 블로그 기회 지수, 광고 클릭, 유튜브 하루 조회수로 순위를 매기고 표와 추세 그래프로 비교합니다.',
    kxsub((ROOT / 'src/keyword/compare.body.html').read_text(encoding='utf-8').replace('__RNAV__', kw_rnav('c'))) + _c_faq, '/keyword/compare/', kind='tool', extra_ld=_c_ld, foot=RT_FOOT, wide=True)
pages['/keyword/saved/'] = page(f'관심 키워드 목록 | {site["name"]}', '저장한 관심 키워드와 메모를 이 기기 브라우저에서 확인하고 비교·분석으로 이어갑니다.',
    kxsub((ROOT / 'src/keyword/saved.body.html').read_text(encoding='utf-8')), '/keyword/saved/', kind='doc', foot=RT_FOOT, wide=True)
# 관심 키워드는 기기마다 다른 개인 목록이라 검색 결과로 쓸 내용이 없다 → 검색 제외(사이트맵에서도 자동 제외, 점검13 얇은 페이지)
for _s in ERP_ONLY:
    pages[f'/{_s}/'] = pages[f'/{_s}/'].replace('<meta name="description"', '<meta name="robots" content="noindex,nofollow"><meta name="description"', 1)
pages['/keyword/saved/'] = pages['/keyword/saved/'].replace('<meta name="description"', '<meta name="robots" content="noindex,follow"><meta name="description"', 1)
_y_faq, _y_ld = kw_page_ld('/realtime/youtube/', '유튜브 키워드', 'yt')
pages['/realtime/youtube/'] = page(f'유튜브 키워드 분석·랭킹 — 급상승 키워드·쇼츠·구독자 대비 성과 무료 | {site["name"]}', '한국 유튜브 인기 급상승 영상에서 뽑은 키워드 순위(분야별·일간·주간·쇼츠/롱폼)와, 키워드별 상위 영상 조회수·하루 조회수·구독자 대비 성과·경쟁도·기회 점수, 네이버 월 검색수를 무료로 확인합니다.',
    kxsub((ROOT / 'src/realtime/youtube.body.html').read_text(encoding='utf-8').replace('__RNAV__', kw_rnav('y'))) + _y_faq, '/realtime/youtube/', kind='tool', extra_ld=_y_ld, foot='유튜브 데이터는 YouTube Data API로 조회하며 영상 정보는 30일 안에만 보관합니다. 입력한 키워드는 저장하지 않습니다.', wide=True)

exec((ROOT / 'i18n' / 'pages_build.py').read_text(encoding='utf-8'))

# ---- 2026-11-05 전체 검색 색인 + /search/ 전체 메뉴 (사이트맵처럼) ----
def _scat(p):
    seg = p.strip('/').split('/')[0]
    if seg == 'ledger': return 'erp'
    if seg in ('forms',) or seg in FORM_CORE: return 'form'
    if seg in ('keyword', 'realtime'): return 'kw'
    if seg in ('guide', 'blog', 'qna'): return 'guide'
    if seg in ('about', 'privacy', 'terms', 'licenses', 'search', 'contact'): return 'etc'
    return 'tool'
_LANGP = tuple('/' + l + '/' for l in ('en', 'ja', 'zh-cn', 'zh-tw', 'es', 'pt', 'id', 'hi'))
SIDX = []
for _p, _h in pages.items():
    if _p.startswith(_LANGP) or _p.startswith('/admin') or _p == '/' or _p.strip('/') in ERP_ONLY: continue
    _mt = re.search(r'<title>([^<]+)</title>', _h); _md = re.search(r'<meta name="description" content="([^"]*)"', _h)
    if not _mt: continue
    _title = html.unescape(re.sub(r'\s*\|\s*' + re.escape(site['name']) + r'\s*$', '', _mt.group(1)))
    _slug = _p.strip('/')
    _t = BYSLUG0.get(_slug)
    _short = _t['short'] if _t else re.split(r'\s+[—–-]\s+', _title)[0]
    _kw = ' '.join(SEO['tools'].get(_slug, {}).get('kw', [])) + ' ' + ' '.join((SEO.get('pages') or {}).get(_slug, {}).get('kw', [])) + ' ' + _title + ((' ' + _t['title']) if _t else '')
    SIDX.append({'u': _p, 't': _short, 'd': html.unescape(_md.group(1) if _md else '')[:90], 'c': _scat(_p), 'k': _kw.strip(),
                 'w': 3 if _slug in ('ledger', 'quotation', 'pdf-merge', 'forms', 'tools', 'realtime') else 0})
for _u, _tt, _dd, _kk in [('/qna/', 'Q&A 게시판', '도구 사용 중 궁금한 점을 묻고 답을 봅니다', 'qna 질문 문의 답변 게시판'), ('/blog/', '블로그 글 전체', '도구 사용법과 업무 팁 글 목록', '블로그 가이드 사용법 팁 글')]:
    if not any(x['u'] == _u for x in SIDX): SIDX.append({'u': _u, 't': _tt, 'd': _dd, 'c': 'guide', 'k': _kk, 'w': 0})
_SORD = {'erp': 0, 'form': 1, 'tool': 2, 'kw': 3, 'guide': 4, 'etc': 5}
SIDX.sort(key=lambda x: (_SORD[x['c']], x['u']))
_sidx_txt = json.dumps(SIDX, ensure_ascii=False, separators=(',', ':'))
ASSET_VER['sindex.json'] = hashlib.sha256(_sidx_txt.encode()).hexdigest()[:8]
ASSETS['/assets/sindex.json'] = ['application/json; charset=utf-8', _sidx_txt]
_SNAME = {'erp': '장부 ERP', 'form': '업무 서식', 'tool': '문서 도구', 'kw': '키워드 분석', 'guide': '가이드', 'etc': '안내'}
SEARCH_BODY = ('<style>.srch-chips{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0 18px}.srch-chips a{font-size:14px;border:1px solid var(--line);border-radius:999px;padding:6px 13px;background:#fff;text-decoration:none;color:var(--ink)}'
    '.srch-chips a[aria-current=true]{background:var(--navy);border-color:var(--navy);color:#fff}'
    '#srch section{margin:0 0 22px}#srch h2{font-size:19px;margin:0 0 10px;display:flex;align-items:center;gap:8px}#srch h2 small{font-size:13px;color:var(--muted);font-weight:500}'
    '.srch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}.srch-grid a{display:block;background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 13px;text-decoration:none}'
    '.srch-grid a:hover{border-color:var(--navy)}.srch-grid b{display:block;font-size:15px}.srch-grid span{display:block;font-size:12.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
    '.srch-list{display:flex;flex-direction:column;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden}.srch-list .it{border-bottom:1px solid #eef0f3}.srch-list .it:last-child{border-bottom:0}'
    '.srch-kw{margin:14px 0 0;font-size:14px}.srch-kw a{color:var(--c);font-weight:700}.srch-kw svg{width:16px;height:16px;vertical-align:-3px;margin-right:4px}#srch .none{color:var(--muted)}</style>'
    '<div class="yh-head" style="max-width:none"><nav class="yh-bc" aria-label="현재 위치"><a href="/">홈</a><span>›</span>전체 메뉴</nav><h1>전체 메뉴·사이트 검색</h1>'
    '<p class="lead">도구박스의 모든 기능을 한눈에 봅니다. 위 검색창에 찾는 일을 쓰면 바로 이동할 수 있습니다.</p>'
    '<p class="srch-chips"><a href="/search/" data-c="">전체</a>' + ''.join(f'<a href="/search/?c={k}" data-c="{k}">{v}</a>' for k, v in _SNAME.items()) + '</p></div>'
    '<div id="srch"><div id="srch-res" hidden></div><div id="srch-all">'
    + ''.join(f'<section data-c="{k}"><h2>{v} <small>{sum(1 for x in SIDX if x["c"] == k)}개</small></h2><div class="srch-grid">'
              + ''.join(f'<a href="{x["u"]}"><b>{html.escape(x["t"])}</b><span>{html.escape(x["d"])}</span></a>' for x in SIDX if x['c'] == k) + '</div></section>'
              for k, v in _SNAME.items() if any(x['c'] == k for x in SIDX))
    + '</div></div>')
pages['/search/'] = page(f'전체 메뉴·사이트 검색 — 장부·업무 서식·문서 도구·키워드 분석 | {site["name"]}',
    '도구박스의 무료 장부(ERP), 업무 서식, PDF·이미지 문서 도구, 키워드 분석, 가이드를 한 페이지에서 보고 검색합니다.', SEARCH_BODY, '/search/', kind='doc', wide=True)
for _p in list(pages):
    if '__SIDX__' in pages[_p]: pages[_p] = pages[_p].replace('__SIDX__', ASSET_VER['sindex.json'])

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

import subprocess, importlib.util
_llms_spec = importlib.util.spec_from_file_location('llms_txt', ROOT / 'src' / 'seo' / 'llms_txt.py')
_llms_mod = importlib.util.module_from_spec(_llms_spec)
_llms_spec.loader.exec_module(_llms_mod)
LLMS_TXT, LLMS_FULL = _llms_mod.build_llms(site, tools, LANGS, ORIGIN)
(dist / 'llms.txt').write_text(LLMS_TXT, encoding='utf-8')
(dist / 'llms-full.txt').write_text(LLMS_FULL, encoding='utf-8')

def _git_dates():
    try:
        out = subprocess.check_output(['git', 'log', '--pretty=format:%cs', '--name-only'], cwd=ROOT, text=True, stderr=subprocess.DEVNULL)
    except Exception:
        return {}
    dates, cur = {}, ''
    for line in out.splitlines():
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}', line):
            cur = line
        elif line.strip() and cur and line.strip() not in dates:
            dates[line.strip()] = cur
    return dates
GITD = _git_dates()
def gdate(*rels):
    ds = [GITD[r] for r in rels if r in GITD]
    return max(ds) if ds else ''
_lang_codes = {c for c, *_rest in LANGS}
PAGE_LASTMOD = {}
for _path in pages:
    _parts = [x for x in _path.strip('/').split('/') if x]
    if _path == '/':
        _rels = ['seo.json']
    elif _parts and _parts[0] in _lang_codes:
        _rels = [f'i18n/pages.{_parts[0]}.json']
        if len(_parts) > 1:
            _rels += [f'tools/{_parts[1]}.html', f'tools/{_parts[1]}.after.html']
    elif _path.startswith('/guide/') and len(_parts) > 1:
        _rels = [f'guides/{_parts[1]}.html', 'guides.json']
    elif len(_parts) == 1 and (ROOT / 'tools' / f'{_parts[0]}.html').exists():
        _rels = [f'tools/{_parts[0]}.html', f'tools/{_parts[0]}.after.html']
    elif len(_parts) == 1 and (ROOT / 'legal' / f'{_parts[0]}.html').exists():
        _rels = [f'legal/{_parts[0]}.html']
    elif _path == '/keyword/blog-rank/':
        _rels = ['src/keyword/blog-rank.part.html', 'src/keyword/detail.body.html']
    elif _path == '/keyword/rank/':
        _rels = ['src/keyword/shop-rank.part.html', 'src/keyword/detail.body.html']
    elif _path == '/keyword/compare/':
        _rels = ['src/keyword/compare.body.html']
    elif _path == '/keyword/saved/':
        _rels = ['src/keyword/saved.body.html']
    elif _path == '/realtime/youtube/':
        _rels = ['src/realtime/youtube.body.html']
    else:
        _rels = ['tools.json', 'seo.json']
    PAGE_LASTMOD[_path] = gdate(*_rels) or site.get('lastmod') or ''
PAGE_LASTMOD['/qna/'] = gdate('src/qna/qna.js') or site.get('lastmod') or ''
SITEMAP_ALT = {}
for _ko in L10N_PATHS:
    _alts = [['ko', ORIGIN + _ko]]
    for _code, _name, _hl, *_rest in LANGS:
        _alts.append([_hl, ORIGIN + lpath(_code, _ko)])
    _alts.append(['x-default', ORIGIN + _ko])
    SITEMAP_ALT[_ko] = _alts
SITEMAP_LANGS = [c for c, *_rest in LANGS]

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
const PAGE_LASTMOD = %s;
const SITEMAP_ALT = %s;
const SITEMAP_LANGS = %s;
const LLMS_TXT = %s;
const LLMS_FULL = %s;
const REDIR = %s;
const H = {'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin'};
const ROUTER = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (ALIAS.includes(url.hostname)) return Response.redirect('https://' + PRIMARY + url.pathname + url.search, 301);
    const o = url.origin, p = url.pathname;
    if (p === '/admin/ai' || p.startsWith('/admin/ai/')) return handleInternalAi(request, env || {}, url);
    if (p === '/api/admin/ai' || p.startsWith('/api/admin/ai/')) return handleInternalAi(request, env || {}, url);
    if (p === '/admin/qna' || p.startsWith('/admin/qna/')) return handleQnaAdmin(request, env || {}, url);
    if (p === '/qna' || p.startsWith('/qna/')) return handleQna(request, env || {}, url, ctx);
    if (p === '/admin' || p.startsWith('/admin/')) return handleAdmin(request, env || {}, url);
    if (p.startsWith('/auth/') || p.startsWith('/api/user/')) return handleUser(request, env || {}, url);
    if (p.startsWith('/api/esign/')) return handleEsign(request, env || {}, url);
    if (p.startsWith('/api/att/')) return handleAttend(request, env || {}, url);
    if (p === '/api/ev') return handleEv(request, env || {});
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
    if (p === '/api/blog/ingest') return handleBlogIngest(request, env || {});
    if (p === '/blog' || p.startsWith('/blog/')) return handleBlog(request, env || {}, url);
    const idxKeyBody = indexnowKeyBody(env || {}, p);
    if (idxKeyBody) return new Response(idxKeyBody, {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store'}});
    if (p === '/ads.txt') return new Response('google.com, pub-5028864970655759, DIRECT, f08c47fec0942fa0\n', {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (p === '/llms.txt') return new Response(LLMS_TXT, {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (p === '/llms-full.txt') return new Response(LLMS_FULL, {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (ASSETS[p]) return new Response(ASSETS[p][1], {headers: {'content-type': ASSETS[p][0], 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff'}});
    if (REDIR[p]) return Response.redirect(o + REDIR[p][0], REDIR[p][1]);
    if (BIN[p]) return new Response(Uint8Array.from(atob(BIN[p][1]), c => c.charCodeAt(0)), {headers: {'content-type': BIN[p][0], 'cache-control': 'public, max-age=86400'}});
    if (VERIFY[p]) return new Response(VERIFY[p], {headers: {'content-type': 'text/html; charset=utf-8'}});
    if (p === '/robots.txt') return new Response(robotsTxt('https://' + (PRIMARY || 'dogubox.kr')), {headers: {'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600'}});
    if (p === '/sitemap.xml' || /^\\/sitemap-\\d+\\.xml$/.test(p)) {
      const entries = await collectIndexEntries(env || {});
      const canon = 'https://' + (PRIMARY || 'dogubox.kr');
      const doc = sitemapDocument(canon, entries);
      let xml = '';
      if (!doc.index) {
        if (p !== '/sitemap.xml') return new Response('not found', {status: 404, headers: {'content-type': 'text/plain; charset=utf-8'}});
        xml = doc.xml;
      } else if (p === '/sitemap.xml') xml = doc.xml;
      else {
        const n = Number(p.slice(9, -4)) - 1;
        xml = (doc.parts && doc.parts[n]) || '';
        if (!xml) return new Response('not found', {status: 404, headers: {'content-type': 'text/plain; charset=utf-8'}});
      }
      return new Response(xml, {headers: {'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=300'}});
    }
    if (p === '/favicon.svg' || p === '/favicon.ico') return new Response(FAV, {headers: {'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400'}});
    if (p === '/') { let hb = ''; try { hb = await blogHomeSection(env || {}); } catch (e) {} return new Response(PAGES['/'].replace('<!--BLOG_LATEST-->', () => hb), {headers: H}); }
    if (PAGES[p]) return new Response(PAGES[p], {headers: H});
    if (PAGES[p + '/']) return Response.redirect(o + p + '/', 301);
    return new Response(PAGES['/'].replace(/<main[^>]*>/, '$&<p style="max-width:960px;margin:0 auto 12px;color:#b42318">찾는 페이지가 없어 전체 도구 목록을 보여드립니다.</p>'), {status: 404, headers: {...H, 'cache-control': 'no-store'}});
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => { if (new Date(event.scheduledTime || Date.now()).getUTCHours() === 8) { try { await seoDaily(env || {}); } catch (e) {} } const r = await blogRun(env || {}, {}); try { const bg = await bgRun(env || {}, {}); if (bg && bg.state !== 'OFF') console.log('blogger', JSON.stringify(bg).slice(0, 300)); } catch (e) { console.log('blogger', String(e).slice(0, 160)); } try { const ix = await indexnowRun(env || {}, {cron: true}); console.log(ix && ix.text); } catch (e) { console.log('indexnow', String(e).slice(0, 160)); } try { await ytCron(env || {}); } catch (e) {} try { await qnaCron(env || {}); } catch (e) {} try { if (String((env || {}).ADMIN_AI_CRON || '') === '1') await iaiScheduled(env || {}); } catch (e) {} try { if (String((env || {}).ADMIN_AI_HEALTH_CRON || '') === '1') await iaiHealthScheduled(env || {}); } catch (e) {} try { if (String((env || {}).ADMIN_WORKFLOWS || '') === '1') await iaiWorkflowsScheduled(env || {}); } catch (e) {} return r; })());
  }
};
// workers.dev(미리보기·기본 주소)는 검색에 안 나오게: 모든 응답에 noindex
export default {
  async fetch(request, env, ctx) {
    const res = await ROUTER.fetch(request, env, ctx);
    const out = await applyAnalyticsOptOut(request, env, res);
    if (!new URL(request.url).hostname.endsWith('.workers.dev')) return out;
    const r = new Response(out.body, out); r.headers.set('x-robots-tag', 'noindex, nofollow'); return r;
  },
  scheduled(event, env, ctx) { return ROUTER.scheduled(event, env, ctx); }
};
""" % (site['name'], json.dumps(pages, ensure_ascii=False), json.dumps(FAV, ensure_ascii=False), json.dumps(site.get('primaryHost', '')), json.dumps(site.get('aliasHosts', [])), json.dumps(site.get('verifyFiles', {}), ensure_ascii=False), json.dumps(ASSETS, ensure_ascii=False), json.dumps(BIN), json.dumps(LASTMOD), json.dumps(PAGE_LASTMOD, ensure_ascii=False), json.dumps(SITEMAP_ALT, ensure_ascii=False), json.dumps(SITEMAP_LANGS, ensure_ascii=False), json.dumps(LLMS_TXT, ensure_ascii=False), json.dumps(LLMS_FULL, ensure_ascii=False), json.dumps(site.get('redirects', {})))
# 블로그(/blog/) 런타임 템플릿·도구 목록 (글은 Worker KV BLOG, 화면은 blog.js가 채움)
BLOG_SHELL = page('@@T@@', '@@D@@', '@@B@@', '/blog/', kind='guide')
QNA_SHELL = page('@@T@@', '@@D@@', '<link rel="stylesheet" href="' + KXCSS + '">@@B@@', '/qna/', kind='doc')
BLOG_TOOLS = [{k: t.get(k, '') for k in ('slug', 'short', 'desc', 'icon', 'card')} for t in tools]
BLOG_EXIST = sorted({re.sub(r'\s*\|.*$', '', m) for m in re.findall(r'<title>([^<]+)</title>', '\n'.join(pages.values()))})
# IndexNow 키 파일로 이미 공개된 값이다. API 비밀값이 아니다. 대시보드 INDEXNOW_KEY 가 있으면 그 값을 쓴다.
BLOG_IDXN_KEY = '60de6820f1dc308838f2d3179741607e'
# 운영자 전용 방문 통계(/admin/) 번들: Codex 통계 모듈 2개 + 관리 라우트 + 화면
def _mod(path):
    t = (ROOT / path).read_text(encoding='utf-8')
    t = re.sub(r'^import [^\n]*\n', '', t, flags=re.M)
    return re.sub(r'^export (?=(?:async )?(?:const|function) )', '', t, flags=re.M)
ADMIN_BUNDLE = '\n'.join([
    '// ---- admin: src/admin/analytics-optout.js ----', _mod('src/admin/analytics-optout.js'),
    '// ---- admin: src/admin/dogubox-funnel.js ----', _mod('src/admin/dogubox-funnel.js'),
    '// ---- admin: src/admin/dogubox-analytics.js ----', _mod('src/admin/dogubox-analytics.js'),
    'const ADMIN_CSS = ' + json.dumps((ROOT / 'src/admin/ui.css').read_text(encoding='utf-8'), ensure_ascii=False) + ';',
    'const ADMIN_UI_FUNNEL = ' + json.dumps((ROOT / 'src/admin/ui-funnel.js').read_text(encoding='utf-8'), ensure_ascii=False).replace('</', '<\\/') + ';',
    'const ADMIN_UI_ANALYTICS = ' + json.dumps((ROOT / 'src/admin/ui-analytics.js').read_text(encoding='utf-8'), ensure_ascii=False).replace('</', '<\\/') + ';',
    '// ---- admin: src/admin/admin.js ----', (ROOT / 'src/admin/admin.js').read_text(encoding='utf-8'),
    '// ---- qna: src/qna/qna.js ----', (ROOT / 'src/qna/qna.js').read_text(encoding='utf-8'),
    '// ---- user: src/user/user-api.js ----', (ROOT / 'src/user/user-api.js').read_text(encoding='utf-8'),
    '// ---- esign: src/esign/esign.js ----', (ROOT / 'src/esign/esign.js').read_text(encoding='utf-8'),
    '// ---- attend: src/attend/attend.js ----', (ROOT / 'src/attend/attend.js').read_text(encoding='utf-8'),
    '// ---- ev: src/ev.js ----', (ROOT / 'src/ev.js').read_text(encoding='utf-8'),
    (ROOT / 'src/realtime/kw-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/shop-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/rank-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/yt-api.js').read_text(encoding='utf-8'), (ROOT / 'src/realtime/brank-api.js').read_text(encoding='utf-8'),
    'const BLOG_SHELL = ' + json.dumps(BLOG_SHELL, ensure_ascii=False).replace('</', '<\\/') + ';',
    'const QNA_SHELL = ' + json.dumps(QNA_SHELL, ensure_ascii=False).replace('</', '<\\/') + ';',
    'const BLOG_TOOLS = ' + json.dumps(BLOG_TOOLS, ensure_ascii=False) + ';',
    'const BLOG_EXIST = ' + json.dumps(BLOG_EXIST, ensure_ascii=False) + ';',
    'const BLOG_IDXN_KEY = ' + json.dumps(BLOG_IDXN_KEY) + ';',
    '// ---- blog editor: src/blog/editor.mjs ----', _mod('src/blog/editor.mjs'),
    '// ---- blog capture: src/blog/capture.mjs ----', _mod('src/blog/capture.mjs'),
    '// ---- blog quality: src/blog/quality.mjs ----', _mod('src/blog/quality.mjs'),
    '// ---- blog ingest: src/blog/ingest.mjs ----', _mod('src/blog/ingest.mjs'),
    '// ---- seo: src/seo/indexnow.mjs ----', _mod('src/seo/indexnow.mjs'),
    (ROOT / 'src/blog/blog.js').read_text(encoding='utf-8'),
    '// ---- blogger writer: src/blog/blogger.mjs ----', _mod('src/blog/blogger.mjs'),
    'const PAGE_HASH = ' + json.dumps({k: hashlib.sha1(v.encode('utf-8')).hexdigest()[:12] for k, v in pages.items() if not k.startswith('/admin')}, ensure_ascii=False) + ';',
    (ROOT / 'src/seo/seo.js').read_text(encoding='utf-8'),
    'const IAI_EDIT_SRC = ' + json.dumps({k: [s[1:-1] if len(s) >= 2 and s[:1] == "'" and s[-1:] == "'" else s for s in v] for k, v in json.loads((ROOT / 'i18n' / 'edits_src.json').read_text(encoding='utf-8')).items()}, ensure_ascii=False).replace('</', '<\\/') + ';',
    'const IAI_FORM_SRC = ' + json.dumps({f'tools/{n}.after.html': (ROOT / 'tools' / f'{n}.after.html').read_text(encoding='utf-8') for n in ['resignation-letter', 'employment-certificate', 'career-certificate', 'leave-request', 'loan-agreement', 'power-of-attorney', 'written-apology', 'incident-report', 'certified-letter', 'quotation', 'transaction-statement', 'purchase-order'] if (ROOT / 'tools' / f'{n}.after.html').exists()}, ensure_ascii=False).replace('</', '<\\/') + ';',
    '// ---- admin: src/admin/internal-ai.mjs ----', _mod('src/admin/internal-ai.mjs'),
    '// ---- admin: src/admin/internal-ai-ext.mjs ----', _mod('src/admin/internal-ai-ext.mjs'),
    '// ---- admin: src/admin/internal-workflows.mjs ----', _mod('src/admin/internal-workflows.mjs'), ''])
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
