"""Generate Nature Cities-grade multi-panel analytical figures for Xuzhou City Atlas.
Outputs 300 dpi PNG + editable vector SVG into E:/OneDrive/xuzhou-cityatlas/xuzhou_figures/.
Typography: Microsoft YaHei (微软雅黑)
Palette: Xuzhou City Atlas (Paper #faf8f3 / Han Vermilion #a6422c / Lake-Mountain Jade #38796a /
         Mineral Cerulean #286493 / Glazed Amber #bd7c22 / Terracotta Food #c65d2f / Ink #292e2a)
"""
import collections
import json
import math
import pathlib
import numpy as np
import matplotlib as mpl
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches
from matplotlib.path import Path as MplPath
from matplotlib.patches import PathPatch, Polygon, Ellipse, FancyBboxPatch
from matplotlib.gridspec import GridSpec
from scipy.stats import gaussian_kde

ROOT = pathlib.Path(r'E:\OneDrive\xuzhou-cityatlas')
OUT_DIR = ROOT / 'xuzhou_figures'
OUT_DIR.mkdir(parents=True, exist_ok=True)

# ===== Xuzhou City Atlas Signature Palette (Matched to Main Map & 3D Atlas) =====
C_PAPER = '#fdfcf9'      # Subtle Xuan-paper editorial canvas
C_PANEL = '#ffffff'      # Crisp Nature panel interior
C_TINT  = '#f5f1e8'      # Soft Xuan-paper shading
C_LINE  = '#e4e0d5'      # Delicate warm hairline
C_INK   = '#292e2a'      # Deep charcoal ink
C_MUTED = '#6e7268'      # Secondary slate-ink
C_RED   = '#a6422c'      # 汉印朱砂 (历史人文 / 核心峰值)
C_JADE  = '#38796a'      # 湖山青绿 (湖山风景 / 生态)
C_BLUE  = '#286493'      # 水墨矿蓝 (游玩 / 水系 / 距离)
C_AMBER = '#bd7c22'      # 古巷琥珀 (街巷休闲 / 过渡)
C_FOOD  = '#c65d2f'      # 烟火陶橙 (徐州美食 / 餐饮)
C_ROSE  = '#c97b63'      # 淡朱砂
C_SAGE  = '#7da899'      # 浅青绿
C_SKY   = '#6ea3c2'      # 浅矿蓝
C_SAND  = '#dfb773'      # 浅琥珀

# Configure Nature Cities typography & clean axes defaults
mpl.rcParams.update({
    'font.family': 'sans-serif',
    'font.sans-serif': ['Microsoft YaHei', 'SimHei', 'DejaVu Sans'],
    'axes.unicode_minus': False,
    'svg.fonttype': 'none',
    'figure.facecolor': C_PAPER,
    'axes.facecolor': C_PANEL,
    'axes.edgecolor': C_INK,
    'axes.linewidth': 0.85,
    'axes.labelcolor': C_INK,
    'xtick.color': C_INK,
    'ytick.color': C_INK,
    'text.color': C_INK,
    'xtick.direction': 'out',
    'ytick.direction': 'out',
    'xtick.major.size': 3.5,
    'ytick.major.size': 3.5,
    'xtick.major.width': 0.8,
    'ytick.major.width': 0.8,
    'axes.spines.top': False,
    'axes.spines.right': False,
    'grid.color': C_LINE,
    'grid.linewidth': 0.65,
    'grid.linestyle': '--',
})

REF_LAT, REF_LNG = 34.258, 117.188
KM_LAT = 110.92
KM_LNG = 111.32 * math.cos(math.radians(REF_LAT))
CORE_LAT, CORE_LNG = 34.2650, 117.1868  # 彭城广场城市几何与商业中心

DISTRICT_ORDER = ['泉山区', '云龙区', '鼓楼区', '铜山区', '贾汪区', '新沂市', '邳州市', '丰县', '沛县', '睢宁县']
CORE_5 = {'泉山区', '云龙区', '鼓楼区', '铜山区', '贾汪区'}

def load_data():
    txt = (ROOT / 'data.js').read_text(encoding='utf-8')
    atlas = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
    places = [p for p in atlas['places'] if not p.get('excludeFromMainTable')]
    for p in places:
        p['x'] = (p['lng'] - REF_LNG) * KM_LNG
        p['y'] = (p['lat'] - REF_LAT) * KM_LAT
        p['r_core'] = math.hypot((p['lng'] - CORE_LNG) * KM_LNG, (p['lat'] - CORE_LAT) * KM_LAT)
    bound = json.loads((ROOT / 'data' / 'xuzhou_districts_bound.geojson').read_text(encoding='utf-8'))
    geo3d = json.loads((ROOT / 'data' / 'xuzhou_3d_geo.json').read_text(encoding='utf-8'))
    return places, bound, geo3d

def dist_km(a, b):
    return math.hypot((a['lng'] - b['lng']) * KM_LNG, (a['lat'] - b['lat']) * KM_LAT)

def panel_label(ax, letter, title='', x=-0.09, y=1.06):
    ax.text(x, y, letter, transform=ax.transAxes, fontsize=14, fontweight='bold',
            color=C_INK, va='bottom', ha='left')
    if title:
        ax.text(x + 0.055, y + 0.004, title, transform=ax.transAxes, fontsize=10.5,
                fontweight='bold', color=C_INK, va='bottom', ha='left')

def save_fig(fig, stem):
    png_path = OUT_DIR / f'{stem}.png'
    svg_path = OUT_DIR / f'{stem}.svg'
    fig.savefig(png_path, dpi=600, bbox_inches='tight', facecolor=C_PAPER, pad_inches=0.14)
    fig.savefig(svg_path, bbox_inches='tight', facecolor=C_PAPER, pad_inches=0.14)
    plt.close(fig)
    print(f'SAVED {stem}: PNG(600dpi)={png_path.stat().st_size/1024:.0f}KB, SVG={svg_path.stat().st_size/1024:.0f}KB', flush=True)

def draw_sde(ax, xs, ys, color, label, linestyle='-', lw=1.8, fill_alpha=0.07):
    cx, cy = np.mean(xs), np.mean(ys)
    cov = np.cov(xs, ys)
    vals, vecs = np.linalg.eigh(cov)
    order = vals.argsort()[::-1]
    vals, vecs = vals[order], vecs[:, order]
    theta = math.degrees(math.atan2(vecs[1, 0], vecs[0, 0]))
    w, h = 2 * math.sqrt(max(vals[0], 1e-6)), 2 * math.sqrt(max(vals[1], 1e-6))
    ell = Ellipse((cx, cy), w, h, angle=theta, facecolor=color, alpha=fill_alpha,
                  edgecolor='none', zorder=5)
    ell_edge = Ellipse((cx, cy), w, h, angle=theta, facecolor='none',
                       edgecolor=color, lw=lw, ls=linestyle, label=label, zorder=6)
    ax.add_patch(ell)
    ax.add_patch(ell_edge)
    return cx, cy

