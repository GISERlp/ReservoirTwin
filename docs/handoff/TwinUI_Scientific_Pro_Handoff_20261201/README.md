# TwinUI · Scientific Pro 浅色数字孪生设计体系交接包

版本：v0.1-design-candidate | 日期：2026-12-01 | 阶段：P1.2（建议编号，P1.1 后的独立视觉专项）

本包将用户认可的 Column、Metabase、Mapbox Studio / Assembly、The Pudding 设计参考转化成 TwinUI 的原创浅色组件开发规范。它不是原站克隆，也不是完整原站源码包。当前 Industrial HUD 深色系列继续保留，浅色 Scientific Pro 是与其平行的设计语言，而非工业装甲换色。

## 阅读顺序

1. `START_HERE.md`：直接交给 Antigravity 的启动任务。
2. `docs/01_SOURCE_AUDIT.md`：参考站点与实际公开源码的逐项研究、证据等级、局限。
3. `DESIGN.md`：浅色系列设计基线（颜色、字体、排版、控件、动效、禁用项）。
4. `docs/02_COMPONENT_MAPPING.md`：UI-01 至 UI-12 组件改造与组合样例。
5. `docs/03_ARCHITECTURE.md`：基于当前仓库的非破坏性架构方案。
6. `schemas/scientific-pro.tokens.json`：提议的原创结构化 tokens；不是原站测量值。
7. `tasks/P1_2A_SCIENTIFIC_PRO.md`：实施首批、QA、交付物和 STOP Gate。
8. `tasks/P1_2B_EXPANSION.md`：通过 A Gate 后才可执行的扩展清单。
9. `references/SOURCE_REGISTER.md`：链接、提交 SHA、许可证及来源限制。
10. `references/REJECTED_light_glass.png`：用户当前不满意的浅色截图，仅用于对照。

## 已确认与待确认

- 已确认：不要继续将工业机械装甲套用于浅色 UI；用户认可上述四类参考站的整体气质；保持地图、数据、交互优先；原深色组件不得视觉退化。
- 待确认：Scientific Pro 名称、具体蓝色、轻微圆角大小、3 种首批顶栏、面板细节、紧凑度。本文的规格是可执行的候选初稿，不是人工视觉冻结版。
- 审查基线：ReservoirTwin `feature/p1.1-twinui-visual-polish`，`655d83ae5473ce8702586f6bf6cd5fe69cb473b2`；以用户执行时本地最新版本为准。
- 本包不包含第三方网站源码、品牌资产或字体，不发布任何 npm 包、不修改远程仓库。

## 本次研究局限

通过公开网页和 GitHub 只读工具核对了 OpenDesign 可访问规范、Metabase UI 源码、Mapbox Assembly CSS 与示例、Mapbox Studio 官方界面说明、The Pudding CSS/token 源码和本项目最新分支。未能直接下载 OpenDesign 的 manifest/完整历史包，也不能在当前环境直接启动这些外站浏览器采集实时 computed styles；Column 的未公开组件源码、Mapbox Studio 产品内部源码没有核实。OpenDesign 自身在历史条目中提示模型分析尚未逐项校验。必须把这些未完成项标为 NOT_RUN/UNAVAILABLE，不能声称已经逐像素复刻。首批任务提供可选的合法公开网页现场采样步骤。
