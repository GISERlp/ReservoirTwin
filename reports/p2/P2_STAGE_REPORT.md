# ReservoirTwin P2 阶段验收报告（正式双层业务界面、双进程隔离与 Screenshot-2 配置替换）

> **当前门禁状态**: `PENDING_USER_REVIEW`（P2 自动化检验、双进程隔离校验与实拍复查已全部通过，已在此 Gate **STOP** 等待人工终验；未推送远端、未合并主分支、未启动 P3–P6 或开源拆分。）

## 1. 基线、双进程分离与主题锁死说明

- **仓库**: `GISERlp/ReservoirTwin`
- **P2 开发基线分支 / SHA**: `feature/p1.3-studio-architecture` (`e80f17ca1a67a5397ea81938a9d7e9ff7fa65a30`，与远端对齐)
- **当前本地开发分支**: `feature/p2-business-layout`
- **浅色残留根因与永久治理**:
  1. 先前单进程下浏览过 Studio 浅色科研系列后，浏览器的 `localStorage`（`twin-ui-style-config-v2` / `v1`）持久化了浅色配置；进入正式页面时 `main.ts` 无条件读取了该存储并作用到 `document.documentElement`。
  2. 现已在 [main.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/main.ts) 与 [router/index.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/app/router/index.ts) 对正式业务运行态强制执行深色锁死：启动与每次进入非 Studio 路由前清理冲突浅色缓存、调用 `applyTwinThemeToDom(INDUSTRIAL_HUD_TOKENS, 'comfortable')`，并在 [BasinOverviewView.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/views/BasinOverviewView.vue) 与 [ReservoirTwinView.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/views/ReservoirTwinView.vue) 外层强制包裹 `<TwinStyleScope theme="industrial-hud" family="industrial-hud">`（完全杜绝浅色回渗）。
- **独立双进程启动分离**:
  - **正式业务服务（默认 `npm run dev` / `npm run dev:app`，`--mode app --port 5173`）**：仅挂载 `/overview` 与 `/reservoir/:reservoirId`，不注册 `/dev/twin-ui` 且顶栏完全移除 Studio 跳转入口。
  - **组件资源中心（`npm run dev:studio`，`--mode studio --port 5174`）**：独立进程仅运行 `/dev/twin-ui/*` Studio。
- **未修改隔离目录**: `TwinUI_Scientific_Pro_Handoff_20261201/`（未跟踪、未改动）、`reports/p0`..`reports/p1.3`（已恢复基线状态）。

## 2. 本阶段双线建设内容摘要（对齐 Screenshot-2 用户配置）

### 2.1 主线：正式双层业务框架（P2-A ~ P2-E）

1. **正式布局与顶栏配置替换（P2-A）**
   - 全局正式顶部栏统一采用用户指定的 **`TwinHeader` H-11 双翼协同光刃**（`variant="telemetry-circuit"`、`fx="full"` 满配、`pulse-mode="symmetric"` 对称脉冲），彻底去除业务端 Studio 入口按钮。
   - [BasinOverviewView.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/views/BasinOverviewView.vue) 使用 `TwinLayout (L01)`；面板统一使用默认 `variant="highlight" | "standard" | "structural"` 体系，指标网格调整为单列（`:columns="1"`，`TwinMetric variant="compact"`）。
   - [ReservoirTwinView.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/views/ReservoirTwinView.vue) 切换至用户指定模板 **`TwinLayout (L04)`**（沉浸场景 + 原生 `#video-float` 悬浮媒体窗），面板与单列指标同步对齐，并保留 [BusinessSceneStage.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/components/BusinessSceneStage.vue) 在 `monitor` / `video` / `simulation` 及 `reservoir` / `engineering` 间唯一挂载不重建（`data-scene-mount-count="1"`）。
   - 保留 `TwinScreenLayout.vue` 向后兼容接口。

