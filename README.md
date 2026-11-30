# ReservoirTwin × TwinUI

黄河上游智慧水库数字孪生平台（ReservoirTwin）及其可复用工业 HUD 大屏前端公共组件库（TwinUI）。

> **当前阶段**：P0 工程初始化与最小验证（`feature/p0-twinui-foundation`）。遵循“先公共 UI、大屏布局框架与动态交互，后双引擎三维场景与具体业务”的路线，当前不包含后端服务、水动力模型、真实设备控制或生产数据。

## 工程规范与交接基线

- 交接资料根目录：[ReservoirTwin_Handoff_20261130/](ReservoirTwin_Handoff_20261130/)
- 核心约束：[AGENTS.md](AGENTS.md)
- 视觉与布局基准：
  - 两主界面功能布局：`A01`（流域综合态势 `/overview`）、`A02`（单体水库数字孪生 `/reservoir/:reservoirId`）
  - 工业 HUD 默认视觉风格：`H01`–`H05`

## 目录结构（P0）

```text
ReservoirTwin/
├── .nvmrc                         # 锁定 Node.js 版本（NVM 自动识别）
├── AGENTS.md                      # 工程代理开发与合规约束
├── README.md
├── ReservoirTwin_Handoff_20261130/# 原始需求与设计交接资料（只读基准）
├── reports/                       # 阶段验收报告、许可证核查表与截图证据
└── frontend/                      # Vue 3 + TypeScript + Vite 前端工程底座
    ├── src/
    │   ├── app/router/            # 两条业务主路由 + dev-only Studio 入口
    │   ├── twin-ui/               # 独立公共 UI 层（不导入业务/引擎）
    │   ├── playground/            # TwinUI Studio 开发预览中心（生产构建排除）
    │   ├── views/                 # BasinOverview / ReservoirTwin 主路由骨架
    │   ├── stores/                # 最小应用壳状态
    │   ├── types/                 # 数据与场景接口契约（草案对齐）
    │   └── styles/                # 全局基线与主题变量入口
    └── tests/                     # 单元测试与浏览器 smoke test
```

## 快速开始

环境要求：Node.js `22.x`（推荐使用 NVM 读取 `.nvmrc`）+ `npm`。

```bash
cd frontend
npm ci
npm run dev          # 启动开发服务（含 /dev/twin-ui Studio 入口）
npm run typecheck    # vue-tsc 类型检查
npm run test         # Vitest 单元测试
npm run build        # 生产构建（自动排除 /dev/twin-ui Studio 入口）
npm run test:smoke   # Playwright 真实浏览器 smoke test 与多视口截图
```

## 路线状态

- [ ] **P0**：工程初始化、设计 tokens、最小 Industrial HUD 验证组件、两路由骨架与 dev-only Studio（待人工 Gate 验收）
- [ ] **P1**：TwinUI 首批布局与公共组件（UI-01 优先）
- [ ] **P2**：两主界面完整大屏框架与路由/联动
- [ ] **P3**：M01–M08 动效体系与切换实验室
- [ ] **P4**：Cesium / Three.js 双引擎适配器与 SceneHost
- [ ] **P5**：两主界面集成与 QA 验收
- [ ] **P6**：甲方真实数据、视频与三维模型接入（需另立授权与指令）