# ==============================================================================
# FIGURE 5.5: Spatial KDE Contours, 1-Sigma SDE Ellipses, Azimuth Rose & Decay
# ==============================================================================
def make_fig5_5(places, bound, geo3d):
    play = [p for p in places if p['resourceType'] == 'play']
    food = [p for p in places if p['resourceType'] == 'food']

    fig = plt.figure(figsize=(13.6, 6.4), facecolor=C_PAPER)
    gs = GridSpec(2, 12, figure=fig, hspace=0.40, wspace=0.55)

    ax_map = fig.add_subplot(gs[:, 0:7])
    ax_rose = fig.add_subplot(gs[0, 7:12], projection='polar')
    ax_dec = fig.add_subplot(gs[1, 7:12])

    # --- Panel a: Main Urban Core KDE Iso-Contours + 1-Sigma SDE + Lakes/Rivers ---
    ax_map.set_facecolor('#f9f6ef')
    for feat in bound['features']:
        geom = feat['geometry']
        polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
        for poly in polys:
            pts = np.array([[(pt[0] - REF_LNG) * KM_LNG, (pt[1] - REF_LAT) * KM_LAT] for pt in poly[0]])
            ax_map.add_patch(Polygon(pts, closed=True, facecolor='#f4f0e6', edgecolor='#b8b2a2', lw=0.85, zorder=1))

    # Overlay Xuzhou real lakes & Old Yellow River / Grand Canal
    for wpoly in geo3d['waterPolys']:
        pts = np.array(wpoly)
        ax_map.add_patch(Polygon(pts, closed=True, facecolor='#cfe3eb', edgecolor='#7fb1c7', lw=0.6, alpha=0.88, zorder=2))
    for rv in geo3d['rivers']:
        pts = np.array(rv)
        ax_map.plot(pts[:, 0], pts[:, 1], color='#8ab8cc', lw=1.1, alpha=0.8, zorder=2)

    # Compute 2D Gaussian KDE on main urban core (-10 to +16 km, -12 to +14 km)
    xmin, xmax, ymin, ymax = -9.5, 14.5, -10.5, 13.5
    gx, gy = np.mgrid[xmin:xmax:180j, ymin:ymax:180j]
    grid_pos = np.vstack([gx.ravel(), gy.ravel()])

    px_core = np.array([p['x'] for p in play if xmin - 4 <= p['x'] <= xmax + 4 and ymin - 4 <= p['y'] <= ymax + 4])
    py_core = np.array([p['y'] for p in play if xmin - 4 <= p['x'] <= xmax + 4 and ymin - 4 <= p['y'] <= ymax + 4])
    fx_core = np.array([p['x'] for p in food if xmin - 4 <= p['x'] <= xmax + 4 and ymin - 4 <= p['y'] <= ymax + 4])
    fy_core = np.array([p['y'] for p in food if xmin - 4 <= p['x'] <= xmax + 4 and ymin - 4 <= p['y'] <= ymax + 4])

    kde_p = gaussian_kde(np.vstack([px_core, py_core]), bw_method=0.45)(grid_pos).reshape(gx.shape)
    kde_f = gaussian_kde(np.vstack([fx_core, fy_core]), bw_method=0.38)(grid_pos).reshape(gx.shape)

    # Filled soft contours for Food (terracotta) and iso-lines for Play (mineral blue/jade)
    f_levels = np.linspace(kde_f.max() * 0.14, kde_f.max() * 0.96, 6)
    p_levels = np.linspace(kde_p.max() * 0.18, kde_p.max() * 0.92, 5)
    f_cmap = mpl.colors.LinearSegmentedColormap.from_list('xz_food', ['#faf4ec00', '#eebaa066', '#d87a4a99', '#a6422cbb'])
    ax_map.contourf(gx, gy, kde_f, levels=f_levels, cmap=f_cmap, zorder=3)
    ax_map.contour(gx, gy, kde_f, levels=f_levels[1:], colors=C_FOOD, linewidths=0.75, alpha=0.65, zorder=3)
    ax_map.contour(gx, gy, kde_p, levels=p_levels, colors=C_BLUE, linewidths=1.05, linestyles='-', alpha=0.78, zorder=4)

    # Plot points subtly
    ax_map.scatter(fx_core, fy_core, s=16, c=C_FOOD, edgecolors='#ffffff', lw=0.45, alpha=0.82, zorder=7, label='美食')
    ax_map.scatter(px_core, py_core, s=26, marker='D', c=C_BLUE, edgecolors='#ffffff', lw=0.5, alpha=0.90, zorder=8, label='游玩')

    # 1-Sigma Standard Deviational Ellipses (Core 5 districts)
    pcx, pcy = draw_sde(ax_map, px_core, py_core, C_BLUE, '游玩 1σ', linestyle='--', lw=1.7, fill_alpha=0.05)
    fcx, fcy = draw_sde(ax_map, fx_core, fy_core, C_RED, '美食 1σ', linestyle='-', lw=1.7, fill_alpha=0.06)

    # Centroids & shift arrow
    ax_map.scatter([pcx], [pcy], s=95, marker='*', c=C_BLUE, edgecolors='#ffffff', lw=0.8, zorder=10)
    ax_map.scatter([fcx], [fcy], s=95, marker='*', c=C_RED, edgecolors='#ffffff', lw=0.8, zorder=10)
    shift_d = math.hypot(pcx - fcx, pcy - fcy)
    ax_map.annotate('', xy=(pcx, pcy), xytext=(fcx, fcy),
                    arrowprops=dict(arrowstyle='->', color=C_INK, lw=1.3), zorder=11)
    ax_map.text(pcx + 0.55, pcy - 1.15, f'Δ = {shift_d:.2f} km', fontsize=8.5, fontweight='bold',
                color=C_INK, bbox=dict(boxstyle='round,pad=0.22', fc='#faf8f3e6', ec=C_LINE, lw=0.7), zorder=12)

    # Clean geographic landmark callouts
    for nm, gx0, gy0, ox, oy in [
        ('云龙湖', -3.2, -2.3, -2.3, -1.5),
        ('户部山—回龙窝', 0.1, 0.0, 2.7, 2.3),
        ('狮子山', 3.0, -1.45, 2.2, -1.6),
        ('龟山汉墓', -4.6, 5.5, -2.6, 1.4),
        ('大龙湖', 7.8, -6.1, 1.4, -1.4),
    ]:
        ax_map.annotate(nm, xy=(gx0, gy0), xytext=(gx0 + ox, gy0 + oy), fontsize=8.3, color=C_INK,
                        arrowprops=dict(arrowstyle='-', color=C_MUTED, lw=0.7),
                        bbox=dict(boxstyle='round,pad=0.18', fc='#ffffffd8', ec='none'), zorder=12)

    ax_map.set_xlim(xmin, xmax)
    ax_map.set_ylim(ymin, ymax)
    ax_map.set_aspect('equal')
    ax_map.set_xlabel('东西向距离 (km)', fontsize=9)
    ax_map.set_ylabel('南北向距离 (km)', fontsize=9)
    ax_map.spines['top'].set_visible(True)
    ax_map.spines['right'].set_visible(True)
    ax_map.spines['top'].set_color(C_LINE)
    ax_map.spines['right'].set_color(C_LINE)
    ax_map.tick_params(labelsize=8.5)
    ax_map.legend(loc='lower left', frameon=True, facecolor='#faf8f3ee', edgecolor=C_LINE, fontsize=8.2, handlelength=1.8)
    panel_label(ax_map, 'a', '主城空间集聚', x=-0.02, y=1.02)

    # Citywide 10-district choropleth inset in top-right of Panel a
    ax_in = ax_map.inset_axes([0.65, 0.68, 0.33, 0.30])
    ax_in.set_facecolor('#fdfcf9')
    dist_cnt = collections.Counter(p['area'] for p in places)
    max_dc = max(dist_cnt.values())
    choro_cmap = mpl.colors.LinearSegmentedColormap.from_list('xz_choro', ['#f2eee4', '#d8c5a8', '#c8805a', '#a6422c'])
    for feat in bound['features']:
        nm = feat['properties']['name']
        cnt = dist_cnt.get(nm, 0)
        col = choro_cmap(math.pow(cnt / max_dc, 0.55))
        geom = feat['geometry']
        polys = geom['coordinates'] if geom['type'] == 'MultiPolygon' else [geom['coordinates']]
        for poly in polys:
            pts = np.array([[(pt[0] - REF_LNG) * KM_LNG, (pt[1] - REF_LAT) * KM_LAT] for pt in poly[0]])
            ax_in.add_patch(Polygon(pts, closed=True, facecolor=col, edgecolor='#6b675e', lw=0.45))
    ax_in.add_patch(mpatches.Rectangle((xmin, ymin), xmax - xmin, ymax - ymin, fill=False, edgecolor=C_BLUE, lw=1.0))
    ax_in.set_xlim(-78, 120)
    ax_in.set_ylim(-58, 86)
    ax_in.set_aspect('equal')
    ax_in.set_xticks([]); ax_in.set_yticks([])
    ax_in.set_title('全域十区县', fontsize=7.8, pad=2, color=C_INK, fontweight='bold')
    for sp in ax_in.spines.values():
        sp.set_edgecolor(C_LINE); sp.set_linewidth(0.8)

    # --- Panel b: 12-Sector Polar Azimuth Rose (Relative to Pengcheng Square) ---
    n_bins = 12
    edges = np.linspace(0, 2 * np.pi, n_bins + 1)
    width = 2 * np.pi / n_bins

    def azimuth_counts(arr):
        angs = []
        for p in arr:
            dx = (p['lng'] - CORE_LNG) * KM_LNG
            dy = (p['lat'] - CORE_LAT) * KM_LAT
            if math.hypot(dx, dy) < 0.05:
                continue
            # Compass azimuth: 0 = North, clockwise positive
            ang = math.atan2(dx, dy) % (2 * np.pi)
            angs.append(ang)
        hist, _ = np.histogram(angs, bins=edges)
        return hist / max(1, len(angs)) * 100.0

    p_rose = azimuth_counts(play)
    f_rose = azimuth_counts(food)
    centers = edges[:-1] + width * 0.5

    ax_rose.set_theta_zero_location('N')
    ax_rose.set_theta_direction(-1)
    ax_rose.set_facecolor(C_PANEL)
    ax_rose.bar(centers - width * 0.16, p_rose, width=width * 0.34, color=C_BLUE, alpha=0.82, edgecolor='#ffffff', lw=0.6, label='游玩 (%)')
    ax_rose.bar(centers + width * 0.16, f_rose, width=width * 0.34, color=C_FOOD, alpha=0.85, edgecolor='#ffffff', lw=0.6, label='美食 (%)')
    ax_rose.set_xticks(np.deg2rad([0, 45, 90, 135, 180, 225, 270, 315]))
    ax_rose.set_xticklabels(['北', '东北', '东', '东南', '南', '西南', '西', '西北'], fontsize=8.2)
    ax_rose.set_rlim(0, max(p_rose.max(), f_rose.max()) + 3.2)
    ax_rose.set_rlabel_position(14)
    ax_rose.tick_params(axis='y', labelsize=7.2, colors=C_MUTED)
    ax_rose.tick_params(axis='x', pad=4)
    ax_rose.grid(color=C_LINE, lw=0.65)
    ax_rose.spines['polar'].set_color('#c8c3b5')
    ax_rose.legend(loc='upper left', bbox_to_anchor=(1.06, 1.02), frameon=True, facecolor=C_PAPER, edgecolor=C_LINE, fontsize=8.0)
    ax_rose.text(-0.24, 1.18, 'b', transform=ax_rose.transAxes, fontsize=14, fontweight='bold', color=C_INK)
    ax_rose.text(-0.13, 1.185, '方位分布', transform=ax_rose.transAxes, fontsize=10.5, fontweight='bold', color=C_INK)

    # --- Panel c: Radial Distance Decay & Cumulative Share Profile ---
    r_grid = np.linspace(0, 25, 250)
    r_play = np.array([p['r_core'] for p in play])
    r_food = np.array([p['r_core'] for p in food])
    cdf_play = np.array([(r_play <= r).mean() * 100 for r in r_grid])
    cdf_food = np.array([(r_food <= r).mean() * 100 for r in r_grid])

    ax_dec.fill_between(r_grid, 0, cdf_food, color=C_FOOD, alpha=0.14)
    ax_dec.fill_between(r_grid, 0, cdf_play, color=C_BLUE, alpha=0.11)
    ax_dec.plot(r_grid, cdf_food, color=C_FOOD, lw=2.2, label='美食')
    ax_dec.plot(r_grid, cdf_play, color=C_BLUE, lw=2.2, label='游玩')

    for rv, lbl, ly, dx_f, dy_f in [(2.0, '2 km', 102, 0.45, -7.5), (5.0, '5 km', 102, 0.50, -8.5)]:
        ax_dec.axvline(rv, color=C_MUTED, lw=0.9, ls=':')
        vf = (r_food <= rv).mean() * 100
        vp = (r_play <= rv).mean() * 100
        ax_dec.scatter([rv, rv], [vf, vp], s=30, c=[C_FOOD, C_BLUE], edgecolors='#ffffff', lw=0.6, zorder=6)
        ax_dec.text(rv + dx_f, vf + dy_f, f'{vf:.0f}%', fontsize=8.2, color=C_FOOD, fontweight='bold')
        ax_dec.text(rv + 0.45, max(4, vp - 9.5), f'{vp:.0f}%', fontsize=8.2, color=C_BLUE, fontweight='bold')
        ax_dec.text(rv + 0.30, ly, lbl, fontsize=7.8, color=C_MUTED,
                    bbox=dict(boxstyle='round,pad=0.12', fc='#ffffffd0', ec='none'))

    ax_dec.set_xlim(0, 25)
    ax_dec.set_ylim(0, 110)
    ax_dec.set_xlabel('距彭城广场距离 (km)', fontsize=9)
    ax_dec.set_ylabel('累积占比 (%)', fontsize=9)
    ax_dec.grid(True, axis='y')
    ax_dec.tick_params(labelsize=8.5)
    ax_dec.legend(loc='lower right', frameon=True, facecolor=C_PAPER, edgecolor=C_LINE, fontsize=8.2)
    panel_label(ax_dec, 'c', '圈层累积占比', x=-0.12, y=1.06)

    save_fig(fig, 'fig5_5_spatial_density_anisotropy')


