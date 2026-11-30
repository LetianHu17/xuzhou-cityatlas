# 高德地图 JS API 2.0 接入与 GitHub Pages 部署说明

本项目默认支持 **高德地图 JS API 2.0** 底图（原生匹配 `GCJ-02` 坐标，无偏纠偏），并在未配置高德 Key 或脚本加载失败时自动降级为 **OpenStreetMap（Leaflet）** 底图。

参考「杭州去哪儿」的安全实践：静态站点托管在 GitHub Pages，高德安全密钥（`securityJsCode`）由 Cloudflare Worker 代理保管，**不写入公开仓库或前端网页**。

## 需要配置的值

| 名称 | 存放位置 | 说明 |
| --- | --- | --- |
| Web 端 JS API Key | GitHub 仓库变量 `AMAP_JS_KEY` | 公开值，在高德控制台选择「Web 端（JS API）」并配置域名白名单 `letianhu17.github.io` |
| Worker 代理 URL | GitHub 仓库变量 `AMAP_PROXY_URL` | 格式为 `https://<worker>.<account>.workers.dev/_AMapService` |
| JS API 安全密钥 | Cloudflare Worker Secret `AMAP_SECURITY_JS_CODE` | 仅在 Worker 服务端注入，绝不提交到 GitHub |

## 一、部署 Cloudflare Worker 安全代理

1. 登录 Cloudflare 并启用 `workers.dev` 子域名。
2. 在项目根目录执行：

```powershell
cd worker
npx wrangler login
npx wrangler deploy
npx wrangler secret put AMAP_SECURITY_JS_CODE
```

3. 访问 `https://<worker>.<account>.workers.dev/health`，确认返回 `{"ok":true}`。

## 二、配置 GitHub Pages 自动注入

1. 打开仓库 **Settings → Secrets and variables → Actions → Variables**。
2. 新增两个仓库变量：
   - `AMAP_JS_KEY`：你的高德 Web 端 JS API Key
   - `AMAP_PROXY_URL`：`https://<worker>.<account>.workers.dev/_AMapService`
3. 在仓库 **Settings → Pages → Build and deployment** 中，将 Source 切换为 **GitHub Actions**。
4. 推送代码到 `main` 分支，或在 **Actions → Deploy Xuzhou City Atlas → Run workflow** 手动触发部署。

工作流会执行 `node tools/build.mjs`，仅把 `AMAP_JS_KEY` 和 `AMAP_PROXY_URL` 写入构建产物 `dist/runtime-config.js`。

## 三、本地快速测试（可选）

如果只想在本机快速验证高德底图，可临时在 `runtime-config.js` 中填入 `amapJsKey` 与 `amapSecurityJsCode`（**测试完切勿提交密钥到 GitHub**），然后运行：

```powershell
python -m http.server 8765
```

打开 `http://localhost:8765/`，地图右上角/底图标签会显示 `底图：高德地图`；清空 Key 后会自动回退到 `备用底图：OpenStreetMap`。
