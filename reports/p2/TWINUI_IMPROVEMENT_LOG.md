# TwinUI 公共组件、工程进程拆分与 Studio 协同优化记录（P2 阶段）

本阶段遵循“**实际业务需求驱动 TwinUI 公共层与工程架构补足 -> 保持向后兼容 -> 同步 Studio 文档/示例 -> 增加单元测试 -> 回到业务页验证**”的双线开发闭环，未将任何水库业务字段写入 `frontend/src/twin-ui/`。

## 1. 业务进程 vs Studio 进程彻底隔离与主题防护

| 文件 | 变更内容 | 向后兼容性验证 | 触发问题 |
| :--- | :--- | :--- | :--- |
| [vite.config.ts](file:///D:/a_lp/ReservoirTwin/frontend/vite.config.ts) & [package.json](file:///D:/a_lp/ReservoirTwin/frontend/package.json) & [vite-env.d.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/vite-env.d.ts) | 注入 `__APP_RUNTIME_TARGET__`（`'app'` / `'studio'` / `'combined'`）：<br>- `npm run dev` / `dev:app`（`--mode app --port 5173`）只启动 ReservoirTwin 正式业务端。<br>- `npm run dev:studio`（`--mode studio --port 5174`）独立进程运行 TwinUI Studio。 | 不带 `--mode` 的 `vite`（如历史 P0–P1.3 单进程烟测脚本）默认 `'combined'`，确保全部已有历史脚本零回归。 | 避免正式项目与 TwinUI Studio 共用单一开发进程及互相干扰路由/缓存。 |
| [router/index.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/app/router/index.ts) & [main.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/main.ts) | 1. `--mode app` 与生产构建仅挂载 `/overview` 与 `/reservoir/:reservoirId`，完全不注册 `/dev/twin-ui`。<br>2. `--mode studio` 将 `/` 重定向到 `/dev/twin-ui`。<br>3. 业务启动清理 `localStorage` 中残留的 `light-glass` / `scientific-pro` 记录，路由 `beforeEach` 进入非 `devOnly` 路由时强制执行 `applyTwinThemeToDom(INDUSTRIAL_HUD_TOKENS, 'comfortable')`。 | `createAppRoutes` / `createDevStudioRoutes` 导出签名不变；`useTwinTheme` 单测中直调 `initTwinThemeFromStorage` 的历史兼容用例依然通过。 | 解决用户浏览 Studio 后 `localStorage` 污染导致 `/reservoir` 显示白底浅色面板的问题。 |
| [StudioTopNav.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/shell/StudioTopNav.vue) | 当 `__APP_RUNTIME_TARGET__ === 'studio'` 时，顶部跳转按钮指向独立业务端口 `http://127.0.0.1:5173/overview`（新窗口）；`combined` 单服务测试模式下保持 `<RouterLink to="/overview">`。 | `test:smoke:p1.3` 跨路由检测继续通过。 | 双进程拆分后的跨进程快捷浏览体验。 |

## 2. TwinUI 公共层向后兼容增强（`frontend/src/twin-ui/`）

| 文件 | 变更内容 | 向后兼容性验证 | 触发业务场景 |
| :--- | :--- | :--- | :--- |
| [TwinLayout.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/layouts/TwinLayout.vue) | 1. 新增 `showLeft?: boolean` 与 `showRight?: boolean`（默认均为 `true`），支持非法 ID / 全景模式隐藏侧栏。<br>2. `showTimeline && Boolean($slots.timeline)` 为真时，`.twin-layout__toolbar` 自动附着 `.twin-layout__toolbar--raised`，并限定桌面端 `.twin-layout__timeline-dock` 宽度避免 `1366×768` 下工具栏与时间轴交叠。 | 原有 `L01–L06` 调用方行为 100% 不变。`L04` 原生 `#video-float` 已接入 `/reservoir/:reservoirId`。 | 非法 ID 隐藏侧栏、`L04` 悬浮视频窗及 `1366×768` 工具条防遮挡。 |
| [TwinHeader.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/components/TwinHeader.vue) | `.twin-header__wing-tray` 允许适度缩放（`min-width: 0; max-width: 100%; flex-shrink: 1`），保障在 `1366×768` 下 `H-11 telemetry-circuit` 顶栏不与左侧返回/下拉控件碰撞。 | 13 款顶栏（H-01–H-13）中心对齐（`delta = 0px`）与光效保留；`test:smoke:p1` 与 `p2` `headerOverlap=false` 通过。 | 单库 `telemetry-circuit` 顶栏左槽挂接按钮与 `TwinSelect`。 |
| [TwinModuleSwitcher.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/components/TwinModuleSwitcher.vue) | `TwinSwitcherOption` 接口新增可选 `testId?: string`，绑定到 `<button :data-testid="opt.testId">`。 | 原选项结构向后兼容。 | 为单库三大模式页签及场景开关提供稳定选择器。 |
| [TwinPanel.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/components/TwinPanel.vue) | 修复 `collapsible` 在未传 `v-model:collapsed`（非受控用法）时点击无响应的问题（改由内部 `internalCollapsed` 自动切换，`collapsed` 默认为 `undefined` 保持受控兼容）；同时正式业务页面及 Studio 布局模板侧栏统一移除 `collapsible` 上下收缩按钮，仅保留 `TwinLayout` 左右整栏折叠。 | 原受控 `v-model:collapsed` 与单测完全兼容；业务侧栏无无响应按钮。 | 解决用户反馈的侧边栏面板 `^` 上下收缩按钮无反应问题。 |
| [styleRegistry.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/registry/styleRegistry.ts) & [index.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/index.ts) | 新增并导出 `INDUSTRIAL_HUD_THEMES_LABEL`（仅含 4 套深色工业预设），保留 `ALL_THEMES_LABEL` 兼容旧调用方。 | 消除工业文档中的浅色 `light-glass` 列表标签。 | 确保工业 HUD 注册与文档干净隔离。 |

## 3. Studio 与工程文档同步更新

- [registry.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/registry.ts)：全量 28 处工业 HUD 条目 `compatibleThemes` 切换为 `INDUSTRIAL_HUD_THEMES_LABEL`。
- [apiDocs.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/apiDocs.ts)：补充 `TwinLayout.showLeft / showRight` 与 `TwinSwitcherOption.testId` 文档。
- [GuidesView.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/shared/GuidesView.vue)：沉淀通用去业务化“双栏 GIS 业务组合样板”。
- [README.md](file:///D:/a_lp/ReservoirTwin/README.md)：更新至双独立服务端口（`:5173` / `:5174`）、P2 配置（`H-11` / `L01` / `L04`）与全部验证脚本。