# ==============================================================================
# FIGURE 5.6: 3-Tier Sankey Alluvial Flow + Food Squarified Treemap + Play Coxcomb
# ==============================================================================
def squarify_rects(values, x, y, dx, dy):
    """Pure-Python Squarified Treemap layout (Bruls et al. 2000), zero external dependency."""
    total = sum(values)
    if total <= 0 or not values:
        return []
    areas = [v / total * dx * dy for v in values]
    rects = []

    def worst(row, w):
        if not row or w <= 0:
            return float('inf')
        s = sum(row)
        return max(max(w * w * r / (s * s), s * s / (w * w * r)) for r in row)

    def layout_row(row, rx, ry, rdx, rdy):
        s = sum(row)
        out = []
        if rdx >= rdy:
            col_w = s / rdy
            cy = ry
            for a in row:
                rh = a / col_w
                out.append((rx, cy, col_w, rh))
                cy += rh
            return out, rx + col_w, ry, rdx - col_w, rdy
        else:
            row_h = s / rdx
            cx = rx
            for a in row:
                rw = a / row_h
                out.append((cx, ry, rw, row_h))
                cx += rw
            return out, rx, ry + row_h, rdx, rdy - row_h

    rx, ry, rdx, rdy = x, y, dx, dy
    rem = list(areas)
    while rem:
        w = min(rdx, rdy)
        row = [rem.pop(0)]
        while rem and worst(row + [rem[0]], w) <= worst(row, w):
            row.append(rem.pop(0))
        placed, rx, ry, rdx, rdy = layout_row(row, rx, ry, rdx, rdy)
        rects.extend(placed)
    return rects

def draw_bezier_ribbon(ax, x0, y0_bot, y0_top, x1, y1_bot, y1_top, color, alpha=0.38):
    xm = (x0 + x1) * 0.5
    verts = [
        (x0, y0_bot), (xm, y0_bot), (xm, y1_bot), (x1, y1_bot),
        (x1, y1_top), (xm, y1_top), (xm, y0_top), (x0, y0_top), (x0, y0_bot)
    ]
    codes = [
        MplPath.MOVETO, MplPath.CURVE4, MplPath.CURVE4, MplPath.CURVE4,
        MplPath.LINETO, MplPath.CURVE4, MplPath.CURVE4, MplPath.CURVE4, MplPath.CLOSEPOLY
    ]
    ax.add_patch(PathPatch(MplPath(verts, codes), facecolor=color, edgecolor='none', alpha=alpha, zorder=2))

