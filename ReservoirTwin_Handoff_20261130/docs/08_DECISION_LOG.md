# 08 决策记录与交接状态

日期：2026-11-30；仅整理本轮项目讨论。状态：CONFIRMED = 用户明确确认或采纳方向；RECOMMENDED = 讨论建议待实现验证；OPEN = 未获得事实/授权；EXCLUDED = 暂不纳入。

| ID | 状态 | 决策 |
|---|---|---|
| D01 | CONFIRMED | ReservoirTwin 面向实时监测数据库、实景复现、视频、泄洪视觉演示；暂不做水动力洪涝。 |
| D02 | CONFIRMED | 采用选定两张主界面A01/A02作为布局依据，低耦合高内聚、少嵌套。 |
| D03 | CONFIRMED | 先自研公共UI、大屏布局框架与动态切换，再填内容。 |
| D04 | CONFIRMED | 认可R01–R05的参考风格，ECharts UI图表设计可用。 |
| D05 | CONFIRMED | 最新工业硬核科技风方向（H01–H05），少圆角、硬朗。不是每个图内菜单的认可。 |
| D06 | RECOMMENDED | 两主路由、单库3平级模式；空间场景与业务解耦。 |
| D07 | RECOMMENDED | Vue3 + TS + Vite + Pinia + Element Plus + ECharts，DataV装饰可替换，GSAP按需。 |
| D08 | RECOMMENDED | Cesium流域/库区、Three枢纽，WebGPU试验，WebGL2回退；不做双引擎同屏融合。 |
| D09 | RECOMMENDED | TwinUI先内部库、Studio开发页；稳定后独立仓库/npm。 |
| D10 | RECOMMENDED | 六种布局模板、12个首批组件、12个设计批次；数量非硬指标。 |
| D11 | OPEN | GISERlp/ReservoirTwin 创建状态；此前Dots 指令已给出，未验证结果。 |
| D12 | OPEN | 甲方水库名录、工程模型、监测数据、摄像头接口、更新频率及部署条件。 |
| D13 | EXCLUDED | 复杂调度、风险计算、真实控制、UE5、全套GoView、无授权外部素材。 |
| D14 | OPEN | 六张UI-01独立高清模板尚未生成；先从已确认参考图和候选布局定义做逐批验证。 |
| D15 | OPEN | 实际依赖版本、兼容性、性能与许可；P0真实验证。 |

之后每轮更新：日期 / 决策编号 / 原因 / 受影响文件 / 用户确认 / 版本或commit / 是否需要回滚。不要覆盖历史记录。
