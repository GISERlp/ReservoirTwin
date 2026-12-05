# ReservoirTwin × TwinUI

黄河上游智慧水库数字孪生平台（ReservoirTwin）及其独立公共组件库（TwinUI）。

> **当前阶段**：统一开发分支 `dev`（P0–P2 已验收，P3 动效与切换验证已完成待人工 Gate，并已落地黄河上游 OpenLayers 流域工作台、Three.js 虚拟枢纽与九甸峡 Copernicus DSM 地形试点）。遵循“先公共 UI、大屏布局框架与双层业务交互，后三维双引擎与真实数据接入”的工程路线，当前尚未包含后端服务、水动力计算、真实设备控制或生产视频流，全部占位或缺失实测均显式标注 `DEMO` 或 `— / 待接入`。

## 设计体系（双系列完全隔离）

- **正式业务主页面基线**：**Industrial HUD（工业科技系列）**
  - 4 套深色工业专属主题：`industrial-hud`（默认）、`emerald-hydro`、`tactical-amber`、`dark-glass`（严格剔除浅色实景 `light-glass` 与科研要素）。
  - 2 套工业与监测 ECharts 视觉方案：`Industrial HUD` 与 `Professional Monitoring`。
- **独立科研系列**：**Scientific Pro（现代科研系列）**
  - 完全独立的浅色科研与 GIS 工作台设计语言（`scientific-pro-blue`，WCAG AA ≥ 4.5:1 强调色校验），与工业系列各自独立存储主题与预览作用域。
  - 2 套科研与监测 ECharts 视觉方案：`Scientific Visualization` 与 `Professional Monitoring`。

## 核心业务路由与独立开发者中心（双进程彻底拆分）

- **正式业务端（默认 `:5173`，`npm run dev` / `npm run dev:app`）**：仅挂载两条正式业务主路由，严格锁定 `Industrial HUD` 深色系列（`H-11 telemetry-circuit` 顶栏、`full` 光效、`symmetric` 脉冲），不包含 Studio 路由，并自动清理或屏蔽旧版 `localStorage` 中的浅色主题污染：
  - `/overview`：黄河上游 OpenLayers 工作台，含卫星底图、工程名录和天气。`/overview?map=taohe` 打开洮河 Cesium 地图，`/overview?demo=1` 打开 P2/P3 基线总览。
  - `/reservoir/:reservoirId`：单体水库数字孪生，支持 `mode=monitor|video|simulation` 和 `scene=reservoir|engineering`。从流域工作台进入 `scene=virtual` 时加载 Three.js 虚拟枢纽，可切换视角、独立开关闸和查看构件档案。
- **组件资源中心（独立进程 `:5174`，`npm run dev:studio`）**：仅运行 `/dev/twin-ui` **TwinUI Studio** 双系列开发者中心（网站壳层与交互控件固定纯白风格、全局搜索 `Ctrl+K`、Vue SFC 源码同步、单图案例与独立主题工坊），与业务端进程彻底分离，生产构建 100% 自动剔除。

## 目录结构

```text
ReservoirTwin/
├── .nvmrc                          # 锁定 Node.js 版本（NVM 自动识别）
├── AGENTS.md                       # 工程代理开发与合规约束
├── README.md
├── docs/                           # 后续后端架构、真实数据融合与 Codex 交付指南
├── ReservoirTwin_Handoff_20261130/ # 原始需求与设计交接资料（只读基准）
├── reports/                        # 分阶段验收报告、许可证审计与实拍截图证据（p0..p3、流域与模型试点）
└── frontend/                       # Vue 3 + TypeScript + Vite 前端工程
    ├── src/
    │   ├── app/router/             # 两条正式业务主路由 + dev-only Studio 路由
    │   ├── twin-ui/                # 独立公共组件库（禁止导入业务层与 3D 引擎）
    │   ├── playground/             # TwinUI Studio 双系列开发者中心（生产构建排除）
    │   ├── components/             # 业务层测试场景适配器等通用业务组件
    │   ├── views/                  # BasinOverviewView (L01) / ReservoirTwinView (L02)
    │   ├── stores/                 # Pinia 壳层与业务导航/联动状态
    │   └── types/                  # 领域与场景契约
    └── tests/                      # Vitest 单元测试 + Playwright 全链路浏览器验收
```

## 快速开始与验收命令

环境要求：Node.js `22.x`（推荐使用 NVM 读取 `.nvmrc`）+ `npm`。

```bash
cd frontend
npm ci
npm run dev                  # 独立启动 ReservoirTwin 正式业务端 (:5173，不含 Studio)
npm run dev:studio           # 独立启动 TwinUI Studio 组件资源中心 (:5174)
npm run typecheck            # vue-tsc 类型检查
npm run test                 # Vitest 单元测试与组件运行时验证
npm run build                # 生产构建（自动排除 /dev/twin-ui Studio）
npm run audit:licenses       # 依赖许可证合规审计
npm run test:smoke           # P0 正式业务路由与生产隔离 smoke
npm run test:smoke:p1        # P1 工业顶栏与核心组件回归
npm run test:smoke:p1.1      # P1.1 视觉打磨与性能压测回归
npm run test:smoke:scientific# P1.2A Scientific Pro 回归
npm run test:smoke:p1.3      # P1.3 Studio 双系列架构与隔离回归
npm run test:smoke:p2        # P2 双层正式业务全链路交互与录像验收
npm run test:smoke:p3        # P3 动效、切换、性能与录像验收（先运行 build，需 Chrome 和 FFmpeg）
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
