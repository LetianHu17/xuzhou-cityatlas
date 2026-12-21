"""Integrate 5 newly added official Xuzhou data sources (4A/5A Scenic, Museums & National Heritage,
National/Provincial Night-Economy & Leisure Blocks, Jiangsu/Xuzhou Time-Honored Brands, and
Intangible Cultural Heritage Food) into data.js while preserving 100% of earlier 130 POIs and
unified AMap GCJ-02 geography.
"""
import json, pathlib
from collections import Counter

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_JS = ROOT / 'data.js'

raw = DATA_JS.read_text(encoding='utf-8').strip()
atlas = json.loads(raw[len('window.ATLAS = '):].rstrip(';').strip())
places = atlas['places']

EXPANDED_IDS = {
    'dugonghu', 'moshangji', 'pananshuizhen', 'lvliangshan', 'bajianquan', 'weishanhu', 'tushanguzhen',
    'han_stone', 'huaihai_museum', 'folklore_museum', 'likeran', 'beidongshan',
    'pizhou_museum', 'peixian_museum', 'xinyi_museum', 'fengxian_museum', 'suining_museum',
    'laoguotai', 'baizhentang', 'sanzhenzhai_xz',
    'fuyangcun', 'guzhenlaoshipu', 'fanshigourou', 'yaowankunxiangti'
}
places = [p for p in places if p['id'] not in EXPANDED_IDS]

# 1. Cross-tag existing records with official designations from the 5 newly added sources
SCENIC_A_IDS = {
    'lake', 'museum', 'han', 'hubu', 'xima', 'huaita', 'leyuan', 'olebao', 'pengzuyuan',
    'pananhu', 'yaowan', 'malingshan', 'aishan', 'shuiyue_temple', 'jiudingshan',
    'peixian_hancheng', 'liubang_hometown', 'dashahe'
}
MUSEUM_HERITAGE_IDS = {'museum', 'shengzhi', 'han', 'guishan', 'xima', 'huaita'}
NIGHT_CLUSTER_IDS = {'huilong', 'hubu', 'kuaizaiting'}
LOCAL_HERITAGE_IDS = {'lianglaifeng', 'lianglaifeng_wenting', 'mashijie'}
ICH_FOOD_IDS = {
    'mashijie', 'lianglaifeng', 'lianglaifeng_wenting', 'dazhang', 'diguo', 'laojiadiguo',
    'sanzhiyang', 'sanzhiyang_minxiang', 'sugongwashe', 'chenyidao', 'qibaisui',
    'food-b0ffip3l05', 'yaowanchuancai'
}

def add_src_tag(p, tag, source_obj=None):
    ds = p.setdefault('dataSources', [])
    if tag not in ds:
        ds.append(tag)
    if source_obj and not any(s.get('label') == source_obj['label'] for s in p.get('sources', [])):
        p.setdefault('sources', []).append(source_obj)

for p in places:
    pid = p['id']
    if pid in SCENIC_A_IDS:
        add_src_tag(p, 'A级旅游景区', {'label': '江苏省文旅厅｜国家A级旅游景区名录', 'url': 'https://wlt.jiangsu.gov.cn/'})
    if pid in MUSEUM_HERITAGE_IDS:
        add_src_tag(p, '文博与重点文保', {'label': '国家文物局｜备案博物馆与重点文保名录', 'url': 'http://www.ncha.gov.cn/'})
    if pid in NIGHT_CLUSTER_IDS:
        add_src_tag(p, '夜间文旅消费集聚区', {'label': '文旅部｜第一批国家级夜间文旅消费集聚区', 'url': 'https://zwgk.mct.gov.cn/'})
    if pid in ICH_FOOD_IDS:
        add_src_tag(p, '非遗传统饮食', {'label': '徐州非物质文化遗产｜传统饮食技艺名录', 'url': 'https://www.ihchina.cn/'})

