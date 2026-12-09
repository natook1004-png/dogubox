import unittest

def convert_bytes(val, unit):
    mult = {
        'B': 1,
        'KB': 1000,
        'MB': 1000**2,
        'GB': 1000**3,
        'TB': 1000**4,
        'KiB': 1024,
        'MiB': 1024**2,
        'GiB': 1024**3,
        'TiB': 1024**4
    }
    bytes_val = val * mult[unit]
    return {
        'B': bytes_val,
        'KB': bytes_val / 1000,
        'MB': bytes_val / (1000**2),
        'KiB': bytes_val / 1024,
        'MiB': bytes_val / (1024**2)
    }

class TestFileSize(unittest.TestCase):
    def test_si_conversion(self):
        res = convert_bytes(1, 'MB')
        self.assertEqual(res['B'], 1000000)
        self.assertEqual(res['KB'], 1000)
        self.assertEqual(res['MB'], 1)

    def test_iec_conversion(self):
        res = convert_bytes(1, 'MiB')
        self.assertEqual(res['B'], 1048576)
        self.assertEqual(res['KiB'], 1024)
        self.assertEqual(res['MiB'], 1)

if __name__ == '__main__':
    unittest.main()
