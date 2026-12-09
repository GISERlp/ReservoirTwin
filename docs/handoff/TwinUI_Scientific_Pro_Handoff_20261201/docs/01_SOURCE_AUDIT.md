# 01 · 参考站点与公开实现分析

研究日期：2026-12-01。这里区分三个层次：A = 可实际读取的公开源码，B = 官方网页/产品文档，C = OpenDesign 历史提取与模型归纳；D = 本项目建议。C 不能自动升级成 A。所有源链接见 references/SOURCE_REGISTER.md。本文是原创分析，不复制原站实现。

## 1. Column：视觉基底、精细排版与控件比例

证据：B column.com 公开网页；C OpenDesign Column 中文和英文详情。未读取原站实时 DOM/CSS 及后台源码。该条目明确称 2026-06-03 收录、历史提取尚未逐项校验；完整包下载在本环境未成功。不要把以下值标为当前生产 CSS。

可访问的规范记录了 #121620 深色文字、#7C7F88 辅助色、#F6F6F8 页面灰白、#FFFFFF 表面、#7EADFF 蓝色、#E3E4E8 分隔线；小圆角约 3px、常规 8px，4/8/12/16/20/24/32/48px 等间距，12 列容器及轻描边。原站页面呈现导航、技术产品说明、账户信息及结构化代码示例。这是品牌/产品站，而不是现成的 GIS 运行平台。

可迁移：
- 用偏中性的画布与纯白表面构建层次，不用满屏浅蓝；结构以单细线、对齐、留白表达。
- 顶栏采用单层平直结构，品牌标题不压过操作；功能按钮区分主操作、描边、文本，不需要所有按钮都有科技边框。
- 数字、单位、时间和普通文字具有不同层级；等宽字体只用于需要对齐的数据或代码。
- 主要交互用即时颜色/描边反馈，允许小范围淡入。

不迁移：营销大标题尺寸、居中 1280px 网站容器、金融内容、品牌标志、商业插画、字体文件。参考中 #7EADFF 不宜直接作为白底小字或白字按钮的背景；TwinUI 采用自行设计的更深强调色并测试对比度。

建议落点：Scientific Pro 基础设计 tokens、SP-H01 左品牌顶栏、SP-P01 标准边界面板、SP-B01/02/03 按钮、数据列表布局。

## 2. Metabase：专业分析应用，而不是营销首页复刻

证据：C OpenDesign Metabase 历史规范；B Metabase Dashboard、Appearance 官方文档；A metabase/metabase，SHA b052d762229aade7103963f2adb53fd3b105cb35。

### 2.1 参考色与实际源码的区别

OpenDesign 记录白底、#509EE3 强调、#222C3E 正文、#5A6072 辅助、#F0F8FF/#FAFBFE 浅表面，并建议 4px 微间距、轻阴影。这个页面记录不能代替当前 Metabase 应用实际主题。

源码 `frontend/src/metabase/ui/colors/constants/themes/light.ts`：通过语义角色而不是单一颜色变量组织页面背景、卡片背景、悬停/按压/选中、禁用、边线、状态。`base-colors.ts`：品牌色有明暗派生阶梯，采用 color-mix 构造不同强度；旧蓝灰色组存在 deprecated 注释。也就是说，不宜把历史 #509EE3 当作其当前所有按钮的固定颜色。

迁移：TwinUI 新建 semantic surface/text/border/action/status/chart tokens。品牌色改变不应将所有边线与图表颜色一起染成同一蓝；选中态背景使用独立淡色，状态色保持语义。

### 2.2 控件、面板与信息密度

`ui/components/buttons/Button/Button.module.css` 可见 24/32/40px 按钮高度、紧凑变体、不同尺寸 padding、6px 默认圆角、独立 hover/pressed/disabled 状态及图标专用尺寸。取消无意义按压位移。`ui/components/data-display/Card/Card.config.ts` 明确默认内容 padding 16px 与轻阴影。`Card.module.css` 用语义边线区分分节。`dashboard/components/DashCard/DashCard.module.css` 默认卡片细边框，圆角 0.75rem；操作区随 hover/focus-within 显示，部分控件在触屏条件下常显。`TreeTable.module.css` 的主体独立滚动。

迁移：保留稳定卡片内容与小字号数据；TwinUI 不照搬 12px 大圆角，候选为 2–4px（浮窗最多 6px）；按钮 28/32/36，密集图表与数据表独立滚动；核心操作不因仅 hover 才可见而失去键盘/触屏可操作性。

### 2.3 数据展示逻辑

官方 dashboard 文档描述网格卡片、标签页、过滤器联动和图表交互；Appearance 文档区分整体主题、图表系列色与单组件覆写（部分产品能力仅付费版，TwinUI 不依赖这些服务）。

迁移：现有 TwinChart 的图表类型与视觉配置继续分离，默认 CT03 科研图或 CT02 监测图，新增 Scientific Pro 专用语义色/网格/tooltip，不复制 ECharts 16 类图表。标题、单位、更新时间、来源、缺测优先于装饰；多系列颜色必须可辨，使用线型/符号辅助，图表过滤不影响原始数值。TwinMetric 采用统一平面指标布局；不伪造真实监测状态。

许可：Metabase 仓库 LICENSE.txt 说明 enterprise 外 AGPL，enterprise 为商业许可（另有注明者除外）。本项目只研究设计思路，禁止将其 CSS/TSX/算法实现拷贝进 TwinUI，避免影响未来独立开源许可。

