import unittest
import json
from pathlib import Path

class TestHRDashboard(unittest.TestCase):
    def test_hr_dashboard_files(self):
        root = Path(__file__).parent.parent
        json_path = root / 'tools' / 'hr-dashboard.json'
        html_path = root / 'tools' / 'hr-dashboard.html'
        
        self.assertTrue(json_path.exists(), "tools/hr-dashboard.json 파일이 존재해야 합니다.")
        self.assertTrue(html_path.exists(), "tools/hr-dashboard.html 파일이 존재해야 합니다.")
        
        data = json.loads(json_path.read_text(encoding='utf-8'))
        self.assertEqual(data.get('slug'), 'hr-dashboard')
        self.assertEqual(data.get('category'), '문서')

if __name__ == '__main__':
    unittest.main()
