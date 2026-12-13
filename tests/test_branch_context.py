#!/usr/bin/env python3
"""브랜치 컨텍스트 UI 모듈 테스트 (이슈 #325)"""
import unittest
import pathlib
import sys

ROOT = pathlib.Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))

from build_branch import branch_menu, BRANCH_CSS

class TestBranchContext(unittest.TestCase):
    def test_branch_menu_html(self):
        html = branch_menu('/')
        self.assertIn('yh-branch-root', html)
        self.assertIn('yh-branch-select', html)
        self.assertIn('value="main"', html)
        self.assertIn('본점', html)

    def test_branch_css(self):
        self.assertIn('.yh-branch', BRANCH_CSS)
        self.assertIn('.yh-branch-sel', BRANCH_CSS)

    def test_branch_js_exists(self):
        js_file = ROOT / 'assets' / 'branch-context.js'
        self.assertTrue(js_file.exists(), 'branch-context.js 파일이 존재해야 합니다.')
        content = js_file.read_text(encoding='utf-8')
        self.assertIn('window.BranchContext', content)
        self.assertIn('branchchange', content)
        self.assertIn('updateUrlParam', content)

if __name__ == '__main__':
    unittest.main()
