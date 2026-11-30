#!/usr/bin/env python3
"""llms.txt 생성: 실제 도구 한 줄, 처리 위치, 언어."""
import pathlib, sys, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from src.seo.llms_txt import build_llms, tool_processing

SITE = {'name': '도구박스'}
LANGS = [('en', 'English', 'en'), ('ja', '日本語', 'ja')]
TOOLS = [
    {'slug': 'pdf-merge', 'short': 'PDF 합치기', 'card': '여러 PDF를 하나로', 'desc': '브라우저에서 합칩니다.', 'category': 'PDF'},
    {'slug': 'ledger', 'short': '장부', 'card': '견적과 수금', 'desc': '구글 드라이브 장부', 'category': '문서'},
    {'slug': 'quotation', 'short': '견적서', 'card': '견적서 작성', 'desc': '양식을 채웁니다.', 'category': '문서'},
]

class LlmsTest(unittest.TestCase):
    def test_claims(self):
        short, full = build_llms(SITE, TOOLS, LANGS, 'https://dogubox.kr')
        self.assertIn('도구박스는 가입 없이', short)
        self.assertNotIn('도구박스은', short)
        self.assertIn('https://dogubox.kr/pdf-merge/', short)
        self.assertIn('PDF 합치기', short)
        self.assertIn('DoguBox is a free toolkit', short)
        self.assertIn('키워드만 네이버', short)
        self.assertIn('https://dogubox.kr/en/', short)
        self.assertIn('https://dogubox.kr/ja/', short)
        self.assertIn('https://dogubox.kr/contact/', short)
        self.assertIn('브라우저 안에서 동작', full)
        self.assertIn('구글 드라이브', full)
        self.assertNotIn('모든 파일이 서버로 올라가지 않습니다', short)
        self.assertTrue(short.endswith('\n'))

    def test_processing(self):
        self.assertIn('브라우저', tool_processing(TOOLS[0]))
        self.assertIn('구글 드라이브', tool_processing(TOOLS[1]))
        self.assertIn('서버로 올리지 않는다', tool_processing(TOOLS[2]))

if __name__ == '__main__':
    unittest.main()
