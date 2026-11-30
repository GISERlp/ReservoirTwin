# P1 — TwinUI 首批布局与组件（须 P0 Gate）

先做 UI-01。打开 A01/A02/H01–H05 原图对照，提供 L01/L02 高保真真实布局，留出中心场景、等高侧栏、标题、工具栏等通用插槽。L03–L06 作为可选候选展示，经用户筛选后实现，不虚称六张独立模板已经定稿。样式细节按 H 图，功能布局按 A 图。

实现 docs/05 首批公共组件（分批，优先 TwinLayout/Header/Panel/Toolbar/Switcher/Metric/Status/Chart），依赖方向单一，Props/Events/Slots 文档。Studio 提供可调主题、边框、参数、动效、复制 Vue 调用示例；组件预览与实际代码一致。DataV只用于适配层，能用 CSS/SVG 优先自研。ECharts先做 C01/C03/C04/C05/C06/C08，再逐步扩展。

交付：组件目录、设计 tokens、演示案例、组件 API、不同状态及尺寸截图、视觉差距清单。不得直接复制图片为背景，不引入水库业务逻辑。实际浏览器让用户选风格后冻结 variant；未确认的继续标候选。构建、测试和布局验收通过后 STOP。
