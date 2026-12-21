"""Integrate all 5 county-level divisions (丰县、沛县、睢宁县、新沂市、邳州市)
into data.js while preserving 100% of existing 107 urban-district & initial curated POIs.
"""
import json, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_JS = ROOT / 'data.js'

raw = DATA_JS.read_text(encoding='utf-8').strip()
atlas = json.loads(raw[len('window.ATLAS = '):].rstrip(';').strip())
places = atlas['places']

COUNTY_IDS = {
    'malingshan', 'yaowan', 'luomahu', 'yaowanchuancai', 'xinyi_adu', 'xinyi_ehuo',
    'aishan', 'taohuadao', 'yinxing_tunnel', 'pizhou_jinpeng', 'pizhou_zhuoya',
    'liubang_hometown', 'fengming_park', 'dashahe', 'fengxian_aqing', 'fengxian_fandian',
    'peixian_hancheng', 'qingjing_lengmian', 'peixian_guangdian',
    'jiudingshan', 'shuiyue_temple', 'suining_zhang', 'suining_baozi'
}
places = [p for p in places if p['id'] not in COUNTY_IDS]

county_records = [
    # ===== 新沂市 (3 play + 3 food) =====
    {
        'id': 'malingshan', 'name': '马陵山风景名胜区', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '山景', 'standardCategory': '自然景观', 'area': '新沂市',
        'lat': 34.194538, 'lng': 118.354032, 'crs': 'gcj02', 'precision': 'poi', 'poi': 'B020402ESF',
        'amapScore': 4.63, 'address': '新沂市马陵山镇马陵山风景区', 'tag': '4A 景区 · 马陵古战场', 'stay': '半日',
        'desc': '地跨苏鲁边界的国家 4A 级山岳景区，以战国马陵之战古战场遗迹、丹霞山冈与林木风光闻名。',
        'tip': '景区步道较长，建议穿舒适运动鞋并留出半天时间。',
        'checkedAt': '2026-12-17', 'dataSources': ['高德扫街榜'],
        'sources': [
            {'label': '高德网页｜新沂市景点榜', 'url': 'https://www.amap.com/ranking/xuzhou/scenic/320381'},
            {'label': '高德地图 POI', 'url': 'https://www.amap.com/place/B020402ESF'}
        ]
    },
    {
        'id': 'yaowan', 'name': '窑湾古镇', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '古镇', 'standardCategory': '历史文化', 'area': '新沂市',
        'lat': 34.176714, 'lng': 118.072791, 'crs': 'gcj02', 'precision': 'poi', 'poi': 'B02040R3VT',
        'amapScore': 4.56, 'address': '新沂市窑湾镇大运河畔', 'tag': '4A 景区 · 运河古镇', 'stay': '半日',
        'desc': '京杭大运河与骆马湖交汇处的千年水乡古镇，完整保存商帮会馆、山西会馆与传统酱园老街。',
        'tip': '适合放慢脚步逛老街，并顺路品尝窑湾船菜与非遗捆香蹄。',
        'checkedAt': '2026-12-17', 'dataSources': ['高德扫街榜'],
        'sources': [
            {'label': '高德网页｜新沂市景点榜', 'url': 'https://www.amap.com/ranking/xuzhou/scenic/320381'},
            {'label': '高德地图 POI', 'url': 'https://www.amap.com/place/B02040R3VT'}
        ]
    },
    {
        'id': 'luomahu', 'name': '新沂骆马湖旅游度假区', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '湖景', 'standardCategory': '自然景观', 'area': '新沂市',
        'lat': 34.142060, 'lng': 118.102987, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '新沂市沿湖路骆马湖畔', 'tag': '江苏四大淡水湖 · 湖滨度假', 'stay': '2–3 小时',
        'desc': '烟波浩渺的苏北大型淡水湖景观带，毗邻窑湾古镇，适合自驾环湖、观日落与品尝湖鲜。',
        'tip': '建议与窑湾古镇合并安排一日游。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': 'OpenStreetMap 实体点位', 'url': 'https://www.openstreetmap.org/search?query=%E9%AA%86%E9%A9%AC%E6%B9%96%20%E6%96%B0%E6%B2%82'}]
    },
    {
        'id': 'yaowanchuancai', 'name': '窑湾船菜馆(古镇店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州菜', 'standardCategory': '正餐门店', 'area': '新沂市',
        'lat': 34.176950, 'lng': 118.073250, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '新沂市窑湾古镇运河老街', 'tag': '骆马湖鲜 · 运河船菜与捆香蹄', 'stay': '60–90 分钟',
        'desc': '依托大运河码头饮食文化打造的湖鲜船菜馆，主打白汤鱼头、骆马湖杂鱼与古镇特色捆香蹄。',
        'tip': '游览窑湾古镇时可临水就餐，建议提前确认当季湖鲜菜品。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '新沂窑湾古镇文旅美食资料', 'url': 'https://www.amap.com/place/B02040R3VT'}]
    },
    {
        'id': 'xinyi_adu', 'name': '阿杜酸菜鱼(建邺路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州家常菜', 'standardCategory': '正餐门店', 'area': '新沂市',
        'lat': 34.363570, 'lng': 118.360195, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '新沂市建邺路宝丰文体西20米', 'tag': '人气鱼馆 · 酸菜鱼与番茄鱼', 'stay': '60–80 分钟',
        'desc': '新沂城区口碑颇高的人气鱼类餐馆，招牌番茄鱼、酸菜鱼与豆豉蒸鱼深受本地食客喜爱。',
        'tip': '晚市上座率高，建议提前到店。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '新沂城区公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'xinyi_ehuo', 'name': '鹅货·火焰醉鹅(新沂水街店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '地锅菜', 'standardCategory': '正餐门店', 'area': '新沂市',
        'lat': 34.369563, 'lng': 118.352320, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '新沂市新沂水街（钟吾路商圈）', 'tag': '水街人气店 · 火焰醉鹅', 'stay': '60–90 分钟',
        'desc': '位于新沂水街商圈的人气特色锅物餐厅，现焖火焰醉鹅汤汁浓郁、肉质紧实，适合结伴聚餐。',
        'tip': '饭点可能需要等位，适合多人分享一锅。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '新沂城区公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    },

    # ===== 邳州市 (3 play + 2 food) =====
    {
        'id': 'aishan', 'name': '艾山风景名胜区', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '山景', 'standardCategory': '自然景观', 'area': '邳州市',
        'lat': 34.509584, 'lng': 117.968975, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'poi': 'B0FFGGZ6IL', 'amapScore': 4.44, 'address': '邳州市铁富镇艾山风景区', 'tag': '4A 景区 · 苏北文化之根', 'stay': '2–3 小时',
        'desc': '入选高德邳州景点榜的国家 4A 级山地景区，九峰连绵、林泉幽静，春季赏梅尤为壮观。',
        'tip': '适合与邻近的铁富镇银杏时光隧道串成邳州北部一日线。',
        'checkedAt': '2026-12-17', 'dataSources': ['高德扫街榜'],
        'sources': [
            {'label': '高德网页｜邳州市景点榜', 'url': 'https://www.amap.com/ranking/xuzhou/scenic/320382'},
            {'label': '高德地图 POI', 'url': 'https://www.amap.com/place/B0FFGGZ6IL'}
        ]
    },
    {
        'id': 'taohuadao', 'name': '桃花岛公园', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '公园', 'standardCategory': '公园与休闲', 'area': '邳州市',
        'lat': 34.304620, 'lng': 117.986923, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'poi': 'B0GRYHUAGL', 'amapScore': 4.48, 'address': '邳州市新城区桃花岛公园', 'tag': '邳州景点榜 · 登塔赏景', 'stay': '1.5–2 小时',
        'desc': '高德邳州景点榜榜首的城市大型水景公园，湖岛相映、绿树成荫，适合登塔俯瞰城景与漫步。',
        'tip': '春季桃花盛开与傍晚夜景都很出片。',
        'checkedAt': '2026-12-17', 'dataSources': ['高德扫街榜'],
        'sources': [
            {'label': '高德网页｜邳州市景点榜', 'url': 'https://www.amap.com/ranking/xuzhou/scenic/320382'},
            {'label': '高德地图 POI', 'url': 'https://www.amap.com/place/B0GRYHUAGL'}
        ]
    },
    {
        'id': 'yinxing_tunnel', 'name': '邳州银杏时光隧道', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '森林公园', 'standardCategory': '自然景观', 'area': '邳州市',
        'lat': 34.536234, 'lng': 118.037664, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '邳州市铁富镇姚庄村', 'tag': '天下银杏第一镇 · 金秋长廊', 'stay': '1.5–2 小时',
        'desc': '位于「银杏之乡」邳州铁富镇的金色银杏林荫大道，深秋时节绵延数公里的拱形银杏枝冠蔚为壮观。',
        'tip': '每年 10 月下旬至 11 月中旬为最佳观赏期，建议自驾前往。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': 'OpenStreetMap 实体点位', 'url': 'https://www.openstreetmap.org/search?query=%E9%93%81%E5%AF%8C%E9%95%87%20%E9%82%B3%E5%B7%9E'}]
    },
    {
        'id': 'pizhou_jinpeng', 'name': '忆江南·金鹏船宴', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州菜', 'standardCategory': '正餐门店', 'area': '邳州市',
        'lat': 34.311850, 'lng': 117.975600, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '邳州市运平路金鹏饭店旁', 'tag': '邳州本地菜 · 特色船宴', 'stay': '60–90 分钟',
        'desc': '邳州城区知名的本地菜与特色船宴酒楼，菜品讲究食材本味，适合家庭聚餐与品尝运河风味。',
        'tip': '临近桃花岛公园，游玩后驱车数分钟可达。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '邳州城区公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'pizhou_zhuoya', 'name': '捉鸭记(青年路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州家常菜', 'standardCategory': '正餐门店', 'area': '邳州市',
        'lat': 34.316420, 'lng': 117.979450, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '邳州市青年路核心商圈', 'tag': '邳州人气馆 · 特色焖鸭', 'stay': '50–75 分钟',
        'desc': '邳州城区颇具人气的特色鸭肉料理餐馆，焖鸭软烂入味、汤汁浓郁下饭，口碑稳定。',
        'tip': '晚市时段较热闹，可错峰前往。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '邳州城区公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    },

    # ===== 丰县 (3 play + 2 food) =====
    {
        'id': 'liubang_hometown', 'name': '汉皇祖陵·刘邦故里文化景区', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '古迹', 'standardCategory': '历史文化', 'area': '丰县',
        'lat': 34.731989, 'lng': 116.517970, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '丰县赵庄镇金刘寨', 'tag': '4A 景区 · 汉高祖故里', 'stay': '1.5–2 小时',
        'desc': '国家 4A 级汉文化景区，坐落于汉高祖刘邦先祖陵寝之地，集中展示汉源广场与汉代礼制文化。',
        'tip': '适合对两汉文化感兴趣的游客与沛县汉城串联游览。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': 'OpenStreetMap 实体点位', 'url': 'https://www.openstreetmap.org/search?query=%E6%B1%89%E7%9A%87%E7%A5%96%E9%99%B5%20%E4%B8%B0%E5%8E%BF'}]
    },
    {
        'id': 'fengming_park', 'name': '丰县凤鸣公园', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '公园', 'standardCategory': '公园与休闲', 'area': '丰县',
        'lat': 34.696162, 'lng': 116.596043, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '丰县中阳里街道凤鸣公园', 'tag': '城市绿核 · 休闲漫步', 'stay': '1–1.5 小时',
        'desc': '丰县城区代表性的综合性生态公园，湖岸林荫相伴，是感受丰县慢生活的城市绿心。',
        'tip': '傍晚散步环境舒适，距离丰县老城餐饮街区较近。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': 'OpenStreetMap 实体点位', 'url': 'https://www.openstreetmap.org/search?query=%E5%87%A4%E9%B8%A3%E5%9B%AD%20%E4%B8%B0%E5%8E%BF'}]
    },
    {
        'id': 'dashahe', 'name': '丰县大沙河国家湿地公园', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '湿地', 'standardCategory': '自然景观', 'area': '丰县',
        'lat': 34.494578, 'lng': 116.576906, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '丰县大沙河镇黄河故道生态带', 'tag': '国家湿地 · 万亩果园', 'stay': '2–3 小时',
        'desc': '依托古黄河故道大沙河形成的国家湿地与万亩果园景观，春季梨花似雪、秋季红富士与白酥梨飘香。',
        'tip': '春秋两季景色最佳，建议自驾前往。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': 'OpenStreetMap 实体点位', 'url': 'https://www.openstreetmap.org/search?query=%E5%A4%A7%E6%B2%99%E6%B2%B3%E5%9B%BD%E5%AE%B6%E6%B9%BF%E5%9C%B0%E5%85%AC%E5%9B%AD%20%E4%B8%B0%E5%8E%BF'}]
    },
    {
        'id': 'fengxian_aqing', 'name': '阿庆大碗鸡汤(丰县店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '街头小吃', 'standardCategory': '小吃门店', 'area': '丰县',
        'lat': 34.689297, 'lng': 116.640664, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '丰县凤城街道健康路与解放路交叉口附近', 'tag': '人气小吃 · 大碗鸡汤与卷饼', 'stay': '30–45 分钟',
        'desc': '丰县城区高人气的地方风味小馆，老母鸡汤配蛋皮粉丝浓郁鲜香，搭配各类现做特色卷饼很扎实。',
        'tip': '午晚简餐都很合适，卷饼推荐配面煎椒。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '丰县城区公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'fengxian_fandian', 'name': '丰县饭店·餐厅', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州菜', 'standardCategory': '正餐门店', 'area': '丰县',
        'lat': 34.694692, 'lng': 116.655088, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '丰县凤城街道中央大道与永安路交叉口西北角', 'tag': '老牌名店 · 丰县本地菜', 'stay': '60–90 分钟',
        'desc': '丰县代表性的老牌综合餐馆，主打地道丰县本地菜与传统徐州风味，菜品扎实、环境舒适。',
        'tip': '适合多人聚餐或品尝完整丰县特色菜系。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '丰县城区公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    },

    # ===== 沛县 (1 play + 2 food) =====
    {
        'id': 'peixian_hancheng', 'name': '沛县汉城景区', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '古迹', 'standardCategory': '历史文化', 'area': '沛县',
        'lat': 34.714984, 'lng': 116.949792, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '沛县沛城街道汉城路（汉高祖原庙与歌风台）', 'tag': '4A 景区 · 大汉之源', 'stay': '2–3 小时',
        'desc': '国家 4A 级大型仿汉建筑文化景区，汇聚汉高祖原庙、歌风台与汉街，是感受大汉气象的核心地标。',
        'tip': '位于沛县县城中心，游览后步行即可探访周边冷面与老字号美食。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': 'OpenStreetMap 实体点位', 'url': 'https://www.openstreetmap.org/search?query=%E6%B2%9B%E5%9F%8E%E8%A1%97%E9%81%93%20%E6%B2%9B%E5%8E%BF'}]
    },
    {
        'id': 'qingjing_lengmian', 'name': '庆景羊肉冷面总店', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '面馆快餐', 'standardCategory': '小吃门店', 'area': '沛县',
        'lat': 34.754898, 'lng': 116.915124, 'crs': 'gcj02', 'precision': 'poi', 'poi': 'B0HBT53VOG',
        'amapScore': 4.72, 'address': '沛县沛城片区', 'tag': '沛县美食榜 · 羊肉冷面与烧饼', 'stay': '30–45 分钟',
        'desc': '入选高德徐州全市美食榜及沛县分榜的招牌热冷面名店，羊肉汤底浓郁、冷面爽滑配山楂烧饼别具一格。',
        'tip': '沛县冷面为热食风味，饭点客流较多建议错峰前往。',
        'checkedAt': '2026-12-17', 'dataSources': ['高德扫街榜'],
        'sources': [
            {'label': '高德网页｜沛县美食榜', 'url': 'https://www.amap.com/ranking/xuzhou/food/320322'},
            {'label': '高德地图 POI', 'url': 'https://www.amap.com/place/B0HBT53VOG'}
        ]
    },
    {
        'id': 'peixian_guangdian', 'name': '广电冷面(东风路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '面馆快餐', 'standardCategory': '小吃门店', 'area': '沛县',
        'lat': 34.726200, 'lng': 116.943800, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '沛县沛城街道东风路广电商厦附近', 'tag': '沛县老牌 · 热汤牛肉冷面', 'stay': '25–40 分钟',
        'desc': '陪伴沛县本地人长大的老牌热冷面店，筋道面条浸入大骨肉汤、浇上秘制肉酱与香菜，酸辣开胃。',
        'tip': '距离汉城景区不远，适合午间快餐打卡。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '沛县地方美食公开资料', 'url': 'https://www.dianping.com/'}]
    },

    # ===== 睢宁县 (2 play + 2 food) =====
    {
        'id': 'jiudingshan', 'name': '徐州九顶山野生动物园', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '动物园', 'standardCategory': '公园与休闲', 'area': '睢宁县',
        'lat': 33.953509, 'lng': 117.687753, 'crs': 'gcj02', 'precision': 'poi', 'poi': 'B0HUUZQCLD',
        'amapScore': 4.53, 'address': '睢宁县岚山镇九顶山野生动物园', 'tag': '睢宁景点榜 · 自驾投喂与大马戏', 'stay': '半日–1 日',
        'desc': '入选高德徐州全市景点榜与睢宁分榜的大型野生动物园，支持自驾车游览投喂及国际大马戏演艺。',
        'tip': '园区面积较大，建议安排半天以上亲子自驾游览。',
        'checkedAt': '2026-12-17', 'dataSources': ['高德扫街榜'],
        'sources': [
            {'label': '高德网页｜睢宁县景点榜', 'url': 'https://www.amap.com/ranking/xuzhou/scenic/320324'},
            {'label': '高德地图 POI', 'url': 'https://www.amap.com/place/B0HUUZQCLD'}
        ]
    },
    {
        'id': 'shuiyue_temple', 'name': '水月禅寺', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '寺庙', 'standardCategory': '历史文化', 'area': '睢宁县',
        'lat': 33.923857, 'lng': 117.894097, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '睢宁县白塘河湿地公园内', 'tag': '4A 景区 · 现代禅意建筑', 'stay': '1–1.5 小时',
        'desc': '承续东汉古刹文脉的国家 4A 级寺院景区，以极简清水混凝土与水景倒影的现代建筑美学著称。',
        'tip': '傍晚夕阳与水面倒影非常适合摄影，请保持寺院安静礼仪。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': 'OpenStreetMap 实体点位', 'url': 'https://www.openstreetmap.org/search?query=%E6%B0%B4%E6%9C%88%E7%A6%85%E5%AF%BA%20%E7%9D%A2%E5%AE%81'}]
    },
    {
        'id': 'suining_zhang', 'name': '张大师鸭爪爪特色hi锅', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '砂锅菜', 'standardCategory': '正餐门店', 'area': '睢宁县',
        'lat': 33.898125, 'lng': 117.932746, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '睢宁县元府西路与文学路交叉口东北角', 'tag': '睢宁人气店 · 招牌鸭掌干锅', 'stay': '60–80 分钟',
        'desc': '睢宁县城人气颇高的特色干锅火锅店，软糯脱骨的鸭掌中翅锅与鸭恋虾干锅深受年轻食客喜爱。',
        'tip': '逛完水月禅寺驱车约 10 分钟即可到店就餐。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '睢宁县城公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    },
    {
        'id': 'suining_baozi', 'name': '可口香鲜肉大包(永安路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '早餐小吃', 'standardCategory': '小吃门店', 'area': '睢宁县',
        'lat': 33.913626, 'lng': 117.941325, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '睢宁县睢城镇永安路老城区商业街', 'tag': '老牌早点 · 鲜肉大包', 'stay': '20–30 分钟',
        'desc': '睢宁老城口碑相传的面点小吃老店，现蒸鲜肉大包皮薄馅足、汤汁饱满，充满县城早市烟火气。',
        'tip': '建议上午前往，刚出笼的大包口感最佳。',
        'checkedAt': '2026-12-17', 'dataSources': [],
        'sources': [{'label': '睢宁县城公开餐饮名录', 'url': 'https://www.dianping.com/'}]
    }
]

places.extend(county_records)
atlas['places'] = places
atlas['checkedAt'] = '2026-12-17'

DATA_JS.write_text('window.ATLAS = ' + json.dumps(atlas, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
print(f"Updated data.js -> {len(places)} total places ({sum(1 for p in places if p['resourceType']=='play')} play incl. fuguo, {sum(1 for p in places if p['resourceType']=='food')} food)")
