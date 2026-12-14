import json, os

def _storage_path():
    return os.getenv('LOCAL_STORAGE_PATH','inventory-data.json')

def _load():
    try:
        with open(_storage_path(),'r',encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return []

def _save(data):
    with open(_storage_path(),'w',encoding='utf-8') as f:
        json.dump(data,f,ensure_ascii=False,indent=2)
