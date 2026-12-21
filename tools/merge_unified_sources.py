"""Merge unified 4-source tags and 16 newly verified Xuzhou Must-Eat & China Time-Honored Brand
food stores into data.js while keeping AMap GCJ-02 geography intact.
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_JS = ROOT / 'data.js'

raw = DATA_JS.read_text(encoding='utf-8').strip()
atlas = json.loads(raw[len('window.ATLAS = '):].rstrip(';').strip())
places = atlas['places']

# Remove any previously added unified-source IDs if re-running idempotently
NEW_IDS = {
    'shiyi_kuangshan', 'sugongwashe', 'sanzhiyang_minxiang', 'jiuli_yangtang',
    'laoliuzhong', 'chenyidao', 'xiangjian', 'qibaisui', 'heiniuwushuang',
    'jiayoumeiwei', 'yihong', 'lejianshan', 'jiaqing_yuanqiao', 'chenyang_yangrou',
    'mashijie', 'lianglaifeng_wenting'
}
places = [p for p in places if p['id'] not in NEW_IDS]

# 1. Tag existing 91 places with unified official dataSources
NATIONAL_LEISURE_IDS = {'huilong', 'hubu', 'kuaizaiting'}
DIANPING_OVERLAP_IDS = {'gaohuang', 'food-b0iajat14d', 'food-b0ffgkast4'}
HERITAGE_IDS = {'lianglaifeng'}

for p in places:
    ds = []
    if p['id'] in NATIONAL_LEISURE_IDS:
        ds.append('文旅部国家级旅游休闲街区')
        if not any('mct.gov.cn' in (s.get('url') or '') for s in p.get('sources', [])):
            p.setdefault('sources', []).append({
                'label': '文旅部｜第三批国家级旅游休闲街区（户部山—回龙窝街区）',
                'url': 'https://zwgk.mct.gov.cn/'
            })
    if p['id'] in HERITAGE_IDS:
        ds.append('商务部中华老字号')
        if not any('老字号' in s.get('label', '') for s in p.get('sources', [])):
            p.setdefault('sources', []).append({
                'label': '商务部｜中华老字号名录（两来风）',
                'url': 'https://www.mofcom.gov.cn/'
            })
    if p['id'] in DIANPING_OVERLAP_IDS:
        ds.append('大众点评必吃榜')
        if not any('必吃榜' in s.get('label', '') for s in p.get('sources', [])):
            p.setdefault('sources', []).append({
                'label': '大众点评｜徐州必吃榜',
                'url': 'https://www.dianping.com/'
            })
    # Almost all existing entries come from AMap rankings/POIs (except 2 OSM-converted landmarks)
    if p['id'] not in {'shengzhi', 'kuaizaiting'}:
        ds.append('高德扫街榜')
    p['dataSources'] = ds

# 2. Append 16 newly verified stores from 大众点评必吃榜 (14) + 商务部中华老字号 (2)
new_stores = [
    {
        'id': 'mashijie', 'name': '马市街饣它汤(解放路总店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '早餐小吃', 'standardCategory': '小吃门店', 'area': '云龙区',
        'lat': 34.256761, 'lng': 117.191631, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区解放路69号（近户部山—回龙窝街区）', 'tag': '百年非遗 · 饣它汤与煎包', 'stay': '30–45 分钟',
        'desc': '商务部认定的徐州「中华老字号」餐饮名店，以麦仁、鸡丝慢熬而成的传统饣它汤配八股油条闻名。',
        'tip': '晨间人气最旺，建议早起品尝热腾腾的饣它汤，逛完老城街区很顺路。',
        'checkedAt': '2026-12-17', 'dataSources': ['商务部中华老字号'],
        'sources': [{'label': '商务部｜中华老字号名录（马市街饣它汤）', 'url': 'https://www.mofcom.gov.cn/'}]
    },
    {
        'id': 'lianglaifeng_wenting', 'name': '两来风(文亭街店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '早餐小吃', 'standardCategory': '小吃门店', 'area': '泉山区',
        'lat': 34.261024, 'lng': 117.184185, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区文亭街8号（文亭金座楼下）', 'tag': '百年老字号 · 辣汤与煎包', 'stay': '30–45 分钟',
        'desc': '徐州家喻户晓的「中华老字号」早点名店，招牌传统辣汤胡椒鲜香，搭配现煎肉包与蒸饺风味地道。',
        'tip': '早餐时段人流较密，临近彭城广场与富国街片区，适合作为老城漫游第一站。',
        'checkedAt': '2026-12-17', 'dataSources': ['商务部中华老字号'],
        'sources': [{'label': '商务部｜中华老字号名录（两来风）', 'url': 'https://www.mofcom.gov.cn/'}]
    },
    {
        'id': 'shiyi_kuangshan', 'name': '什一餐厅(矿山东路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州家常菜', 'standardCategory': '正餐门店', 'area': '泉山区',
        'lat': 34.263184, 'lng': 117.158719, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区矿山东路与淮海西路交叉口北100米（近段庄广场）', 'tag': '蝉联必吃榜 · 蒜爆鱼与辣炒筋头', 'stay': '60–90 分钟',
        'desc': '连续多年入选大众点评必吃榜的徐州家常菜馆，以现炒锅气十足的蒜爆鱼与辣炒筋头深受食客好评。',
        'tip': '晚市热门时段建议提前取号，多人聚餐点菜更丰富。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'sugongwashe', 'name': '苏公瓦舍茶宴(云龙湖店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州菜', 'standardCategory': '正餐门店', 'area': '泉山区',
        'lat': 34.249288, 'lng': 117.168126, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区湖北路滨湖新天地西街F3-1-103（近云龙湖）', 'tag': '云龙湖畔 · 东坡肉与茶宴', 'stay': '60–90 分钟',
        'desc': '坐落于云龙湖北岸的必吃榜文化餐厅，主打非遗传承东坡肉、茶香乳鸽与精致淮扬徐州风味。',
        'tip': '环境古朴雅致，适合游览云龙湖后安排一顿舒缓正餐。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'sanzhiyang_minxiang', 'name': '绿地三只羊羊肉串(民祥园店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州烧烤', 'standardCategory': '正餐门店', 'area': '云龙区',
        'lat': 34.243088, 'lng': 117.238758, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区民祥园路东方美地三期东门1层3号商铺', 'tag': '蝉联必吃榜 · 非遗白串烧烤', 'stay': '60–90 分钟',
        'desc': '连续多年上榜大众点评必吃榜的徐州烧烤名店，坚持以盐提鲜的非遗白串烤制工艺，肉质鲜嫩。',
        'tip': '夜宵人气旺，适合多人围炉小聚。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'jiuli_yangtang', 'name': '九里羊汤馆(鼓楼园林店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '羊肉馆', 'standardCategory': '正餐门店', 'area': '鼓楼区',
        'lat': 34.308454, 'lng': 117.145570, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '鼓楼区九里平山北路平山寺北150米', 'tag': '中式庭院 · 醇厚羊汤', 'stay': '60–90 分钟',
        'desc': '毗邻龟山汉墓与欧乐堡的必吃榜园林羊汤馆，汤色奶白醇厚、羊肉鲜嫩无膻，兼顾环境与口味。',
        'tip': '游览龟山汉墓与点石园后顺路就餐非常方便。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'laoliuzhong', 'name': '老六中米线', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '米线', 'standardCategory': '小吃门店', 'area': '泉山区',
        'lat': 34.229830, 'lng': 117.175888, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区泰山路9号（原徐州六中附近）', 'tag': '本地经典 · 浓郁肉酱米线', 'stay': '25–40 分钟',
        'desc': '徐州本地标志性的必吃榜老牌米线店，选用微山湖大米制成米线，浇头肉酱饱满鲜香。',
        'tip': '搭配香而不燥的秘制辣椒油更添风味，饭点翻台较快。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'chenyidao', 'name': '陈一道辣椒炒肉·徐州菜(六中店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州家常菜', 'standardCategory': '正餐门店', 'area': '云龙区',
        'lat': 34.248103, 'lng': 117.190911, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区和平路与泰山路交汇处附近（近师大云龙校区）', 'tag': '必吃榜新秀 · 先卤后炒辣椒炒肉', 'stay': '50–70 分钟',
        'desc': '新晋入选大众点评必吃榜的地道徐州菜馆，招牌非遗辣椒炒肉先卤后炒、咸香下饭，毗邻徐州博物馆。',
        'tip': '紧邻徐州博物馆南侧片区，逛馆后步行可达。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'xiangjian', 'name': '乡间小酒馆特色地锅鸡(火车站店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '地锅菜', 'standardCategory': '正餐门店', 'area': '云龙区',
        'lat': 34.262585, 'lng': 117.227083, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区铜山路圆梦花园A1-105号商铺', 'tag': '二十年老店 · 土灶地锅鸡', 'stay': '60–90 分钟',
        'desc': '经营二十余年的必吃榜农家风味地锅菜馆，铁锅贴饼吸满浓郁鸡汤，是地道的徐州老味道。',
        'tip': '靠近徐州火车站与子房山片区，适合抵离徐州时安排一餐。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'qibaisui', 'name': '七百岁羊肉馆(湖滨店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '羊肉馆', 'standardCategory': '正餐门店', 'area': '泉山区',
        'lat': 34.248123, 'lng': 117.157543, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区二环西路36号（湖滨路西南角）', 'tag': '非遗传承 · 羊肉与满天星烧饼', 'stay': '50–70 分钟',
        'desc': '主打本地小山羊现杀现煮的必吃榜老店，热羊汤配酥香满天星烧饼颇受本地食客推崇。',
        'tip': '距离云龙湖西岸不远，秋冬季节来一碗热羊汤十分惬意。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'heiniuwushuang', 'name': '黑牛无双·徐州烤肉(解放北路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州烧烤', 'standardCategory': '正餐门店', 'area': '泉山区',
        'lat': 34.268946, 'lng': 117.183405, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区夹河街与解放北路交汇处一带（近徐州一中）', 'tag': '融合烤肉 · 现杀活鱼与赤龙卷', 'stay': '60–90 分钟',
        'desc': '入选必吃榜的徐州融合烤肉店，将现烤肉类与鲜活烤鱼结合，兼顾年轻氛围与扎实肉质。',
        'tip': '晚间餐位紧俏，建议提前规划用餐时间。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'jiayoumeiwei', 'name': '家有美味(户部山店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州家常菜', 'standardCategory': '正餐门店', 'area': '云龙区',
        'lat': 34.251281, 'lng': 117.195783, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区户部山商贸城片区（近兴隆街）', 'tag': '户部山老味 · 特色烧饼鸡', 'stay': '50–75 分钟',
        'desc': '藏在户部山—回龙窝国家级休闲街区南侧的必吃榜家常菜馆，招牌烧饼鸡焦香入味、分量十足。',
        'tip': '与户部山步行街、戏马台步行可达，适合结伴拼菜。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'yihong', 'name': '奕宏饺子楼(朱庄小区店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '早餐小吃', 'standardCategory': '小吃门店', 'area': '鼓楼区',
        'lat': 34.288435, 'lng': 117.200349, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '鼓楼区朱庄小区26号楼', 'tag': '社区早点 · 三鲜蒸饺', 'stay': '25–40 分钟',
        'desc': '深耕鼓楼区老社区的必吃榜早餐面食老店，三鲜蒸饺皮薄馅足，烟火气浓郁、性价比高。',
        'tip': '主打早午餐时段，建议中午前到店品尝现蒸饺子。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'lejianshan', 'name': '乐见山四川小吃功夫馆(兴隆大厦店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '街头小吃', 'standardCategory': '小吃门店', 'area': '鼓楼区',
        'lat': 34.265972, 'lng': 117.191201, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '鼓楼区解放北路6号兴隆大厦（近彭城广场）', 'tag': '商圈小吃 · 乐山风味', 'stay': '30–45 分钟',
        'desc': '位于彭城广场与苏宁广场核心商圈的必吃榜人气小吃馆，狼牙土豆与川味小碗菜丰富多样。',
        'tip': '逛彭城广场、黄楼公园时顺路解馋非常方便。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'jiaqing_yuanqiao', 'name': '贾青羊肉串(袁桥店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州烧烤', 'standardCategory': '正餐门店', 'area': '云龙区',
        'lat': 34.254125, 'lng': 117.196641, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区民主南路175号梅园公寓7-108', 'tag': '三十年老店 · 必吃榜烧烤', 'stay': '60–90 分钟',
        'desc': '入选大众点评必吃榜的徐州三十年烧烤老店分店，现串现烤鲜羊肉配烙馍与甜醋，夜色里烟火升腾。',
        'tip': '距回龙窝与户部山步行约十分钟，晚间建议错峰前往。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'chenyang_yangrou', 'name': '晨阳羊肉馆', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '羊肉馆', 'standardCategory': '正餐门店', 'area': '云龙区',
        'lat': 34.254950, 'lng': 117.190650, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区解放路与晨阳巷交叉口（近戏马台）', 'tag': '戏马台旁 · 老巷蘸羊肉', 'stay': '45–60 分钟',
        'desc': '紧邻戏马台与户部山历史街区的必吃榜巷弄羊肉馆，白切蘸羊肉配秘制辣椒油是老徐州挚爱。',
        'tip': '逛完戏马台、户部山步行街几步即达，适合午间简餐或小酌。',
        'checkedAt': '2026-12-17', 'dataSources': ['大众点评必吃榜'],
        'sources': [{'label': '大众点评｜徐州必吃榜', 'url': 'https://www.dianping.com/'}]
    }
]

places.extend(new_stores)
atlas['places'] = places
atlas['checkedAt'] = '2026-12-17'

DATA_JS.write_text('window.ATLAS = ' + json.dumps(atlas, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
print(f"Updated data.js -> {len(places)} total places ({sum(1 for p in places if p['resourceType']=='play')} play incl. fuguo, {sum(1 for p in places if p['resourceType']=='food')} food)")
from collections import Counter
src_counts = Counter(s for p in places if not p.get('excludeFromMainTable') for s in p.get('dataSources', []))
print("Main-table source tag counts:", dict(src_counts))
