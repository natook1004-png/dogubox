import unittest
import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

def calculate_unit_option_sale(base_price, base_stock, ratio, qty):
    """맞춤 단위·옵션 비율에 따른 단가, 총매출액, 환산 차감재고 계산 함수"""
    unit_price = round(base_price * ratio)
    total_amount = round(unit_price * qty)
    total_base_equiv = ratio * qty
    remaining_stock = base_stock - total_base_equiv
    return {
        "unit_price": unit_price,
        "total_amount": total_amount,
        "total_base_equiv": total_base_equiv,
        "remaining_stock": remaining_stock
    }

class TestUnitOptions(unittest.TestCase):
    def test_meta_json(self):
        meta_path = ROOT / 'tools' / 'unit-options.json'
        self.assertTrue(meta_path.exists(), "tools/unit-options.json 파일이 존재해야 합니다.")
        data = json.loads(meta_path.read_text(encoding='utf-8'))
        self.assertEqual(data.get('slug'), 'unit-options')
        self.assertEqual(data.get('category'), '계산기')

    def test_quarter_bag_sale(self):
        # 1 bag 기준가격 60,000원, 초기재고 100 bag
        base_price = 60000
        base_stock = 100.0
        # 'quarter bag' 옵션 (비율 0.25) 1개 판매
        res = calculate_unit_option_sale(base_price, base_stock, 0.25, 1)
        self.assertEqual(res["unit_price"], 15000)
        self.assertEqual(res["total_amount"], 15000)
        self.assertEqual(res["total_base_equiv"], 0.25)
        self.assertEqual(res["remaining_stock"], 99.75)

    def test_multiple_quarter_bag_sale(self):
        # 'quarter bag' (비율 0.25) 4개 판매 시 1 bag 상당 소진 및 60,000원 매출
        res = calculate_unit_option_sale(60000, 50.0, 0.25, 4)
        self.assertEqual(res["total_amount"], 60000)
        self.assertEqual(res["total_base_equiv"], 1.0)
        self.assertEqual(res["remaining_stock"], 49.0)

if __name__ == '__main__':
    unittest.main()