# 2. Append 24 verified new entities across the 5 newly added official sources
new_entities = [
    # ===== 国家 A 级旅游景区（6 处） + 省级夜间文旅消费集聚区（1 处） =====
    {
        'id': 'dugonghu', 'name': '督公湖风景区', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '湖景', 'standardCategory': '自然景观', 'area': '贾汪区',
        'lat': 34.446571, 'lng': 117.561226, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '贾汪区茱萸山街道督公湖风景区', 'tag': '4A 景区 · 湖山滑雪与漂流', 'stay': '半日',
        'desc': '国家 4A 级山水度假景区，集湖岸风光、督公山漂流与冬季滑雪体验于一体，是贾汪东部生态文旅核心。',
        'tip': '夏季漂流与冬季滑雪各具特色，建议自驾前往。',
        'checkedAt': '2026-12-17', 'dataSources': ['A级旅游景区'],
        'sources': [{'label': '江苏省文旅厅｜国家4A级旅游景区名录', 'url': 'https://wlt.jiangsu.gov.cn/'}]
    },
    {
        'id': 'moshangji', 'name': '贾汪墨上集文化园', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '历史街区', 'standardCategory': '历史文化', 'area': '贾汪区',
        'lat': 34.324306, 'lng': 117.398299, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '贾汪区大吴街道墨上集文化园', 'tag': '4A 景区 · 民俗古风市集', 'stay': '2–3 小时',
        'desc': '国家 4A 级民俗文化旅游景区，以传统砖瓦街巷、非遗工坊与沉浸式市井演艺展现苏北乡土记忆。',
        'tip': '节假日民俗表演丰富，可与潘安湖串联成贾汪一日游。',
        'checkedAt': '2026-12-17', 'dataSources': ['A级旅游景区'],
        'sources': [{'label': '江苏省文旅厅｜国家4A级旅游景区名录', 'url': 'https://wlt.jiangsu.gov.cn/'}]
    },
    {
        'id': 'pananshuizhen', 'name': '潘安水镇', 'resourceType': 'play', 'cat': 'street',
        'originalCategory': '历史街区', 'standardCategory': '商业与娱乐', 'area': '贾汪区',
        'lat': 34.366677, 'lng': 117.378584, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '贾汪区潘安湖街道潘安水镇', 'tag': '省级夜间文旅消费集聚区', 'stay': '2–3 小时',
        'desc': '入选第三批江苏省级夜间文化和旅游消费集聚区的水乡古风街区，傍晚灯火映水、汇集风味小吃与夜游演艺。',
        'tip': '建议傍晚入园，可与潘安湖国家湿地公园组成日夜联游。',
        'checkedAt': '2026-12-17', 'dataSources': ['夜间文旅消费集聚区'],
        'sources': [{'label': '江苏省文旅厅｜第三批省级夜间文旅消费集聚区', 'url': 'https://wlt.jiangsu.gov.cn/'}]
    },
    {
        'id': 'lvliangshan', 'name': '徐州吕梁山旅游度假区·悬水湖', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '湖景', 'standardCategory': '自然景观', 'area': '铜山区',
        'lat': 34.162500, 'lng': 117.468200, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '铜山区吕梁山旅游度假区悬水湖片区', 'tag': '4A 景区 · 悬水湖与倪园村', 'stay': '半日',
        'desc': '国家 4A 级山水生态度假区，因「孔子观于吕梁」典故闻名，拥有悬水湖碧波、奇石山丘与石头村落倪园村。',
        'tip': '毗邻徐州市园博园，非常适合周末自驾与环湖骑行。',
        'checkedAt': '2026-12-17', 'dataSources': ['A级旅游景区'],
        'sources': [{'label': '江苏省文旅厅｜国家4A级旅游景区名录', 'url': 'https://wlt.jiangsu.gov.cn/'}]
    },
    {
        'id': 'bajianquan', 'name': '汉王拔剑泉景区', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '山景', 'standardCategory': '自然景观', 'area': '铜山区',
        'lat': 34.182273, 'lng': 117.103751, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '铜山区汉王镇拔剑泉景区', 'tag': 'A 级景区 · 楚汉典故与山泉', 'stay': '1.5–2 小时',
        'desc': '位于铜山汉王镇的山水生态景区，以刘邦拔剑涌泉的楚汉传说、月亮湾花海与清幽山泉步道著称。',
        'tip': '春秋季山谷清凉宜人，距离徐州乐园不远。',
        'checkedAt': '2026-12-17', 'dataSources': ['A级旅游景区'],
        'sources': [{'label': '江苏省文旅厅｜国家A级旅游景区名录', 'url': 'https://wlt.jiangsu.gov.cn/'}]
    },
    {
        'id': 'weishanhu', 'name': '微山湖千岛湿地景区', 'resourceType': 'play', 'cat': 'nature',
        'originalCategory': '湿地', 'standardCategory': '自然景观', 'area': '沛县',
        'lat': 34.904917, 'lng': 116.809469, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '沛县东北部微山湖畔', 'tag': '4A 景区 · 湖上运河与万亩荷荡', 'stay': '2–3 小时',
        'desc': '国家 4A 级湖泊湿地景区，碧水芦荡交织成百余座生态小岛，盛夏荷花连片，尽显苏北水乡风光。',
        'tip': '建议 6–9 月赏荷泛舟，可与沛县汉城组成一日行程。',
        'checkedAt': '2026-12-17', 'dataSources': ['A级旅游景区'],
        'sources': [{'label': '江苏省文旅厅｜国家4A级旅游景区名录', 'url': 'https://wlt.jiangsu.gov.cn/'}]
    },
    {
        'id': 'tushanguzhen', 'name': '土山古镇景区', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '古镇', 'standardCategory': '历史文化', 'area': '邳州市',
        'lat': 34.226161, 'lng': 117.845467, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '邳州市土山镇土山街', 'tag': '三国文化 · 关帝庙与古镇老街', 'stay': '1.5–2 小时',
        'desc': '以「屯土山关公约三事」历史典故闻名的千年古镇，保留关帝庙、明清老街与浓厚的三国文化底蕴。',
        'tip': '可顺路品尝土山本地农家菜与传统糕点。',
        'checkedAt': '2026-12-17', 'dataSources': ['A级旅游景区'],
        'sources': [{'label': '徐州文旅｜A级旅游景区与历史文化名镇名录', 'url': 'https://wlt.jiangsu.gov.cn/'}]
    },

    # ===== 国家文物局备案博物馆 & 全国重点文保名录（10 座） =====
    {
        'id': 'han_stone', 'name': '徐州汉画像石艺术馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '泉山区',
        'lat': 34.240308, 'lng': 117.177198, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '泉山区云龙湖东路5-1号（云龙山西麓）', 'tag': '国家二级博物馆 · 石上史诗', 'stay': '1.5–2 小时',
        'desc': '国家二级专题博物馆与 4A 景区，依云龙湖东岸而建，系统陈列精美的两汉画像石刻，被誉为「石上史诗」。',
        'tip': '紧邻云龙湖东岸与云龙山，适合与湖山漫游无缝衔接。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保', 'A级旅游景区'],
        'sources': [{'label': '国家文物局｜备案博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'huaihai_museum', 'name': '淮海战役纪念馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '泉山区',
        'lat': 34.231746, 'lng': 117.199402, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '泉山区解放南路2号（淮海战役烈士纪念塔园林内）', 'tag': '国家一级博物馆 · 红色记忆', 'stay': '1.5–2.5 小时',
        'desc': '国家一级博物馆，通过珍贵革命文物、全景画与史料详实再现淮海战役历史，与纪念塔共同构成红色地标。',
        'tip': '建议提前通过官方渠道预约免费入馆，周一通常闭馆。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保', 'A级旅游景区'],
        'sources': [{'label': '国家文物局｜国家一级博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'folklore_museum', 'name': '徐州民俗博物馆(户部山古民居)', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '云龙区',
        'lat': 34.256400, 'lng': 117.188600, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '云龙区户部山崔家巷（户部山古建筑群）', 'tag': '全国重点文保 · 明清古民居', 'stay': '1–1.5 小时',
        'desc': '依托全国重点文物保护单位户部山明清古建筑群（崔宅、翟宅、余宅等）设立的专题博物馆，呈现彭城世家与民俗风情。',
        'tip': '位于户部山—回龙窝国家级休闲街区核心，步行串联戏马台与回龙窝。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保', '文旅部国家级旅游休闲街区'],
        'sources': [{'label': '国家文物局｜全国重点文物保护单位与博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'likeran', 'name': '李可染艺术馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '云龙区',
        'lat': 34.256524, 'lng': 117.195268, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '云龙区建国东路（近户部山与快哉亭公园）', 'tag': '书画大师纪念馆 · 庭院展陈', 'stay': '45–60 分钟',
        'desc': '纪念徐州籍国画大师李可染先生的专题艺术馆，青砖灰瓦院落雅致清幽，常设书画作品与生平文献展。',
        'tip': '紧邻快哉亭公园与建国小区烟火小店，逛展觅食两相宜。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保'],
        'sources': [{'label': '国家文物局｜备案博物馆与纪念馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'beidongshan', 'name': '北洞山汉墓陈列馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '古迹', 'standardCategory': '历史文化', 'area': '铜山区',
        'lat': 34.363627, 'lng': 117.251164, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '铜山区茅村镇洞山村', 'tag': '全国重点文保 · 西汉楚王陵', 'stay': '1–1.5 小时',
        'desc': '全国重点文物保护单位，为西汉早期楚王崖洞墓遗址，以罕见的彩绘陶俑仪仗与宏伟地宫结构闻名考古界。',
        'tip': '地处徐州北郊铜山茅村，适合两汉考古深度爱好者专程探访。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保'],
        'sources': [{'label': '国家文物局｜全国重点文物保护单位（汉楚王墓群）', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'pizhou_museum', 'name': '邳州博物馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '邳州市',
        'lat': 34.339049, 'lng': 118.012500, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '邳州市闽江西路11号', 'tag': '国家二级博物馆 · 4A 景区', 'stay': '1.5–2 小时',
        'desc': '国家二级博物馆兼 4A 级景区，馆藏纳玛象门齿化石、大墩子遗址玉器与西晋鹦鹉螺杯，全面展现东夷与古邳文明。',
        'tip': '通常周一闭馆，免费开放，建议预留一个半小时细看。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保', 'A级旅游景区'],
        'sources': [{'label': '国家文物局｜备案博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'peixian_museum', 'name': '沛县博物馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '沛县',
        'lat': 34.721500, 'lng': 116.953200, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '沛县汉邦路7号（文博园内）', 'tag': '国有博物馆 · 大汉之源文物', 'stay': '1–1.5 小时',
        'desc': '国家备案国有博物馆，系统陈列沛县自新石器时代至两汉时期的出土文物与汉高祖刘邦故里历史文化。',
        'tip': '可与沛县汉城景区同日安排参观。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保'],
        'sources': [{'label': '国家文物局｜备案博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'xinyi_museum', 'name': '新沂市博物馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '新沂市',
        'lat': 34.361492, 'lng': 118.214393, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '新沂市大桥西路8号', 'tag': '国有博物馆 · 花厅文化遗址', 'stay': '1–1.5 小时',
        'desc': '国家备案国有博物馆，重点呈现新沂花厅大汶口—良渚文化交融玉器以及钟吾古国、运河商贸变迁史。',
        'tip': '逛完博物馆可在新沂城区品尝本地鱼馆与水街美食。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保'],
        'sources': [{'label': '国家文物局｜备案博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'fengxian_museum', 'name': '丰县博物馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '丰县',
        'lat': 34.698819, 'lng': 116.595045, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '丰县凤城街道解放大道与南苑路交汇处（丰县文博园）', 'tag': '国有博物馆 · 凤城历史民俗', 'stay': '1–1.5 小时',
        'desc': '毗邻丰县凤鸣公园的国有博物馆，全面展示丰县两汉渊源、古黄河变迁与地方民俗文物。',
        'tip': '与凤鸣公园几乎相邻，步行即可串联游览。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保'],
        'sources': [{'label': '国家文物局｜备案博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },
    {
        'id': 'suining_museum', 'name': '睢宁县博物馆', 'resourceType': 'play', 'cat': 'history',
        'originalCategory': '博物馆', 'standardCategory': '博物馆与展览', 'area': '睢宁县',
        'lat': 33.898125, 'lng': 117.932746, 'crs': 'gcj02', 'coordOrigin': 'wgs84_converted', 'precision': 'poi',
        'address': '睢宁县元府路75号', 'tag': '国有博物馆 · 下邳古韵与儿童画', 'stay': '1–1.5 小时',
        'desc': '国家备案国有博物馆，以汉画像石、下邳古国出土文物及极具特色的睢宁民间艺术展陈见长。',
        'tip': '位于睢宁城区元府路沿线，周边餐饮配套便利。',
        'checkedAt': '2026-12-17', 'dataSources': ['文博与重点文保'],
        'sources': [{'label': '国家文物局｜备案博物馆名录', 'url': 'http://www.ncha.gov.cn/'}]
    },

    # ===== 江苏老字号 & 徐州老字号餐饮门店（3 家） =====
    {
        'id': 'laoguotai', 'name': '老锅台(金山路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '早餐小吃', 'standardCategory': '小吃门店', 'area': '泉山区',
        'lat': 34.223459, 'lng': 117.161664, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区金山南路大学城门面1-3号', 'tag': '江苏老字号 · 把子肉与辣汤汤包', 'stay': '30–45 分钟',
        'desc': '深耕徐州四十余年的「江苏老字号」本土餐饮品牌，主打传统辣汤、鲜肉汤包与肥而不腻的招牌把子肉。',
        'tip': '早午餐选择丰富，靠近云龙湖南湖片区。',
        'checkedAt': '2026-12-17', 'dataSources': ['地方老字号'],
        'sources': [{'label': '江苏省商务厅｜江苏老字号名录（老锅台）', 'url': 'https://doc.jiangsu.gov.cn/'}]
    },
    {
        'id': 'baizhentang', 'name': '百珍堂(矿山路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '烘焙甜品', 'standardCategory': '饮品甜品门店', 'area': '泉山区',
        'lat': 34.252914, 'lng': 117.136340, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '泉山区矿山路片区', 'tag': '徐州老字号 · 传统糕点与伴手礼', 'stay': '15–25 分钟',
        'desc': '入选「徐州老字号」名录的本土特色食品品牌，以小孩酥糖、中式传统糕点与地方酱菜伴手礼深受市民喜爱。',
        'tip': '适合挑选徐州特色糕点作为旅行伴手礼。',
        'checkedAt': '2026-12-17', 'dataSources': ['地方老字号'],
        'sources': [{'label': '徐州市商务局｜徐州老字号名录（百珍堂）', 'url': 'https://swj.xz.gov.cn/'}]
    },
    {
        'id': 'sanzhenzhai_xz', 'name': '三珍斋(大同街店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '早餐小吃', 'standardCategory': '小吃门店', 'area': '鼓楼区',
        'lat': 34.262861, 'lng': 117.193022, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '鼓楼区大同街78号', 'tag': '老城传统风味 · 馄饨与卤味蒸饺', 'stay': '30–45 分钟',
        'desc': '位于徐州老城大同街的人气老字号风味小吃店，以皮薄馅鲜的传统馄饨、蒸饺与熟食卤菜著称。',
        'tip': '紧邻彭城广场与回龙窝片区，步行即可顺路品尝。',
        'checkedAt': '2026-12-17', 'dataSources': ['地方老字号'],
        'sources': [{'label': '徐州老城传统老字号饮食资料', 'url': 'https://www.dianping.com/'}]
    },

    # ===== 徐州非物质文化遗产（传统饮食技艺）代表性门店（4 家） =====
    {
        'id': 'fuyangcun', 'name': '伏羊村·徐州菜(太湖路店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '羊肉馆', 'standardCategory': '正餐门店', 'area': '云龙区',
        'lat': 34.214176, 'lng': 117.273547, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '云龙区太湖路（近大龙湖新城商圈）', 'tag': '人类非遗伏羊食俗 · 全羊宴与徐州菜', 'stay': '60–90 分钟',
        'desc': '以「徐州伏羊食俗」非遗饮食文化为核心的特色正餐馆，主打羊方藏鱼、手抓羊肉、奶白羊汤与地道徐州菜。',
        'tip': '靠近大龙湖风景区，盛夏伏羊节与秋冬进补人气都很旺。',
        'checkedAt': '2026-12-17', 'dataSources': ['非遗传统饮食'],
        'sources': [{'label': '徐州非物质文化遗产｜徐州伏羊食俗代表性餐厅', 'url': 'https://www.ihchina.cn/'}]
    },
    {
        'id': 'guzhenlaoshipu', 'name': '古镇老食铺·徐州非遗技艺餐厅(大学城店)', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '地锅菜', 'standardCategory': '正餐门店', 'area': '铜山区',
        'lat': 34.207943, 'lng': 117.147823, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '铜山区泰山街道金山东路大学城5号', 'tag': '非遗技艺餐厅 · 传统地锅与彭城菜', 'stay': '60–90 分钟',
        'desc': '主打徐州传统非遗烹饪技艺的特色餐馆，汇集柴火地锅鸡、蒜爆鱼与多种老徐州传统风味硬菜。',
        'tip': '位于铜山大学城商圈，适合多人聚餐一次体验多道非遗名菜。',
        'checkedAt': '2026-12-17', 'dataSources': ['非遗传统饮食'],
        'sources': [{'label': '徐州非物质文化遗产｜地锅菜等传统技艺餐饮资料', 'url': 'https://www.ihchina.cn/'}]
    },
    {
        'id': 'fanshigourou', 'name': '沛县樊氏鼋汁狗肉老店', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '徐州菜', 'standardCategory': '正餐门店', 'area': '沛县',
        'lat': 34.716800, 'lng': 116.947500, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '沛县沛城街道汉城路一带', 'tag': '省级非遗 · 沛县鼋汁狗肉', 'stay': '45–60 分钟',
        'desc': '传承江苏省级非物质文化遗产「沛县鼋汁狗肉制作技艺」的传统老店，老汤文火焖煮、肉质酥烂醇香。',
        'tip': '毗邻沛县汉城景区，尊重个人饮食习惯按需体验。',
        'checkedAt': '2026-12-17', 'dataSources': ['非遗传统饮食', '地方老字号'],
        'sources': [{'label': '江苏省非物质文化遗产名录｜沛县鼋汁狗肉', 'url': 'https://www.ihchina.cn/'}]
    },
    {
        'id': 'yaowankunxiangti', 'name': '窑湾张记捆香蹄老铺', 'resourceType': 'food', 'cat': 'food',
        'originalCategory': '街头小吃', 'standardCategory': '小吃门店', 'area': '新沂市',
        'lat': 34.176350, 'lng': 118.072100, 'crs': 'gcj02', 'coordOrigin': 'osm_address_converted', 'precision': 'approx',
        'address': '新沂市窑湾古镇南大街', 'tag': '非遗卤味 · 窑湾捆香蹄与绿豆烧', 'stay': '20–30 分钟',
        'desc': '扎根窑湾古镇老街的传统非遗卤味作坊，古法棉线捆扎、老汤慢卤而成的捆香蹄皮韧肉香，可堂食亦可打包。',
        'tip': '逛窑湾古镇时可搭配当地非遗窑湾绿豆烧一同体验。',
        'checkedAt': '2026-12-17', 'dataSources': ['非遗传统饮食'],
        'sources': [{'label': '徐州非物质文化遗产名录｜窑湾捆香蹄', 'url': 'https://www.ihchina.cn/'}]
    }
]

places.extend(new_entities)
atlas['places'] = places
atlas['checkedAt'] = '2026-12-17'

DATA_JS.write_text('window.ATLAS = ' + json.dumps(atlas, ensure_ascii=False, indent=2) + ';\n', encoding='utf-8')
main_places = [p for p in places if not p.get('excludeFromMainTable')]
print(f"Updated data.js -> {len(places)} total ({sum(1 for p in places if p['resourceType']=='play')} play incl. fuguo, {sum(1 for p in places if p['resourceType']=='food')} food)")
src_counts = Counter(s for p in main_places for s in p.get('dataSources', []))
print("Main-table 9-source tag counts:", dict(src_counts))
