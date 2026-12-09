"""build.py 가 쓰는 고정 HTML·CSS·SVG·문구 상수(2026-12-09 분리). 계산·데이터에 의존하지 않는 값만 둔다.
CSS 는 색을 끼워 넣는 틀(CSS_TMPL)이고, build.py 에서 CSS = CSS_TMPL % C 로 만든다."""

FAV = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="1" y="1" width="98" height="98" rx="22" fill="#fff" stroke="#dde3ec" stroke-width="2"/><rect x="10" y="10" width="80" height="80" rx="13" fill="none" stroke="#111827" stroke-width="7"/><path d="M39.86 44.66V35.93H72.68V25.92H27.32V54.67H72.68V44.66ZM56.94 64.07V56.67H44.4V64.07H25.99V74.08H74.01V64.07Z" fill="#111827"/><path d="M79 8 l4-6 M88 13 l7-3" stroke="#d0281c" stroke-width="5" stroke-linecap="round"/></svg>'

LOGO_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="30" height="30" aria-hidden="true" focusable="false"><rect x=".75" y=".75" width="98.5" height="98.5" rx="22" fill="#fff" stroke="#dde3ec" stroke-width="1.5"/><rect x="11" y="11" width="78" height="78" rx="11" fill="none" stroke="#111827" stroke-width="4.5"/><path d="M28.78 31.01V26.94H44.06V22.28H22.94V35.67H44.06V31.01ZM36.73 40.06V36.61H30.89V40.06H22.31V44.72H44.69V40.06Z" fill="#111827"/><path d="M69.24 26.51V32.35H74.74L75.05 21.85H53.95V26.51ZM67.41 39.34V45.15H61.56V39.34H53.33V34.68H75.67V39.34Z" fill="#111827"/><path d="M43.21 52.69H37.4V67.76H43.21V62.64H45.54V57.98H43.21ZM21.46 53V67.45H35.29V53H29.48V55.71H27.3V53ZM27.3 62.79V60.37H29.48V62.79ZM43.21 76.31V69.01H22.08V73.67H37.4V76.31Z" fill="#111827"/><path d="M64.5 62.08Q62.79 64.38 60.23 65.77Q57.66 67.17 54.56 67.42L53.31 63.07Q55.68 62.92 57.51 61.61Q59.34 60.31 60.41 58.11Q61.49 55.92 61.58 53.16H67.42Q67.51 55.92 68.59 58.11Q69.66 60.31 71.49 61.61Q73.32 62.92 75.69 63.07L74.44 67.42Q71.34 67.17 68.77 65.77Q66.21 64.38 64.5 62.08ZM53.31 75.84V71.18H75.69V75.84Z" fill="#111827"/><path d="M80 7 l4-6 M88.5 12 l7-3 M87 20 l8 1" stroke="#d0281c" stroke-width="3.6" stroke-linecap="round"/></svg>'

CSS_TMPL = """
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
"""

TOOL_FOOT = {'attend': '현장 설정과 출퇴근 기록(이름·사진·특이사항)은 브라우저에서 암호화된 뒤 암호문만 180일간 보관되고, 열쇠는 링크에만 있어 운영자도 읽을 수 없습니다. 위치(GPS)와 주민등록번호는 받지 않습니다.', 'labor-contract': '작성 내용은 브라우저 안에서 처리됩니다. 서명 링크를 만든 경우에만 계약서와 서명이 브라우저에서 암호화된 뒤 암호문만 30일간 보관되고, 열쇠는 링크에만 있어 운영자도 읽을 수 없습니다. 주민등록번호는 받지 않습니다.'}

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

LEGAL = [('about', '도구박스 소개', '도구박스 운영자(바르고오르다)와 운영 원칙: 파일을 서버에 올리지 않는 무료 문서 도구 {{N_DOC}}개·계산기 {{N_CALC}}개·업무 서식 {{N_FORM}}종, 키워드 분석 데이터 출처, 블로그 작성 방식, 문의 방법을 안내합니다.'),
         ('privacy', '개인정보처리방침', '도구박스 도구는 파일과 입력한 글을 서버로 보내지 않습니다(키워드 분석 제외). 어떤 정보를 처리하고 처리하지 않는지 안내합니다.'),
         ('terms', '이용약관', '도구박스 무료 도구의 이용 조건, 결과물 확인, 책임 범위, 금지하는 이용을 안내합니다.'),
         ('licenses', '오픈소스 고지', '도구박스가 사용하는 공개 소프트웨어와 글꼴의 라이선스 목록입니다.')]

HEAD_ANALYTICS = (
    '<script async src="https://www.googletagmanager.com/gtag/js?id=G-FD5SMHZZT3"></script>'
    '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}'
    'gtag("js",new Date());gtag("config","G-FD5SMHZZT3");</script>'
    '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5028864970655759" crossorigin="anonymous"></script>'
)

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

TOOL_ICON_CSS = ('.yh-card i svg{width:20px;height:20px}.yh-card i.tf{background:#fdeeeb;color:#c8321f}.yh-card i.tp{background:#eaf0ff;color:#2f5bd3}'
                 '.yh-card i.tc{background:#fff3df;color:#b0600a}.yh-card i.ti{background:#e6f4ee;color:#13805c}.yh-card i.tw{background:#f1edfb;color:#6c46c9}.yh-card i.te{background:#e8edf9;color:#16213a}'
                 'body.pg-home .yh-card i.tf{background:#fdeeeb;color:#c8321f}body.pg-home .yh-card i.tp{background:#eaf0ff;color:#2f5bd3}body.pg-home .yh-card i.tc{background:#fff3df;color:#b0600a}'
                 'body.pg-home .yh-card i.ti{background:#e6f4ee;color:#13805c}body.pg-home .yh-card i.tw{background:#f1edfb;color:#6c46c9}body.pg-home .yh-card i.te{background:#e8edf9;color:#16213a}')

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