def make_fig5_6(places):
    fig = plt.figure(figsize=(14.0, 6.7), facecolor=C_PAPER)
    gs = GridSpec(2, 12, figure=fig, hspace=0.38, wspace=0.45)

    ax_sk = fig.add_subplot(gs[:, 0:7])
    ax_tm = fig.add_subplot(gs[0, 7:12])
    ax_cx = fig.add_subplot(gs[1, 7:12], projection='polar')

    # --- Panel a: 3-Tier Alluvial / Sankey Flow Diagram ---
    ax_sk.set_facecolor(C_PANEL)
    std_colors = {
        '自然景观': C_JADE, '历史文化': C_RED, '博物馆与展览': C_BLUE,
        '公园与休闲': '#5c9484', '商业与娱乐': C_AMBER,
        '正餐门店': C_FOOD, '小吃门店': '#d88246', '饮品甜品门店': C_SAND
    }
    tier1_order = ['play', 'food']
    tier1_labels = {'play': '文旅游玩 (59)', 'food': '徐州美食 (94)'}
    tier1_cols = {'play': C_BLUE, 'food': C_FOOD}

    tier2_order = ['自然景观', '历史文化', '博物馆与展览', '公园与休闲', '商业与娱乐', '正餐门店', '小吃门店', '饮品甜品门店']

    # Group tier-3 original subcategories (top categories + "其他游玩"/"其他餐饮")
    play_orig = collections.Counter(p['originalCategory'] for p in places if p['resourceType'] == 'play')
    food_orig = collections.Counter(p['originalCategory'] for p in places if p['resourceType'] == 'food')
    top_play_orig = [k for k, v in play_orig.most_common(6)]
    top_food_orig = [k for k, v in food_orig.most_common(7)]

    def map_t3(p):
        oc = p['originalCategory']
        if p['resourceType'] == 'play':
            return oc if oc in top_play_orig else '其他文旅业态'
        return oc if oc in top_food_orig else '其他特色餐饮'

    tier3_order = top_play_orig + ['其他文旅业态'] + top_food_orig + ['其他特色餐饮']

    c1 = collections.Counter(p['resourceType'] for p in places)
    c2 = collections.Counter(p['standardCategory'] for p in places)
    c3 = collections.Counter(map_t3(p) for p in places)
    f12 = collections.Counter((p['resourceType'], p['standardCategory']) for p in places)
    f23 = collections.Counter((p['standardCategory'], map_t3(p)) for p in places)

    def layout_nodes(order, counts, gap):
        total = sum(counts[k] for k in order)
        avail = 1.0 - gap * (len(order) - 1)
        pos = {}
        y = 1.0
        for k in order:
            h = counts[k] / total * avail
            pos[k] = (y - h, y)
            y -= (h + gap)
        return pos

    p1 = layout_nodes(tier1_order, c1, 0.05)
    p2 = layout_nodes(tier2_order, c2, 0.018)
    p3 = layout_nodes(tier3_order, c3, 0.011)

    x1, x2, x3 = 0.08, 0.45, 0.80
    bw = 0.032

    # Track running cursor top->bottom for each node
    cur1_out = {k: p1[k][1] for k in tier1_order}
    cur2_in  = {k: p2[k][1] for k in tier2_order}
    cur2_out = {k: p2[k][1] for k in tier2_order}
    cur3_in  = {k: p3[k][1] for k in tier3_order}

    for k1 in tier1_order:
        for k2 in tier2_order:
            v = f12[(k1, k2)]
            if not v: continue
            h1 = v / c1[k1] * (p1[k1][1] - p1[k1][0])
            h2 = v / c2[k2] * (p2[k2][1] - p2[k2][0])
            draw_bezier_ribbon(ax_sk, x1 + bw, cur1_out[k1] - h1, cur1_out[k1],
                               x2, cur2_in[k2] - h2, cur2_in[k2], std_colors[k2], alpha=0.40)
            cur1_out[k1] -= h1
            cur2_in[k2] -= h2

    for k2 in tier2_order:
        for k3 in tier3_order:
            v = f23[(k2, k3)]
            if not v: continue
            h2 = v / c2[k2] * (p2[k2][1] - p2[k2][0])
            h3 = v / c3[k3] * (p3[k3][1] - p3[k3][0])
            draw_bezier_ribbon(ax_sk, x2 + bw, cur2_out[k2] - h2, cur2_out[k2],
                               x3, cur3_in[k3] - h3, cur3_in[k3], std_colors[k2], alpha=0.35)
            cur2_out[k2] -= h2
            cur3_in[k3] -= h3

    # Draw crisp node bars + labels
    for k in tier1_order:
        y0, y1 = p1[k]
        ax_sk.add_patch(FancyBboxPatch((x1, y0), bw, y1 - y0, boxstyle='round,pad=0.002', fc=tier1_cols[k], ec='#ffffff', lw=0.8, zorder=4))
        ax_sk.text(x1 - 0.012, (y0 + y1) / 2, tier1_labels[k], ha='right', va='center', fontsize=9, fontweight='bold', color=tier1_cols[k])

    for k in tier2_order:
        y0, y1 = p2[k]
        ax_sk.add_patch(FancyBboxPatch((x2, y0), bw, y1 - y0, boxstyle='round,pad=0.002', fc=std_colors[k], ec='#ffffff', lw=0.7, zorder=4))
        ax_sk.text(x2 + bw * 0.5, (y0 + y1) / 2, f'{k} ({c2[k]})', ha='center', va='center', fontsize=7.8,
                   color=C_INK, fontweight='bold', bbox=dict(boxstyle='round,pad=0.16', fc='#ffffffdf', ec='none'), zorder=6)

    for k in tier3_order:
        y0, y1 = p3[k]
        col = C_BLUE if k in top_play_orig or k == '其他文旅业态' else C_FOOD
        ax_sk.add_patch(FancyBboxPatch((x3, y0), bw * 0.85, y1 - y0, boxstyle='round,pad=0.0015', fc=col, ec='#ffffff', lw=0.6, alpha=0.88, zorder=4))
        ax_sk.text(x3 + bw + 0.008, (y0 + y1) / 2, f'{k} ({c3[k]})', ha='left', va='center', fontsize=7.9, color=C_INK)

    for tx, hdr in [(x1 + bw/2, '大类'), (x2 + bw/2, '标准类'), (x3 + bw/2, '细分业态')]:
        ax_sk.text(tx, 1.035, hdr, ha='center', va='bottom', fontsize=8.8, fontweight='bold', color=C_MUTED)

    ax_sk.set_xlim(-0.14, 1.08)
    ax_sk.set_ylim(-0.02, 1.07)
    ax_sk.axis('off')
    panel_label(ax_sk, 'a', '文旅—美食业态谱系', x=0.0, y=1.02)

    # --- Panel b: Squarified Treemap of 13 Xuzhou Culinary Genres ---
    food_items = food_orig.most_common()
    vals = [v for _, v in food_items]
    lbls = [k for k, _ in food_items]
    rects = squarify_rects(vals, 0, 0, 100, 62)

    tm_palette = [
        '#a6422c', '#c65d2f', '#d5753d', '#bd7c22', '#cf9340', '#8f4734',
        '#b86342', '#d9985a', '#c97b63', '#a66b38', '#d9b179', '#8a6f5a', '#bfa990'
    ]
    for idx, ((rx, ry, rw, rh), name, cnt) in enumerate(zip(rects, lbls, vals)):
        col = tm_palette[idx % len(tm_palette)]
        ax_tm.add_patch(mpatches.Rectangle((rx, ry), rw, rh, facecolor=col, edgecolor=C_PAPER, lw=1.6, alpha=0.92))
        pct = cnt / sum(vals) * 100
        if rw * rh > 210:
            ax_tm.text(rx + rw/2, ry + rh/2, f'{name}\n{cnt}家 ({pct:.0f}%)', ha='center', va='center',
                       fontsize=8.3 if rw > 18 else 7.3, fontweight='bold', color='#ffffff')
        elif rw * rh > 95:
            ax_tm.text(rx + rw/2, ry + rh/2, f'{name}\n{cnt}', ha='center', va='center',
                       fontsize=7.2, fontweight='bold', color='#ffffff')
        else:
            ax_tm.text(rx + rw/2, ry + rh/2, f'{name[:2]}{cnt}', ha='center', va='center',
                       fontsize=6.5, color='#ffffff')

    ax_tm.set_xlim(0, 100)
    ax_tm.set_ylim(0, 62)
    ax_tm.axis('off')
    panel_label(ax_tm, 'b', '餐饮细分构成 (n=94)', x=-0.02, y=1.05)

    # --- Panel c: Nightingale Coxcomb Polar Petal Chart of Play Subcategories ---
    play_top = play_orig.most_common(10)
    p_names = [k for k, _ in play_top]
    p_vals = np.array([v for _, v in play_top], dtype=float)
    # In true Coxcomb/Nightingale area charts, radius ~ sqrt(value) so petal AREA is proportional to count
    radii = np.sqrt(p_vals)
    thetas = np.linspace(0, 2 * np.pi, len(p_names), endpoint=False)
    w_p = 2 * np.pi / len(p_names) * 0.90

    petal_cols = [C_BLUE, C_JADE, C_RED, '#4d8e7c', '#6ea3c2', C_AMBER, '#4f7f9e', '#c97b63', '#8ca698', '#d49d4c']
    ax_cx.set_theta_zero_location('N')
    ax_cx.set_theta_direction(-1)
    ax_cx.set_facecolor(C_PANEL)
    bars = ax_cx.bar(thetas, radii, width=w_p, color=petal_cols, edgecolor='#ffffff', lw=1.0, alpha=0.88)

    for th, r, nm, cnt in zip(thetas, radii, p_names, p_vals):
        lbl_r = max(r + 0.56, 2.75)
        if lbl_r - r > 0.72:
            ax_cx.plot([th, th], [r + 0.08, lbl_r - 0.38], color='#b8b2a2', lw=0.75)
        ax_cx.text(th, lbl_r, f'{nm} {int(cnt)}', ha='center', va='center', fontsize=7.7, color=C_INK, fontweight='bold')

    ax_cx.set_ylim(0, radii.max() + 1.35)
    ax_cx.set_xticks([])
    ax_cx.set_yticks([1, 2, 3])
    ax_cx.set_yticklabels(['', '', ''])
    ax_cx.grid(color=C_LINE, lw=0.6)
    ax_cx.spines['polar'].set_visible(False)
    ax_cx.text(-0.22, 1.12, 'c', transform=ax_cx.transAxes, fontsize=14, fontweight='bold', color=C_INK)
    ax_cx.text(-0.12, 1.125, '文旅前十细分构成', transform=ax_cx.transAxes, fontsize=10.5, fontweight='bold', color=C_INK)

    save_fig(fig, 'fig5_6_hierarchical_taxonomy_flow')


# ==============================================================================
# FIGURE 5.7: District Dumbbell Divergence + Quadrant Bubble + Spatial Lorenz/Gini
# ==============================================================================
def gini_and_lorenz(values):
    v = np.sort(np.array(values, dtype=float))
    n = len(v)
    cum = np.concatenate([[0], np.cumsum(v) / np.sum(v)])
    x = np.linspace(0, 1, n + 1)
    # Area under Lorenz curve via trapezoid
    area = np.trapezoid(cum, x) if hasattr(np, 'trapezoid') else np.trapz(cum, x)
    gini = 1.0 - 2.0 * area
    return x * 100, cum * 100, gini

