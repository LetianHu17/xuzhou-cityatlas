# 走遍五洲，难忘徐州（Xuzhou City Atlas）

徐州城市旅游地图与课程文旅可视化数据仓库。支持 **高德地图 JS API 2.0** 底图（无 Key 时自动降级为 OpenStreetMap / Leaflet），提供游玩/美食双视图切换、区县筛选、统一大类筛选、周边 1 km 联动探索、精选路线与本地行程规划。

## 功能与课程交付内容

- **互动城市地图（154 处前端点位）**：
  - 完整覆盖徐州市 **全部 10 个县级行政区划**（五区、三县、两市），保留前期全部初始数据并整合 **高德扫街榜、国家 A 级旅游景区（4A/5A）、国家文物局备案博物馆与国保单位、文旅部国家级旅游休闲街区、国家级/省级夜间文旅消费集聚区、大众点评必吃榜、商务部中华老字号、江苏/徐州地方老字号、徐州非遗传统饮食** 九大权威数据源，地理底库保持高德 `GCJ-02`。
  - 支持 **全部 / 游玩 / 美食** 视图切换、**九大数据源筛选**与十区县市筛选；点击地图右侧 **`3D`** 按钮可在当前画面原地切换为与主图配色统一的 **「宣纸青绿 · 汉印朱砂」三维立体舆图**（含戏马台、黄楼、淮海战役烈士纪念塔等徐州微缩地标、山水舆图、烟火热力蜂窝柱、1 km / 500 m 景食三维光弧与两汉文脉漫游），并支持 **白昼画卷 / 墨黛夜游** 一键切换。
  - 新增 **「彭城文脉时间轴」故事漫游**（西楚雄风 → 大汉气象 → 苏轼彭城 → 明清烟火 → 现代湖山）与 4 条编辑推荐路线 + “帮我规划”本地行程搜索。
- **独立全屏三维沙盘（`sandtable.html`）**：
  - 同源「宣纸青绿 · 汉印朱砂」视觉体系，基于官方十区县边界与 `GCJ-02` 三维底库（山体等高线、湖泊河网、干道与 3,763 栋三维建筑体块），离线及线上均可独立打开。
- **高德地图 JS API 2.0 接入模板**：
  - `runtime-config.js` 运行时配置、`worker/` Cloudflare Worker 安全密钥代理、`.github/workflows/pages.yml` 与 `tools/build.mjs` 自动注入部署。
  - 详细配置步骤见 [docs/AMAP-DEPLOY.md](docs/AMAP-DEPLOY.md)。
- **课程数据交接与可视化（按三城统一规范）**：
  - `data/xuzhou_poi.json`：完整主表 **153 条**（游玩 59 + 美食 94，覆盖全部 10 个区县市与九大数据源，统一 `GCJ-02`，附 `data_sources` 字段，已排除美食街代表点 `fuguo`）。
  - `xuzhou_figures/`：4 张统一图册风格报告图（SVG + 300 dpi PNG）及统计表；`docs/chapter5_xuzhou.md`：第 5 章专题初稿。
  - `data/xuzhou_poi_sample.json`：联调样例 **8 条**（云龙区、泉山区各 2 游玩 + 2 美食，`is_sample: true`）。
  - `docs/xuzhou_metadata.md`：来源与选点规则、坐标系转换记录、区县数量对账、分类映射表及 1 km 统计预览。
  - `tools/export_course_data.py`：由 `data.js` 自动导出并校验上述 JSON 的脚本。

## 本地运行与测试

```powershell
# 启动本地静态预览
python -m http.server 8765
# 打开 http://localhost:8765/

# 重新导出并校验课程交接 JSON
python tools/export_course_data.py

# 若已安装 Node.js，可运行行程规划单元测试
node planner.test.cjs
```

## GitHub Pages 部署

- **直接部署（无需高德 Key，自动使用 OSM 备用底图）**：Settings → Pages 选择 `Deploy from a branch`（`main` / `/(root)`）。
- **接入高德 JS API 2.0**：按 [docs/AMAP-DEPLOY.md](docs/AMAP-DEPLOY.md) 部署 `worker/` 并在仓库 Variables 配置 `AMAP_JS_KEY` 和 `AMAP_PROXY_URL`，Pages Source 切换为 **GitHub Actions**。

## 数据与署名

- 地点资料与高德榜单核验日期：2026-10-04 / 2026-11-29。
- 云龙湖照片：祝鱼贵 / Wikimedia Commons，CC BY-SA 4.0。
- 底图支持：高德地图 JS API 2.0 / © OpenStreetMap contributors（Leaflet 1.9.4，BSD-2-Clause）。
