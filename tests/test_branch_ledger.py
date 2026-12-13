import unittest

def allocate_shared_cost(branches, shared_cost, method='revenue'):
    """
    branches: list of dict(name, headcount, revenue, direct_cost)
    method: 'revenue' | 'headcount' | 'equal'
    """
    total_rev = sum(b['revenue'] for b in branches)
    total_emp = sum(b['headcount'] for b in branches)
    count = len(branches)
    if count == 0:
        return []

    result = []
    for b in branches:
        if method == 'revenue':
            allocated = (b['revenue'] / total_rev * shared_cost) if total_rev > 0 else (shared_cost / count)
        elif method == 'headcount':
            allocated = (b['headcount'] / total_emp * shared_cost) if total_emp > 0 else (shared_cost / count)
        else:
            allocated = shared_cost / count

        total_cost = b['direct_cost'] + allocated
        profit = b['revenue'] - total_cost
        margin = (profit / b['revenue'] * 100) if b['revenue'] > 0 else 0
        result.append({
            'name': b['name'],
            'allocated': round(allocated, 2),
            'total_cost': round(total_cost, 2),
            'profit': round(profit, 2),
            'margin': round(margin, 2)
        })
    return result

class TestBranchLedger(unittest.TestCase):
    def setUp(self):
        self.branches = [
            {'name': '본점', 'headcount': 6, 'revenue': 60000000, 'direct_cost': 30000000},
            {'name': '지점A', 'headcount': 4, 'revenue': 40000000, 'direct_cost': 20000000},
        ]
        self.shared_cost = 10000000

    def test_revenue_allocation(self):
        res = allocate_shared_cost(self.branches, self.shared_cost, method='revenue')
        self.assertEqual(res[0]['allocated'], 6000000.0)
        self.assertEqual(res[1]['allocated'], 4000000.0)
        self.assertEqual(res[0]['profit'], 24000000.0)
        self.assertEqual(res[1]['profit'], 16000000.0)

    def test_headcount_allocation(self):
        res = allocate_shared_cost(self.branches, self.shared_cost, method='headcount')
        self.assertEqual(res[0]['allocated'], 6000000.0)
        self.assertEqual(res[1]['allocated'], 4000000.0)

    def test_equal_allocation(self):
        res = allocate_shared_cost(self.branches, self.shared_cost, method='equal')
        self.assertEqual(res[0]['allocated'], 5000000.0)
        self.assertEqual(res[1]['allocated'], 5000000.0)
        self.assertEqual(res[0]['profit'], 25000000.0)
        self.assertEqual(res[1]['profit'], 15000000.0)

if __name__ == '__main__':
    unittest.main()