def make_fig5_7(places):
    by_d = {d: {'play': 0, 'food': 0, 'multi': 0} for d in DISTRICT_ORDER}
    for p in places:
        d = p['area']
        by_d[d][p['resourceType']] += 1
        if len(p.get('dataSources', [])) >= 2:
            by_d[d]['multi'] += 1

    tot_p = sum(v['play'] for v in by_d.values())
    tot_f = sum(v['food'] for v in by_d.values())

    # Sort districts by total count descending
    ordered = sorted(DISTRICT_ORDER, key=lambda d: -(by_d[d]['play'] + by_d[d]['food']))

    fig = plt.figure(figsize=(14.8, 5.7), facecolor=C_PAPER)
    gs = GridSpec(1, 13, figure=fig, wspace=0.95)
    ax_db = fig.add_subplot(gs[0, 0:5])
    ax_qd = fig.add_subplot(gs[0, 5:9])
    ax_lz = fig.add_subplot(gs[0, 9:13])

    # --- Panel a: Cleveland Dumbbell & Share Divergence Plot ---
    y_pos = np.arange(len(ordered))[::-1]
    p_pcts = [by_d[d]['play'] / tot_p * 100 for d in ordered]
    f_pcts = [by_d[d]['food'] / tot_f * 100 for d in ordered]

    for y, d, pp, fp in zip(y_pos, ordered, p_pcts, f_pcts):
        col = C_FOOD if fp > pp else C_BLUE
        ax_db.plot([pp, fp], [y, y], color=col, lw=2.4, alpha=0.55, zorder=2)
        diff = fp - pp
        mid = (pp + fp) / 2
        if abs(diff) >= 2.2:
            ax_db.text(mid, y + 0.24, f'{diff:+.1f}%', ha='center', va='bottom', fontsize=7.5, color=col, fontweight='bold')

    ax_db.scatter(p_pcts, y_pos, s=68, marker='D', color=C_BLUE, edgecolors='#ffffff', lw=0.8, zorder=4, label='游玩 (%)')
    ax_db.scatter(f_pcts, y_pos, s=74, marker='o', color=C_FOOD, edgecolors='#ffffff', lw=0.8, zorder=4, label='美食 (%)')

    ax_db.axhline(6.5, color=C_LINE, lw=1.0, ls='--')

    ax_db.set_yticks(y_pos)
    ax_db.set_yticklabels(ordered, fontsize=9)
    ax_db.set_xlim(0, 35)
    ax_db.set_xlabel('全市份额 (%)', fontsize=9)
    ax_db.grid(True, axis='x')
    ax_db.legend(loc='lower right', frameon=True, facecolor=C_PAPER, edgecolor=C_LINE, fontsize=8)
    panel_label(ax_db, 'a', '区县份额差异', x=-0.16, y=1.05)

    # --- Panel b: Four-Quadrant Balance Bubble Plot ---
    xs = np.array([by_d[d]['play'] for d in ordered])
    ys = np.array([by_d[d]['food'] for d in ordered])
    ms = np.array([by_d[d]['multi'] for d in ordered])
    cols = [C_RED if d in CORE_5 else C_JADE for d in ordered]

    # Balance reference line (citywide food/play ratio = 94/59 = 1.59)
    ratio_city = tot_f / tot_p
    lx = np.linspace(0, 14, 100)
    ax_qd.fill_between(lx, lx * ratio_city, 35, color=C_FOOD, alpha=0.045)
    ax_qd.fill_between(lx, 0, lx * ratio_city, color=C_JADE, alpha=0.05)
    ax_qd.plot(lx, lx * ratio_city, color=C_MUTED, lw=1.1, ls='--', label=f'全市均值线 ({ratio_city:.2f})')
    ax_qd.plot(lx, lx, color='#b8b2a2', lw=0.85, ls=':', label='1:1 景食等量线')

    ax_qd.scatter(xs, ys, s=90 + ms * 34, c=cols, alpha=0.86, edgecolors='#ffffff', lw=1.1, zorder=5)

    offsets = {
        '泉山区': (-1.4, -2.8), '云龙区': (-1.9, 1.9), '鼓楼区': (-2.2, 1.4),
        '铜山区': (1.4, 3.2), '贾汪区': (2.2, 2.2), '新沂市': (-1.6, 4.4),
        '邳州市': (1.9, -0.4), '丰县': (-2.2, 3.8), '沛县': (-2.1, 1.8), '睢宁县': (-1.9, -1.6)
    }
    for d, x0, y0 in zip(ordered, xs, ys):
        ox, oy = offsets.get(d, (0.4, 0.8))
        ax_qd.annotate(d, xy=(x0, y0), xytext=(x0 + ox, y0 + oy), fontsize=8.2, fontweight='bold',
                       color=C_RED if d in CORE_5 else C_JADE,
                       arrowprops=dict(arrowstyle='-', color='#9d9788', lw=0.65),
                       zorder=7)

    ax_qd.set_xlim(0.2, 13.8)
    ax_qd.set_ylim(-2.2, 34.5)
    ax_qd.set_xlabel('游玩点位数 (处)', fontsize=9)
    ax_qd.set_ylabel('美食门店数 (家)', fontsize=9)
    ax_qd.grid(True)
    h1 = plt.Line2D([], [], marker='o', color='w', markerfacecolor=C_RED, markersize=7, label='主城五区')
    h2 = plt.Line2D([], [], marker='o', color='w', markerfacecolor=C_JADE, markersize=7, label='外围五县市')
    h3 = plt.Line2D([], [], color=C_MUTED, lw=1.1, ls='--', label=f'均值线 {ratio_city:.2f}')
    ax_qd.legend(handles=[h1, h2, h3], loc='upper left', frameon=True, facecolor=C_PAPER, edgecolor=C_LINE, fontsize=7.8)
    panel_label(ax_qd, 'b', '区县游玩与美食规模', x=-0.16, y=1.05)

    # --- Panel c: Spatial Lorenz Curves & Gini Coefficients ---
    x_p, y_p, g_p = gini_and_lorenz([by_d[d]['play'] for d in DISTRICT_ORDER])
    x_f, y_f, g_f = gini_and_lorenz([by_d[d]['food'] for d in DISTRICT_ORDER])
    x_t, y_t, g_t = gini_and_lorenz([by_d[d]['play'] + by_d[d]['food'] for d in DISTRICT_ORDER])

    ax_lz.plot([0, 100], [0, 100], color='#b8b2a2', lw=1.1, ls='--', label='均衡线 (G = 0)')
    ax_lz.fill_between(x_f, y_f, y_p, color=C_FOOD, alpha=0.14)
    ax_lz.fill_between(x_p, y_p, x_p, color=C_BLUE, alpha=0.09)
    ax_lz.plot(x_p, y_p, color=C_BLUE, lw=2.2, marker='D', ms=4, label=f'游玩 (G = {g_p:.2f})')
    ax_lz.plot(x_t, y_t, color=C_AMBER, lw=1.8, ls='-.', label=f'合计 (G = {g_t:.2f})')
    ax_lz.plot(x_f, y_f, color=C_FOOD, lw=2.3, marker='o', ms=4.2, label=f'美食 (G = {g_f:.2f})')

    top3_f = 100 - y_f[7]
    top3_p = 100 - y_p[7]
    ax_lz.axvline(70, color=C_MUTED, lw=0.8, ls=':')
    ax_lz.annotate(f'前三区\n美食 {top3_f:.1f}%\n游玩 {top3_p:.1f}%',
                   xy=(70, y_f[7]), xytext=(26, 44), fontsize=8.1, fontweight='bold', color=C_INK,
                   arrowprops=dict(arrowstyle='->', color=C_RED, lw=1.0),
                   bbox=dict(boxstyle='round,pad=0.3', fc='#faf8f3f2', ec=C_LINE, lw=0.8))

    ax_lz.set_xlim(0, 100)
    ax_lz.set_ylim(0, 100)
    ax_lz.set_xlabel('区县累积比例 (%)', fontsize=9)
    ax_lz.set_ylabel('资源累积份额 (%)', fontsize=9)
    ax_lz.grid(True)
    ax_lz.legend(loc='upper left', frameon=True, facecolor=C_PAPER, edgecolor=C_LINE, fontsize=7.8)
    panel_label(ax_lz, 'c', '区域空间集中度', x=-0.16, y=1.05)

    save_fig(fig, 'fig5_7_district_asymmetry_structure')