GOV_SRC = [('정부24', 'https://www.gov.kr', '주민등록표 등본·초본 등 민원 신청·발급', '행정안전부가 2019년 7월 31일 "국민이 자주 찾는 민원서식 100종" 모음을 정부24 자료실(고객센터 › 자료실)에 올렸다고 공지했습니다. 오래된 자료이므로 제출 전에 지금도 같은 서식을 쓰는지 꼭 확인하세요.', 'https://www.gov.kr/portal/ntcItm/61000?Mcode=2300&srchPortalYn=Y'),
           ('고용노동부', 'https://www.moel.go.kr', '표준 근로계약서·표준 취업규칙', '2025년 3월 7일 개정 표준 근로계약서와 표준 취업규칙을 게시했고, 한글(HWP) 파일로 받을 수 있습니다. 표준 양식이라도 실제 근로조건과 다른 내용은 고쳐 써야 합니다.', 'https://www.moel.go.kr/info/etc/dataroom/view.do?bbs_seq=20250300356'),
           ('고용24', 'https://www.work24.go.kr', '실업급여·육아휴직·출산전후휴가', '신청 절차와 온라인 신청을 안내합니다. 모든 서비스가 빈 양식을 내려받는 방식은 아니고, 사업주가 내는 확인서와 본인이 내는 신청서가 나뉘는 경우가 많습니다.', 'https://www.work24.go.kr'),
           ('국세청', 'https://www.nts.go.kr', '사업자등록·세금 신고 서식', '사업자등록 신청 때 내는 서류(사업자등록신청서, 임차한 경우 임대차계약서 사본, 인허가 사업은 허가·등록·신고증 사본, 공동사업자는 동업계약서 등)와 주요 서식 작성 요령을 안내합니다. 신청과 증명 발급은 홈택스에서 합니다.', 'https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7778&mi=2334'),
           ('국가법령정보센터', 'https://www.law.go.kr', '법령에 붙은 별지 서식', '법령·시행규칙에 첨부된 공식 서식(별지)을 원문으로 확인할 수 있습니다.', 'https://www.law.go.kr')]

DL_GROUPS = [('견적·거래', [('b_quote', '견적서', 'quotation'), ('b_statement', '거래명세서', 'transaction-statement'), ('b_order', '발주서', 'purchase-order'), ('b_receipt', '영수증', None)]),
             ('회사·총무', [('b_approval', '품의서', None), ('b_expense', '지출결의서', None), ('b_minutes', '회의록', None)]),
             ('인사·근태', [('resignation', '사직서', 'resignation-letter'), ('leave', '휴가신청서 (연차·반차·병가)', 'leave-request'), ('incident', '경위서', 'incident-report'), ('apology', '시말서', 'written-apology'), ('employment', '재직증명서', 'employment-certificate'), ('career', '경력증명서', 'career-certificate')]),
             ('개인·계약', [('loan', '차용증', 'loan-agreement'), ('poa', '위임장', 'power-of-attorney'), ('certified', '내용증명', 'certified-letter')])]

OFFICIAL_FILES = [('고용노동부', '표준 근로계약서 (2025년 개정)', 'HWP', 'https://www.moel.go.kr/common/downloadFile.do?file_seq=20250800411&bbs_seq=20250300356&bbs_id=29&file_ext=hwp', 'https://www.moel.go.kr/info/etc/dataroom/view.do?bbs_seq=20250300356'),
                  ('고용노동부', '표준 취업규칙 (2025년 개정)', 'HWP', 'https://www.moel.go.kr/common/downloadFile.do?file_seq=20250800410&bbs_seq=20250300356&bbs_id=29&file_ext=hwp', 'https://www.moel.go.kr/info/etc/dataroom/view.do?bbs_seq=20250300356')]

DL_CSS = ('<style>.dl-g{background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden;margin:10px 0 0}.dl-r{display:flex;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid var(--line)}.dl-r:first-child{border-top:0}'
          '.dl-r b{flex:1;font-size:16px;min-width:0}.dl-r b a{font-size:13px;font-weight:600;color:var(--c);margin-left:8px;text-decoration:none;white-space:nowrap}.dl-f{display:flex;gap:6px;flex-wrap:wrap}'
          '#df-lib-msg{position:sticky;bottom:0;background:#fff;border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-top:14px;min-height:0}#df-lib-msg:empty{display:none}'
          '@media(max-width:600px){.dl-r{flex-wrap:wrap;gap:8px}.dl-r b{flex-basis:100%}}</style>')

RT_HOME_CSS = ('<style>.yh-rt{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 12px}.yh-rt input{flex:1 1 220px;min-width:0;font:inherit;font-size:16px;padding:12px 14px;border:2px solid var(--line);border-radius:12px;background:#fff;outline:none}'
    '.yh-rt input:focus{border-color:var(--c)}.yh-rt button{font:inherit;font-weight:800;font-size:15px;border:0;border-radius:12px;background:var(--c);color:#fff;padding:12px 16px;cursor:pointer}'
    '.yh-rt button.b2{background:#1d6fd6}@media(max-width:520px){.yh-rt button{flex:1 1 40%}}</style>')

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
