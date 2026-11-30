# 05 TwinUI 组件体系与展示中心

## 1. Studio 定位

提供 `/dev/twin-ui`（或独立开发站，P0评估）展示目录、真实组件预览、交互参数、主题/variant切换、动画播放、复制 Vue 使用代码、API Props/Events/Slots、异常状态演示。后续可评估 Storybook；初期独立 Vue Studio 更轻。正式平台不暴露开发导航。Studio 预览与业务共用同一份源码。

以 H01 设计系统板为首要视觉参考、R01–R05 作各类型参考。不是用简化SVG线框替代工业风设计。先把真实 CSS/SVG、控件样式及动画实现到位，用户浏览器截图验收后再做具体业务。模板只承载通用插槽。

## 2. 设计批次（用户此前认可方向，数量是计划上限/初估）

| 批次 | 内容 | 初估变体 | 优先/参考 |
|---|---|---:|---|
| UI-01 | 大屏布局模板 | 6 | 第一批，A01/A02,H02/H03,R03/R04/R05 |
| UI-02 | 顶部标题栏/全局导航 | 8 | H01–H03 |
| UI-03 | 科技边框/面板容器 | 12 | H01,R02,R03,R04 |
| UI-04 | 面板标题/分割装饰 | 10 | H01,H03 |
| UI-05 | 按钮/标签/开关/选择器 | 12 | H01,H04 |
| UI-06 | 指标卡/数字组件 | 10 | H01,H03,R04 |
| UI-07 | ECharts工业图表 | 16 | H01,R05 |
| UI-08 | 表格/状态列表 | 6 | A01,A02,H03 |
| UI-09 | GIS图层/图例/工具栏 | 10 | A01,A02,H01 |
| UI-10 | 时间轴/播放控制 | 6 | H04,H05,V07 |
| UI-11 | 三维标注/悬浮信息窗 | 8 | A01,A02,H01 |
| UI-12 | 入场/加载/切换等动效 | 8 | docs/03 动效表 |

这不是一次性交付 120+ 个组件的要求。先完成实际会复用的组件，样式变体通过 props/tokens 实现，不凑数。每批生成/挑选高清样式参考 → 实现 → Studio 演示 → 截图与录像 → 用户确认 → 形成稳定版本。无独立图稿时先明确标为候选，不擅自冻结风格。

## 3. UI-01 六种布局候选（待验收，并未生成六张独立定稿）

| ID | 布局 | 插槽与行为 | 参考 |
|---|---|---|---|
| L01 | 对称GIS悬浮 | header/left/right/scene/toolbar，等高左右栏可折叠，全屏场景 | A01,H02 |
| L02 | 单库沉浸双栏 | 同L01，增加可选sceneSwitcher与timeline，业务模式不重建布局 | A02,H03 |
| L03 | 单侧轻量GIS | header、可选left或right面板、点位浮窗，最大化中心 | R01,R04 |
| L04 | 沉浸场景+悬浮视频 | 左分组、中央场景、可定位视频浮窗、右信息 | V06,H04 |
| L05 | 多视频/内容网格 | 左列表、中央可切 1/2×2/3×2 网格、右选中详情、可选时间轴 | H04,V04 |
| L06 | 工业监测网格 | 可伸缩的指标与图表行列，非GIS后台/分析页面模板 | R05,R03 |

L01、L02 是当前 ReservoirTwin 的首要布局，其余是 TwinUI 通用模板，不是增加业务路由。L04/L05 可在单库视频模式切换。L06 后续作为数据工作台参考，不增设一期分析业务。六个模板可共用一个布局容器与配置，避免重复代码。

## 4. 首批 12 个组件建议（可调整命名，但接口要稳定）

| 组件 | 输入/关键状态 | 事件与槽 | 验收 |
|---|---|---|---|
| TwinHeader | title/subtitle/status/theme | left/right/actions | 单一标题栏，适应长标题 |
| TwinPanel | title, variant, collapsible, collapsed, opacity | update:collapsed; header/extra/default/footer | 直角/切角/弱边框，折叠无溢出 |
| TwinMetric | label, value nullable, unit, quality, trend | icon/extra | 空值/过期/长数/小数，单位明确 |
| TwinMetricGrid | columns, gap, items? | default | 伸缩排列、不固定内容 |
| TwinStatusTag | status + label | icon | 正常/关注/异常/离线/未知 |
| TwinTable | columns, rows, rowKey, selectedKey | select/sort; cell slots | 搜索筛选可由业务提供，空/加载/长文本 |
| TwinChart | kind, data/option, theme, loading | error/point-select | resize/dispose、无数据、图例可用 |
| TwinLayerControl | layers, checkedKeys | update:checkedKeys | 分组/禁用/全选（如需），不依赖引擎 |
| TwinLegend | items(color,symbol,label,unit) | default | 图例长标签、明确单位 |
| TwinMapToolbar | actions, activeIds, disabled | action | 地图语义命令，不直接操作引擎 |
| TwinModuleSwitcher | options, modelValue | update:modelValue | 互斥选择、键盘可用 |
| TwinTimeController | time/range/playing/speed | seek/play/pause/reset/speed | 真实/历史/相对时间可标识，独立状态 |

布局组件 TwinLayout、入场/过渡 composables 也属于首期框架，随 UI-01/P3 开发。后续按钮、表单、视频播放器、加载、标注组件按需求扩展。公共层不放真实库名、水位数或 API。

## 5. ECharts 图表体系（工业监测为默认）

ECharts 为唯一主图表引擎，参考 Grafana 图表及 ECharts 官方实例，制作独立 preset，不硬编码截图数据。默认暗色背景、细网格、准确单位/时间、少装饰；平滑线仅视觉可选，不能让测量值变成另一套数据，数据缺测用断线，不默认 connectNulls。可配置轴域和阈值；仪表盘显示明确单位/量程，环形只表达合法占比。多量纲曲线须标对应轴及颜色。

| ID | 类型 | 用途 |
|---|---|---|
| C01 | 单系列时序线 | 水位、流量等 |
| C02 | 渐变面积图 | 蓄量与趋势 |
| C03 | 多系列对比线 | 入流/出流、观测与模拟 |
| C04 | 柱状图 | 降雨与分时统计 |
| C05 | 环形占比 | 分类/在线率 |
| C06 | 仪表盘 | 开度/蓄水率等比例 |
| C07 | 水平条/进度条 | 多指标比较 |
| C08 | Sparkline 微趋势 | 指标卡 |
| C09 | 热力图 | 时段强度 |
| C10 | 降雨-径流组合 | 双轴/降雨倒置按需求 |
| C11 | 堆叠柱 | 分类组成 |
| C12 | 阈值线/区间带 | 监测预警阈值（真实阈值另行确认） |
| C13 | 散点 | 数据关系 |
| C14 | 状态时间线 | 设备历史状态 |
| C15 | 分段条形 | 工业状态分布 |
| C16 | 长时序多窗口/缩放 | 历史监测 |

C01–C10 来自此前讨论；C11–C16 为补充候选，不是用户逐项确认。图表支持可视/隐藏容器恢复、theme换肤、空值和数据更新、单位与 tooltip、明确 DEMO。对大样本采用合理降采样/窗口查询，不能在不告知的情况下改变统计口径。

## 6. Studio 验收操作

用户能在实际浏览器查看完整布局、切换变体、调试参数、看真实组件代码、播放动画并比较三维背景下的效果。每个组件必须能独立运行且有说明；提供亮/暗背景下的关键状态、不同宽度、长中文标题、键盘交互。测试固定 fixture，截图可复现。禁止以 SVG 总览示意或生成图片替代实际组件。
