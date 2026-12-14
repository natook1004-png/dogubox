import unittest, json, os

class TestInventoryTool(unittest.TestCase):
    def setUp(self):
        self.storage_file='tests/.inventory_tmp.json'
        # emulate localStorage via file
        if os.path.exists(self.storage_file):
            os.remove(self.storage_file)
        self.original = os.getenv('LOCAL_STORAGE_PATH')
        os.environ['LOCAL_STORAGE_PATH']=self.storage_file
    def tearDown(self):
        if os.path.exists(self.storage_file):
            os.remove(self.storage_file)
        if self.original is not None:
            os.environ['LOCAL_STORAGE_PATH']=self.original
    def test_add_and_load(self):
        # simulate adding an item
        from tools.inventory import _load, _save
        _save([{'name':'펜','qty':10,'loc':'1층'}])
        data=_load()
        self.assertEqual(len(data),1)
        self.assertEqual(data[0]['name'],'펜')
        self.assertEqual(data[0]['qty'],10)
        self.assertEqual(data[0]['loc'],'1층')

if __name__=='__main__':
    unittest.main()
