import unittest
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).parent.parent

class TestBranchContext(unittest.TestCase):
    def test_tools_json_entry(self):
        tools_json = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        slugs = [t['slug'] for t in tools_json['tools']]
        self.assertIn('branch-context', slugs, "tools.json에 branch-context가 등록되어 있어야 합니다.")

    def test_tool_html_exists(self):
        tool_html = ROOT / 'tools' / 'branch-context.html'
        self.assertTrue(tool_html.exists(), "tools/branch-context.html 파일이 존재해야 합니다.")
        content = tool_html.read_text(encoding='utf-8')
        self.assertIn('branch-select', content, "브랜치 선택 드롭다운 UI가 포함되어야 합니다.")
        self.assertIn('?branch=', content, "?branch= URL 파라미터 동기화 코드가 포함되어야 합니다.")
        self.assertIn('currentBranch', content, "선택된 브랜치 상태 관리 로직이 포함되어야 합니다.")

    def test_build_runs_successfully(self):
        res = subprocess.run(['python3', str(ROOT / 'build.py')], capture_output=True, text=True)
        self.assertEqual(res.returncode, 0, f"python3 build.py 실패: {res.stderr}")
        dist_file = ROOT / 'dist' / 'branch-context' / 'index.html'
        self.assertTrue(dist_file.exists(), "dist/branch-context/index.html이 빌드되어야 합니다.")
        dist_content = dist_file.read_text(encoding='utf-8')
        self.assertIn('사업부·지점별 브랜치 전표 관리', dist_content)
        self.assertIn('branch-context-bar', dist_content)

if __name__ == '__main__':
    unittest.main()
