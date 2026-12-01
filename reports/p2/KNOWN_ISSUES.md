# ReservoirTwin P2 阶段已知问题与边界声明

## 1. 工程阶段与能力边界（非缺陷，按设计有意延后）

- **真实三维与 GIS 引擎（P4）**：当前中心区域通过业务层独立测试舞台 [BusinessSceneStage.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/components/BusinessSceneStage.vue) 提供程序化 SVG 网格、等高/水域/大坝框架与交互测试反馈，**未集成 CesiumJS 或 Three.js**；所有“P4 Cesium / Three.js 场景”标记均为接口与插槽边界占位。
- **实时后端与水情数据库（P6）**：系统仅使用显式标注的 `DEMO-01`~`DEMO-04` 与空态样本 `DEMO-EMPTY`；所有实时水位、流量、设备与测点读数统一诚实标注 `— / 待接入`、`unknown`、`offline` 或 `demo`，严禁假冒真实值。
- **视频监控能力边界**：仅提供只读播放框架（默认暂停）及 `L04` `#video-float` / 非破坏性 `2×2`、`3×2` 叠层切换，**不支持真实流媒体解码、AI 异常识别、云台 PTZ 控制或录像下载**。
- **虚拟仿真能力边界**：当前仅演示视觉状态隔离（`source: 'simulated'`）、快照 ID 创建及库水/闸门视觉示意参数推演，**不进行水动力方程求解，不展示 `P=1%` 洪水工况、水深云图、风险区划或安全评分**。

## 2. 本轮已查明并根治的问题及现存边界说明

1. **已根治：旧版 `localStorage` 浅色主题跨进程/同源污染导致业务页变白**
   - **根因**：此前 Studio 与业务路由在同一端口（`:5173`）共享 `localStorage`（`twin-ui-style-config-v1` / `v2`），若曾在 Studio 选择过科研浅色系或旧 `light-glass`，刷新 `/overview` 或 `/reservoir/:id` 时 `main.ts` 的 `initTwinThemeFromStorage()` 会把浅色 CSS 变量覆写至 `document.documentElement`。
   - **已解决**：现已把正式业务进程（`npm run dev` / `--mode app`, `:5173`）与 Studio 进程（`npm run dev:studio` / `--mode studio`, `:5174`）彻底分离，并在 [main.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/main.ts) 与路由前置守卫及双页根 `<TwinStyleScope theme="industrial-hud" family="industrial-hud">` 中三重锁定深色 Industrial HUD，自动清理污染缓存；已通过 `run-smoke-p2.mjs` 写入脏 `localStorage` 并刷新的强回归验证。
2. **录像采集方案说明 (`p2_interaction_walkthrough.webm`)**：
   - 本机 Playwright 缓存目录未预置 `ms-playwright/ffmpeg-1013/ffmpeg-win64.exe`；检测到系统已安装 `ffmpeg 9.0.2`，因此在 [run-smoke-p2.mjs](file:///D:/a_lp/ReservoirTwin/frontend/tests/smoke/run-smoke-p2.mjs) 中采用 Chrome CDP `Page.startScreencast` 采帧并调用系统 `ffmpeg` 合成 `.webm`（345 帧，`3,879,984` 字节），过程未改动任何 `package.json` 依赖。
3. **返回 `/overview` 的状态恢复范围说明**：
   - 同一 SPA 会话内由 `/overview` 进入单库并返回时，Pinia `appShell` 完整恢复选中水库、搜索/筛选、可见图层、侧栏折叠及视口缩放/平移。
   - 若在单库内触发浏览器硬刷新，URL 精确恢复当前单库 `:reservoirId`、`?mode=...&scene=...`；再点“返回流域”时 `/overview` 会回到初始默认状态（P2 暂不引入 `sessionStorage` 跨刷新持久化流域视口）。
4. **`1366×768` 下双栏窄表格局部文字省略**：
   - 主指标卡改用单列（`:columns="1"`）后，指标标题截断问题已彻底消除；仅侧栏表格状态列等在极窄宽度下仍可参考 [STUDIO_USABILITY_BACKLOG.md](file:///D:/a_lp/ReservoirTwin/reports/p2/STUDIO_USABILITY_BACKLOG.md) 后续在 TwinUI 公共层增加高密表格模式。