## 3. Mapbox Studio / Assembly：地图工作台的空间组织

证据：B Mapbox Studio 官方 Interface 文档；A mapbox/assembly SHA 2e10d1416890e28677627cf64f442238a015a07f 的公开 CSS 及示例。此前 OpenDesign Mapbox 官网参考为深色，当前该条目的完整 pack 未取到；不将 Assembly CSS 当作 Studio 产品实际内部源码，也不把官网营销布局当成地图工具布局。

### 3.1 地图优先的布局

Studio 官方资料描述左侧图层面板、左下底图/导入设置、中央地图、顶部样式工具。图层筛选、可见性、顺序和类型由数据/状态决定。地图样式与控件分离。

Assembly `docs/examples/sidebar-apps.md` 展示两种组织：独立占位的全高侧栏，以及覆盖地图的浮动侧栏。后者用外层非交互、实际面板可交互的方式控制指针事件；面板内容独立滚动，在窄视口切换到底部占位。`docs/examples/legends.md` 展示分段色带、标签对齐、紧凑图例，非为图例加装饰。

迁移：TwinLayout 的 L01/L03 保持已有 slot 和状态；可做 2 套 Scientific Pro 组合示例（双侧悬浮和单侧分析）。面板边界使用白底/细线/弱阴影，地图事件不被透明容器拦截。图例与地图工具栏相邻且不相互遮挡；底部时间轴不覆盖比例尺/地图版权。

### 3.2 控件尺度与可访问性

Assembly 官方文档采用 6px baseline，与 Column / Metabase 的 4/8px 节奏不同；`src/preset/layout-scales.js` 将间距、gutter、gap 等规则集中生成；`src/preset/colors.js` 按控件颜色适用性筛选并为交互生成状态；`src/preset/base.css` 有 reset、focus-visible、reduce-motion 及字体声明。

迁移：不引入第二套 spacing 标准；TwinUI 保留 4px 基准，图标 16px，工具按钮 32/36px，紧凑组之间有 1px 分隔。图标按钮必须有可访问名称与 Tooltip，键盘焦点不得被地图边框遮挡，弹窗与拖动操作隔离。图层树状态明确区分展开、勾选、选中和不可用。图例色带由数据语义驱动，单位、边界、缺测标识完整。

不迁移：Mapbox token、SDK、在线瓦片、账号、图标和品牌资源。本轮只写通用 Vue 控件，不访问付费服务或要求 API Key；Assembly 仅作为工程原则参考，未核实完整许可前不 vendoring。

## 4. The Pudding：科学叙事与专题数据表达

证据：C OpenDesign The Pudding 规范（2026-06-02 历史收录）；B 公共首页；A the-pudding/website SHA e793de363a6619bf73db88077a8fe385c08d532c。

`properties/color.json`、`properties/font-size.json` 以结构化数据定义中性灰阶与字号；`src/styles/variables.css` 是生成产物；`src/styles/app.css` 用语义颜色变量、3px radius、不同语义字号、独立 z-index 和动效时长；`reset.css` 包含可读性、tabular numbers、输入焦点及以横向线组织表格的规则。README 说明 Svelte/Style Dictionary 的 CSS/JS 一致性做法，并特别限制其 logo/字体的复用。

迁移：图表和专题页面应先组织叙事层次（标题、单位、结论、时间、来源），再选择颜色；数据表达所需的彩色不等于 UI 装饰。采用机器可读 tokens 作为 CSS 与 ECharts 共同来源。专题场景可增加无边框图表区、比较视图、趋势注释。时间轴可将当前时次、总范围、播放状态和事件标注清楚显示。

不迁移：新闻杂志的大胆衬线标题、倾斜元素、贴纸、强对比的文章彩卡、复杂滚动叙事、字体/Logo。保留数据表达逻辑，而非照搬出版网站视觉。The Pudding 使用 Svelte，本项目继续 Vue3，不复制任何第三方实现。

## 5. 四者融合规则（原创设计决策 D）

| 角色 | 主要参考 | 冲突裁决 |
|---|---|---|
| 基础视觉与标题 | Column | 不使用营销版式；统一科研中文排版、细边界 |
| 指标/图表/表格与表单 | Metabase | 紧凑但有呼吸感；2–4px 圆角而非照搬 12px |
| GIS 场景、图层、工具条与色带 | Mapbox Studio/Assembly | TwinUI 4px 间距与引擎无关交互契约优先 |
| 科研专题/数据叙事 | The Pudding | 不引入杂志装饰；只保留数据层次与注释 |

一套应用的基调以 Column 的中性表面为主，Metabase 补足数据控件，Mapbox 补足地图组织，The Pudding 补足专题表达。不能把四个网站的品牌色、字体、圆角简单拼在一起。Scientific Pro 是统一的原创系统。

## 6. 实际采样仍欠缺的证据（NOT_RUN）

当前环境不能对上述网站进行直接浏览器网络采集；OpenDesign 四个 manifest/pack 的直接读取失败；Column 原站内部组件和 Mapbox Studio 内部源码未公开核验。Antigravity 可在正常访问公开网页的环境中选择 2–3 个代表页，使用 DevTools/Playwright 只读提取已渲染 DOM 的计算样式、边框、字体、间距和交互状态，记录 URL、时间、viewport、selector 语义、截图；不可绕过登录、付费或风控。若访问受限，记录 UNAVAILABLE，使用当前证据继续候选设计，禁止用推测伪造实测。
