# TwinUI 全量组件与样式编号清册（P1.1）

> **状态约定**：
> - `Approved`：前期已获人工明确确认并保留（本轮零破坏保护）。
> - `Reviewing`（`PENDING_USER_REVIEW`）：本轮新增或视觉升级，自动化测试全部 **PASS**，等待人工在 TwinUI Studio 审阅选型。
> - 全部样式均原生支持 5 套内置主题：`industrial-hud` / `emerald-hydro` / `tactical-amber` / `dark-glass` / `light-glass`。

---

## 1. UI-01 大屏布局模板（`TwinLayout`）

| 编号 | 样式名称 | 类别 | 适用场景 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `L01` | 对称 GIS 悬浮 (`Symmetric GIS Overlay`) | 主布局 | 流域综合态势（A01 / H02），全屏场景 + 左右等高可折叠栏 | PASS | `Approved`（主推） |
| `L02` | 单库沉浸双栏 (`Single-Entity Dual Rail`) | 主布局 | 单体水库孪生（A02 / H03），支持场景切换与可选底部时间轴 | PASS | `Approved`（主推） |
| `L03` | 单侧轻量 GIS (`Single-Rail Light GIS`) | 候选布局 | 强实景地图优先场景（视野占比 ≥75%） | PASS | `Reviewing` |
| `L04` | 沉浸场景 + 悬浮视频 (`Scene + Floating Media`) | 候选布局 | 视频点位与三维联动场景（画中画悬浮窗） | PASS | `Reviewing` |
| `L05` | 多视频 / 内容网格 (`Multi-Feed Media Grid`) | 候选布局 | 1×1 / 2×2 / 3×2 多画面监控与内容网格 | PASS | `Reviewing` |
| `L06` | 工业监测网格 (`Industrial Telemetry Grid`) | 候选布局 | Grafana 式高密度监测图表工作台 | PASS | `Reviewing` |

---

## 2. UI-02 全局顶部栏（`TwinHeader` — 本轮保护保留）

| 编号 | 变体标识 (`variant`) | 样式名称 | 类别 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `H-10` | `wing-armada` | 冠冕双翼甲板 | 全幅对称科技双翼 | PASS (`delta=0px`) | `Approved` |
| `H-11` | `telemetry-circuit` | 双翼协同光刃 | 全幅对称科技双翼 | PASS | `Approved` |
| `H-12` | `radar-horizon` | 重装指挥双翼台 | 全幅对称科技双翼 | PASS | `Approved` |
| `H-13` | `cyber-turbine` | 冠顶重甲棱镜 | 全幅对称科技双翼 | PASS | `Approved` |
| `H-01` | `reactor-spine` | 反应堆主脊（简约） | 简约居中 | PASS (`delta=0px`) | `Approved` |
| `H-02` | `crown-reactor` | 冠顶反应舱（简约） | 简约居中 | PASS | `Approved` |
| `H-03` | `command-console` | 重装指挥台（简约） | 简约居中 | PASS | `Approved` |
| `H-04` | `horizon-wings` | 展翼流光轨（简约） | 简约居中 | PASS | `Approved` |
| `H-05` | `matrix-beam` | 矩阵光束（简约） | 简约居中 | PASS | `Approved` |
| `H-06` | `minimal-tactical` | 极简战术细轨 | 简约居中 | PASS | `Approved` |
| `H-07` | `left-forge` | 左锻造重甲 | 左锚定分栏 | PASS | `Approved` |
| `H-08` | `chassis-bridge` | 底盘桥分栏 | 左锚定分栏 | PASS | `Approved` |
| `H-09` | `beacon-deck` | 信标甲板 | 左锚定分栏 | PASS | `Approved` |

*保留能力*：`fx="none | subtle | full"` 三档光效 + `pulseMode="single | symmetric | off"` DataV 羽化能量脉冲。

---

## 3. UI-03 工业边框与面板容器（`TwinPanel` + `TwinPanelFrame`）

> 全部采用 `ResizeObserver` 1:1 像素 `viewBox` 渲染与 `pointer-events: none`，无拉伸变形；支持与任意 `T01–T08` 标题解耦组合。

