"""Generate all 4 Xuzhou report figures (SVG + 300 dpi PNG) and summary CSV tables
strictly following the team's city-atlas-figure-style specification.

Input:  data/xuzhou_poi.json (129 records: 42 play + 87 food, GCJ-02, all 10 county-level divisions)
Output: xuzhou_figures/fig5_1..fig5_4 (.png & .svg) + xuzhou_figures/*.csv
"""
import csv
import json
import math
import pathlib
from collections import Counter

import matplotlib as mpl
import matplotlib.pyplot as plt
from matplotlib.patches import Circle, Rectangle
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / 'data' / 'xuzhou_poi.json'
STYLE_PATH = ROOT / 'tools' / 'city-atlas.mplstyle'
OUT_DIR = ROOT / 'xuzhou_figures'
OUT_DIR.mkdir(exist_ok=True)

PAPER = '#FCFAF5'
INK = '#172B35'
MUTED = '#50616A'
PLAY_BLUE = '#286493'
FOOD_ORANGE = '#C65D2F'
FOOD_SNACK = '#DF8A52'
FOOD_SWEET = '#8D5236'
GRID_LIGHT = '#DDE4E5'
BORDER_GRAY = '#AEBEC0'

plt.style.use(str(STYLE_PATH))
mpl.rcParams['font.sans-serif'] = ['Microsoft YaHei', 'Noto Sans CJK SC', 'Source Han Sans SC', 'SimHei', 'DejaVu Sans']
mpl.rcParams['axes.unicode_minus'] = False

# Local tangent-plane projection (km) centered on Xuzhou old-town core
REF_LAT = 34.258
REF_LNG = 117.188
KM_PER_DEG_LAT = 110.92
KM_PER_DEG_LNG = 111.32 * math.cos(math.radians(REF_LAT))


def to_xy_km(lng, lat):
    return (lng - REF_LNG) * KM_PER_DEG_LNG, (lat - REF_LAT) * KM_PER_DEG_LAT


def haversine_km(lat1, lon1, lat2, lon2):
    r = math.pi / 180.0
    h = (
        math.sin((lat2 - lat1) * r / 2.0) ** 2
        + math.cos(lat1 * r) * math.cos(lat2 * r) * math.sin((lon2 - lon1) * r / 2.0) ** 2
    )
    return 6371.0 * 2.0 * math.asin(min(1.0, math.sqrt(h)))


def save_fig(fig, stem):
    fig.savefig(OUT_DIR / f'{stem}.png', dpi=300, facecolor=PAPER, bbox_inches='tight', pad_inches=0.14)
    fig.savefig(OUT_DIR / f'{stem}.svg', facecolor=PAPER, bbox_inches='tight', pad_inches=0.14)
    plt.close(fig)


def add_scale_bar(ax, x0, y0, length_km, label):
    dy = 0.015 * (ax.get_ylim()[1] - ax.get_ylim()[0])
    ax.plot([x0, x0 + length_km], [y0, y0], color=INK, lw=1.7, solid_capstyle='butt', zorder=10)
    ax.plot([x0, x0], [y0 - dy, y0 + dy], color=INK, lw=1.1, zorder=10)
    ax.plot([x0 + length_km, x0 + length_km], [y0 - dy, y0 + dy], color=INK, lw=1.1, zorder=10)
    ax.text(x0 + length_km / 2.0, y0 + dy * 1.9, label,
            ha='center', va='bottom', fontsize=7.8, color=INK, zorder=10)


