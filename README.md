# ReservoirTwin

黄河上游智慧水库数字孪生平台（ReservoirTwin）。公共 UI 组件库（`@reservoirtwin/twin-ui`）及组件资源中心（`TwinUI Studio`）已独立拆分至开源仓库 [GISERlp/TwinUI](https://github.com/GISERlp/TwinUI)，本仓库仅作为纯业务单网站运行（默认端口 `:5180`）。

> **当前阶段**：统一开发分支 `dev`（已完成前后端垂直闭环：FastAPI `:8090` + PostgreSQL 16 `:5433` + Nginx 静态空间资产 `:8089`；接入 9 座黄河上游 1:1 实景三维水库、全 9 站 H-A-V 库容曲线与玛尔挡 26F 在线径流预测与调度推演引擎）。遵循严格科学口径：禁止虚假监测/告警、禁止对缺测补零、禁止真实设备控制。

## 核心业务路由（纯单业务网站）

- **正式业务端（默认 `:5180`，`npm run dev`）**：仅挂载两条正式业务主路由，严格锁定 `Industrial HUD` 深色工业系列，不包含 Studio 路由：
  - `/overview`：黄河上游流域总览工作台（OpenLayers 2D ↔ Cesium 3D World Terrain，支持 4 套底图切换、无限制缩放、工程名录与天气）。
  - `/reservoir/:reservoirId`：单体水库数字孪生，支持 `mode=monitor|video|simulation` 平级切换（中央 3D 场景不卸载），按设施自动分流至 9 座 1:1 实景 DEM 大坝或通用虚拟枢纽。
- **公共组件库依赖**：通过 `@reservoirtwin/twin-ui`（默认引用同级目录 `../TwinUI/packages/twin-ui`）引入组件与 Industrial HUD 主题。新环境克隆时请先将 [TwinUI](https://github.com/GISERlp/TwinUI) 克隆至同级目录并执行 `npm install && npm run build:lib`。

## 目录结构

```text
ReservoirTwin/
├── .agent/                         # Agent 长期背景 (context.md)、当前交接 (handoff.md) 与知识切片索引
├── .nvmrc                          # 锁定 Node.js 版本（22.23.5，NVM 自动识别）
├── AGENTS.md                       # 工程代理开发、目录边界与合规约束（Antigravity / Codex 共用）
├── README.md
├── data/                           # 仅跟踪 data/README.md 登记台账；本地原始建模包与站点参考资料 gitignored
├── docs/                           # 正式文档（架构指南及 docs/handoff/ 历史需求与设计交接归档）
├── src/
│   ├── app/frontend/               # Vue 3 + TypeScript + Vite 前端工程（与模板 src/app/ 对齐）
│   │   ├── src/
│   │   │   ├── app/router/         # 两条正式业务主路由 + dev-only Studio 路由
│   │   │   ├── twin-ui/            # 独立公共组件库（禁止导入业务层与 3D 引擎）
│   │   │   ├── playground/         # TwinUI Studio 双系列开发者中心（生产构建排除）
│   │   │   ├── components/         # UnifiedSceneHost、VirtualDamPreview 等业务组件
│   │   │   ├── engines/            # OpenLayers 2D、Cesium 3D、Three.js 1:1 实景/虚拟大坝适配器与底图配置
│   │   │   ├── views/              # 流域总览 (L01) / 单体水库三态工作台 (L04)
│   │   │   ├── stores/             # Pinia 壳层与业务导航/联动状态
│   │   │   └── types/              # 领域与场景契约
│   │   └── tests/                  # Vitest 单元测试 + Playwright 全链路浏览器验收
│   └── workflow/                   # （按需新建）后续新站点建模与数据预处理流水线
├── reports/                        # 分阶段 Gate 验收报告、许可证审计与实拍截图证据（仅放验收证据）
└── runtime/                        # 本地过程产物（runs / tmp / backup / 待删暂存，Git 忽略）
```

## 快速开始与验收命令

环境要求：Node.js `22.23.5`（推荐使用 NVM 读取 `.nvmrc`）+ `npm`。

```bash
# 1. 先确保同级 TwinUI 组件库已构建（首次克隆时执行一次）
cd ../TwinUI
npm install && npm run build:lib

# 2. 启动 ReservoirTwin 前端单业务网站
cd ../ReservoirTwin/src/app/frontend
npm install
npm run dev                  # 启动 ReservoirTwin 正式业务端 (:5180，纯单网站)
npm run typecheck            # vue-tsc 类型检查
npm run test                 # Vitest 业务、路由与三维场景单元测试
npm run build                # 生产构建
npm run audit:licenses       # 依赖许可证合规审计
npm run test:smoke:route-a   # Route A 统一 2D/3D/实景大坝与单库三态全链路验收
```

新克隆请先在仓库根目录按[流域数据来源与重建说明](reports/upper-yellow-river/data-sources.md)生成本地 GeoJSON、工程名录和 SQLite，再构建或启动黄河上游工作台。只验收 P2/P3 基线时可访问 `/overview?demo=1`。洮河地图中的九甸峡 Blender 模型可按[模型接入说明](reports/jiudianxia-white-model-20261202/THREE_INTEGRATION.md)从本地资产导出，黄河上游的虚拟枢纽由前端生成。[虚拟枢纽验收](reports/upper-yellow-river/virtual-inspection/README.md)

## 路线状态

- [x] **P0**：工程初始化、设计 tokens、最小 Industrial HUD 验证与双路由骨架（已合并交付）
- [x] **P1 / P1.1**：13 款工业顶栏与 UI-01–UI-12 全套 Industrial HUD 公共组件与动效库
- [x] **P1.2A / P1.3**：独立 Scientific Pro 科研系列与 Studio 双系列开发者中心（网站白色控件与主题解耦）
- [x] **P2**：双层正式业务大屏、状态恢复与场景占位（2026-12-02 人工验收通过）
- [ ] **P3**：M01–M08 动效实验室、切换与性能验证（开发与自动化验证已完成，待人工 Gate 确认，见 [P3 验收报告](reports/p3/P3_STAGE_REPORT.md)）
- [ ] **P4**：Cesium / Three.js 双引擎适配器与统一 `SceneHost`（前置试点已完成：OpenLayers 黄河上游、Cesium 洮河、Three.js 虚拟枢纽与九甸峡 DSM 地形试点；待收拢统一）
- [ ] **P5**：双引擎集成与联调 QA 验收
- [ ] **P6**：甲方真实数据、视频与三维模型接入（需另立授权与指令）
