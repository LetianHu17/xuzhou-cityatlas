"""Export course-compliant JSON files (data/xuzhou_poi.json and data/xuzhou_poi_sample.json)
from data.js and validate every field against COURSE-VISUALIZATION-PLAN.md.
"""
import json, re, pathlib, math

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_JS = ROOT / 'data.js'
OUT_DIR = ROOT / 'data'
OUT_DIR.mkdir(exist_ok=True)

PLAY_CATS = {'自然景观', '历史文化', '博物馆与展览', '公园与休闲', '商业与娱乐', '其他'}
FOOD_CATS = {'正餐门店', '小吃门店', '饮品甜品门店', '其他餐饮门店'}

def load_places_from_js():
    text = DATA_JS.read_text(encoding='utf-8').strip()
    prefix = 'window.ATLAS = '
    if text.startswith(prefix):
        raw = text[len(prefix):].rstrip(';').strip()
        return json.loads(raw)['places']
    raise RuntimeError('Unexpected data.js format')

def to_course_record(p):
    sources = p.get('sources') or []
    if not sources and p.get('poi'):
        sources = [{'label': '高德地图 POI（位置）', 'url': f"https://www.amap.com/place/{p['poi']}"}]
    return {
        'id': f"xz:{p['id']}",
        'name': p['name'],
        'resource_type': p['resourceType'],
        'original_category': p.get('originalCategory'),
        'standard_category': p.get('standardCategory'),
        'longitude': p['lng'],
        'latitude': p['lat'],
        'district': p['area'],
        'source': sources,
        'checked_at': p.get('checkedAt'),
        # Extra helpful attributes preserved for Xuzhou specialty analysis (D reads common fields)
        'amap_poi_id': p.get('poi'),
        'data_sources': p.get('dataSources', []),
        'coordinate_precision': p.get('precision', 'poi'),
        'coordinate_origin': p.get('coordOrigin', 'amap_gcj02'),
    }

def validate_payload(payload):
    assert payload['city'] == '徐州'
    assert isinstance(payload['is_sample'], bool)
    assert payload['coordinate_system'] == 'GCJ-02'
    ids = set()
    for r in payload['records']:
        assert r['id'].startswith('xz:'), f"Bad id {r['id']}"
        assert r['id'] not in ids, f"Duplicate id {r['id']}"
        ids.add(r['id'])
        assert r['resource_type'] in ('play', 'food')
        if r['resource_type'] == 'play':
            assert r['standard_category'] in PLAY_CATS or r['standard_category'] is None, f"Bad play cat: {r}"
        else:
            assert r['standard_category'] in FOOD_CATS or r['standard_category'] is None, f"Bad food cat: {r}"
        assert isinstance(r['longitude'], (int, float)) and 116.2 <= r['longitude'] <= 118.7, f"Bad lng: {r}"
        assert isinstance(r['latitude'], (int, float)) and 33.7 <= r['latitude'] <= 34.95, f"Bad lat: {r}"
        assert isinstance(r['source'], list) and len(r['source']) >= 1
        for s in r['source']:
            assert s.get('label') and ('url' in s)
        assert r['checked_at'] is None or re.match(r'^\d{4}-\d{2}-\d{2}$', r['checked_at'])

def main():
    places = load_places_from_js()
    excluded = [p for p in places if p.get('excludeFromMainTable')]
    included = [p for p in places if not p.get('excludeFromMainTable')]

    records = [to_course_record(p) for p in included]
    full_payload = {
        'city': '徐州',
        'is_sample': False,
        'coordinate_system': 'GCJ-02',
        'study_scope': '徐州市全域十个县级行政区划（泉山区、云龙区、鼓楼区、铜山区、贾汪区、丰县、沛县、睢宁县、新沂市、邳州市），保留前期人工核对点位并整合高德扫街榜、大众点评必吃榜、文旅部国家级旅游休闲街区与夜间消费集聚区、国家A级旅游景区、国家文物局备案博物馆与国保单位、商务部中华老字号、江苏/徐州老字号及非遗传统饮食名录，地理坐标统一保持高德 GCJ-02。',
        'collection_date': '2026-10-04/2026-12-17',
        'records': records
    }
    validate_payload(full_payload)

    # Sample payload: 8 records covering 云龙区 & 泉山区 (2 play + 2 food each), mirroring Hangzhou appendix sample
    sample_ids = ['xz:museum', 'xz:huilong', 'xz:diguo', 'xz:dazhang', 'xz:lake', 'xz:mountain', 'xz:juanbing', 'xz:azhe']
    by_id = {r['id']: r for r in records}
    sample_payload = {
        'city': '徐州',
        'is_sample': True,
        'coordinate_system': 'GCJ-02',
        'study_scope': '云龙区与泉山区的 8 条联调样例（每区 2 游玩 + 2 美食），用于横向比较脚本试读。',
        'collection_date': '2026-10-04/2026-11-29',
        'records': [by_id[i] for i in sample_ids]
    }
    validate_payload(sample_payload)

    (OUT_DIR / 'xuzhou_poi.json').write_text(json.dumps(full_payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (OUT_DIR / 'xuzhou_poi_sample.json').write_text(json.dumps(sample_payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    # Print summary stats for verification & metadata reconciliation
    play = [r for r in records if r['resource_type'] == 'play']
    food = [r for r in records if r['resource_type'] == 'food']
    print(f"Exported data/xuzhou_poi.json: total={len(records)} (play={len(play)}, food={len(food)}), excluded={len(excluded)}")
    from collections import Counter
    print("By district (play):", dict(Counter(r['district'] for r in play)))
    print("By district (food):", dict(Counter(r['district'] for r in food)))
    print("By standard_category (play):", dict(Counter(r['standard_category'] for r in play)))
    print("By standard_category (food):", dict(Counter(r['standard_category'] for r in food)))

    # Quick 1 km food count around cultural/play spots for Xuzhou specialty check
    def haversine_km(lat1, lon1, lat2, lon2):
        r = math.pi / 180
        h = math.sin((lat2 - lat1) * r / 2)**2 + math.cos(lat1 * r) * math.cos(lat2 * r) * math.sin((lon2 - lon1) * r / 2)**2
        return 6371 * 2 * math.asin(min(1.0, math.sqrt(h)))

    print("\n1 km food stores around key play spots:")
    for p in play:
        nearby = [f for f in food if haversine_km(p['latitude'], p['longitude'], f['latitude'], f['longitude']) <= 1.0]
        if nearby:
            cats = dict(Counter(f['standard_category'] for f in nearby))
            print(f"  {p['name']} ({p['district']}): {len(nearby)} 家 -> {cats}")

if __name__ == '__main__':
    main()
