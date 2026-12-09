# P0 — 工程初始化与最小验证（当前执行）

目标：建立可持续开发的轻量前端底座，不填充完整业务。输入：README、AGENTS、设计清单、docs 01–08。

1. 检查本地仓库路径、git remote/status/branch、Node/包管理器、当前文件。目标仓库 GISERlp/ReservoirTwin；不存在时报告阻塞，禁止猜路径或修改旧仓库。工作分支按已有规范；无规范建议 `feature/p0-twinui-foundation`。
2. 记录可参考 AnyBasin/EcoTwin 的实际可读版本、路径及模块；无访问权限不阻断独立工程。禁止直接复制未审查代码。
3. 初始化 Vue3/TS/Vite/Router/Pinia；必要时兼容 Element Plus、ECharts/vue-echarts；DataV、GSAP、Lucide 按需做最小验证，许可与包关系确认。先定基础锁文件，不提前安装大量依赖。
4. 创建 `twin-ui` 基本目录及 tokens、最小 TwinHeader/TwinPanel 验证组件、Studio 入口与两条主路由的空壳。使用真正 HTML/CSS/SVG 及可交互组件；DEMO 占位不伪造数据。
5. 验证首个工业风面板和对称悬浮最小布局，不能使用整页背景图；记录与 H01/A01 的视觉差距。P1 完善，不要求 P0 全部组件完成。
6. 建立类型检查、生产构建、基础 unit test、浏览器 smoke test；开发预览入口生产排除。输出实际命令、退出码、截图、依赖许可证表和待办。

## Gate P0

必选：仓库安全检查、安装/锁文件、运行/构建/typecheck、基础测试、两路由可打开、Studio预览可访问（仅dev）、tokens加载、没有未授权数据或模型。可选：DataV兼容性、GSAP许可/动效技术小试验；若失败使用替代方案并报告。Cesium/Three完整集成放P4，不提前引入真实场景资产。按 `reports/STAGE_REPORT_TEMPLATE.md` 报告并 STOP。
