# 正式业务 UI 与 TwinUI 公共组件映射清单（P2 — 已对齐用户 Screenshot-2 指定配置）

> 说明：本表严格记录 ReservoirTwin 两个正式主页面（`/overview` 与 `/reservoir/:reservoirId`）所选用的 `@twin-ui` 公共组件、具体样式变体及现行 Studio 注册表中的评审状态。**遵循交接约束，P2 未擅自把任何 `Reviewing` 或 `Candidate` 组件升级为 `Approved`。**

## 1. 流域综合态势页 (`/overview` — `BasinOverviewView.vue`)

| 业务区域 | 选用 `@twin-ui` 组件 | 配置与选型样式（Variant / Props） | 现有注册表状态 | 备注与约束 |
| :--- | :--- | :--- | :--- | :--- |
| 深色主题域锁定 | `TwinStyleScope` | `theme="industrial-hud"`, `family="industrial-hud"`, `density="comfortable"` | 公共主题引擎 | 叠加 `main.ts` / 路由守卫深色锁，杜绝任何浅色或科研缓存泄露 |
| 全局页面骨架 | `TwinLayout` | `template="L01"` | `Reviewing` | 等高双悬浮栏、独立折叠、底部单一图层插槽 |
| 全局顶部标题栏 | `TwinHeader` | `variant="telemetry-circuit"` (**H-11 双翼协同光刃**), `fx="full"`, `pulse-mode="symmetric"` | `Approved` | 对齐截图 2 指定顶栏；正式业务进程移除 Studio 跳转入口 |
| 左上：水库群概况 | `TwinPanel` + `TwinMetricGrid` + `TwinMetric` + `TwinStatusTag` | `variant="highlight"`, `collapsible`, `TwinMetricGrid :columns="1"`, `TwinMetric variant="compact"` | `Reviewing` | 对齐截图 2 单列左卡片样式且彻底消除 1366px 标签省略；缺测值传 `value: null` |
| 左中：搜索与水库列表 | `TwinPanel` + `TwinSegmented` + `TwinTable` + `TwinStatusTag` | `variant="standard"`, `collapsible`, `TwinTable variant="segmented"` | `Reviewing` | 行点击只切换 `shellStore.selectedReservoirId`，不跳转页面 |
| 左下：口径说明与图例 | `TwinPanel` + `TwinLegend` | `variant="structural"`, `collapsible`, `columns=2`, `compact` | `Reviewing` | 明确声明统计口径未核定前标示 `— / 待接入` |
| 中央点位与快速浮窗 | `TwinSpatialMarker` + `TwinFloatingInfoCard` + `TwinButton` | `TwinButton variant="chamfer"` | `Reviewing` | `BusinessSceneStage` 内渲染点位，左下非阻断浮窗含 `1440px` 响应式隐藏 |
| 中央右侧地图工具栏 | `TwinMapToolbar` | `orientation="vertical"`（缩放 / 复位 / 定位） | `Reviewing` | 仅分发 `SceneCommand`，零引擎直接依赖 |
| 底部：流域图层管理入口 | `TwinLayerControl` | `layout="pills"`, `:show-select-all="false"` | `Reviewing` | 全页唯一图层显隐管理入口，侧栏不重复渲染 |
| 右上：选中水库详情与入口 | `TwinPanel` + `TwinMetricGrid` + `TwinMetric` + `TwinButton` | `variant="highlight"`, `collapsible`, `:columns="1"`, `TwinMetric variant="compact"`, `TwinButton variant="armor"`/`"wireframe"` | `Reviewing` | 含 `demo-empty-node` 显式空态提醒与显式单库入口按钮 |
| 右中/下：梯级关系与模式直达 | `TwinPanel` + `TwinButton` | 梯级骨架 `variant="standard"`, 模式直达 `variant="structural"`（均可折叠） | `Reviewing` | 仅展示上游→下游顺序位置，不虚构影响百分比 |

## 2. 单体水库孪生页 (`/reservoir/:reservoirId` — `ReservoirTwinView.vue`)