# ==============================================================================
# FIGURE 5.8: Multi-Radius Accessibility + Nature Raincloud + Coupling Joint KDE
# ==============================================================================
def make_fig5_8(places):
    play = [p for p in places if p['resourceType'] == 'play']
    food = [p for p in places if p['resourceType'] == 'food']

    # Precompute nearest food distance & 1km/500m counts for every play spot
    for p in play:
        dists = sorted(dist_km(p, f) for f in food)
        p['nn_food'] = max(0.035, dists[0])
        p['food_1km'] = sum(1 for d in dists if d <= 1.0)
        p['play_1km'] = sum(1 for o in play if o['id'] != p['id'] and dist_km(p, o) <= 1.0)

    play_cats = ['历史文化', '博物馆与展览', '商业与娱乐', '公园与休闲', '自然景观']
    cat_cols = {
        '历史文化': C_RED, '博物馆与展览': C_BLUE, '商业与娱乐': C_AMBER,
        '公园与休闲': '#5c9484', '自然景观': C_JADE
    }

    fig = plt.figure(figsize=(15.4, 5.6), facecolor=C_PAPER)
    ax_cdf  = fig.add_axes([0.055, 0.14, 0.255, 0.76])
    ax_rc   = fig.add_axes([0.405, 0.14, 0.245, 0.76])
    ax_jt   = fig.add_axes([0.725, 0.14, 0.215, 0.63])
    ax_jtop = fig.add_axes([0.725, 0.785, 0.215, 0.115], sharex=ax_jt)
    ax_jrt  = fig.add_axes([0.946, 0.14, 0.036, 0.63], sharey=ax_jt)

    # --- Panel a: Multi-Radius Accessibility CDF ---
    r_grid = np.linspace(0.05, 5.0, 200)
    ax_cdf.axvspan(0, 0.5, color=C_RED, alpha=0.055)
    ax_cdf.axvspan(0.5, 1.0, color=C_AMBER, alpha=0.05)
    ax_cdf.axvline(0.5, color=C_RED, lw=0.9, ls=':')
    ax_cdf.axvline(1.0, color=C_AMBER, lw=1.0, ls='--')
    ax_cdf.text(0.46, 98, '0.5 km', fontsize=7.6, color=C_RED, va='top', ha='right')
    ax_cdf.text(1.07, 98, '1 km', fontsize=7.6, color=C_AMBER, va='top', ha='left')

    for cat in play_cats:
        sub = [p['nn_food'] for p in play if p['standardCategory'] == cat]
        y = np.array([(np.array(sub) <= r).mean() * 100 for r in r_grid])
        ax_cdf.plot(r_grid, y, color=cat_cols[cat], lw=2.2, label=f'{cat} (n={len(sub)})')

    ax_cdf.set_xlim(0, 5.0)
    ax_cdf.set_ylim(0, 106)
    ax_cdf.set_xlabel('搜索半径 r (km)', fontsize=9)
    ax_cdf.set_ylabel('可达 ≥1 家美食占比 (%)', fontsize=9)
    ax_cdf.grid(True, axis='y')
    ax_cdf.legend(loc='lower right', frameon=True, facecolor=C_PAPER, edgecolor=C_LINE, fontsize=7.8)
    panel_label(ax_cdf, 'a', '多半径美食可达性', x=-0.14, y=1.04)

    # --- Panel b: Nature-Style Raincloud Plot (Half-Violin + Box + Jittered Strip) ---
    rng = np.random.default_rng(42)
    y_positions = np.arange(len(play_cats))[::-1]
    ax_rc.axvline(0.5, color=C_RED, lw=0.85, ls=':', alpha=0.75)
    ax_rc.axvline(1.0, color=C_AMBER, lw=0.95, ls='--', alpha=0.8)

    for idx, (cat, yp) in enumerate(zip(play_cats, y_positions)):
        vals = np.array([p['nn_food'] for p in play if p['standardCategory'] == cat])
        log_v = np.log10(vals)
        col = cat_cols[cat]

        # Half-violin above yp
        if len(vals) >= 3 and np.std(log_v) > 1e-4:
            kde = gaussian_kde(log_v, bw_method=0.45)
            lx = np.linspace(log_v.min() - 0.35, log_v.max() + 0.35, 160)
            dens = kde(lx)
            dens = dens / dens.max() * 0.38
            ax_rc.fill_between(10 ** lx, yp + 0.06, yp + 0.06 + dens, color=col, alpha=0.28, edgecolor='none', zorder=2)
            ax_rc.plot(10 ** lx, yp + 0.06 + dens, color=col, lw=1.2, alpha=0.88, zorder=3)

        # Mini horizontal boxplot centered at yp - 0.04
        q25, q50, q75 = np.percentile(vals, [25, 50, 75])
        ax_rc.plot([q25, q75], [yp - 0.05, yp - 0.05], color=col, lw=3.8, solid_capstyle='round', zorder=4)
        ax_rc.scatter([q50], [yp - 0.05], s=32, color='#ffffff', edgecolors=col, lw=1.5, zorder=5)
        ax_rc.text(q50, yp + 0.45, f'{q50:.2f} km', ha='center', va='bottom', fontsize=7.6, color=col, fontweight='bold')

        # Jittered raw strip below yp
        jy = yp - 0.20 + rng.uniform(-0.08, 0.08, size=len(vals))
        ax_rc.scatter(vals, jy, s=22, color=col, alpha=0.72, edgecolors='#ffffff', lw=0.4, zorder=4)

    ax_rc.set_xscale('log')
    ax_rc.set_xlim(0.03, 35)
    ax_rc.set_xticks([0.05, 0.1, 0.5, 1, 5, 20])
    ax_rc.set_xticklabels(['50m', '100m', '500m', '1km', '5km', '20km'], fontsize=8.2)
    ax_rc.set_yticks(y_positions)
    ax_rc.set_yticklabels(play_cats, fontsize=8.8)
    ax_rc.set_ylim(-0.55, len(play_cats) - 0.15)
    ax_rc.set_xlabel('距最近美食距离 (km)', fontsize=9)
    ax_rc.grid(True, axis='x')
    panel_label(ax_rc, 'b', '最近美食距离', x=-0.18, y=1.04)

    # --- Panel c: Joint Coupling ---
    fx = np.array([p['food_1km'] for p in play])
    py = np.array([p['play_1km'] for p in play])
    cols_j = [cat_cols[p['standardCategory']] for p in play]
    sizes_j = [48 + (p.get('amapScore', 4.5) - 4.2) * 85 for p in play]

    ax_jt.axvspan(10, 32, ymin=0.25, ymax=1.0, color=C_RED, alpha=0.055, zorder=0)
    ax_jt.scatter(fx, py, s=sizes_j, c=cols_j, alpha=0.84, edgecolors='#ffffff', lw=0.7, zorder=4)

    callouts = [
        ('huilong', '回龙窝', (-3.2, 2.1)),
        ('kuaizaiting', '快哉亭', (-4.2, 1.8)),
        ('hubu', '户部山', (-7.4, -1.6)),
        ('pengcheng', '彭城广场', (-2.4, -1.9)),
        ('museum', '徐州博物馆', (-5.8, 2.1)),
        ('huanglou', '黄楼公园', (-3.2, 1.7)),
    ]
    pmap = {p['id']: p for p in play}
    for pid, lbl, (ox, oy) in callouts:
        if pid not in pmap: continue
        pt = pmap[pid]
        ax_jt.annotate(lbl, xy=(pt['food_1km'], pt['play_1km']), xytext=(pt['food_1km'] + ox, pt['play_1km'] + oy),
                       fontsize=7.8, color=C_INK, fontweight='bold',
                       arrowprops=dict(arrowstyle='-', color=C_MUTED, lw=0.65),
                       bbox=dict(boxstyle='round,pad=0.14', fc='#ffffffdf', ec='none'), zorder=6)

    ax_jt.set_xlim(-1.2, 31.5)
    ax_jt.set_ylim(-0.6, 11.4)
    ax_jt.set_xlabel('1 km 内美食数 (家)', fontsize=9)
    ax_jt.set_ylabel('1 km 内景点集聚数 (处)', fontsize=9)
    ax_jt.grid(True)

    ax_jtop.hist(fx, bins=np.arange(0, 32, 2), color=C_FOOD, alpha=0.65, edgecolor='#ffffff', lw=0.6)
    ax_jtop.axis('off')
    ax_jtop.text(-0.18, 1.18, 'c', transform=ax_jtop.transAxes, fontsize=14, fontweight='bold', color=C_INK)
    ax_jtop.text(-0.04, 1.19, '1 km 景食耦合', transform=ax_jtop.transAxes, fontsize=10.5, fontweight='bold', color=C_INK)

    # Right marginal histogram
    ax_jrt.hist(py, bins=np.arange(0, 12, 1), orientation='horizontal', color=C_BLUE, alpha=0.65, edgecolor='#ffffff', lw=0.6)
    ax_jrt.axis('off')

    save_fig(fig, 'fig5_8_play_food_coupling_accessibility')


