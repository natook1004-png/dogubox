import json
import pathlib

ROOT = pathlib.Path(__file__).parent.parent

def test_collab_ledger_registration():
    tools_cfg = json.loads((ROOT / 'tools.json').read_text(encoding='utf-8'))
    tools = tools_cfg.get('tools', [])
    slugs = [t['slug'] for t in tools]
    assert 'collab-ledger' in slugs
    tool = next(t for t in tools if t['slug'] == 'collab-ledger')
    assert tool['category'] == '문서'
    assert 'title' in tool and 'lead' in tool

def test_collab_ledger_file_exists():
    f = ROOT / 'tools' / 'collab-ledger.html'
    assert f.exists(), "tools/collab-ledger.html should exist"
    content = f.read_text(encoding='utf-8')
    assert 'dogubox_cml_records_v1' in content
    assert 'cml-records-list' in content
    assert 'cml-del-btn' in content
    assert 'slice(0, 20)' in content

def test_collab_ledger_logic_simulation():
    # 최신 20개 유지 시뮬레이션
    records = []
    for i in range(25):
        item = {"id": f"id_{i}", "title": f"Task {i}", "tag": "merge" if i % 2 == 0 else "review"}
        records.insert(0, item)
        records = records[:20]
    assert len(records) == 20
    assert records[0]["title"] == "Task 24"
    # 삭제 시뮬레이션
    target_id = records[0]["id"]
    records = [r for r in records if r["id"] != target_id]
    assert len(records) == 19