2. **流域综合态势 `/overview`（P2-B）**
   - 左侧栏：水库群概况（缺测显式标示 `— / 待接入`）、搜索框 + `TwinSegmented` 区段筛选（`全部 / 上游 / 中游 / 空态`）+ `TwinTable` 列表、严格口径说明与 `TwinLegend` 图例。
   - 中央区：梯级点位 `TwinSpatialMarker` + `DEMO-EMPTY` 空态验证点位 + 底部左悬浮检视卡 `TwinFloatingInfoCard` + 右侧浮动 `TwinMapToolbar` + 底部居中**单一** `TwinLayerControl (pills)` 图层管理入口。
   - 右侧栏：当前选中水库详情（含 `demo-empty-node` 显式空态提醒）、`进入单体水库孪生` 明确按钮、可切换梯级序列骨架、三模式直达快捷入口。单击列表或地图点位仅同步选中，不跳转路由；空白画布拾取独立响应。

3. **单体水库 `/reservoir/:reservoirId`（P2-C & P2-D）**
   - 顶部左槽嵌入 `返回流域` 按钮（`back-to-overview-btn`）与紧凑 `TwinSelect`（`reservoir-switcher`），`1366×768` 下不挤压 `H-11` 居中标题。
   - 平级三模式：`monitor`（缺测 `— / 待接入` + 含断点 `DEMO` 曲线 + 测点/设备通道骨架 + 可选历史时间轴）、`video`（`L04` 原生 `#video-float` 悬浮只读播放窗 + 非破坏性 `2×2`/`3×2` 叠层，无 AI/PTZ/录像）、`simulation`（独立 `source: 'simulated'` 快照与参数滑块、基线对比、相对时间轴 `T+00:00:00`、离开即停播重置，不含 `P=1%`/风险区划/安全评分）。
   - 异常与状态边界：无效 ID 隐藏双侧栏并阻断渲染、`demo-empty-node` 显式空态、切库调用 `resetReservoirContext` 重置定时与选中、会话内返回 `/overview` 完整恢复流域选中与视口、页面刷新与浏览器前进/后退历史均正常工作。

### 2.2 优化线：TwinUI 公共层与 Studio 协同升级（P2-E）

