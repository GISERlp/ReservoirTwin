# Antigravity 启动指令：P1.2A Scientific Pro 浅色设计专项

请在 ReservoirTwin 工程中完整阅读本交接包，尤其 DESIGN.md、docs/01_SOURCE_AUDIT.md、docs/02_COMPONENT_MAPPING.md、docs/03_ARCHITECTURE.md 和 tasks/P1_2A_SCIENTIFIC_PRO.md，并实际查看 references/REJECTED_light_glass.png。

本任务是 TwinUI 浅色设计语言的独立建设，不是改变 Industrial HUD 颜色，不是重新开发 ReservoirTwin 业务页面。保留现有深色视觉、所有已实现组件与 API；旧 `light-glass` 作为兼容主题保留，不应自动迁移已有用户配置。

当前工作只执行 P1.2A：设计体系基础、3 种浅色顶栏候选、4 种面板容器候选、3 种标题方式、基础交互/指标/图表/GIS 样板和 L01/L03 组合验证。先核查最新本地分支与测试，再根据本包实现原创 Vue/CSS 组件。不要照抄参考网站或 AGPL 源码，不要导入第三方品牌、图标、字体或截图作为生产素材。不得因改造浅色而回归深色样式。

先在 Studio 里给出真实可交互的候选样式、参数、代码和组合预览，再由用户决定哪些风格继续完善。P1.2B 仅是后续计划，不在本轮授权中。

按 tasks/P1_2A_SCIENTIFIC_PRO.md 执行测试和交付。记录实际 Git SHA、环境、截图、数据质量、问题及测试证据，不虚报任何未执行项。未经用户确认不得推送远程、公开仓库、发布 npm 包或进入 P2。完成 A Gate 后 STOP，等待人工视觉验收。
