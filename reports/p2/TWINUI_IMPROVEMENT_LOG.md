# TwinUI 公共组件与 Studio 协同优化记录（P2 阶段）

本阶段遵循“**实际业务需求驱动 TwinUI 公共层补足 -> 保持向后兼容 -> 同步 Studio 文档/示例 -> 增加单元测试 -> 回到业务页验证**”的双线开发闭环，未将任何水库业务字段写入 `frontend/src/twin-ui/`。

## 1. TwinUI 公共层向后兼容增强（`frontend/src/twin-ui/`）

| 文件 | 变更内容 | 向后兼容性验证 | 触发业务场景 |
| :--- | :--- | :--- | :--- |
| [TwinLayout.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/layouts/TwinLayout.vue) | 1. 新增 `showLeft?: boolean` 与 `showRight?: boolean`（默认均为 `true`），使无效参数或聚焦全屏视图无需包裹多套外框即可隐藏两侧栏。<br>2. 当 `showTimeline && Boolean($slots.timeline)` 为真时，`.twin-layout__toolbar` 自动附着 `.twin-layout__toolbar--raised`（上移至 `bottom: calc(var(--twin-gap) + 128px)`），同时将桌面全屏下 `.twin-layout__timeline-dock` 宽度约束为 `min(580px, calc(100vw - 2 * var(--twin-sidebar-width) - 120px))`（保留 `.twin-layout--contained` 内部预览约束）。 | 原有不传 `showLeft`/`showRight` 的 `L01–L06` 调用方行为 100% 不变。已通过 Studio `LayoutsShowcase` 烟测与 `p2-business-and-sfc.spec.ts` 单元测试验证。 | `/reservoir/invalid-p2-id` 隐藏两侧栏保护；`/reservoir/:id` 在 `1366×768` 下开启历史/仿真时间轴时避免与右下地图工具条重迭。 |
| [TwinHeader.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/components/TwinHeader.vue) | `.twin-header__wing-tray` 由 `flex-shrink: 0` 调整为 `min-width: 0; max-width: 100%; flex-shrink: 1;`，并约束 `.twin-header__left-slot` / 右槽 `min-width: 0`，防止左右侧插槽在 `1366×768` 桌面宽度下向中央挤压标题舱体。 | 全 13 款顶栏（H-01–H-13）桌面对齐精度（`delta = 0px`）与光效完全保留，经 `test:smoke:p1` 与 `test:smoke:p2` `headerOverlap=false` 验证。 | `ReservoirTwinView` `#left` 同时挂载“返回流域”按钮与水库 `TwinSelect` 下拉框。 |
| [TwinModuleSwitcher.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/components/TwinModuleSwitcher.vue) | 在 `TwinSwitcherOption` 接口新增可选属性 `testId?: string`，并在模板 `<button>` 绑定 `:data-testid="opt.testId"`。 | 原有 `{ value, label, badge?, disabled?, icon? }` 结构无需修改，可选择性传入 `testId`。 | 为 `/reservoir/:id` 三个业务模式页签与两个底部场景开关提供稳定自动化测试钩子。 |
| [styleRegistry.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/registry/styleRegistry.ts) & [index.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/twin-ui/index.ts) | 导出 `INDUSTRIAL_HUD_THEMES_LABEL`（仅包含 4 套深色工业预设：`industrial-hud` / `emerald-hydro` / `tactical-amber` / `dark-glass`），保留 `ALL_THEMES_LABEL` 向后兼容。 | 现有调用 `ALL_THEMES_LABEL` 的外部代码无破坏，同时清除工业主题文档中的旧 `light-glass` 标签。 | 确保 Studio 与正式工业 HUD 文档只展示 4 套深色工业主题。 |

## 2. Studio 与工程文档同步更新（`frontend/src/playground/` 与 `README.md`）

1. [registry.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/registry.ts)：将全量 28 处工业 HUD 条目的 `compatibleThemes` 由 `ALL_THEMES_LABEL` 替换为 `INDUSTRIAL_HUD_THEMES_LABEL`。
2. [apiDocs.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/apiDocs.ts)：补充记录 `TwinLayout` 新增 `showLeft / showRight` 属性及 `TwinSwitcherOption.testId` 字段文档。
3. [GuidesView.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/shared/GuidesView.vue)：沉淀源自 P2 正式页面实践但完全去业务化的 `双栏 GIS 业务组合样板（独立 DEMO）` 代码示例与完整 SFC。
4. [README.md](file:///D:/a_lp/ReservoirTwin/README.md)：更新阶段状态至 P2，准确列出 4 套 Industrial HUD 深色主题 + 独立 Scientific Pro 设计语言、Studio 地址及全部 `npm` 脚本（含 `test:smoke:p2`）。