详见 [TWINUI_IMPROVEMENT_LOG.md](file:///D:/a_lp/ReservoirTwin/reports/p2/TWINUI_IMPROVEMENT_LOG.md) 与 [BUSINESS_UI_COMPONENT_MAPPING.md](file:///D:/a_lp/ReservoirTwin/reports/p2/BUSINESS_UI_COMPONENT_MAPPING.md)。**未擅自把任何 `Reviewing` 或 `Candidate` 组件改标为 `Approved`**。

## 3. 全量可复现验收命令与实测结果（最终编辑后重跑）

以下命令全部在 `D:\a_lp\ReservoirTwin\frontend`（已前置本地 `nvm` Node 路径）于最后一次代码修改后顺序执行并全部以退出码 `0` 通过：

| 序号 | 检查项 | 复现命令 | 状态 | 实测关键结果 |
| :--- | :--- | :--- | :--- | :--- |
| 1 | TypeScript 类型检查 | `npm run typecheck` | **PASS** | `vue-tsc -b --noEmit` 退出码 `0`，0 类型错误 |
| 2 | 单元测试与 SFC 运行时验证 | `npm run test` | **PASS** | **7/7 测试文件，143/143 用例通过**（含 `p2-business-and-sfc.spec.ts` 10 项测试，覆盖 `L04 #video-float`、`H-11` 与 `TwinPanel` 折叠修正） |
| 3 | 生产包构建与体积隔离 | `npm run build` | **PASS** | `vite build` 耗时 `8.75s`，0 个 Studio/playground chunk 进入 `dist/` |
| 4 | 依赖许可证审计 | `npm run audit:licenses` | **PASS** | 锁定依赖共 `200` 个包（MIT 175 / ISC 9 / BlueOak-1.0.0 5 / Apache-2.0 4 / BSD 6 / 0BSD 1），无传染或未明许可 |
| 5 | P0 主路由与安全门禁烟测 | `npm run test:smoke` | **PASS** | **10/10** 项通过（WebGL2 RTX 5070 Ti、等高侧栏、中央可见 `61.8%`、生产预览屏蔽 Studio） |
| 6 | P1 顶栏/主题/ECharts 烟测 | `npm run test:smoke:p1` | **PASS** | **9/9** 项通过（13 款顶栏、16 种 ECharts 动态预设、`TwinTimeController` rAF 播放） |
| 7 | P1.1 视觉打磨与压测烟测 | `npm run test:smoke:p1.1` | **PASS** | **10/10** 项通过（20 次循环压测后帧率 `144 FPS`，`longTaskCount = 0`） |
| 8 | P1.2A Scientific Pro 烟测 | `npm run test:smoke:scientific` | **PASS** | **9/9** 项通过（独立浅色样式隔离与对比度守卫验证） |
| 9 | P1.3 Studio 架构重构烟测 | `npm run test:smoke:p1.3` | **PASS** | **7/7** 项通过（文档白壳、Ctrl+K 检索、跨系列路由与主题作用域防污染） |
| 10 | **P2 业务烟测、双进程隔离与录屏** | `npm run test:smoke:p2` | **PASS** | **9/9** 通过（`appServer` 与 `studioServer` 独立进程校验、`localStorage` 注入浅色抗污染校验、0 侧栏折叠按钮、`L04 #video-float`、录制 `377` 帧生成 `4,139,441` 字节录像、**`0` console/page errors**） |
| 11 | **人工视觉终验门禁** | 人工审查 `:5173` 与 `:5174` | **PENDING_USER_REVIEW** | 待用户在两独立端口页面确认 `H-11` + `L01`/`L04` 深色工业展示及后续规划 |

## 4. 交互录像与关键视觉截图索引

- **P2 全流程交互录像**：[p2_interaction_walkthrough.webm](file:///D:/a_lp/ReservoirTwin/reports/p2/p2_interaction_walkthrough.webm)（`1280×720` VP8，`4,139,441` 字节）
- **核心截图集合**：
  - [p2_overview_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_overview_1920x1080.png) / [p2_overview_1366x768.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_overview_1366x768.png) / [p2_overview_2560x1440.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_overview_2560x1440.png) / [p2_overview_3840x2160.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_overview_3840x2160.png)
  - [p2_reservoir_monitor_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_reservoir_monitor_1920x1080.png)
  - [p2_reservoir_video_float_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_reservoir_video_float_1920x1080.png)（`L04` 原生 `#video-float` 悬浮播放窗）
  - [p2_reservoir_video_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_reservoir_video_1920x1080.png)（`2×2` 非破坏性多画面叠层）
  - [p2_reservoir_simulation_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_reservoir_simulation_1920x1080.png) / [p2_reservoir_1366x768.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_reservoir_1366x768.png)
  - [p2_reservoir_invalid_id_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p2/screenshots/p2_reservoir_invalid_id_1920x1080.png)

## 5. 延伸文档索引

- [BUSINESS_UI_COMPONENT_MAPPING.md](file:///D:/a_lp/ReservoirTwin/reports/p2/BUSINESS_UI_COMPONENT_MAPPING.md)
- [TWINUI_IMPROVEMENT_LOG.md](file:///D:/a_lp/ReservoirTwin/reports/p2/TWINUI_IMPROVEMENT_LOG.md)
- [STUDIO_USABILITY_BACKLOG.md](file:///D:/a_lp/ReservoirTwin/reports/p2/STUDIO_USABILITY_BACKLOG.md)
- [KNOWN_ISSUES.md](file:///D:/a_lp/ReservoirTwin/reports/p2/KNOWN_ISSUES.md)
- [smoke-results.json](file:///D:/a_lp/ReservoirTwin/reports/p2/smoke-results.json)