| 业务区域 | 选用 `@twin-ui` 组件 | 配置与选型样式（Variant / Props） | 现有注册表状态 | 备注与约束 |
| :--- | :--- | :--- | :--- | :--- |
| 深色主题域锁定 | `TwinStyleScope` | `theme="industrial-hud"`, `family="industrial-hud"`, `density="comfortable"` | 公共主题引擎 | 与路由守卫共同强制锁定深色工业 HUD |
| 全局页面骨架 | `TwinLayout` | **`template="L04"`**（沉浸场景 + 原生 `#video-float`）, `:show-left="Boolean(reservoir)"`, `:show-right="Boolean(reservoir)"`, `:show-timeline="showBottomTimeline"` | **`L04`: `Candidate` / `TwinLayout`: `Reviewing`** | 按用户截图 2 切换至 `L04`；`2×2`/`3×2` 叠层时不切 `L05`，保障 `#scene` 唯一实例持久化 |
| 全局顶栏与左槽导航 | `TwinHeader` + `TwinButton` + `TwinSelect` | `variant="telemetry-circuit"` (**H-11**), `fx="full"`, `pulse-mode="symmetric"`, `TwinButton variant="wireframe" size="sm"`, `TwinSelect size="small"` | `TwinHeader: Approved`, 其余 `Reviewing` | `1366×768` 下 `header-select-wrap` 自动收缩至 `122px`；无 Studio 入口 |
| 无效 `reservoirId` 保护 | `TwinPanel` + `TwinButton` | `variant="highlight"`, `badge="BLOCKED"`, `TwinButton variant="armor"` | `Reviewing` | 隐藏左右侧栏并阻断渲染，不回退他库 |
| 左/右栏分隔与小节头 | `TwinDivider` + `TwinSectionTitle` | `styleId="D01"`, `variant="T04"` | `Reviewing` | 解耦面板内分区与仿真滑块分组 |
| 运行监测：指标与时序图表 | `TwinMetricGrid` + `TwinMetric` + `TwinChart` + `TwinSwitch` | 左上 `variant="highlight"`, `:columns="1"`, `TwinMetric variant="compact"`, `TwinChart kind="C01"` (`variant="standard"` 面板) | `Reviewing` | 缺失断点严格不连线；历史时间轴按需由开关控制 |
| 运行监测：测点与设备列表 | `TwinTable` + `TwinStatusTag` | 所在面板 `variant="standard"`, 表格 `"segmented"` / `"equipment"` | `Reviewing` | 仅允许 `unknown` / `offline` / `demo`，严禁伪造 `normal` 在线状态 |
| 视频监控：悬浮播放窗与宫格 | `TwinPanel` (`#video-float`) + `TwinTable` + `TwinSegmented` + `TwinButton` | `float` 使用 `L04` 原生 **`#video-float`**（`variant="highlight"`）；多宫格采用 `#scene-overlay` 非破坏性叠层 | `Reviewing` | 只读播放框架（默认暂停），无 AI/PTZ/录像 |
| 虚拟仿真：设定与对照控件 | `TwinPanel` + `TwinSlider` + `TwinButton` + `TwinStatusTag` | `highlight`（快照设定）/ `structural`（基准对照）/ `standard`（播放控制） | `Reviewing` | 显式标注 `source: simulated`，不展示 `P=1%` 或风险评估 |
| 底部空间场景切换 | `TwinModuleSwitcher` | `variant="dock"`, `size="sm"`, 自定义 `testId` | `Reviewing` | 切换 `reservoir` ↔ `engineering` 不改变业务模式 |
| 右上：平级业务模式切换 | `TwinModuleSwitcher` | 所在面板 `variant="highlight"`, `variant="tabs"`, `size="sm"`, 自定义 `testId` | `Reviewing` | 局部三等分网格自适配，保证 1366px 完整展示三个标签 |
| 底部条件时间轴 | `TwinTimeController` | `mode="history"`（监测回溯）/ `"simulation"`（相对仿真 `T+00:00:00`） | `Reviewing` | 切换离开模式自动停播，避免 rAF 残留 |
| 右侧地图工具与单库图层 | `TwinMapToolbar` + `TwinLayerControl` | `TwinMapToolbar` (`vertical`) + 弹出 `TwinLayerControl (layout="tree")` | `Reviewing` | 单库唯一图层显隐管理入口 |
