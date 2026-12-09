# 02 · 组件映射与可视化样板

现有 P1.1 已提供布局、顶栏、面板装饰、按钮、指标、图表、GIS、时间轴、空间标注、动效。新增编号统一使用 SP- 前缀，不覆盖原 H/P/T/D/B/M/C/TB/FX 编号。以下样式均 Candidate；A 阶段先做少量高质量代表，不以凑数为目标。

## A 阶段优先实现

| 编号 | 对应现有组件 | 形态与用途 | 验收重点 |
|---|---|---|---|
| SP-H01 Research Bar | TwinHeader | 56–60px 左标识+中文标题，右工具/时间/状态，1px 底线 | 不用 SVG 工业骨架；长标题+左右 slot 无冲突 |
| SP-H02 Centered Research | TwinHeader | 60px 中央标题，左右轻量工具槽，可选小副标题 | 真正几何居中，非金属下沉装甲；1366 下可收缩 |
| SP-H03 Context Bar | TwinHeader | 60–64px 左品牌+对象上下文，右模式/返回/状态；独立可选工具带 | 只放传入 slot，不添加虚假业务菜单；工具带默认可关闭 |
| SP-P01 Surface | TwinPanel/TwinPanelFrame | 纯白卡片、1px 中性边界、2–4px 圆角 | 内容/标题可插拔，滚动稳定 |
| SP-P02 Section | 同上 | 弱边界或无外框，以横线/分节组织数据 | 多指标不重复套卡片 |
| SP-P03 Map Float | 同上 | 不透明白色、轻阴影、独立滚动 | 在深浅图上可读；无空白透明层拦截 |
| SP-P04 Inspector | 同上 | 属性/对象详情面板，标题+工具+可选底栏 | 长名称、键盘焦点、空态、折叠 |
| SP-T01 Text | TwinSectionTitle | 15–16px 半粗正文色，图标可选 | 不靠装饰线增加存在感 |
| SP-T02 Underline | TwinSectionTitle | 文本标题+1px 分隔，短蓝强调可选 | 蓝线不抢内容 |
| SP-T03 Labeled | TwinSectionTitle | 标题+单位/时间/状态+右操作 | 数据元信息齐全，窄容器自动换行 |
| SP-D01 Divider | TwinDivider | 中性 1px 实线/分节可选标签 | 无流光 |
| SP-B01/02/03 | TwinButton | 实心主按钮、描边次按钮、文字/图标按钮 | 实际 hover/focus/disabled/loading，图标有名称 |
| SP-F01 | TwinSelect/Checkbox/Switch/Slider/Segmented | 32px 常规控件族，原有行为不变 | 对比度、键盘、标签、表单边界 |
| SP-M01/02 | TwinMetric/Grid/StatusTag | 平面数字+单位+时间；紧凑列表带 sparkline | 缺测不显示 0，DEMO 明示 |
| SP-C01/02 | TwinChart | 现有 CT03/CT02 的浅色适配（C01 折线、C10 降雨流量组合、C06 仪表作为首批） | 图例、单位、双轴、缺测、Tooltip、缩放 |
| SP-TB01 | TwinTable | 白表头或轻灰、行分隔、数值右对齐 | 排序、选中、空值、固定表头/滚动 |
| SP-G01/02/03 | TwinLayerControl/Legend/MapToolbar | 紧凑树、分类/连续色带、成组工具按钮 | checkbox/selected 不混淆；不遮地图 |
| SP-G04/05 | TwinBasemapPicker/ViewPresetBar | 平面小型选择器 | 只发事件，不引擎耦合 |
| SP-TL01 | TwinTimeController | 紧凑横向轨道、刻度、速度、时间读数 | 暂停/seek/禁用/键盘 |
| SP-S01 | TwinSpatialMarker/CalloutLabel/FloatingInfoCard | 小圆/图标+可读标签；平面详情浮窗 | 明暗背景、缩放、长文、DEMO |
| SP-FX01/02 | TwinMotion | 实用淡入、短距离折叠/滑动 | 非循环、可关闭、reduce-motion |

上表是首批设计映射，不要求每个类型都写独立组件。SP-C01/02 是视觉方案标识，不能替代已有 C01–C16 的图表类型编号。命名如与现有 registry 冲突，记录后改用独立 namespace，保持外部 API。

## 同数据组合样板

### SP-L01 · 双侧悬浮 GIS（复用 L01）

- 中间是真正可交互的本地地图测试画布或授权底图；左右 280–320px、间距 12px、等高可折叠，避免嵌套卡片。
- 顶栏使用 SP-H01，另可切 H02/H03；左侧图层树+紧凑指标，右侧详情/两条趋势图；底部一条时间轴（按需开启），地图工具栏与图例就近摆放。
- 科研蓝白主题不要默认深色网格，准备明暗地图背景切换；地图上的对比、点击、滚轮、缩放、折叠和恢复需实际测试。

### SP-L03 · 单侧分析工作台（复用 L03）

- 一侧可切换分析/图层，中央地图尽量完整，右侧仅窄工具条或按需弹出对象 Inspector。无固定多余导航。
- 适合冰川/湿地/流域科研分析：用通用 DEMO 数据，不扩大 ReservoirTwin 当前业务。

### 样板比较规则

新旧浅色同尺寸、同文字、同 DEMO 数据、同背景、同状态的截图对照；不要用一张更漂亮的 AI 风景底图掩盖 UI 质量问题。三个新顶栏必须在同一真实组合布局中可切换，不能仅展示孤立条。后续 P1.2B 可添加 L02、L04/05/06、专题对比和全部图表预设。

## API 文档

Studio 每个 SP 变体必须有可运行 Vue 代码、Props/Events/Slots、支持的 family、色彩/尺寸参数、适用场景、禁用/空态/加载演示；复制按钮返回实际可执行的代码。必须用同源组件渲染，不单写一套仅 Studio 预览样式。若 `family` 或 `variant` 尚未实现，先在 API 设计中标 Candidate，不把示例当现有接口。
