# TwinUI P1.2A · Scientific Pro 首批组件与样式编号清册

> **命名隔离**：所有 Scientific Pro 样式统一使用 `SP-` 前缀，不覆盖或修改任何既有 Industrial HUD（`H/P/T/D/B/M/C/TB/FX`）编号。  
> **状态约定**：所有 P1.2A 样式均保持 **`Candidate`（待人工视觉验收）**，绝不因自动化测试通过而自动改为 `Approved`。

| 编号 | 对应组件 | 家族 (`family`) | 支持主题 | 形态与适用场景 | 自动化状态 | 人工评审状态 |
| :--- | :--- | :---: | :---: | :--- | :---: | :---: |
| `SP-H01` | `ScientificHeader` | `scientific-pro` | `scientific-pro-blue` | Research Bar：56px 左品牌+中文主标题+右操作/时间/状态+1px 底线，纯 DOM/CSS | PASS | `Candidate` |
| `SP-H02` | `ScientificHeader` | `scientific-pro` | `scientific-pro-blue` | Centered Research：60px 3 列网格几何居中主标题+左右轻量槽+可选副标题 | PASS (`delta≤1px`) | `Candidate` |
| `SP-H03` | `ScientificHeader` | `scientific-pro` | `scientific-pro-blue` | Context Bar：60px 左品牌+对象上下文+独立可开关 `#utility` 工具带（零假菜单） | PASS | `Candidate` |
| `SP-P01` | `TwinPanel` | `scientific-pro` | `scientific-pro-blue` | Surface：纯白 `#FFFFFF` + 1px `#DDE2E8` + 4px 圆角 + 极轻投影（0 SVG） | PASS | `Candidate` |
| `SP-P02` | `TwinPanel` | `scientific-pro` | `scientific-pro-blue` | Section：无重外框、仅以 1px 横向分隔线组织数据分节，杜绝卡片嵌套 | PASS | `Candidate` |
| `SP-P03` | `TwinPanel` | `scientific-pro` | `scientific-pro-blue` | Map Float：98%–100% 不透明纯白 + 6px 圆角 + `0 2px 8px` 投影，适配深/浅底图 | PASS | `Candidate` |
| `SP-P04` | `TwinPanel` | `scientific-pro` | `scientific-pro-blue` | Inspector：轻灰顶栏/底栏属性对象检视面板，支持长名省略与折叠 | PASS | `Candidate` |
| `SP-T01` | `TwinSectionTitle` | `scientific-pro` | `scientific-pro-blue` | Text：15px 半粗正文色，零斜杠/光轨装饰 | PASS | `Candidate` |
| `SP-T02` | `TwinSectionTitle` | `scientific-pro` | `scientific-pro-blue` | Underline：文本标题 + 1px 中性底线 + 左侧 24px 克制深蓝短强调线 | PASS | `Candidate` |
| `SP-T03` | `TwinSectionTitle` | `scientific-pro` | `scientific-pro-blue` | Labeled：标题 + 单位 (`unit`) + 时间 (`updatedAt`) + 状态标签，240px 窄容器安全换行 | PASS | `Candidate` |
| `SP-D01` | `TwinDivider` | `scientific-pro` | `scientific-pro-blue` | Divider：1px `#DDE2E8` 实线 + 可选分节标签，无扫光发光 | PASS | `Candidate` |
| `SP-B01` | `TwinButton` (`sp-solid`) | `scientific-pro` | `scientific-pro-blue` | 实心科研深蓝主操作按钮（`#245DB5` / 白字 `6.35:1`，28/32/36px） | PASS | `Candidate` |
| `SP-B02` | `TwinButton` (`sp-outline`) | `scientific-pro` | `scientific-pro-blue` | 纯白描边次操作按钮（`#7B8798` 边线 `3.65:1`，选中 `#E8F0FC`） | PASS | `Candidate` |
| `SP-B03` | `TwinButton` (`sp-ghost` / `icon-ring`) | `scientific-pro` | `scientific-pro-blue` | 无框文本/图标按钮（带可访问名称与清晰焦点环） | PASS | `Candidate` |
| `SP-F01` | `TwinSelect` / `Checkbox` / `Switch` / `Slider` / `Segmented` | `scientific-pro` | `scientific-pro-blue` | 32px 科研表单控件族；`TwinSelect` 复用 Element Plus 并挂载独立 `.twin-sp-popper` | PASS | `Candidate` |
| `SP-M01` | `TwinMetric` / `TwinMetricGrid` / `TwinStatusTag` | `scientific-pro` | `scientific-pro-blue` | 平面核心数字指标（`tabular-nums lining-nums` + 单位 + 时间 + 缺测恒显“—”） | PASS | `Candidate` |
| `SP-M02` | `TwinMetric` (`compact` / `sparkline`) | `scientific-pro` | `scientific-pro-blue` | 紧凑列表指标与无发光平面微折线 | PASS | `Candidate` |
| `SP-C01` | `TwinChart` (`scientific-visualization`) | `scientific-pro` | `scientific-pro-blue` | 科研分析浅色默认图表方案（6 色分类色板、零 glow/零脉冲、首批含 C01/C10/C06） | PASS | `Candidate` |
| `SP-C02` | `TwinChart` (`professional-monitoring`) | `scientific-pro` | `scientific-pro-blue` | 专业浅色监测图表方案（实线细网格 + 高清晰数值读数） | PASS | `Candidate` |
| `SP-TB01` | `TwinTable` | `scientific-pro` | `scientific-pro-blue` | 科研数据表（`#F8F9FB` 吸顶表头、水平细线、等宽数值右对齐、`#E8F0FC` 选中行） | PASS | `Candidate` |
| `SP-G01–G05` | `TwinLayerControl` / `Legend` / `MapToolbar` / `BasemapPicker` / `ViewPresetBar` | `scientific-pro` | `scientific-pro-blue` | 引擎无关科研 GIS 控件族（勾选与对象选中独立、连续色带、32px 成组工具条） | PASS | `Candidate` |
| `SP-TL01` | `TwinTimeController` | `scientific-pro` | `scientific-pro-blue` | 平面科研时间轴（44–48px、清晰刻度、播放/暂停/倍速/键盘交互、默认不循环） | PASS | `Candidate` |
| `SP-S01` | `TwinSpatialMarker` / `CalloutLabel` / `FloatingInfoCard` | `scientific-pro` | `scientific-pro-blue` | 高辨识平面空间点位与 `0 6px 20px` 投影浮窗（适配明暗底图） | PASS | `Candidate` |
| `SP-FX01/02` | `TwinMotion` (`sp-fade` / `sp-slide`) | `scientific-pro` | `scientific-pro-blue` | 180ms 淡入 / 200ms 短距 8px 过渡，`cubic-bezier(0.2,0,0,1)`，零常驻循环 | PASS | `Candidate` |
| `SP-L01 / SP-L03` | `TwinLayout` + 组合工作台样板 | `scientific-pro` | `scientific-pro-blue` | 双侧悬浮 GIS 工作台 & 单侧科研分析工作台（Studio 内可实时切换 SP-H01/02/03） | PASS | `Candidate` |