# ==============================================================================
# FIGURE 5.9: 9-Source Circular Chord + Score Ridgeline KDE + Multi-Source Lift
# ==============================================================================
def make_fig5_9(places):
    fig = plt.figure(figsize=(15.6, 5.6), facecolor=C_PAPER)
    ax_ch = fig.add_axes([0.015, 0.08, 0.34, 0.82])
    ax_rg = fig.add_axes([0.465, 0.14, 0.215, 0.75])
    ax_ms = fig.add_axes([0.775, 0.14, 0.205, 0.75])

    # --- Panel a: 9-Source Circular Chord Co-occurrence Diagram ---
    src_meta = [
        ('高德扫街榜', '高德扫街榜', C_AMBER),
        ('A级旅游景区', 'A级景区', C_JADE),
        ('文博与重点文保', '文博国保', C_BLUE),
        ('文旅部国家级旅游休闲街区', '国家级街区', C_RED),
        ('夜间文旅消费集聚区', '夜间集聚区', '#8f3926'),
        ('大众点评必吃榜', '必吃榜', C_FOOD),
        ('非遗传统饮食', '非遗饮食', '#d5753d'),
        ('商务部中华老字号', '中华老字号', '#a6422c'),
        ('地方老字号', '地方老字号', '#b07b4f'),
    ]
    src_keys = [s[0] for s in src_meta]
    src_short = {s[0]: s[1] for s in src_meta}
    src_col = {s[0]: s[2] for s in src_meta}

    # Count individual & pairwise co-occurrences
    src_counts = collections.Counter(s for p in places for s in p.get('dataSources', []))
    pair_counts = collections.Counter()
    for p in places:
        ss = [s for s in p.get('dataSources', []) if s in src_short]
        for i in range(len(ss)):
            for j in range(i + 1, len(ss)):
                a, b = sorted([ss[i], ss[j]])
                pair_counts[(a, b)] += 1

    # Lay out 9 proportional arcs around a circle (minimum arc width so small sources read crisply)
    weights = [max(src_counts[k], 6) for k in src_keys]
    gap_rad = 0.075
    avail_rad = 2 * np.pi - gap_rad * len(src_keys)
    arc_spans = {}
    theta = np.pi * 0.5
    for k, w in zip(src_keys, weights):
        span = w / sum(weights) * avail_rad
        arc_spans[k] = (theta, theta - span)
        theta -= (span + gap_rad)

    R_in, R_out = 0.90, 1.00
    for k in src_keys:
        t0, t1 = arc_spans[k]
        ts = np.linspace(t0, t1, 36)
        verts = np.concatenate([
            np.column_stack([R_out * np.cos(ts), R_out * np.sin(ts)]),
            np.column_stack([R_in * np.cos(ts[::-1]), R_in * np.sin(ts[::-1])])
        ])
        ax_ch.add_patch(Polygon(verts, closed=True, facecolor=src_col[k], edgecolor='#ffffff', lw=0.8, zorder=4))
        tm = (t0 + t1) * 0.5
        r_lbl = 1.18 if k == '地方老字号' else 1.11
        lx, ly = r_lbl * np.cos(tm), r_lbl * np.sin(tm)
        if k == '商务部中华老字号':
            lx -= 0.08; ly += 0.03
        ha = 'left' if np.cos(tm) >= 0 else 'right'
        ax_ch.text(lx, ly, f'{src_short[k]}\n({src_counts[k]})', ha=ha, va='center',
                   fontsize=7.9, fontweight='bold', color=C_INK)

    # Track angular sub-slots along each source's inner arc for clean chord ribbons
    deg_sum = {k: sum(v for (a, b), v in pair_counts.items() if a == k or b == k) for k in src_keys}
    cursor = {k: arc_spans[k][0] for k in src_keys}

    for (a, b), cnt in sorted(pair_counts.items(), key=lambda x: -x[1]):
        sa0, sa1 = arc_spans[a]
        sb0, sb1 = arc_spans[b]
        wa = (sa0 - sa1) * (cnt / max(1, deg_sum[a])) * 0.88
        wb = (sb0 - sb1) * (cnt / max(1, deg_sum[b])) * 0.88
        a_hi, a_lo = cursor[a], cursor[a] - wa
        b_hi, b_lo = cursor[b], cursor[b] - wb
        cursor[a] -= wa
        cursor[b] -= wb

        # Draw quadratic Bezier chord through center (0, 0)
        p_a0 = (R_in * math.cos(a_hi), R_in * math.sin(a_hi))
        p_a1 = (R_in * math.cos(a_lo), R_in * math.sin(a_lo))
        p_b0 = (R_in * math.cos(b_hi), R_in * math.sin(b_hi))
        p_b1 = (R_in * math.cos(b_lo), R_in * math.sin(b_lo))

        # Arc segments along inner circle + cubic curves via origin
        ta = np.linspace(a_hi, a_lo, 10)
        tb = np.linspace(b_hi, b_lo, 10)
        verts = [(R_in * math.cos(ta[0]), R_in * math.sin(ta[0]))]
        codes = [MplPath.MOVETO]
        for t in ta[1:]:
            verts.append((R_in * math.cos(t), R_in * math.sin(t))); codes.append(MplPath.LINETO)
        verts.extend([(0.0, 0.0), (0.0, 0.0), p_b0])
        codes.extend([MplPath.CURVE4, MplPath.CURVE4, MplPath.CURVE4])
        for t in tb[1:]:
            verts.append((R_in * math.cos(t), R_in * math.sin(t))); codes.append(MplPath.LINETO)
        verts.extend([(0.0, 0.0), (0.0, 0.0), p_a0])
        codes.extend([MplPath.CURVE4, MplPath.CURVE4, MplPath.CURVE4])

        alpha_c = min(0.65, 0.24 + cnt * 0.032)
        ax_ch.add_patch(PathPatch(MplPath(verts, codes), facecolor=src_col[a], edgecolor='none', alpha=alpha_c, zorder=2))

    ax_ch.set_xlim(-1.62, 1.62)
    ax_ch.set_ylim(-1.38, 1.38)
    ax_ch.set_aspect('equal')
    ax_ch.axis('off')
    panel_label(ax_ch, 'a', '九大数据源共现', x=0.04, y=1.01)

    # --- Panel b: Ridgeline KDE Plot of AMap Scores across Categories ---
    score_groups = [
        ('博物馆与展览', lambda p: p['standardCategory'] == '博物馆与展览', C_BLUE),
        ('历史文化',     lambda p: p['standardCategory'] == '历史文化', C_RED),
        ('自然景观',     lambda p: p['standardCategory'] == '自然景观', C_JADE),
        ('公园与商业',   lambda p: p['standardCategory'] in ('公园与休闲', '商业与娱乐'), C_AMBER),
        ('正餐门店',     lambda p: p['standardCategory'] == '正餐门店', C_FOOD),
        ('小吃与甜品',   lambda p: p['standardCategory'] in ('小吃门店', '饮品甜品门店'), '#d5753d'),
    ]
    sx = np.linspace(4.15, 5.02, 220)
    step = 1.05
    rng = np.random.default_rng(7)

    for idx, (lbl, pred, col) in enumerate(score_groups[::-1]):
        vals = np.array([p['amapScore'] for p in places if p.get('amapScore') and pred(p)])
        y0 = idx * step
        if len(vals) >= 2 and np.std(vals) > 1e-4:
            kde = gaussian_kde(vals, bw_method=0.45)
            d = kde(sx)
            d = d / d.max() * 0.85
            ax_rg.fill_between(sx, y0, y0 + d, color=col, alpha=0.35, zorder=idx * 2 + 1)
            ax_rg.plot(sx, y0 + d, color=col, lw=1.6, zorder=idx * 2 + 2)
        ax_rg.axhline(y0, color=C_LINE, lw=0.75, zorder=idx * 2)
        med = float(np.median(vals))
        ax_rg.scatter(vals, np.full_like(vals, y0 + 0.06) + rng.uniform(-0.04, 0.04, len(vals)),
                      s=14, color=col, alpha=0.65, edgecolors='none', zorder=idx * 2 + 3)
        ax_rg.plot([med, med], [y0, y0 + 0.42], color=C_INK, lw=1.4, zorder=idx * 2 + 4)
        ax_rg.text(4.13, y0 + 0.16, f'{lbl} (n={len(vals)})', ha='right', va='center', fontsize=8.3, color=C_INK, fontweight='bold')
        ax_rg.text(5.01, y0 + 0.16, f'{med:.2f}', ha='left', va='center', fontsize=8.0, color=col, fontweight='bold')

    ax_rg.set_xlim(4.14, 5.02)
    ax_rg.set_ylim(-0.25, len(score_groups) * step + 0.15)
    ax_rg.set_yticks([])
    ax_rg.spines['left'].set_visible(False)
    ax_rg.set_xlabel('高德评分', fontsize=9)
    ax_rg.text(5.01, len(score_groups) * step + 0.02, '中位数', ha='left', va='bottom', fontsize=7.6, color=C_MUTED)
    ax_rg.grid(True, axis='x')
    panel_label(ax_rg, 'b', '各业态评分分布 (n=86)', x=-0.38, y=1.04)

    # --- Panel c: Multi-Source Certification Score Comparison ---
    tiers = [
        ('单源',  lambda p: len(p.get('dataSources', [])) == 1, C_MUTED),
        ('双源',  lambda p: len(p.get('dataSources', [])) == 2, C_AMBER),
        ('≥3源', lambda p: len(p.get('dataSources', [])) >= 3, C_RED),
    ]
    xs_m = np.arange(len(tiers))
    means = []
    for i, (lbl, pred, col) in enumerate(tiers):
        sub = [p for p in places if p.get('amapScore') and pred(p)]
        vals = np.array([p['amapScore'] for p in sub])
        m, sd = float(vals.mean()), float(vals.std())
        means.append(m)
        jx = i + rng.uniform(-0.14, 0.14, size=len(vals))
        ax_ms.scatter(jx, vals, s=26, color=col, alpha=0.58, edgecolors='#ffffff', lw=0.5, zorder=3)
        ax_ms.errorbar([i], [m], yerr=[sd], fmt='o', color=col, ecolor=col, elinewidth=2.0,
                       capsize=5, markersize=8.5, markeredgecolor='#ffffff', markeredgewidth=1.0, zorder=5)
        ax_ms.text(i + 0.14, m, f'{m:.2f}\n(n={len(vals)})', ha='left', va='center', fontsize=8.0, fontweight='bold', color=col)

    ax_ms.plot(xs_m, means, color=C_INK, lw=1.3, ls='--', alpha=0.65, zorder=4)

    ax_ms.annotate('徐州博物馆 / 云龙湖 4.90', xy=(2.0, 4.90), xytext=(0.35, 4.96),
                   fontsize=7.6, color=C_RED, fontweight='bold',
                   arrowprops=dict(arrowstyle='->', color=C_RED, lw=0.8),
                   bbox=dict(boxstyle='round,pad=0.2', fc='#faf8f3ee', ec=C_LINE, lw=0.7))

    ax_ms.set_xticks(xs_m)
    ax_ms.set_xticklabels([t[0] for t in tiers], fontsize=8.8)
    ax_ms.set_xlim(-0.45, 2.65)
    ax_ms.set_ylim(4.16, 5.02)
    ax_ms.set_ylabel('高德评分（均值 ± 标准差）', fontsize=9)
    ax_ms.grid(True, axis='y')
    panel_label(ax_ms, 'c', '多源认证与评分', x=-0.16, y=1.04)

    save_fig(fig, 'fig5_9_multisource_reputation_matrix')


