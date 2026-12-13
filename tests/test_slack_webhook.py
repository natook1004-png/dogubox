import unittest
import json
from pathlib import Path

class TestSlackWebhook(unittest.TestCase):
    def setUp(self):
        self.root = Path(__file__).resolve().parent.parent
        self.tools_cfg = json.loads((self.root / 'tools.json').read_text(encoding='utf-8'))

    def test_tool_registered_in_tools_json(self):
        slugs = [t['slug'] for t in self.tools_cfg['tools']]
        self.assertIn('slack-webhook', slugs, "slack-webhook 도구가 tools.json에 등록되어 있어야 합니다.")

    def test_tool_html_exists_and_valid(self):
        tool_html_path = self.root / 'tools' / 'slack-webhook.html'
        self.assertTrue(tool_html_path.exists(), "tools/slack-webhook.html 파일이 존재해야 합니다.")
        content = tool_html_path.read_text(encoding='utf-8')
        self.assertIn('sw-send-btn', content)
        self.assertIn('mock://localhost', content)
        self.assertIn('buildPayload', content)
        self.assertNotIn('<html', content.lower(), "tools/<slug>.html 조각에는 <html> 태그가 없어야 합니다.")
        self.assertNotIn('<body', content.lower(), "tools/<slug>.html 조각에는 <body> 태그가 없어야 합니다.")

    def test_build_script_runs_cleanly(self):
        import subprocess
        res = subprocess.run(['python3', 'build.py'], cwd=self.root, capture_output=True, text=True)
        self.assertEqual(res.returncode, 0, f"build.py 실행 실패: {res.stderr}")

if __name__ == '__main__':
    unittest.main()
