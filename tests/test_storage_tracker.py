import unittest
import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

class TestStorageTracker(unittest.TestCase):
    def test_meta_json_exists_and_valid(self):
        meta_path = ROOT / 'tools' / 'storage-tracker.json'
        self.assertTrue(meta_path.exists(), "storage-tracker.json file should exist")
        data = json.loads(meta_path.read_text(encoding='utf-8'))
        self.assertEqual(data.get('slug'), 'storage-tracker')
        self.assertIn('title', data)
        self.assertIn('category', data)

    def test_html_fragment_exists(self):
        html_path = ROOT / 'tools' / 'storage-tracker.html'
        self.assertTrue(html_path.exists(), "storage-tracker.html file should exist")
        content = html_path.read_text(encoding='utf-8')
        self.assertIn('cx-st', content)
        self.assertNotIn('<html', content.lower())

if __name__ == '__main__':
    unittest.main()