def main():
    payload = json.loads(DATA_PATH.read_text(encoding='utf-8'))
    records = payload['records']
    play = [r for r in records if r['resource_type'] == 'play']
    food = [r for r in records if r['resource_type'] == 'food']
    by_id = {r['id']: r for r in records}

    # =========================================================================
    # FIG 5-1: Overall Spatial Distribution (Full Xuzhou 10 Divisions + Old-Town Core)
    # =========================================================================
    fig, (ax_all, ax_core) = plt.subplots(
        1, 2, figsize=(7.2, 4.55),
        gridspec_kw={'width_ratios': [1.22, 0.92], 'wspace': 0.14}
    )
    fig.patch.set_facecolor(PAPER)
    fig.subplots_adjust(top=0.76, bottom=0.05, left=0.04, right=0.98)

    px, py = zip(*(to_xy_km(r['longitude'], r['latitude']) for r in play))
    fx, fy = zip(*(to_xy_km(r['longitude'], r['latitude']) for r in food))

    # Left panel: full prefecture extent covering all 10 county-level divisions
    ax_all.set_facecolor('#F6F3EB')
    ax_all.grid(True, which='major', axis='both', color=GRID_LIGHT, lw=0.6)
    ax_all.set_axisbelow(True)
    for sp in ax_all.spines.values():
        sp.set_visible(True)
        sp.set_color(BORDER_GRAY)
        sp.set_linewidth(0.7)

    ax_all.scatter(px, py, s=28, c=PLAY_BLUE, marker='o', alpha=0.88, edgecolors=PAPER, linewidths=0.45, label=f'游玩（n = {len(play)}）', zorder=4)
    ax_all.scatter(fx, fy, s=22, c=FOOD_ORANGE, marker='D', alpha=0.78, edgecolors=PAPER, linewidths=0.35, label=f'美食（n = {len(food)}）', zorder=5)

    # Core zoom box around Xuzhou old town
    core_box = (-4.5, -3.5, 9.0, 7.0)
    rect = Rectangle((-7.5, -6.5), 15.0, 13.0, fill=False, edgecolor=INK, linestyle='--', linewidth=0.9, zorder=6)
    ax_all.add_patch(rect)
    ax_all.text(-10.0, -10.5, '老城核心区（右图）', fontsize=7.2, color=INK, ha='right', weight='semibold')

    # Clean labels for all outlying counties/cities
    ann_pref = [
        ('xz:liubang_hometown', '丰县（汉皇祖陵）', (-6.0, 12.0), 'left'),
        ('xz:dashahe', '大沙河湿地', (5.0, -9.0), 'left'),
        ('xz:qingjing_lengmian', '沛县（汉城/冷面）', (14.0, 8.0), 'left'),
        ('xz:pananhu', '贾汪（潘安湖）', (5.0, 11.0), 'left'),
        ('xz:yinxing_tunnel', '邳州（艾山/银杏）', (-8.0, 10.5), 'right'),
        ('xz:taohuadao', '邳州城区', (-12.0, -7.5), 'right'),
        ('xz:xinyi_adu', '新沂城区', (-6.0, 10.5), 'right'),
        ('xz:malingshan', '马陵山', (-5.0, -10.5), 'right'),
        ('xz:yaowan', '窑湾古镇 / 骆马湖', (-8.0, -12.0), 'right'),
        ('xz:jiudingshan', '睢宁（九顶山/水月禅寺）', (-12.0, -11.5), 'center'),
    ]
    for rid, lbl, (dx, dy), ha in ann_pref:
        if rid in by_id:
            x, y = to_xy_km(by_id[rid]['longitude'], by_id[rid]['latitude'])
            ax_all.annotate(lbl, (x, y), xytext=(x + dx, y + dy), fontsize=7.0, color=MUTED, ha=ha, va='center',
                            arrowprops=dict(arrowstyle='-', color=BORDER_GRAY, lw=0.45))

    ax_all.set_xlim(-78, 126)
    ax_all.set_ylim(-58, 80)
    ax_all.set_aspect('equal', adjustable='box')
    ax_all.set_xticks([])
    ax_all.set_yticks([])
    ax_all.set_title('徐州全域十区县市全貌', fontsize=10.2, color=INK, loc='left', pad=6)
    add_scale_bar(ax_all, -70, -49, 40.0, '40 km')

    # Right panel: Old-town core zoom
    ax_core.set_facecolor('#F6F3EB')
    ax_core.grid(True, which='major', axis='both', color=GRID_LIGHT, lw=0.6)
    ax_core.set_axisbelow(True)
    for sp in ax_core.spines.values():
        sp.set_visible(True)
        sp.set_color(BORDER_GRAY)
        sp.set_linewidth(0.7)

    ax_core.scatter(px, py, s=44, c=PLAY_BLUE, marker='o', alpha=0.9, edgecolors=PAPER, linewidths=0.55, zorder=4)
    ax_core.scatter(fx, fy, s=32, c=FOOD_ORANGE, marker='D', alpha=0.82, edgecolors=PAPER, linewidths=0.45, zorder=5)

    ann_core = [
        ('xz:lake', '云龙湖', (-0.15, 0.65), 'center'),
        ('xz:mountain', '云龙山', (-0.45, -0.58), 'right'),
        ('xz:museum', '徐州博物馆', (-0.7, -0.18), 'right'),
        ('xz:huilong', '回龙窝 / 户部山', (0.75, -0.15), 'left'),
        ('xz:pengcheng', '彭城广场', (-0.65, 0.52), 'right'),
        ('xz:huanglou', '黄楼公园', (-0.55, 0.55), 'right'),
        ('xz:han', '汉兵马俑', (0.0, 0.58), 'center'),
        ('xz:huaita', '淮海战役纪念塔', (0.65, -0.05), 'left'),
        ('xz:botanical', '植物园', (0.4, 0.25), 'left'),
    ]
    for rid, lbl, (dx, dy), ha in ann_core:
        if rid in by_id:
            x, y = to_xy_km(by_id[rid]['longitude'], by_id[rid]['latitude'])
            ax_core.annotate(lbl, (x, y), xytext=(x + dx, y + dy), fontsize=7.3, color=INK, ha=ha, va='center',
                             arrowprops=dict(arrowstyle='-', color=BORDER_GRAY, lw=0.55), zorder=8)

    ax_core.set_xlim(core_box[0], core_box[0] + core_box[2])
    ax_core.set_ylim(core_box[1], core_box[1] + core_box[3])
    ax_core.set_aspect('equal', adjustable='box')
    ax_core.set_xticks([])
    ax_core.set_yticks([])
    ax_core.set_title('老城核心区放大（泉山 / 云龙 / 鼓楼）', fontsize=10.2, color=INK, loc='left', pad=6)
    add_scale_bar(ax_core, -4.0, -3.15, 2.0, '2 km')

    core3_total = sum(1 for r in records if r['district'] in {'泉山区', '云龙区', '鼓楼区'})
    core5_total = sum(1 for r in records if r['district'] in {'泉山区', '云龙区', '鼓楼区', '铜山区', '贾汪区'})
    fig.text(0.04, 0.96, '徐州全域呈主城强单核、县域多点分布格局', ha='left', va='top', fontsize=14.5, fontweight='semibold', color=INK)
    fig.text(0.04, 0.895, f'徐州市十区县市共 {len(records)} 处点位（老城三区占 {core3_total/len(records)*100:.1f}%，主城五区占 {core5_total/len(records)*100:.1f}%）', ha='left', va='top', fontsize=9.2, color=MUTED)
    handles, labels = ax_all.get_legend_handles_labels()
    fig.legend(handles, labels, loc='upper left', bbox_to_anchor=(0.032, 0.85), ncol=2, frameon=False, fontsize=9)
    save_fig(fig, 'fig5_1_xuzhou_distribution')

    # =========================================================================
    # FIG 5-2: Original Category Structure (Play Left, Food Right)
    # =========================================================================
    play_cats = Counter(r['original_category'] for r in play).most_common()
    food_cats = Counter(r['original_category'] for r in food).most_common()

    fig, (ax_p, ax_f) = plt.subplots(1, 2, figsize=(7.0, 4.75), gridspec_kw={'wspace': 0.44})
    fig.patch.set_facecolor(PAPER)
    fig.subplots_adjust(top=0.80, bottom=0.10, left=0.14, right=0.96)

    def draw_cat_panel(ax, items, total, color, title):
        labels_c = [k for k, _ in items][::-1]
        vals = [v for _, v in items][::-1]
        pcts = [v / total * 100.0 for v in vals]
        y = np.arange(len(labels_c))
        ax.barh(y, pcts, height=0.66, color=color, alpha=0.92, zorder=3)
        ax.set_yticks(y)
        ax.set_yticklabels(labels_c, fontsize=8.5, color=INK)
        ax.set_xlim(0, max(pcts) * 1.44)
        ax.set_xlabel('占比（%）', fontsize=8.8, color=MUTED)
        ax.set_title(title, fontsize=10.5, color=INK, loc='left', pad=8)
        ax.spines['bottom'].set_color(BORDER_GRAY)
        for yi, v, pct in zip(y, vals, pcts):
            ax.text(pct + max(pcts) * 0.025, yi, f'{v}（{pct:.1f}%）', va='center', ha='left', fontsize=8.0, color=INK)

    draw_cat_panel(ax_p, play_cats, len(play), PLAY_BLUE, f'游玩原始类别（n = {len(play)}）')
    draw_cat_panel(ax_f, food_cats, len(food), FOOD_ORANGE, f'美食原始类别（n = {len(food)}）')

    fig.text(0.03, 0.965, '游玩以文博湖山古迹领衔，美食以家常菜与地方小吃为主', ha='left', va='top', fontsize=13.8, fontweight='semibold', color=INK)
    fig.text(0.03, 0.90, '徐州全域原始类别分布与占比', ha='left', va='top', fontsize=9.2, color=MUTED)
    save_fig(fig, 'fig5_2_xuzhou_categories')

    # =========================================================================
    # FIG 5-3: All 10 County-Level Administrative Divisions Comparison
    # =========================================================================
    p_dist = Counter(r['district'] for r in play)
    f_dist = Counter(r['district'] for r in food)
    all_dists = ['泉山区', '云龙区', '鼓楼区', '铜山区', '贾汪区', '新沂市', '邳州市', '丰县', '睢宁县', '沛县']
    dist_order = sorted(all_dists, key=lambda d: (-(p_dist[d] + f_dist[d]), -f_dist[d], all_dists.index(d)))

    fig, ax = plt.subplots(figsize=(6.8, 5.45))
    fig.patch.set_facecolor(PAPER)
    fig.subplots_adjust(top=0.80, bottom=0.09, left=0.17, right=0.96)

    y = np.arange(len(dist_order))[::-1]
    h = 0.36
    p_vals = [p_dist[d] for d in dist_order]
    f_vals = [f_dist[d] for d in dist_order]

    ax.barh(y + h / 2, p_vals, height=h, color=PLAY_BLUE, label=f'游玩（n = {len(play)}）', zorder=3)
    ax.barh(y - h / 2, f_vals, height=h, color=FOOD_ORANGE, label=f'美食（n = {len(food)}）', zorder=3)

    ax.set_yticks(y)
    ax.set_yticklabels([f'{d}（{p_dist[d] + f_dist[d]}）' for d in dist_order], fontsize=8.8, color=INK)
    ax.set_xlim(0, max(f_vals) * 1.38)
    ax.set_xlabel('点位数量（处 / 家）', fontsize=9, color=MUTED)
    ax.spines['bottom'].set_color(BORDER_GRAY)

    for yi, pv, fv in zip(y, p_vals, f_vals):
        ax.text(pv + 0.5, yi + h / 2, f'{pv}（{pv / len(play) * 100:.1f}%）', va='center', ha='left', fontsize=8.0, color=PLAY_BLUE, fontweight='semibold')
        ax.text(fv + 0.5, yi - h / 2, f'{fv}（{fv / len(food) * 100:.1f}%）', va='center', ha='left', fontsize=8.0, color=FOOD_ORANGE, fontweight='semibold')

    core3_p = sum(p_dist[d] for d in ['泉山区', '云龙区', '鼓楼区'])
    core3_f = sum(f_dist[d] for d in ['泉山区', '云龙区', '鼓楼区'])
    county5_all = sum(p_dist[d] + f_dist[d] for d in ['新沂市', '邳州市', '丰县', '睢宁县', '沛县'])
    ax.text(0.98, 0.10,
            f'老城三区（泉山 / 云龙 / 鼓楼）\n占比 {core3_total/len(records)*100:.1f}%（{core3_total}/{len(records)}）\n游玩 {core3_p}/{len(play)} · 美食 {core3_f}/{len(food)}\n下辖五县市合计 {county5_all} 处（{county5_all/len(records)*100:.1f}%）',
            transform=ax.transAxes, ha='right', va='bottom', fontsize=8.1, color=INK,
            bbox=dict(boxstyle='round,pad=0.48', facecolor='#F3EFE6', edgecolor=BORDER_GRAY, lw=0.7))

    ax.legend(loc='upper left', bbox_to_anchor=(-0.02, 1.09), ncol=2, frameon=False, fontsize=9)
    fig.text(0.03, 0.965, '老城三区占全域近七成，近郊与五县市承载半数游玩点位', ha='left', va='top', fontsize=13.6, fontweight='semibold', color=INK)
    fig.text(0.03, 0.905, '徐州市全部 10 个县级行政区划点位分布（括号内为占同类总数比例）', ha='left', va='top', fontsize=9.0, color=MUTED)
    save_fig(fig, 'fig5_3_xuzhou_districts')

    # =========================================================================
    # FIG 5-4: Xuzhou Specialty — 1 km Nearby Food around Featured Cultural Spots
    # =========================================================================
    featured_ids = [
        'xz:huilong', 'xz:pengcheng', 'xz:kuaizaiting', 'xz:hubu', 'xz:xima',
        'xz:museum', 'xz:huanglou', 'xz:yunlongbeach', 'xz:mountain', 'xz:yaowan'
    ]
    nearby_rows = []
    for fid in featured_ids:
        p = by_id[fid]
        near = [f for f in food if haversine_km(p['latitude'], p['longitude'], f['latitude'], f['longitude']) <= 1.0]
        c = Counter(f['standard_category'] for f in near)
        nearby_rows.append({
            'id': fid,
            'name': p['name'].replace(' · 五省通衢', '').replace('万人游泳场沙滩', '沙滩'),
            'full_name': p['name'],
            'district': p['district'],
            'total': len(near),
            '正餐门店': c.get('正餐门店', 0),
            '小吃门店': c.get('小吃门店', 0),
            '饮品甜品门店': c.get('饮品甜品门店', 0),
        })
    nearby_rows.sort(key=lambda r: (-r['total'], r['name']))

    fig, (ax_map, ax_bar) = plt.subplots(
        1, 2, figsize=(7.1, 4.65),
        gridspec_kw={'width_ratios': [1.0, 1.05], 'wspace': 0.34}
    )
    fig.patch.set_facecolor(PAPER)
    fig.subplots_adjust(top=0.79, bottom=0.10, left=0.04, right=0.97)

    ax_map.set_facecolor('#F6F3EB')
    ax_map.grid(True, which='major', axis='both', color=GRID_LIGHT, lw=0.6)
    ax_map.set_axisbelow(True)
    for sp in ax_map.spines.values():
        sp.set_visible(True)
        sp.set_color(BORDER_GRAY)
        sp.set_linewidth(0.7)

    for anchor_id in ['xz:huilong', 'xz:pengcheng', 'xz:museum']:
        ap = by_id[anchor_id]
        ax_x, ax_y = to_xy_km(ap['longitude'], ap['latitude'])
        circ = Circle((ax_x, ax_y), 1.0, facecolor=PLAY_BLUE, alpha=0.07, edgecolor=PLAY_BLUE, linestyle='--', linewidth=0.9, zorder=2)
        ax_map.add_patch(circ)

    for cat_name, col, sz in [('正餐门店', FOOD_ORANGE, 34), ('小吃门店', FOOD_SNACK, 30), ('饮品甜品门店', FOOD_SWEET, 36)]:
        sub = [f for f in food if f['standard_category'] == cat_name]
        sx, sy = zip(*(to_xy_km(f['longitude'], f['latitude']) for f in sub))
        ax_map.scatter(sx, sy, s=sz, c=col, marker='D', alpha=0.85, edgecolors=PAPER, linewidths=0.45, label=cat_name, zorder=5)

    core_featured = ['xz:huilong', 'xz:pengcheng', 'xz:kuaizaiting', 'xz:hubu', 'xz:xima', 'xz:museum', 'xz:huanglou', 'xz:yunlongbeach', 'xz:mountain']
    cfx, cfy = zip(*(to_xy_km(by_id[i]['longitude'], by_id[i]['latitude']) for i in core_featured))
    ax_map.scatter(cfx, cfy, s=56, c=PLAY_BLUE, marker='o', edgecolors=PAPER, linewidths=0.8, label='特色文旅点', zorder=6)

    nearby_by_id = {r['id']: r['total'] for r in nearby_rows}
    ann_1km = [
        ('xz:huilong', f"回龙窝({nearby_by_id['xz:huilong']})", (0.65, 0.12), 'left'),
        ('xz:pengcheng', f"彭城广场({nearby_by_id['xz:pengcheng']})", (-0.55, 0.45), 'right'),
        ('xz:museum', f"徐州博物馆({nearby_by_id['xz:museum']})", (-0.55, -0.35), 'right'),
        ('xz:huanglou', f"黄楼公园({nearby_by_id['xz:huanglou']})", (0.45, 0.42), 'left'),
        ('xz:yunlongbeach', f"云龙湖沙滩({nearby_by_id['xz:yunlongbeach']})", (-0.1, -0.52), 'center'),
    ]
    for rid, lbl, (dx, dy), ha in ann_1km:
        x, y = to_xy_km(by_id[rid]['longitude'], by_id[rid]['latitude'])
        ax_map.annotate(lbl, (x, y), xytext=(x + dx, y + dy), fontsize=7.3, color=INK, fontweight='semibold', ha=ha, va='center',
                        arrowprops=dict(arrowstyle='-', color=PLAY_BLUE, lw=0.6), zorder=8)

    ax_map.set_xlim(-2.6, 2.7)
    ax_map.set_ylim(-2.8, 2.5)
    ax_map.set_aspect('equal', adjustable='box')
    ax_map.set_xticks([])
    ax_map.set_yticks([])
    ax_map.set_title('老城文旅点与 1 km 缓冲区叠加', fontsize=10, color=INK, loc='left', pad=7)
    add_scale_bar(ax_map, 0.9, -2.45, 1.0, '1 km')

    names = [r['name'] for r in nearby_rows][::-1]
    d_vals = np.array([r['正餐门店'] for r in nearby_rows][::-1])
    s_vals = np.array([r['小吃门店'] for r in nearby_rows][::-1])
    t_vals = np.array([r['饮品甜品门店'] for r in nearby_rows][::-1])
    totals = d_vals + s_vals + t_vals
    yb = np.arange(len(names))

    ax_bar.barh(yb, d_vals, height=0.66, color=FOOD_ORANGE, label='正餐门店', zorder=3)
    ax_bar.barh(yb, s_vals, left=d_vals, height=0.66, color=FOOD_SNACK, label='小吃门店', zorder=3)
    ax_bar.barh(yb, t_vals, left=d_vals + s_vals, height=0.66, color=FOOD_SWEET, label='饮品甜品门店', zorder=3)
    ax_bar.set_yticks(yb)
    ax_bar.set_yticklabels(names, fontsize=8.4, color=INK)
    ax_bar.set_xlim(0, max(totals) * 1.25)
    ax_bar.set_xlabel('1 km 直线距离内美食门店数（家）', fontsize=8.6, color=MUTED)
    ax_bar.set_title('各特色文旅点周边 1 km 美食构成', fontsize=10, color=INK, loc='left', pad=7)
    ax_bar.spines['bottom'].set_color(BORDER_GRAY)

    for yi, tot in zip(yb, totals):
        ax_bar.text(tot + 0.45, yi, f'{int(tot)} 家', va='center', ha='left', fontsize=8.2, color=INK, fontweight='semibold')

    ax_bar.legend(loc='lower right', frameon=False, fontsize=8.2)
    fig.text(0.03, 0.965, '国家级休闲街区 1 km 内美食高度集聚，外围湖山明显稀疏', ha='left', va='top', fontsize=13.6, fontweight='semibold', color=INK)
    fig.text(0.03, 0.90, '围绕户部山—回龙窝国家级旅游休闲街区及代表地标统计 1 km 餐饮构成', ha='left', va='top', fontsize=8.9, color=MUTED)
    save_fig(fig, 'fig5_4_xuzhou_1km_food')

    # Export CSV tables
    with (OUT_DIR / 'xuzhou_district_summary.csv').open('w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['district', 'play_count', 'play_pct', 'food_count', 'food_pct', 'total_count'])
        for d in dist_order:
            w.writerow([d, p_dist[d], f'{p_dist[d]/len(play)*100:.1f}%', f_dist[d], f'{f_dist[d]/len(food)*100:.1f}%', p_dist[d] + f_dist[d]])
        w.writerow(['合计', len(play), '100.0%', len(food), '100.0%', len(records)])

    with (OUT_DIR / 'xuzhou_1km_nearby_food.csv').open('w', encoding='utf-8-sig', newline='') as f:
        w = csv.writer(f)
        w.writerow(['id', 'name', 'district', 'total_1km_food', '正餐门店', '小吃门店', '饮品甜品门店'])
        for r in nearby_rows:
            w.writerow([r['id'], r['full_name'], r['district'], r['total'], r['正餐门店'], r['小吃门店'], r['饮品甜品门店']])

    print('Regenerated all 4 figures for all 10 Xuzhou divisions!')


if __name__ == '__main__':
    main()
