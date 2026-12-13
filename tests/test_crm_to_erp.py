import json
import unittest
from pathlib import Path


def normalize_crm_data(raw):
    items = []
    if isinstance(raw, list):
        items = raw
    elif isinstance(raw, dict):
        if isinstance(raw.get("leads"), list):
            items = raw["leads"]
        elif isinstance(raw.get("deals"), list):
            items = raw["deals"]
        elif isinstance(raw.get("data"), list):
            items = raw["data"]
        else:
            items = [raw]

    result = {"partners": [], "sales": []}
    partner_set = set()

    for idx, item in enumerate(items):
        if not isinstance(item, dict):
            continue
        partner_name = (
            item.get("company")
            or item.get("Account_Name")
            or item.get("client_name")
            or item.get("customer")
            or item.get("company_name")
            or f"거래처_{idx + 1}"
        )
        deal_name = (
            item.get("dealname")
            or item.get("Deal_Name")
            or item.get("title")
            or item.get("memo")
            or "용역 및 상품 매출"
        )
        date = str(item.get("closedate") or item.get("Closing_Date") or item.get("date") or "2026-12-11")[:10]
        raw_amt = item.get("amount") or item.get("Amount") or item.get("contract_amount") or item.get("total") or 0
        try:
            amount = int(raw_amt)
        except (ValueError, TypeError):
            amount = 0

        is_vat_inc = bool(item.get("vat_included"))
        supply = round(amount / 1.1) if is_vat_inc else amount
        vat = (amount - supply) if is_vat_inc else round(supply * 0.1)
        memo = item.get("Description") or item.get("contact_email") or item.get("memo") or ""

        if partner_name not in partner_set:
            partner_set.add(partner_name)
            result["partners"].append({
                "name": partner_name,
                "type": "매출처",
                "contact": item.get("contact_email") or "",
                "memo": "CRM 연동 등록"
            })

        result["sales"].append({
            "type": "매출",
            "date": date,
            "partner": partner_name,
            "item": deal_name,
            "supply": supply,
            "vat": vat,
            "total": supply + vat,
            "memo": memo
        })

    return result


class TestCrmToErp(unittest.TestCase):
    def test_hubspot_mapping(self):
        raw = [
            {
                "dealname": "알파소프트 CRM 계약",
                "amount": 5000000,
                "closedate": "2026-12-10",
                "company": "(주)알파소프트",
                "contact_email": "sales@alphasoft.co.kr"
            }
        ]
        res = normalize_crm_data(raw)
        self.assertEqual(len(res["partners"]), 1)
        self.assertEqual(res["partners"][0]["name"], "(주)알파소프트")
        self.assertEqual(len(res["sales"]), 1)
        self.assertEqual(res["sales"][0]["partner"], "(주)알파소프트")
        self.assertEqual(res["sales"][0]["supply"], 5000000)
        self.assertEqual(res["sales"][0]["vat"], 500000)
        self.assertEqual(res["sales"][0]["total"], 5500000)

    def test_zoho_and_webhook_payload(self):
        webhook_payload = {
            "event": "lead.converted",
            "leads": [
                {
                    "client_name": "베타커머스",
                    "contract_amount": 1100000,
                    "vat_included": True,
                    "date": "2026-12-11"
                }
            ]
        }
        res = normalize_crm_data(webhook_payload)
        self.assertEqual(len(res["sales"]), 1)
        sale = res["sales"][0]
        self.assertEqual(sale["partner"], "베타커머스")
        self.assertEqual(sale["supply"], 1000000)
        self.assertEqual(sale["vat"], 100000)
        self.assertEqual(sale["total"], 1100000)

    def test_tools_json_entry(self):
        tools_json = Path(__file__).resolve().parent.parent / "tools.json"
        data = json.loads(tools_json.read_text(encoding="utf-8"))
        slugs = [t["slug"] for t in data.get("tools", [])]
        self.assertIn("crm-to-erp", slugs)


if __name__ == "__main__":
    unittest.main()
