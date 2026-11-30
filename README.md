# 走遍五洲，难忘徐州（Xuzhou City Atlas）

徐州城市旅游地图与课程文旅可视化数据仓库。支持 **高德地图 JS API 2.0** 底图（无 Key 时自动降级为 OpenStreetMap / Leaflet），提供游玩/美食双视图切换、区县筛选、统一大类筛选、周边 1 km 联动探索、精选路线与本地行程规划。

## 功能与课程交付内容

- **互动城市地图（91 处前端点位）**：
  - 聚焦徐州 **5 个市辖区**（泉山区、云龙区、鼓楼区、铜山区、贾汪区），支持 **全部 / 游玩 / 美食** 视图切换与区县筛选。
  - 详情页展示统一大类、高德综合分、资料来源，并自动计算 **周边 1 km 美食门店 / 文旅点位**。
  - 4 条编辑推荐路线 + “帮我规划”本地时间约束行程搜索。
- **高德地图 JS API 2.0 接入模板**：
  - `runtime-config.js` 运行时配置、`worker/` Cloudflare Worker 安全密钥代理、`.github/workflows/pages.yml` 与 `tools/build.mjs` 自动注入部署。
  - 详细配置步骤见 [docs/AMAP-DEPLOY.md](docs/AMAP-DEPLOY.md)。
- **课程数据交接（按《杭州、南京、徐州文旅资源可视化》规范）**：
  - `data/xuzhou_poi.json`：完整主表 **90 条**（游玩 30 + 美食 60，统一 `GCJ-02` 坐标系，覆盖 5 个市辖区，已排除美食街代表点 `fuguo`）。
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