| 编号 | 标识 (`slug`) | 样式名称 | 类别 | 支持边缘流光 | 适用场景 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :--- | :---: | :---: |
| `P01` | `standard-industrial` | 标准工业面板 | 核心容器 | 是 | 精密 1px 直角斜切框 + 对角高光护角，通用大屏主面板 | PASS | `Reviewing` |
| `P02` | `corner-armor` | 四角装甲 | 重装机甲 | 是 | CNC 加厚 L 型护角 + 侧铆钉 + 底部能量条，重装备面板 | PASS | `Reviewing` |
| `P03` | `chamfer-armor` | 斜切重甲 | 重装机甲 | 是 | 非对称左上阶梯翼片 + 双层斜切轮廓，强视觉重心模块 | PASS | `Reviewing` |
| `P04` | `energy-rail` | 能量导轨 | 科技光效 | 是 | 上下分段式高亮光轨 + 可开关边缘能量流光 | PASS | `Reviewing` |
| `P05` | `tactical-reticle` | 战术控制框 | 战术指挥 | 否 | 外置 L 型校准框 + 两侧精密刻度尺 + 顶部锁扣 | PASS | `Reviewing` |
| `P06` | `double-chassis` | 双层机械框 | 重装机甲 | 是 | 内外双描边 + 对称内凹腰槽 + 四角铆钉 + 散热齿格 | PASS | `Reviewing` |
| `P07` | `gis-translucent` | 半透明实景框 | 空间叠加 | 否 | 低遮挡通透框 + 柔雾托底，适配 GIS / 三维实景底图 | PASS | `Reviewing` |
| `P08` | `monitor-dense` | 数据监测框 | 高密监测 | 否 | Grafana 式锐利 1px 结构线 + 顶部高亮指示条 | PASS | `Reviewing` |
| `P09` | `segmented-glow` | 局部高光框 | 科技光效 | 是 | 分段折角 + 右下阶梯斜纹托梁 + 克制局部高亮 | PASS | `Reviewing` |
| `P10` | `minimal-hud` | 极简工业框 | 科研极简 | 否 | 弱边框低干扰骨架 + 四角十字准星，适配浅色/科研 | PASS | `Reviewing` |

---

## 4. UI-04 面板标题与科技分割装饰（`TwinSectionTitle` & `TwinDivider`）

### 4.1 解耦面板标题样式（`T01–T08`）

| 编号 | 标识 (`slug`) | 样式名称 | 类别 | 特点与适用场景 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: |
| `T01` | `nameplate` | 机械铭牌标题 | 结构标题 | 斜切双杠前缀 + 金属铭牌底板 + 右侧斜纹散热格 | PASS | `Reviewing` |
| `T02` | `wing-bevel` | 斜切翼片标题 | 机甲标题 | 对称斜切梯形翼片 + 翼尖光栅，适合高亮/居中模块 | PASS | `Reviewing` |
| `T03` | `double-metal` | 双层金属标题 | 重装标题 | 双棱拉丝钢板 + 顶缘高光棱线 + 铆钉端头 | PASS | `Reviewing` |
| `T04` | `energy-bar` | 纵向能量条标题 | 科技标题 | 左侧发光能量立柱 + 渐变能量底线，紧凑利落 | PASS | `Reviewing` |
| `T05` | `stepped-tech` | 阶梯科技标题 | 机甲标题 | 非对称阶梯折角铭牌 + 底部微斜纹阶台 + 引导线 | PASS | `Reviewing` |
| `T06` | `luminous-rail` | 局部发光底轨标题 | 科技标题 | 克制标题区 + 底部羽化能量轨（可选扫光） | PASS | `Reviewing` |
| `T07` | `clean-industrial` | 简约工业标题 | 极简标题 | 极简斜杠符号 + 清晰字体层级 + 细线底边 | PASS | `Reviewing` |
| `T08` | `monitor-compact` | 数据监测专用标题 | 监测标题 | 单行高密度紧凑结构 + 状态微点锚标 | PASS | `Reviewing` |

### 4.2 工业科技分割线（`D01–D04`）

