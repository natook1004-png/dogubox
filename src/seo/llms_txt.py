# /llms.txt · /llms-full.txt 본문. build.py 가 도구 목록으로 매번 다시 만든다.
# 파일 처리 문구는 코드와 맞춘다. PDF·이미지·도장·서식은 브라우저, 키워드는 조회만, 장부는 사용자 구글 드라이브.

LOCAL_CATS = {'PDF', '이미지', '변환', '글쓰기', '계산기'}
LOCAL_SLUGS = {'dojang', 'sign', 'stamp-transparent', 'remove-background-color'}


def _one(s):
    return ' '.join(str(s or '').split())


def _topic(word):
    """은/는. 마지막 글자에 받침이 있으면 은."""
    ch = word[-1] if word else ''
    code = ord(ch) - 0xAC00
    if 0 <= code <= 11172 and code % 28:
        return word + '은'
    return word + '는'


def tool_processing(t):
    slug = t.get('slug') or ''
    if slug == 'ledger':
        return '장부 내용은 사용자 본인의 구글 드라이브 시트에 저장한다. 체험은 그 브라우저에만 남고, 도구박스 서버에는 장부 내용을 저장하지 않는다.'
    if t.get('category') in LOCAL_CATS or slug in LOCAL_SLUGS:
        return '이 도구는 브라우저 안에서 동작하고, 파일과 입력한 글은 도구박스 서버로 올리지 않는다.'
    return '문서는 브라우저에서 만들고, 입력한 내용과 파일은 도구박스 서버로 올리지 않는다.'


def build_llms(site, tools, langs, origin):
    """langs: [(code, name, hreflang, ...)]"""
    name = site.get('name') or '도구박스'
    origin = origin.rstrip('/')
    ko = [
        f'# {name} (dogubox.kr)',
        '',
        f'> {_topic(name)} 가입 없이 쓰는 무료 도구 모음이다. PDF·이미지·도장·업무 서식은 브라우저에서 처리하고 파일은 도구박스 서버로 올리지 않는다. 키워드 분석은 입력한 키워드만 네이버 또는 유튜브 조회에 쓴다. 장부를 구글 드라이브에 저장할 때만 사용자 본인의 구글 계정으로 로그인한다.',
        '> DoguBox is a free toolkit. PDF, image, stamp, and form tools run in the browser and do not upload files to the DoguBox server. Keyword research sends only the keyword you type (Naver or YouTube). The ledger can be tried with no account; saving it uses the user\'s own Google Drive.',
        '',
        '## 문서·서식 도구',
    ]
    full = list(ko)
    for t in tools:
        url = origin + '/' + t['slug'] + '/'
        line = f'- [{_one(t.get("short") or t.get("title"))}]({url}): {_one(t.get("card") or t.get("desc"))}'
        ko.append(line)
        full.append(line)
        full.append('  - ' + tool_processing(t))
        desc = _one(t.get('desc'))
        if desc and desc != _one(t.get('card')):
            full.append('  - ' + desc)
    ko += ['', '## 키워드 분석',
           f'- [블로그 키워드]({origin}/keyword/blog-rank/): 주제별 검색 키워드 순위. 입력한 키워드만 네이버 API 조회에 쓴다. 파일은 올리지 않는다.',
           f'- [쇼핑 키워드]({origin}/keyword/rank/): 쇼핑 분야 클릭 순위와 상품 키워드. 입력한 키워드만 조회에 쓴다.',
           f'- [유튜브 키워드]({origin}/realtime/youtube/): 급상승 영상에서 뽑은 키워드. 입력한 키워드는 저장하지 않고 YouTube Data API로 조회한다.',
           f'- [선택 비교]({origin}/keyword/compare/): 고른 키워드를 블로그·쇼핑·유튜브 지표로 비교한다. 고른 목록은 그 브라우저에 남는다.',
           '',
           '## 언어',
           f'- 한국어 (ko): {origin}/',
           ]
    full += ko[len(full):]
    for code, label, hl, *_ in langs:
        line = f'- {label} ({hl}): {origin}/{code}/'
        ko.append(line)
        full.append(line)
    tail = ['', '## 더 보기',
            f'- [블로그]({origin}/blog/): 사용 방법 글. 공개된 글만 검색에 나온다.',
            f'- [Q&A]({origin}/qna/): 도구 사용 질문.',
            f'- [문의]({origin}/contact/): 오류 신고·도구 제안·개인정보 요청. 이메일만 안내하고 전화·주소는 없다.',
            f'- [개인정보처리방침]({origin}/privacy/)',
            f'- [사이트맵]({origin}/sitemap.xml)',
            '']
    ko += tail
    full += tail
    return '\n'.join(ko).strip() + '\n', '\n'.join(full).strip() + '\n'
