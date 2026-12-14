import json, os

def test_gps_attendance_meta():
    meta_path = os.path.join('tools', 'gps-attendance.json')
    assert os.path.isfile(meta_path), 'gps-attendance.json 존재 확인'
    data = json.load(open(meta_path, encoding='utf-8'))
    required = {'slug','title','short','icon','category','desc','lead','added','card'}
    assert required.issubset(data.keys()), '필수 메타 필드 존재'
    assert data['slug'] == 'gps-attendance'

# Note: 실제 Geolocation 동작은 브라우저 환경에서만 테스트 가능하므로 여기서는 메타 검증만 수행합니다.
