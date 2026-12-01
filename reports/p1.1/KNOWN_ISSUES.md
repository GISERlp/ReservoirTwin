# TwinUI P1.1 已知问题、待确认项与技术债清单

> 严格区分「自动化验证通过」与「人工最终定稿」，诚实披露本轮未执行项与后续重构建议。

---

## 1. 待人工决策项（`PENDING_USER_REVIEW`）

1. **新增样式最终选型与精简**：
   - `UI-03`（`P01–P10`）、`UI-04`（`T01–T08`、`D01–D04`）、`UI-05`（`B01–B05` 等）、`UI-06`（`M01–M10`）、`UI-07`（`CT01–CT03`）、`UI-08`（`TB01–TB06`）、`UI-09`–`UI-12` 目前在 `styleRegistry.ts` 中统一标记为 **`Reviewing`（待确认）**。
   - 请在 TwinUI Studio（`http://127.0.0.1:5173/dev/twin-ui`）逐项浏览后明确决定：哪些升级为 `Approved`、哪些需要微调细节、哪些需要合并或标记 `Deprecated`。

---

## 2. 未实测项披露（`NOT_RUN`）

1. **10 分钟长时浸泡压测（Soak Test）**：状态 `NOT_RUN`（详见 `PERFORMANCE_REPORT.md` 第 5 节）。
2. **非 Chromium 浏览器引擎（Firefox / Safari）人工目视核验**：当前自动化冒烟基于 Chromium 158（Playwright）；后续开源发布前建议补充跨引擎视觉验证。
3. **高 DPR（1.25× / 1.5× / 2×）物理屏人工微距检查**：当前 Headless 环境 `dpr=1`；所有工业边框已采用 1:1 像素 `ResizeObserver` `viewBox`，理论上对高 DPR 友好，但仍建议在物理高分屏下实眼确认。

---

## 3. 已知技术债与后续建议（本轮依规暂缓，不阻塞 P1.1 评审）

| 编号 | 位置 | 问题描述 | 严重度 | 暂缓原因与建议时机 |
| :---: | :--- | :--- | :---: | :--- |
| `TD-01` | `frontend/src/twin-ui/components/TwinHeader.vue` | 文件体积较大（承载全部 13 款单体 SVG 顶部栏与三档光效） | 低 | 遵循 P1.1 指令第 05 / 17 节「不重构或破坏已确认的 13 款顶部栏」，暂不拆分；建议在进入独立开源发布整理阶段拆分为子渲染模块并保持零像素偏差回归。 |
| `TD-02` | `frontend/src/twin-ui/components/TwinHeader.vue` | 内部残留 3 处 `:global([data-twin-mode='light']) .child` 作用域选择器（Vue 3.5 `<style scoped>` 仅作用于左侧） | 低 | 实测 `Light Glass` 顶栏渲染正常无异常；基于保护 `TwinHeader.vue` 零改动原则本轮未触碰，待 `TD-01` 一并清理。 |
| `TD-03` | `frontend/src/twin-ui/` | 尚未配置独立 npm 发布的库打包入口（`vite.config.lib.ts` / `package.json exports` / `.d.ts` 声明产物） | 计划项 | 本阶段明确不拆分仓库、不发布 npm；当前已确保单一导出入口 `index.ts` 与零业务/零三维引擎耦合，后续独立开源时即可直接启用库构建。 |

---

## 4. 本轮已关闭缺陷记录（已验证修复）

- **已修复 #1**：Vue 3.5 `<style scoped>` 中 `:global([data-twin-motion='reduced']) .child` 导致降级动效切换时误隐藏根元素 — 已修复全部 5 个新组件并加入 Playwright 回归断言。
- **已修复 #2**：`TwinPanel` 解耦 `TwinPanelFrame` 后旧版类名 `.twin-panel__frame` 兼容性 — 已补充双类名 `twin-panel-frame twin-panel__frame`，4 项既有单元测试全部恢复通过。
- **已修复 #3**：`TwinSwitch` 滑块未盖住背面文字、`TwinSlider` 小数区间中位刻度取整、`GisShowcase` 窄列面板标题截断 — 均已修复并二次截图视觉复核确认。
- **已修复 #4**：`run-smoke-p1.mjs` 因 UI-10 新增多形态时间轴展示触发 Playwright strict-mode 定位冲突 — 已更新为 `.first()` 并验证 P1 全部 9/9 回归用例通过。
- **已修复 #5（用户实测反馈）**：`TwinMotion.vue` 原使用 `<style scoped>` 且被子组件 `TwinPanel.vue` 的 `transition: transform 0.15s` 样式覆盖，导致 `opacity` 瞬切、所有动效时长被压成 `0.15s` 且 `FX09` 完全无过渡 — 已改为严格 `.twin-m-*` 命名空间的非 scoped 样式并保护激活态 `transition`，拉开 `FX01/02/03/08/09` 轨迹区分度，并在 Studio 动效实验室增加 `0.35× 慢放对照` 与 `run-smoke-p1-1.mjs` 实测计算样式断言。
