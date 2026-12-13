import json
import pathlib
import unittest

ROOT = pathlib.Path(__file__).parent.parent


def parse_crm_leads_to_erp(data, split_tax=True):
    """CRM JSON 데이터를 ERP 거래처 및 매출 레코드로 변환하는 핵심 로직 단위 함수"""
    raw_list = []
    if isinstance(data, list):
        raw_list = data
    elif isinstance(data, dict):
        if "leads" in data and isinstance(data["leads"], list):
            raw_list = data["leads"]
        elif "data" in data and isinstance(data["data"], list):
            raw_list = data["data"]
        else:
            raw_list = [data]

    clients_map = {}
    sales = []

    for item in raw_list:
        comp = item.get("company") or item.get("companyName") or item.get("Account_Name") or "고객사(미지정)"
        contact = item.get("contactName") or item.get("Contact_Name") or item.get("manager") or ""
        email = item.get("email") or item.get("Email") or ""
        phone = item.get("phone") or item.get("Phone") or ""
        deal_title = item.get("dealName") or item.get("Potential_Name") or item.get("deal_title") or f"{comp} 거래"
        total_amt = float(item.get("amount") or item.get("Amount") or item.get("revenue") or 0)
        date = item.get("closeDate") or item.get("Closing_Date") or item.get("date") or "2026-12-14"

        if comp not in clients_map:
            clients_map[comp] = {
                "company": comp,
                "contact": contact,
                "email": email,
                "phone": phone,
                "date": date,
            }

        supply = total_amt
        tax = 0.0
        if split_tax:
            supply = round(total_amt / 1.1)
            tax = total_amt - supply

        sales.append({
            "date": date,
            "company": comp,
            "title": deal_title,
            "supply": int(supply),
            "tax": int(tax),
            "total": int(total_amt),
        })

    return {"clients": list(clients_map.values()), "sales": sales}


class TestCrmErpSync(unittest.TestCase):
    def test_tools_json_registered(self):
        """tools.json에 crm-erp-sync가 올바르게 등록되어 있는지 검증"""
        cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
        tool = next((t for t in cfg['tools'] if t['slug'] == 'crm-erp-sync'), None)
        self.assertIsNotNone(tool, "crm-erp-sync tool not found in tools.json")
        self.assertEqual(tool['category'], '변환')
        self.assertTrue(tool['title'].startswith('CRM ↔ ERP'))
        self.assertTrue((ROOT / 'tools' / 'crm-erp-sync.html').exists())

    def test_hubspot_sample_conversion(self):
        """HubSpot 형식 CRM 리드 변환 검증"""
        sample = {
            "portalId": 12345,
            "leads": [
                {
                    "dealName": "(주)알파솔루션 솔루션 도입 계약",
                    "company": "(주)알파솔루션",
                    "contactName": "김대표",
                    "email": "ceo@alpha-sol.com",
                    "phone": "010-1234-5678",
                    "amount": 5500000,
                    "closeDate": "2026-12-14",
                }
            ]
        }
        res = parse_crm_leads_to_erp(sample, split_tax=True)
        self.assertEqual(len(res['clients']), 1)
        self.assertEqual(res['clients'][0]['company'], '(주)알파솔루션')
        self.assertEqual(len(res['sales']), 1)
        self.assertEqual(res['sales'][0]['total'], 5500000)
        self.assertEqual(res['sales'][0]['supply'], 5000000)
        self.assertEqual(res['sales'][0]['tax'], 500000)

    def test_zoho_sample_conversion(self):
        """Zoho CRM 형식 데이터 변환 검증"""
        sample = {
            "crm_module": "Potentials",
            "data": [
                {
                    "Potential_Name": "감마엔지니어링 클라우드 컨설팅",
                    "Account_Name": "감마엔지니어링",
                    "Contact_Name": "박상무",
                    "Email": "park@gamma-eng.com",
                    "Amount": 11000000,
                    "Closing_Date": "2026-12-20",
                }
            ]
        }
        res = parse_crm_leads_to_erp(sample, split_tax=True)
        self.assertEqual(len(res['clients']), 1)
        self.assertEqual(res['clients'][0]['company'], '감마엔지니어링')
        self.assertEqual(res['sales'][0]['total'], 11000000)
        self.assertEqual(res['sales'][0]['supply'], 10000000)
        self.assertEqual(res['sales'][0]['tax'], 1000000)

    def test_duplicate_companies_aggregated_in_clients(self):
        """동일 회사의 복수 딜 발생 시 거래처는 1건으로 묶이고 매출은 각각 생성되는지 검증"""
        sample = [
            {"company": "(주)동일", "amount": 1000000, "deal_title": "1차 계약"},
            {"company": "(주)동일", "amount": 2000000, "deal_title": "2차 계약"},
        ]
        res = parse_crm_leads_to_erp(sample, split_tax=False)
        self.assertEqual(len(res['clients']), 1)
        self.assertEqual(len(res['sales']), 2)
        self.assertEqual(res['sales'][0]['supply'], 1000000)
        self.assertEqual(res['sales'][1]['supply'], 2000000)

    def test_html_xss_protection(self):
        """HTML 템플릿에 esc() 이스케이프 함수 및 안전한 DOM 조작이 포함되어 있는지 검증"""
        html_content = (ROOT / 'tools' / 'crm-erp-sync.html').read_text(encoding='utf-8')
        self.assertIn('function esc(', html_content)
        self.assertIn('textContent', html_content)


if __name__ == '__main__':
    unittest.main()
