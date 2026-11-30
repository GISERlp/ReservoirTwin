# 设计图片索引（阅读优先级）

本包图片全部来自当前会话中可访问的原始附件与生成图片，按用途重命名并原样复制；`manifest.json` 记录原文件名、分辨率、用途及 SHA-256。`CONTACT_SHEET.jpg` 为缩略图检索索引，不作为实现精度参考。请打开原始大图。

**冲突处理：** 本包正文的业务边界、用户选定的 A01/A02 布局 > H01–H05 最终工业风视觉方向 > R01–R05 用户认可的外部风格 > V01–V07 历史迭代 > C01/C02 初始参考。工业HUD对几何、字体、面板装饰优先；布局和功能以 A01/A02 及文字规范为准。禁止将 H 图里新增的调度、风险、AI识别等误当作一期需求。

H01–H05 是生成式设计图，用户确认“差不多是这个风格”，不是逐项业务验收通过；图片中的水库地图、坝型、设备数、时间、数值、容量、比例尺、风险结果均不是真实资料。A01/A02 是用户之前明确指定的两张布局图，但同样只是概念效果图。外部图片仅限审美参考，不等于获得版权授权；不要复制商标、专有源码、整张界面或当作生产地图。

## 文件清单

| ID | 图片 | 作用 |
|---|---|---|
| A01 | [用户选定的流域布局定稿](01_approved_layout/A01_basin_overview.png) | 布局、信息区域与跳转入口；不是地理或工程数据 |
| A02 | [用户选定的单库布局定稿](01_approved_layout/A02_reservoir_monitor.png) | 布局、场景与状态面板；保留两主页面 |
| H01 | [最终工业HUD风格设计板](02_industrial_hud/H01_design_system.png) | 硬朗切角、字体、配色、组件外观；风格优先 |
| H02 | [最终工业HUD流域总览](02_industrial_hud/H02_basin_overview.png) | 标题、边框、导航外观；额外业务不采用 |
| H03 | [最终工业HUD单库监测](02_industrial_hud/H03_reservoir_monitor.png) | 面板、图表、标签、工程质感；实际数值不采用 |
| H04 | [最终工业HUD视频监控](02_industrial_hud/H04_video_monitor.png) | 视频宫格及控件外观；AI识别、PTZ等功能未确认 |
| H05 | [最终工业HUD虚拟仿真](02_industrial_hud/H05_virtual_simulation.png) | 参数面板、播放控件外观；水动力及风险结果不采用 |
| R01 | [用户认可的浅色实景参考](03_external_references/R01_light_glass.png) | 白色悬浮卡片，精细三维，高亮对象；候选主题 |
| R02 | [用户认可的DataV霓虹边框参考](03_external_references/R02_datav_neon_border.png) | 几何边框和标题结构；参考而非直接复制 |
| R03 | [用户认可的科技HUD大屏框架](03_external_references/R03_hud_layout.png) | 细线、分区、机械结构，避免大量装饰 |
| R04 | [用户认可的深色沉浸式面板](03_external_references/R04_dark_glass.png) | 半透明、弱边框、数据密度适中 |
| R05 | [用户认可的Grafana式工业监测](03_external_references/R05_industrial_charts.png) | 时序、仪表、状态色、进度与阈值 |
| V01 | [上一版综合组件板](04_previous_iterations/V01_design_board.png) | 历史参考，非最新视觉规范 |
| V02 | [上一版流域总览](04_previous_iterations/V02_basin.png) | 历史参考，功能遵循A01与文字规范 |
| V03 | [上一版单库运行监测](04_previous_iterations/V03_monitor.png) | 历史参考 |
| V04 | [上一版视频网格](04_previous_iterations/V04_video_grid.png) | 可参考布局，但不实现虚构AI与事件 |
| V05 | [上一版仿真](04_previous_iterations/V05_simulation.png) | 仅视觉参考；水动力与风险功能排除 |
| V06 | [较早单库视频悬浮模式](04_previous_iterations/V06_video_overlay.png) | 用于场景+视频的布局变体 |
| V07 | [较早参数驱动泄洪界面](04_previous_iterations/V07_gate_demo.png) | 虚拟参数、对比、播放控件参考 |
| C01 | [用户最初提供的流域分布参考](05_initial_references/C01_basin_reference.jpg) | 初始需求示意，不作为GIS数据源 |
| C02 | [用户最初提供的水库场景参考](05_initial_references/C02_reservoir_reference.jpg) | 初始需求示意，不作为工程数据源 |

## 未纳入

- 串题生成的无关手机应用截图全部排除。
- 更早的同场景重复稿不再单独保留；历史迭代只保留对布局或组件有价值的版本。
- UI-01 的六张独立布局模板尚未生成；`docs/05_TWINUI_CATALOG.md` 里的六种布局是待设计/实现的候选定义，不是假定已完成的设计图。
- 外部原始图片网页归属未逐张重新核实；参见 `../docs/07_RESOURCE_REGISTER.md`，未经许可证确认不得将外部素材直接纳入交付应用。
