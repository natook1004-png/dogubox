import unittest, json, pathlib

ROOT = pathlib.Path(__file__).parent.parent

class TestInventoryReorder(unittest.TestCase):
    def test_meta_json_exists_and_valid(self):
        mf = ROOT / 'tools' / 'inventory-reorder.json'
        self.assertTrue(mf.exists(), 'inventory-reorder.json 메타 파일이 존재해야 합니다.')
        data = json.loads(mf.read_text(encoding='utf-8'))
        req_keys = ['slug', 'title', 'short', 'icon', 'category', 'desc', 'lead', 'card', 'added']
        for k in req_keys:
            self.assertIn(k, data, f'필수 키 {k} 누락')
        self.assertEqual(data['slug'], 'inventory-reorder')
        self.assertEqual(data['category'], '문서')

    def test_html_exists_and_safe(self):
        hf = ROOT / 'tools' / 'inventory-reorder.html'
        self.assertTrue(hf.exists(), 'inventory-reorder.html 조각 파일이 존재해야 합니다.')
        content = hf.read_text(encoding='utf-8')
        self.assertNotIn('<html', content.lower(), 'HTML 조각 파일에 html 태그가 없어야 합니다.')
        self.assertNotIn('<body', content.lower(), 'HTML 조각 파일에 body 태그가 없어야 합니다.')
        self.assertIn('재주문점', content, '재주문점(ROP) 안내 문구가 포함되어야 합니다.')
        self.assertIn('발주서', content, '발주서 자동 생성 기능이 포함되어야 합니다.')

if __name__ == '__main__':
    unittest.main()