| 编号 | 标识 (`slug`) | 样式名称 | 适用场景 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `D01` | `tech-line` | 水平科技分割线 | 双端锚点 + 高亮段，通用区块分隔 | PASS | `Reviewing` |
| `D02` | `scale-ruler` | 刻度尺装饰分割线 | 精密主副刻度标尺，仪器/时空基准感 | PASS | `Reviewing` |
| `D03` | `chevron-track` | 斜纹机械导轨分割线 | 45° 斜切机械纹理，重装控制台分隔 | PASS | `Reviewing` |
| `D04` | `energy-beam` | 羽化光束分割线 | 中央柔亮渐隐光束，透明浮层与浅色适配 | PASS | `Reviewing` |

---

## 5. UI-05 按钮、导航及交互控件

| 编号 | 组件名 | 变体 / 规格 | 交互状态覆盖 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `B01` | `TwinButton` | `variant="chamfer"`（斜切工业按钮） | Default / Hover / Active / Selected / Focus / Disabled / Loading | PASS | `Reviewing` |
| `B02` | `TwinButton` | `variant="armor"`（机械装甲按钮，四角护架） | 同上（支持 6 语义色 × 3 尺寸） | PASS | `Reviewing` |
| `B03` | `TwinButton` | `variant="energy-rail"`（能量轨道按钮） | 同上 | PASS | `Reviewing` |
| `B04` | `TwinButton` | `variant="wireframe"`（简约线框按钮） | 同上 | PASS | `Reviewing` |
| `B05` | `TwinButton` | `variant="icon-ring"`（环形科技图标按钮） | 同上（带旋转机械环） | PASS | `Reviewing` |
| `C-SEG` | `TwinSegmented` | 工业斜切分段选择器 | Default / Hover / Selected / Focus / Disabled + 键盘方向键 | PASS | `Reviewing` |
| `C-NAV` | `TwinModuleSwitcher` | 工业标签页 (`tabs`) & 底部模式导航 (`pills`) | 滑动高光指示条 + 完整键盘可达 | PASS | `Approved` |
| `C-SW` | `TwinSwitch` | 工业摇臂状态开关（含双棱抓纹滑块） | On / Off / Hover / Focus / Disabled | PASS | `Reviewing` |
| `C-SL` | `TwinSlider` | 精密刻度工业滑块（支持小数刻度） | Drag / Keyboard / Focus / Disabled | PASS | `Reviewing` |
| `C-CB` | `TwinCheckbox` | 工业斜切复选框（含图层色标与半选态） | Unchecked / Checked / Indeterminate / Focus / Disabled | PASS | `Reviewing` |
| `C-SEL` | `TwinSelect` | 基于 Element Plus `ElSelect` 的工业主题下拉框 | Searchable / Clearable / Disabled / 工业弹层联动换肤 | PASS | `Reviewing` |

---

## 6. UI-06 数据指标卡片与状态标签（`TwinMetric` / `TwinMetricGrid` / `TwinStatusTag`）

| 编号 | `displayStyle` | 样式名称 | 关键视觉特性 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `M01` | `standard` | 基础数字指标卡 | 名称 → 等宽核心数值 → 单位 → 状态/趋势层级清晰 | PASS | `Reviewing` |
| `M02` | `hero` | 大数字核心指标 | 28px 强视觉重心核心数值 + 底部细能量条 | PASS | `Reviewing` |
| `M03` | `icon-kpi` | 图标与数字组合 | 左侧斜切装甲图标框 + 右侧等宽数值与趋势 | PASS | `Reviewing` |
| `M04` | `unit-split` | 数字与单位分离卡 | 数值与单位独立工程铭牌分离，避免长单位挤占 | PASS | `Reviewing` |
| `M05` | `trend-delta` | 变化趋势对比卡 | 强化升降箭头胶囊与相对基线说明 | PASS | `Reviewing` |
| `M06` | `sparkline` | 内嵌微型折线图 | 内置轻量非拉伸 SVG 面积折线 + 末端高亮点 | PASS | `Reviewing` |
| `M07` | `progress` | 横向进度条指标 | 工业刻度分段进度条 + 百分比同步读数 | PASS | `Reviewing` |
| `M08` | `ring` | 环形进度仪表指标 | 精密 SVG 环形圆弧进度 + 中心等宽数值 | PASS | `Reviewing` |
| `M09` | `scale` | 工业 LED 刻度指标 | 12 格分段式 LED 电平刻度指示条 | PASS | `Reviewing` |
| `M10` | `compact` | 多指标紧凑组合 | 高密度列表/网格单行极简紧凑布局 | PASS | `Reviewing` |
| `TAG` | `TwinStatusTag` | `default` / `solid` / `outline` / `bevel` | 强制「颜色 + 图标 + 文字」三重冗余语义 | PASS | `Reviewing` |

