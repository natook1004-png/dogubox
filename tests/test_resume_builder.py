#!/usr/bin/env python3
"""이력서·커버레터 빌더 (resume-builder) 검증 시험"""
import json, pathlib, unittest

ROOT = pathlib.Path(__file__).parent.parent

class TestResumeBuilder(unittest.TestCase):
    def setUp(self):
        self.cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        self.tools = self.cfg['tools']

    def test_tools_json_entry(self):
        matches = [t for t in self.tools if t.get('slug') == 'resume-builder']
        self.assertEqual(len(matches), 1, 'resume-builder가 tools.json에 1개 등록되어 있어야 함')
        t = matches[0]
        self.assertEqual(t.get('category'), '문서')
        self.assertTrue('이력서' in t.get('title', ''))
        self.assertTrue('PDF' in t.get('desc', ''))

    def test_files_exist(self):
        html_path = ROOT / 'tools' / 'resume-builder.html'
        after_path = ROOT / 'tools' / 'resume-builder.after.html'
        self.assertTrue(html_path.exists(), 'tools/resume-builder.html 파일이 존재해야 함')
        self.assertTrue(after_path.exists(), 'tools/resume-builder.after.html 파일이 존재해야 함')
        
        content = html_path.read_text(encoding='utf-8')
        self.assertIn('rb-preview', content, '미리보기 요소가 있어야 함')
        self.assertIn('window.print', content, '인쇄(PDF 다운로드) 기능이 있어야 함')
        self.assertIn('localStorage', content, '로컬 자동저장 기능이 있어야 함')

if __name__ == '__main__':
    unittest.main()
