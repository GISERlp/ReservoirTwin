# 正式业务 UI 与 TwinUI 公共组件映射清单（P2）

> 说明：本表严格记录 ReservoirTwin 两个正式主页面（`/overview` 与 `/reservoir/:reservoirId`）各功能区域所选用的 `@twin-ui` 公共组件、具体样式变体及截至 P2 启动与收尾时 Studio 注册表中的现有评审状态。**遵循交接约束，P2 未擅自把任何 `Reviewing` 或 `Candidate` 组件升级为 `Approved`。**

## 1. 流域综合态势页 (`/overview` — `BasinOverviewView.vue`)

| 业务区域 | 选用 `@twin-ui` 组件 | 配置与选型样式（Variant / Props） | 现有注册表状态 | 备注与约束 |
| :--- | :--- | :--- | :--- | :--- |
| 全局页面骨架 | `TwinLayout` | `template="L01"` | `Reviewing` | 等高双悬浮栏、独立折叠、底部单一图层插槽 |
| 全局顶部标题栏 | `TwinHeader` | `variant="wing-armada"`, `fx="subtle"`, `pulse-mode="single"` | `Approved` | 默认认证顶栏，仅开发模式右侧挂接 Studio |
| 左上：水库群概况 | `TwinPanel` + `TwinMetricGrid` + `TwinMetric` + `TwinStatusTag` | `frameStyle="P03"`, `titleStyle="T01"`, `columns=2`, `displayStyle="compact"` | `Reviewing` | 不虚构流域平均水位或累计出流，缺测值显式传 `value: null` |
| 左中：搜索与水库列表 | `TwinPanel` + `TwinSegmented` + `TwinTable` + `TwinStatusTag` | `frameStyle="P01"`, `titleStyle="T01"`, `variant="segmented"` | `Reviewing` | 行点击只切换 `shellStore.selectedReservoirId`，不跳转页面 |
| 左下：口径说明与图例 | `TwinPanel` + `TwinLegend` | `frameStyle="P07"`, `titleStyle="T04"`, `columns=2`, `compact` | `Reviewing` | 明确声明统计口径未核定前标示 `— / 待接入` |
| 中央点位与快速浮窗 | `TwinSpatialMarker` + `TwinFloatingInfoCard` + `TwinButton` | `variant="chamfer"` | `Reviewing` | `BusinessSceneStage` 内渲染点位，左下非阻断浮窗含 `1440px` 响应式降噪 |
| 中央右侧地图工具栏 | `TwinMapToolbar` | `orientation="vertical"`（缩放 / 复位 / 定位） | `Reviewing` | 仅分发 `SceneCommand`，零引擎直接依赖 |
| 底部：流域图层管理入口 | `TwinLayerControl` | `layout="pills"`, `:show-select-all="false"` | `Reviewing` | 全页唯一图层显隐管理入口，侧栏不重复渲染 |
| 右上：选中水库详情与入口 | `TwinPanel` + `TwinMetricGrid` + `TwinMetric` + `TwinButton` | `frameStyle="P03"`, `titleStyle="T01"`, `variant="armor"`/`"wireframe"` | `Reviewing` | 含 `demo-empty-node` 显式空态提醒与显式单库入口按钮 |
| 右中/下：梯级关系与模式直达 | `TwinPanel` + `TwinButton` | `frameStyle="P04"`/`"P01"`, `variant="chamfer"`/`"wireframe"` | `Reviewing` | 仅展示上游→下游顺序位置，不虚构影响百分比 |

## 2. 单体水库孪生页 (`/reservoir/:reservoirId` — `ReservoirTwinView.vue`)

| 业务区域 | 选用 `@twin-ui` 组件 | 配置与选型样式（Variant / Props） | 现有注册表状态 | 备注与约束 |
| :--- | :--- | :--- | :--- | :--- |
| 全局页面骨架 | `TwinLayout` | `template="L02"`, `:show-left="Boolean(reservoir)"`, `:show-right="Boolean(reservoir)"`, `:show-timeline="showBottomTimeline"` | `Reviewing` | `video` 宫格时不切换至 `L05`，保障 `#scene` 唯一实例持久化 |
| 全局顶栏与左槽导航 | `TwinHeader` + `TwinButton` + `TwinSelect` | `variant="wing-armada"`, `TwinButton variant="wireframe" size="sm"`, `TwinSelect size="small"` | `TwinHeader: Approved`, 其余 `Reviewing` | `1366×768` 下 `header-select-wrap` 自动收缩至 `132px` 防挤压标题 |
| 无效 `reservoirId` 保护 | `TwinPanel` + `TwinButton` | `frameStyle="P03"`, `titleStyle="T01"`, `variant="armor"` | `Reviewing` | 隐藏左右侧栏并阻断渲染，不回退他库 |
| 左/右栏分隔与小节头 | `TwinDivider` + `TwinSectionTitle` | `styleId="D01"`, `variant="T04"` | `Reviewing` | 解耦面板内分区与仿真滑块分组 |
| 运行监测：指标与时序图表 | `TwinMetricGrid` + `TwinMetric` + `TwinChart` + `TwinSwitch` | `TwinChart kind="C01"` (`demo`, `connectNulls: false`), `TwinSwitch size="sm"` | `Reviewing` | 缺失断点严格不连线；历史时间轴按需由开关控制 |
| 运行监测：测点与设备列表 | `TwinTable` + `TwinStatusTag` | `variant="segmented"`（测点）/ `"equipment"`（通道） | `Reviewing` | 仅允许 `unknown` / `offline` / `demo`，严禁伪造 `normal` 在线状态 |
| 视频监控：点位与排布控件 | `TwinTable` + `TwinSegmented` + `TwinPanel` + `TwinButton` | `videoPresentation`: `float` / `grid-2x2` / `grid-3x2` | `Reviewing` | 只读播放框架（默认暂停），无 AI/PTZ/录像 |
| 虚拟仿真：设定与对照控件 | `TwinPanel` + `TwinSlider` + `TwinButton` + `TwinStatusTag` | `frameStyle="P03"`/`"P04"`/`"P01"`, `TwinButton variant="chamfer"`/`"armor"`/`"wireframe"` | `Reviewing` | 显式标注 `source: simulated`，不展示 `P=1%` 或风险评估 |
| 底部空间场景切换 | `TwinModuleSwitcher` | `variant="dock"`, `size="sm"`, 自定义 `testId` | `Reviewing` | 切换 `reservoir` ↔ `engineering` 不改变业务模式 |
| 右上：平级业务模式切换 | `TwinModuleSwitcher` | `variant="tabs"`, `size="sm"`, 自定义 `testId` | `Reviewing` | 局部三等分网格自适配，保证 1366px 完整展示三个标签 |
| 底部条件时间轴 | `TwinTimeController` | `mode="history"`（监测回溯）/ `"simulation"`（相对仿真 `T+00:00:00`） | `Reviewing` | 切换离开模式自动停播，避免 rAF 残留 |
| 右侧地图工具与单库图层 | `TwinMapToolbar` + `TwinLayerControl` | `TwinMapToolbar` (`vertical`) + 弹出 `TwinLayerControl (layout="tree")` | `Reviewing` | 单库唯一图层显隐管理入口 |
