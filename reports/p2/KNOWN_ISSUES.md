# ReservoirTwin P2 阶段已知问题与边界声明

## 1. 工程阶段与能力边界（非缺陷，按设计有意延后）

- **真实三维与 GIS 引擎（P4）**：当前中心区域通过业务层独立测试舞台 [BusinessSceneStage.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/components/BusinessSceneStage.vue) 提供程序化 SVG 网格、等高/水域/大坝框架与交互测试反馈，**未集成 CesiumJS 或 Three.js**；所有“P4 Cesium / Three.js 场景”标记均为接口与插槽边界占位。
- **实时后端与水情数据库（P6）**：系统仅使用显式标注的 `DEMO-01`~`DEMO-04` 与空态样本 `DEMO-EMPTY`；所有实时水位、流量、设备与测点读数统一诚实标注 `— / 待接入`、`unknown`、`offline` 或 `demo`，严禁假冒真实值。
- **视频监控能力边界**：仅提供只读播放框架（默认暂停）及非破坏性多画面叠层切换，**不支持真实流媒体解码、AI 异常识别、云台 PTZ 控制或录像下载**。
- **虚拟仿真能力边界**：当前仅演示视觉状态隔离（`source: 'simulated'`）、快照 ID 创建及库水/闸门视觉示意参数推演，**不进行水动力方程求解，不展示 `P=1%` 洪水工况、水深云图、风险区划或安全评分**。

## 2. P2 已识别的运行与实现细节说明

1. **录像采集方案说明 (`p2_interaction_walkthrough.webm`)**：
   - 本机 Playwright 缓存目录未预置 `ms-playwright/ffmpeg-1013/ffmpeg-win64.exe`（在无在线下载 Playwright 缓存二进制的前提下，`context` 的内置 `recordVideo` 会抛出缺少 ffmpeg 异常）。
   - 经探测本机环境变量已安装系统级 `ffmpeg 9.0.2`，故在 [run-smoke-p2.mjs](file:///D:/a_lp/ReservoirTwin/frontend/tests/smoke/run-smoke-p2.mjs) 中通过 Chrome DevTools Protocol (`Page.startScreencast`) 采集真实页面逐帧图像，并调用系统 `ffmpeg`（`libvpx`）实时合成为标准 `.webm` 录像文件（334 帧，`2,606,267` 字节），过程未改动任何 `package.json` 或 `package-lock.json` 依赖。
2. **返回 `/overview` 的状态恢复范围说明**：
   - 当用户在同一个 SPA 会话内从 `/overview` 进入 `/reservoir/:reservoirId` 再通过 `返回流域` 按钮或浏览器后退键返回 `/overview` 时，Pinia `appShell` 完整恢复进入前的选中水库、`overviewSearch`、`overviewFilter`、可见图层、左右栏折叠状态及空间视口缩放/平移位置（已在 `run-smoke-p2.mjs` 与 Vitest 中验证）。
   - **限制**：若用户在单库内触发了浏览器硬刷新（`F5 / Reload`），浏览器内存重置，刷新仅会从 URL 参数（`:reservoirId`、`?mode=...&scene=...`）精确恢复单库自身当前界面，再返回 `/overview` 时 `/overview` 会回到初始默认选中与默认视口（P2 暂不引入 `sessionStorage` 持久化流域视口，以避免污染跨会话测试基线）。
3. **1366×768 窄侧栏局部文字省略说明**：
   - 在 `1366×768` 宽度下，两侧栏收紧至约 `250px`，`TwinMetricGrid (columns=2)` 卡片标题与表格状态标签列因内置单行裁剪策略出现短文字省略（非重迭或容器溢出），已系统记录于 [STUDIO_USABILITY_BACKLOG.md](file:///D:/a_lp/ReservoirTwin/reports/p2/STUDIO_USABILITY_BACKLOG.md) 供后续 TwinUI 公共层响应式增强时统一修复。
