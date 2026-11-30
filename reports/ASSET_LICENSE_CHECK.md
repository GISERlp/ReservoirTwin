# 依赖与资产许可检查（P0 实测记录）

核查日期：2026-11-30 | 核查分支：`feature/p0-twinui-foundation` | 自动化校验命令：`cd frontend && npm run audit:licenses`

## 1. 前端已安装直接依赖（锁定于 `frontend/package-lock.json`）

| ID | 类型 | 名称 / 来源 URL | 实测锁定版本 | 作用域 | 许可证 | 归属 / 义务 | 当前允许用途 | 状态 |
|---|---|---|---|---|---|---|---|---|
| DEP-01 | 代码 | `vue` (https://github.com/vuejs/core) | `3.5.46` | prod | MIT | 保留版权及许可声明 | 核心框架 | PASS |
| DEP-02 | 代码 | `vue-router` (https://github.com/vuejs/router) | `4.6.5` | prod | MIT | 保留版权及许可声明 | 两主路由与 dev-only Studio 路由 | PASS |
| DEP-03 | 代码 | `pinia` (https://github.com/vuejs/pinia) | `3.0.4` | prod | MIT | 保留版权及许可声明 | 应用壳层与后续域状态 | PASS |
| DEP-04 | 代码 | `element-plus` (https://github.com/element-plus/element-plus) | `2.14.9` | prod | MIT | 保留版权及许可声明 | 通用交互控件（工业 HUD 主题覆写） | PASS |
| DEP-05 | 代码 | `echarts` (https://github.com/apache/echarts) | `6.1.0` | prod | Apache-2.0 | 保留 LICENSE 与 NOTICE | 唯一主图表引擎（P0 已做兼容性验证） | PASS |
| DEP-06 | 代码 | `vue-echarts` (https://github.com/ecomfe/vue-echarts) | `8.3.2` | prod | MIT | 保留版权及许可声明（peerDeps 实测兼容 `vue ^3.3.0` + `echarts ^6.0.0`） | ECharts Vue 3 封装 | PASS |
| DEP-07 | 代码 | `@lucide/vue` (https://github.com/lucide-icons/lucide) | `1.84.0` | prod | ISC | 保留版权声明（替代已弃用的 `lucide-vue-next@1.0.0`） | 工业线性图标 | PASS |
| DEP-08 | 代码 | `vite` (https://github.com/vitejs/vite) | `6.4.6` | dev | MIT | 仅开发/构建期 | 开发服务与生产构建 | PASS |
| DEP-09 | 代码 | `@vitejs/plugin-vue` (https://github.com/vitejs/vite-plugin-vue) | `5.2.4` | dev | MIT | 仅构建期 | Vue SFC 编译 | PASS |
| DEP-10 | 代码 | `typescript` (https://github.com/microsoft/TypeScript) | `5.9.3` | dev | Apache-2.0 | 仅类型检查期 | 静态类型系统 | PASS |
| DEP-11 | 代码 | `vue-tsc` (https://github.com/vuejs/language-tools) | `2.2.12` | dev | MIT | 仅类型检查期 | Vue SFC 类型检查 | PASS |
| DEP-12 | 代码 | `vitest` (https://github.com/vitest-dev/vitest) | `3.2.7` | dev | MIT | 仅测试期 | 单元测试框架 | PASS |
| DEP-13 | 代码 | `@vue/test-utils` (https://github.com/vuejs/test-utils) | `2.6.0` | dev | MIT | 仅测试期 | Vue 组件挂载测试 | PASS |
| DEP-14 | 代码 | `happy-dom` (https://github.com/capricorn86/happy-dom) | `17.6.3` | dev | MIT | 仅测试期 | 单元测试 DOM 环境 | PASS |
| DEP-15 | 代码 | `@types/node` (https://github.com/DefinitelyTyped/DefinitelyTyped) | `22.20.7` | dev | MIT | 仅类型期 | Node 类型声明 | PASS |
| DEP-16 | 代码 | `playwright-core` (https://github.com/microsoft/playwright) | `1.65.1` | dev | Apache-2.0 | 仅浏览器测试期（调用本机 Chrome） | 浏览器 smoke test 与多分辨率截图 | PASS |

- **传递依赖汇总（`frontend/package-lock.json` 共 200 个解析包）**：`MIT (175)`、`ISC (9)`、`BlueOak-1.0.0 (5)`、`Apache-2.0 (4)`、`BSD-3-Clause (4)`、`BSD-2-Clause (2)`、`0BSD (1)`。**零 GPL/AGPL/LGPL/未声明许可包**。

## 2. P0 已评估但未安装的可选候选依赖

| ID | 类型 | 名称 / 来源 | 核查版本 | 许可证 | 评估结论 | 状态 |
|---|---|---|---|---|---|---|
| OPT-01 | 代码 | `@kjgl77/datav-vue3` (npm registry) | `1.7.4` | MIT | `peerDependencies` 未显式约束，且原生 CSS `clip-path` + 自适应 SVG `non-scaling-stroke` 已能更精准、无耦合还原 `H01`–`H05` 工业 HUD 切角边框，**P0 不安装，采用自研原生 CSS/SVG 方案** | PASS（替代） |
| OPT-02 | 代码 | `gsap` (https://gsap.com) | `3.15.1` | `Standard 'no charge' license` (https://gsap.com/standard-license) | **非标准 OSI（MIT/Apache-2.0）许可**（含竞品工具/再分发限制条款）。P0/P1/P2 优先采用原生 CSS / Vue Transition / `requestAnimationFrame`，待 P3 确有复杂时间线需求时再由人工确认是否引入 | OPEN（暂缓） |
| OPT-03 | 代码 | `lucide-vue-next` (npm registry) | `1.0.0` | ISC | npm 实测提示 `Package deprecated. Please use @lucide/vue instead.`，已替换为官方 `@lucide/vue@1.84.0` | PASS（已替换） |
| OPT-04 | 代码 | `cesium` / `three` | — | — | 按路线图延后至 P4 安装与验证，P0 不提前引入 | NOT_RUN（P4） |

## 3. 设计资产、字体与外部项目边界核查

| ID | 类型 | 来源 / 路径 | 版本 | 许可证 / 授权 | 归属 / 义务 | 当前允许用途 | 状态 |
|---|---|---|---|---|---|---|---|
| AST-01 | 设计参考图 | `ReservoirTwin_Handoff_20261130/design/01_approved_layout/` (`A01`–`A02`)、`02_industrial_hud/` (`H01`–`H05`) | Handoff v1.0 | 内部会话生成/确认效果图 | 仅作布局与视觉规范参考 | 内部评审与对照；**未导入 `frontend/src` 或 `frontend/public`** | PASS（仅参考） |
| AST-02 | 外部参考图 | `ReservoirTwin_Handoff_20261130/design/03_external_references/` (`R01`–`R05`) | 原始附件 | 未核实第三方版权 | 未知 | 仅作内部审美参考；**禁止导入前端代码或商用发布** | BLOCKED（禁入代码） |
| AST-03 | 字体 | 系统字体栈（`Source Han Sans SC` / `Noto Sans SC` / `Microsoft YaHei` / `Bahnschrift` / `Inter` / `system-ui`） | 系统内置 | 操作系统自带 | 无需打包商业字体文件 | CSS `font-family` 回退引用 | PASS |
| AST-04 | 图形/图标 | `TwinHeader` 山水几何标志、`TwinPanel` 切角 SVG 框、`DemoSceneCanvas` 网格 | P0 原创 | 本项目原创 | 无第三方限制 | 公共组件与占位画布 | PASS |
| AST-05 | 历史参考仓库 | `GISERlp/anybasin`、`GISERlp/ecotwin-wetland` | 2026-11 远端元数据 | 私有仓库（含历史 OpenFloodLab AGPL-3.0-only vendor 风险） | 仅只读核对 `frontend/package.json` | **零源码复制，未接触任何 vendor 目录与敏感配置** | PASS（合规隔离） |

## 4. 敏感信息检查

- 未提交任何 `.env`、密码、API Key、Token、摄像头真实地址或甲方数据。
- `.gitignore` 已显式排除 `.env*`、`*.pem`、`*.key`、`dist/`、`node_modules/` 及大体积模型/影像/视频文件。
