# ReservoirTwin × TwinUI 工程交接包

版本：Handoff v1.0 | 基准日期：2026-11-30（本轮讨论） | 状态：设计方向已确认，工程未验收

这是交给 Antigravity / Codex 的可执行交接资料，不是项目源码、不是甲方验收文档，也不是数据产品。推荐解压到 ReservoirTwin 仓库的 `handoff/2026-11-30/`，或作为只读参考目录放在仓库旁边。不要覆盖已有代码、README 或 AGENTS.md；先核实仓库和工作树。

## 5 分钟开始

1. 打开 `START_HERE.md`，把其中的启动指令交给 Antigravity。
2. 阅读 `AGENTS.md`（作为建议约束，与仓库已有指令比对后采用）和 `docs/01_PROJECT_SCOPE.md`。
3. 打开 `design/CONTACT_SHEET.jpg`，重点查看 A01/A02 原图与 H01–H05 原图；R01–R05 为用户认可的外部样式。
4. 阅读 `docs/02_UX_AND_NAVIGATION.md`、`docs/03_VISUAL_SYSTEM.md`、`docs/04_FRONTEND_ARCHITECTURE.md`、`docs/05_TWINUI_CATALOG.md`。
5. 按 `tasks/P0_BOOTSTRAP.md` 执行；每阶段通过 Gate 并人工确认后才能进入下一阶段。

## 交付结构

- `START_HERE.md`：复制给 Antigravity 的完整首阶段任务。
- `AGENTS.md`：AI 开发约束模板，包含允许/禁止及 STOP。
- `docs/01_PROJECT_SCOPE.md`：项目定位、业务边界、决策记录。
- `docs/02_UX_AND_NAVIGATION.md`：两主界面、模块、导航、交互规范。
- `docs/03_VISUAL_SYSTEM.md`：工业 HUD 风格、主题、适配与动效规范。
- `docs/04_FRONTEND_ARCHITECTURE.md`：选型、目录、数据与引擎接口边界。
- `docs/05_TWINUI_CATALOG.md`：组件类别、首批清单、六种布局候选、展示中心。
- `docs/06_ROADMAP_AND_QA.md`：阶段计划、测试、验收门与风险。
- `docs/07_RESOURCE_REGISTER.md`：外部设计资源、许可与参考来源说明。
- `docs/08_DECISION_LOG.md`：讨论决策与仍待确认项，后续维护。
- `tasks/`：P0–P5 执行任务卡，P6 后续范围仅规划。
- `schemas/`：建议接口与主题配置样例（非已实现代码）。
- `reports/`：阶段报告与资产授权核查模板。
- `design/`：21 张原始参考/设计图，索引与校验清单。

## 关键冻结点

1. 两个主页面：流域综合态势、单体水库数字孪生；单库三个平级业务模式：运行监测、视频监控、虚拟仿真。
2. 先完成 TwinUI、大屏布局框架和动态渲染切换，再接真实三维与业务；先 UI、后内容。
3. Industrial HUD 为当前默认视觉方向；保留浅色玻璃、深色玻璃、霓虹边框、Grafana工业图表为可选样式维度。
4. Cesium负责流域/库区，Three.js负责精细枢纽；WebGPU可选验证、WebGL2兜底，不做双引擎同屏深度融合。
5. 当前仅可视化仿真，不接真实水库控制，不做水动力洪涝、联合调度、风险范围预测。
6. UI设计图数据是 DEMO，真实业务数据与资产待甲方提供。所有外部素材和依赖须核对许可。

## 状态声明

仓库目标为 `GISERlp/ReservoirTwin`（拟 Private、main）；此前已给 Dots 创建指令，本交接时未确认 Dots 是否创建成功。此包未提交 GitHub、未运行项目构建，也未声称组件已经开发。UI-01 六种布局是候选规划，不是已生成的六张独立图。本文档优先整合本次讨论，新增的实现建议及数值门槛均可经用户验收调整。
