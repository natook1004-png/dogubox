"""생활 세금 Q&A(tools/tax-life-qna) 시험.

- 도구 등록·연결(세금 계산기에서 들어오는 링크)
- 사용자가 쓴 글을 저장·전송하지 않는지(저장소·전송 API 없음, 영학AI 규칙 검사와 같은 패턴 0건)
- 모든 답변에 공식 출처(국세청·정책브리핑)와 확인 날짜가 있는지
- 주민등록번호·긴 번호 가림 정규식이 의도대로 동작하는지
"""
import json
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HTML = ROOT / 'tools' / 'tax-life-qna.html'
AFTER = ROOT / 'tools' / 'tax-life-qna.after.html'
ENTRY = ROOT / 'tools' / 'tax-life-qna.json'


def _js_regex(src, name):
    m = re.search(name + r'=/(.+?)/g', src)
    assert m, name + ' 정규식을 찾지 못했습니다'
    return re.compile(m.group(1))


class TestTaxLifeQna(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.src = HTML.read_text(encoding='utf-8')

    def test_registered(self):
        entry = json.loads(ENTRY.read_text(encoding='utf-8'))
        self.assertEqual(entry['slug'], 'tax-life-qna')
        for k in ('slug', 'title', 'short', 'icon', 'category', 'desc', 'lead', 'card', 'added'):
            self.assertTrue(entry.get(k), k + ' 항목이 비어 있습니다')
        self.assertTrue(AFTER.exists())

    def test_linked_from_tax_calculator(self):
        calc = (ROOT / 'tools' / 'tax-calculator.html').read_text(encoding='utf-8')
        self.assertIn('href="/tax-life-qna/"', calc)

    def test_no_storage_or_transmission(self):
        banned = ['localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'fetch(',
                  'XMLHttpRequest', 'sendBeacon', 'WebSocket', '<form']
        for b in banned:
            self.assertNotIn(b, self.src, b + ' 사용 금지(사용자 글은 저장·전송하지 않음)')
        # 사용자 글을 주소(#)에 담지 않는다: 공유 링크는 질문 id 만
        self.assertNotIn('bindHash', self.src)
        self.assertIn("'#q='+encodeURIComponent", self.src)

    def test_review_rule_patterns_clean(self):
        # 영학AI hq/src/review.js RISKY 목록과 같은 패턴. 하나라도 걸리면 검토 FAIL.
        risky = [r'\beval\s*\(', r'new\s+Function\s*\(', r'document\.write\s*\(', r'importScripts\s*\(',
                 r'(?i)<script[^>]+src\s*=\s*["\']?\s*(https?:)?//', r'(?i)<iframe', r'document\.cookie',
                 r'child_process', r'(?i)<form[^>]+action\s*=\s*["\']?\s*https?:',
                 r'\b(navigator\.sendBeacon|new\s+WebSocket)\s*\(',
                 r'(?i)localStorage[^;\n]{0,40}(token|secret|password|key)']
        for pat in risky:
            self.assertIsNone(re.search(pat, self.src), pat)

    def test_every_answer_has_official_source(self):
        block = self.src[self.src.index('var QA=['):self.src.index('var DOCS=')]
        ids = re.findall(r"\{id:'([a-z0-9-]+)'", block)
        urls = re.findall(r"url:'([^']+)'", block)
        self.assertGreaterEqual(len(ids), 8)
        self.assertEqual(len(ids), len(set(ids)), '질문 id 중복')
        self.assertEqual(len(ids), len(urls), '출처 없는 답변이 있습니다')
        for u in urls:
            self.assertRegex(u, r'^https://www\.(nts\.go\.kr|korea\.kr)/')
        self.assertRegex(self.src, r"var CHECKED='20\d\d-\d\d-\d\d'")

    def test_mask_patterns(self):
        rrn = _js_regex(self.src, 'RRN')
        longnum = _js_regex(self.src, 'LONGNUM')
        self.assertTrue(rrn.search('주민번호 900101-1234567 입니다'))
        self.assertTrue(rrn.search('900101 - 2234567'))
        self.assertIsNone(rrn.search('2025년 소득 3,000,000원'))
        digits = lambda m: len(re.sub(r'\D', '', m.group(0)))
        acct = longnum.search('계좌 110-123-456789')
        self.assertTrue(acct and digits(acct) >= 10)
        card = longnum.search('카드 1234 5678 9012 3456')
        self.assertTrue(card and digits(card) >= 10)
        # 날짜·금액은 가리지 않는다(10자리 미만 또는 쉼표)
        for keep in ('2026-06-01', '30,000,000원', '5,500만 원'):
            m = longnum.search(keep)
            self.assertTrue(m is None or digits(m) < 10, keep)


if __name__ == '__main__':
    unittest.main()
