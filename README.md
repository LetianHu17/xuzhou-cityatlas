# 走遍五洲，难忘徐州

徐州城市旅游地图，纯静态 HTML / CSS / JavaScript，无需安装依赖或配置 API Key。

## 功能

- 18 个地点：历史人文、湖山风景、街巷漫游与徐州味道。
- 3 条编辑推荐路线；地图、地点详情与资料来源联动。
- “帮我规划”：输入时间、兴趣、出发点与交通方式，生成地点与游览顺序。
- 调整条件、排除某站后重排、下载行程文本。
- 想去／去过记录仅存于当前浏览器。

## GitHub Pages 部署

把本目录所有文件上传到仓库根目录，保留 vendor 子目录和隐藏文件 .nojekyll。

在仓库 Settings → Pages → Build and deployment 中：

1. Source 选择 Deploy from a branch。
2. Branch 选择实际上传的分支（建议 main），目录选择 /(root)。
3. 保存后等待 GitHub 完成部署，以 Pages 设置页显示的链接为准。

本项目使用相对路径，可部署到 /仓库名/ 子路径。无需自定义域名或额外构建步骤。

官方说明：https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## 本地运行

在本目录运行 `python -m http.server 8765`，打开 http://localhost:8765/ 。
如果已安装 Node.js，可运行 `node planner.test.cjs` 检查路线规划约束。

## 推荐方式与限制

推荐由本地规则解析、主题和关键词检索、受时间约束的游览顺序搜索完成。
尚未接入大模型、外部 RAG、实时开放时间、预约、排队或路网导航服务。
接驳距离与时间为估算；虚线只表示顺序，不是可通行道路。务必核对识别条件和行前信息。

地图瓦片、导航及资料链接需要联网；用户输入的规划需求在当前浏览器中处理。

## 数据与署名

地点资料整理于 2026-10-04，规划功能更新于 2026-10-24。
高德公开地点页用于名称与位置核对，景区和文旅资料用于介绍；部分美食参考大众点评公开页面。
小红书提供关键词搜索入口，未读取的笔记不作为已核实来源；不提供平台实时评分或榜单。

云龙湖照片：祝鱼贵 / Wikimedia Commons，CC BY-SA 4.0。
底图：© OpenStreetMap contributors。地图库：Leaflet 1.9.4，BSD-2-Clause。
完整来源与许可证链接见 credits.txt、vendor/LICENSE.txt 及地图说明。

本项目参考南京和杭州旅游地图的浏览方式，独立实现。