*数据严谨性保障*：缺测（`missing`）与无效（`invalid`）一律展示 `—` 绝不补零；高频刷新使用 `tabular-nums` + 可取消 rAF 补间；示例数据明确标注 `DEMO`。

---

## 7. UI-07 ECharts 6 动态图表体系（`TwinChart`）

### 7.1 三套解耦图表视觉方案（`chartTheme`）

| 编号 | `chartTheme` 标识 | 名称 | 核心设计特点 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `CT01` | `industrial-hud` | Industrial HUD（工业科技风） | 随 5 主题实时联动主色 + 虚线网格 + 克制面积渐变 + 末端微脉冲 | PASS | `Reviewing` |
| `CT02` | `professional-monitoring` | Professional Monitoring（Grafana 监测风） | 高辨识监测配色 + 细密实线网格 + 等宽刻度 + 清晰阈值线 | PASS | `Reviewing` |
| `CT03` | `scientific-visualization` | Scientific Visualization（科研分析风） | 色盲友好 Okabe-Ito 出版级色板 + 闭合轴线 + 内向精密刻度 | PASS | `Reviewing` |

### 7.2 全部 16 类图表预设（`C01–C16` — 完整保留并支持实时三套换肤）

| 编号 | 名称 | 类别 | 编号 | 名称 | 类别 |
| :---: | :--- | :--- | :---: | :--- | :--- |
| `C01` | 单系列时序线（阈值 + 缺测断线 + 末端脉冲） | 时序 | `C09` | 时段强度热力矩阵 | 分布 |
| `C02` | 渐变面积趋势图（极值标点） | 时序 | `C10` | 降雨-径流倒置双轴 | 时序 |
| `C03` | 多系列双轴对比线 | 时序 | `C11` | 分类堆叠柱状图 | 对比 |
| `C04` | 工业直角柱状图 | 对比 | `C12` | 阈值区间带监测图 | 遥测 |
| `C05` | 工业分段环形图 | 分布 | `C13` | 动态涟漪散点分布 | 分布 |
| `C06` | 工业分色仪表盘 | 遥测 | `C14` | 阶跃工况状态线 | 遥测 |
| `C07` | 水平排行进度条 | 对比 | `C15` | LED 分段柱状图 | 对比 |
| `C08` | Sparkline 微趋势 | 遥测 | `C16` | 长时序缩放分析窗 (`DataZoom`) | 时序 |

---

## 8. UI-08 数据表格与状态列表（`TwinTable`）

| 编号 | `variant` 标识 | 样式名称 | 适用场景 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `TB01` | `industrial` | 标准工业表 | 常规结构化监测与管理列表 | PASS | `Reviewing` |
| `TB02` | `dense-monitor` | 高密监测表 | 紧凑行高 + 垂直网格线，实时测点密集列表 | PASS | `Reviewing` |
| `TB03` | `segmented` | 分段高亮列表 | 独立悬浮卡片行 + 左侧语义光边，大屏高辨识列表 | PASS | `Reviewing` |
| `TB04` | `equipment` | 设备工况状态列表 | 设备/闸门/测站在线工况台账 | PASS | `Reviewing` |
| `TB05` | `ranking` | 工程指标排行列表 | 前三名阶梯金/银/铜工业徽标排行 | PASS | `Reviewing` |
| `TB06` | `quality` | 数据质量审计表 | 面向缺测/越限/时延核验的清晰状态列表 | PASS | `Reviewing` |

---

## 9. UI-09 GIS 专业交互控件（100% 引擎无关）

| 编号 | 组件名 | 形态 / 能力 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :---: | :---: |
| `GIS-01` | `TwinLayerControl` | `layout="tree \| compact \| pills"`，支持分组折叠、全选/清空、禁用图层提示 | PASS | `Reviewing` |
| `GIS-02` | `TwinLegend` | 连续渐变色带 (`colorbar` 含单位与三段刻度) + 6 种离散符号图例 | PASS | `Reviewing` |
| `GIS-03` | `TwinMapToolbar` | 放大 / 缩小 / 复位 / 图层 / 量测 / 全屏语义动作栏（仅抛语义事件） | PASS | `Approved` |
| `GIS-04` | `TwinBasemapPicker` | 影像 / 矢量 / 地形 / 科研浅色底图切换卡片组 | PASS | `Reviewing` |
| `GIS-05` | `TwinViewPresetBar` | 空间视角预设快捷栏（带快捷键徽标，仅发视角 ID） | PASS | `Reviewing` |