# ==============================================================================
# FIGURE 5.10: Proportional Dual-Theme Bubble Matrix + 5-Era Spatio-Temporal Swimlane
# ==============================================================================
def make_fig5_10(places):
    fig = plt.figure(figsize=(15.6, 6.4), facecolor=C_PAPER)
    ax_bm = fig.add_axes([0.085, 0.11, 0.42, 0.78])
    ax_rb = fig.add_axes([0.525, 0.11, 0.095, 0.78], sharey=ax_bm)
    ax_tl = fig.add_axes([0.705, 0.11, 0.275, 0.78])

    # --- Panel a: Proportional Dual-Theme Bubble Matrix (10 Districts x 8 Standard Categories) ---
    cats8 = ['历史文化', '自然景观', '博物馆与展览', '公园与休闲', '商业与娱乐', '正餐门店', '小吃门店', '饮品甜品门店']
    cats8_short = ['历史\n文化', '自然\n景观', '博物馆\n展览', '公园\n休闲', '商业\n娱乐', '正餐\n门店', '小吃\n门店', '饮品\n甜品']
    cat8_cols = [C_RED, C_JADE, C_BLUE, '#5c9484', C_AMBER, C_FOOD, '#d88246', C_SAND]

    by_d_tot = collections.Counter(p['area'] for p in places)
    d_order = sorted(DISTRICT_ORDER, key=lambda d: -by_d_tot[d])
    mat = np.zeros((len(d_order), len(cats8)), dtype=int)
    for p in places:
        if p['area'] in d_order and p['standardCategory'] in cats8:
            mat[d_order.index(p['area']), cats8.index(p['standardCategory'])] += 1

    # Subtle alternating row strips + play/food column divider
    for r in range(len(d_order)):
        if r % 2 == 0:
            ax_bm.axhspan(r - 0.5, r + 0.5, color='#f7f4ec', zorder=0)
    ax_bm.axvline(4.5, color=C_INK, lw=1.0, ls='--', alpha=0.55, zorder=2)
    ax_bm.text(2.0, -0.92, '游玩', ha='center', va='bottom', fontsize=8.6, fontweight='bold', color=C_BLUE)
    ax_bm.text(6.0, -0.92, '美食', ha='center', va='bottom', fontsize=8.6, fontweight='bold', color=C_FOOD)

    max_v = mat.max()
    for r in range(len(d_order)):
        for c in range(len(cats8)):
            v = mat[r, c]
            if v == 0:
                ax_bm.scatter([c], [r], s=14, color='#dbd6c9', zorder=2)
            else:
                sz = 75 + (v / max_v) * 680
                ax_bm.scatter([c], [r], s=sz, color=cat8_cols[c], alpha=0.88, edgecolors='#ffffff', lw=0.9, zorder=4)
                ax_bm.text(c, r, str(v), ha='center', va='center',
                           fontsize=8.2 if v >= 4 else 7.4, fontweight='bold',
                           color='#ffffff' if v >= 2 else C_INK, zorder=5)

    ax_bm.set_xticks(range(len(cats8)))
    ax_bm.set_xticklabels(cats8_short, fontsize=8.2)
    ax_bm.set_yticks(range(len(d_order)))
    ax_bm.set_yticklabels([f'{d} ({by_d_tot[d]})' for d in d_order], fontsize=8.8)
    ax_bm.set_xlim(-0.6, len(cats8) - 0.4)
    ax_bm.set_ylim(len(d_order) - 0.45, -0.65)
    ax_bm.spines['left'].set_visible(False)
    ax_bm.spines['bottom'].set_visible(False)
    ax_bm.tick_params(length=0)
    panel_label(ax_bm, 'a', '区县业态分布', x=-0.16, y=1.06)

    # --- Companion Spark-Bar: Play vs Food 100% Structure Strip ---
    play_ratios = []
    for r, d in enumerate(d_order):
        pc = mat[r, :5].sum()
        fc = mat[r, 5:].sum()
        tot = max(1, pc + fc)
        pr = pc / tot * 100
        fr = fc / tot * 100
        play_ratios.append(pr)
        ax_rb.barh(r, pr, height=0.52, color=C_BLUE, alpha=0.84, edgecolor='#ffffff', lw=0.5)
        ax_rb.barh(r, fr, left=pr, height=0.52, color=C_FOOD, alpha=0.84, edgecolor='#ffffff', lw=0.5)
        if pr >= 22:
            ax_rb.text(pr / 2, r, f'{pr:.0f}%', ha='center', va='center', fontsize=7.2, color='#ffffff', fontweight='bold')
        if fr >= 22:
            ax_rb.text(pr + fr / 2, r, f'{fr:.0f}%', ha='center', va='center', fontsize=7.2, color='#ffffff', fontweight='bold')

    ax_rb.set_xlim(0, 100)
    ax_rb.set_xticks([0, 50, 100])
    ax_rb.set_xticklabels(['0', '50', '100%'], fontsize=7.8)
    ax_rb.tick_params(axis='y', left=False, labelleft=False)
    ax_rb.spines['left'].set_visible(False)
    ax_rb.set_title('景 : 食占比', fontsize=8.5, fontweight='bold', color=C_INK, pad=6)

    # --- Panel b: Pengcheng 5-Era Spatio-Temporal Swimlane ---
    eras = [
        ('01 西楚雄风\n秦末汉初', C_RED,   ['xima', 'hubu', 'bajianquan']),
        ('02 大汉气象\n两汉三绝', '#8f3926', ['museum', 'han', 'han_stone', 'guishan', 'beidongshan', 'peixian_hancheng', 'liubang_hometown']),
        ('03 苏轼彭城\n北宋风雅', C_JADE,  ['huanglou', 'kuaizaiting', 'mountain']),
        ('04 明清烟火\n运河古巷', C_AMBER, ['huilong', 'folklore_museum', 'yaowan']),
        ('05 现代湖山\n生态蝶变', C_BLUE,  ['pengcheng', 'lake', 'dalonghu', 'pananhu', 'lvliangshan']),
    ]
    pmap = {p['id']: p for p in places}

    # Spatial concentric belt shading along symlog X-axis (distance from Pengcheng core)
    belts = [
        (0, 2.0, '#f5ebe4', '<2 km'),
        (2.0, 10.0, '#eef4f1', '2–10 km'),
        (10.0, 35.0, '#f4f0e4', '10–35 km'),
        (35.0, 115.0, '#f8f6f0', '>35 km'),
    ]
    for x0, x1, fc, lbl in belts:
        ax_tl.axvspan(x0, x1, color=fc, alpha=0.85, zorder=0)
        xm = (x0 + x1) * 0.5 if x0 == 0 else math.sqrt(x0 * x1)
        ax_tl.text(xm, -0.58, lbl, ha='center', va='bottom', fontsize=7.4, color=C_MUTED, fontweight='bold')

    short_nm = {
        'xima': '戏马台', 'hubu': '户部山', 'bajianquan': '拔剑泉',
        'museum': '徐州博物馆', 'han': '狮子山兵马俑', 'han_stone': '汉画像石馆',
        'guishan': '龟山汉墓', 'beidongshan': '北洞山汉墓', 'peixian_hancheng': '沛县汉城', 'liubang_hometown': '汉皇祖陵',
        'huanglou': '黄楼', 'kuaizaiting': '快哉亭', 'mountain': '云龙山',
        'huilong': '回龙窝', 'folklore_museum': '民俗馆', 'yaowan': '窑湾古镇',
        'pengcheng': '彭城广场', 'lake': '云龙湖', 'dalonghu': '大龙湖', 'pananhu': '潘安湖', 'lvliangshan': '悬水湖'
    }

    for row, (ename, ecol, pids) in enumerate(eras):
        pts = sorted([pmap[i] for i in pids if i in pmap], key=lambda p: p['r_core'])
        rs = [max(0.12, p['r_core']) for p in pts]
        if len(rs) >= 2:
            ax_tl.plot([min(rs), max(rs)], [row, row], color=ecol, lw=2.4, alpha=0.45, zorder=2)
        ax_tl.scatter(rs, [row] * len(rs), s=56, color=ecol, edgecolors='#ffffff', lw=0.9, zorder=4)

        # Stagger labels cleanly above & below each era ribbon with exact anti-overlap offsets
        custom_tl = {
            'hubu': (-0.23, 'bottom', -0.20),
            'xima': (0.26, 'top', 0.22),
            'bajianquan': (-0.23, 'bottom', 0.0),
            'museum': (-0.25, 'bottom', -0.25),
            'han_stone': (0.28, 'top', -0.15),
            'han': (-0.25, 'bottom', 0.20),
            'guishan': (0.28, 'top', 0.20),
            'beidongshan': (-0.25, 'bottom', 0.45),
            'peixian_hancheng': (0.28, 'top', -4.0),
            'liubang_hometown': (-0.25, 'bottom', -2.0),
            'huanglou': (-0.24, 'bottom', -0.15),
            'kuaizaiting': (0.26, 'top', 0.20),
            'mountain': (-0.24, 'bottom', 0.0),
            'huilong': (-0.24, 'bottom', -0.18),
            'folklore_museum': (0.26, 'top', 0.22),
            'yaowan': (-0.24, 'bottom', -4.0),
            'pengcheng': (-0.24, 'bottom', 0.15),
            'lake': (0.26, 'top', 0.0),
            'dalonghu': (-0.24, 'bottom', -0.5),
            'pananhu': (0.26, 'top', 0.0),
            'lvliangshan': (-0.24, 'bottom', 2.5),
        }
        for k, (p, rv) in enumerate(zip(pts, rs)):
            dy, va, dx = custom_tl.get(p['id'], (-0.24 if k % 2 == 0 else 0.26, 'bottom' if k % 2 == 0 else 'top', 0.0))
            ax_tl.text(max(0.05, rv + dx), row + dy, short_nm.get(p['id'], p['name']), ha='center', va=va,
                       fontsize=7.2, color=C_INK, fontweight='bold',
                       bbox=dict(boxstyle='round,pad=0.10', fc='#ffffffd8', ec='none'), zorder=5)

    ax_tl.set_xscale('symlog', linthresh=1.5)
    ax_tl.set_xlim(-0.05, 115)
    ax_tl.set_xticks([0, 1, 2, 5, 10, 30, 80])
    ax_tl.set_xticklabels(['0', '1', '2', '5', '10', '30', '80km'], fontsize=8.0)
    ax_tl.set_yticks(range(len(eras)))
    ax_tl.set_yticklabels([e[0] for e in eras], fontsize=8.3, fontweight='bold')
    ax_tl.set_ylim(len(eras) - 0.35, -0.75)
    ax_tl.set_xlabel('距彭城广场距离 (km)', fontsize=9)
    ax_tl.spines['left'].set_visible(False)
    ax_tl.tick_params(axis='y', length=0)
    panel_label(ax_tl, 'b', '五幕文脉空间跨度', x=-0.22, y=1.06)

    save_fig(fig, 'fig5_10_district_flavor_timeline')


if __name__ == '__main__':
    places, bound, geo3d = load_data()
    make_fig5_5(places, bound, geo3d)
    make_fig5_6(places)
    make_fig5_7(places)
    make_fig5_8(places)
    make_fig5_9(places)
    make_fig5_10(places)