---

## 10. UI-10 时间轴与播放控制器（`TwinTimeController`）

| 编号 | `layout` 标识 | 外观形态 | 共享内核能力 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :--- | :---: | :---: |
| `TM01` | `bottom-bar` | 全宽底部播放控制栏 | 单一 rAF 引擎、`realtime/history/simulation` 语义隔离、倍速、步进、隐藏页自动暂停 | PASS | `Reviewing` |
| `TM02` | `compact` | 嵌入式单行紧凑条 | 同上 | PASS | `Reviewing` |
| `TM03` | `scale-ruler` | 精密工程标尺时间轴 | 10 等分刻度尺 + 滑块 + 进度光条 | PASS | `Reviewing` |
| `TM04` | `floating` | 轻量悬浮播放胶囊 | 适合叠加在三维场景或视频网格底部 | PASS | `Reviewing` |

---

## 11. UI-11 空间标注与信息浮窗（100% 引擎无关）

| 编号 | 组件名 | 形态 / 能力 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :---: | :---: |
| `SP01` | `TwinSpatialMarker` | 4 种形态：`point`（点位）/ `equipment`（设备）/ `metric-bubble`（指标气泡）/ `anomaly`（异常闪烁标识） | PASS | `Reviewing` |
| `SP02` | `TwinCalloutLabel` | 45° 折线 HUD 引导标注卡（`top-right` / `top-left`），含状态徽标与等宽核心读数 | PASS | `Reviewing` |
| `SP03` | `TwinFloatingInfoCard` | 空间点位悬浮详情卡（键值指标、缺测安全渲染、关闭按钮与操作插槽） | PASS | `Reviewing` |

---

## 12. UI-12 公共动态效果库（`TwinMotion` & 动效组合式工具）

| 编号 | 预设 / 工具 | 机制 | 时长 | 降级与安全保障 | 自动化测试 | 人工评审状态 |
| :---: | :--- | :--- | :---: | :--- | :---: | :---: |
| `FX01` | `TwinMotion preset="panel-fade"` | CSS/Vue Transition | 320ms | 垂直上浮 +18px + 透明度淡入，降级动效自动短路 | PASS | `Reviewing` |
| `FX02` | `TwinMotion preset="mechanical-unfold"` | CSS/Vue Transition | 420ms | 顶缘轴心机械舱门展开（scale + clip-path），降级自动短路 | PASS | `Reviewing` |
| `FX03` | `TwinMotion preset="sidebar-slide-left/right"` | CSS/Vue Transition | 300ms | 左右悬浮栏 ±64px 大行程推入滑出 | PASS | `Reviewing` |
| `FX04` | `TwinPanel` 折叠 (`grid-template-rows`) | CSS Grid Transition | 240ms | `0fr ↔ 1fr` 零布局跳动 | PASS | `Reviewing` |
| `FX05` | `useNumberTween` | `requestAnimationFrame` | 360ms | 连续高频触发自动取消前序 rAF，缺测不补间 | PASS | `Reviewing` |
| `FX06` | `TwinPanelFrame` 边缘能量流光 | SVG SMIL | 7600ms | 低频克制；降级动效与 `animated=false` 自动停用 | PASS | `Reviewing` |
| `FX07` | `TwinSectionTitle` 标题底轨扫描 | CSS Keyframes | 5200ms | 可开关；降级动效自动停用 | PASS | `Reviewing` |
| `FX08` | `TwinMotion preset="module-switch"` | CSS/Vue Transition | 240ms | `out-in` 接力横移（左出 -30px → 右进 +30px） | PASS | `Reviewing` |
| `FX09` | `TwinMotion preset="state-fade"` | CSS/Vue Transition | 260ms | 原地零位移纯透明 + 2px 轻柔焦交接（骨架/就绪/异常态） | PASS | `Reviewing` |
