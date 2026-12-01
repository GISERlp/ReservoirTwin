# Scientific Pro · 架构与设计决策记录（P1.2A）

> 本文件记录 P1.2A 阶段中所有关键设计决策、相对 `DESIGN.md` 候选规范的落地实现细节与原创性声明。

---

## 1. 核心架构决策：双设计语言平行隔离，而非深色 HUD 换色

1. **为什么不直接修改 `light-glass`？**
   - 原 `light-glass` 属于 `industrial-hud` 家族的浅色兼容方案，继承了 `TwinHeader.vue` 机械翼展 SVG 与 `TwinPanelFrame.vue` 斜切装甲框，在强光白底上产生明显的“白色机甲”与高饱和泛蓝问题（见交接包 `REJECTED_light_glass.png`）。
   - 同时，必须保护已有用户配置与历史回归基线，因此保留 `light-glass` 属于 `industrial-hud` 家族（绝不自动迁移旧 v1 存储），新建平行家族 `family: 'scientific-pro'` 与首个主题候选 `scientific-pro-blue`。
2. **容器级作用域隔离（`TwinStyleScope.vue` + `useTwinScope()`）**：
   - 相比仅在 `document.documentElement` 写入全局 CSS 变量，新增 `TwinStyleScope` 提供 `provide/inject` 上下文与局部 `[data-twin-family]` / `[data-twin-theme]` / 内联 CSS 变量。
   - **收益**：TwinUI Studio 可以在同一视口、同一份 DEMO 数据上**同屏左右并列渲染 `light-glass` 与 `scientific-pro-blue`**，ECharts 画布、Element Plus 弹层（`.twin-sp-popper`）与面板渲染器完全互不串扰。
3. **零修改保护 `TwinHeader.vue`（2611 行）**：
   - 新建独立纯 DOM/CSS 渲染器 `frontend/src/twin-ui/components/header/ScientificHeader.vue` 实现 `SP-H01` / `SP-H02` / `SP-H03`，`TwinHeader.vue` 全程未改动 1 行，彻底规避深色 13 款顶栏回归风险。
4. **共享状态逻辑，独立视觉渲染（`TwinPanel` / `TwinSectionTitle` / `TwinDivider` / `TwinLayerControl`）**：
   - `TwinPanel.vue` 在 `scientific-pro` 作用域或显式传入 `frameStyle="SP-P01..04"` 时，**直接跳过 `<TwinPanelFrame>` SVG 挂载与斜切 `clip-path`**，采用纯 CSS 纸面/分节/浮层/检视样式，同时 100% 复用既有折叠、加载、空态、插槽与无障碍状态机。
   - `TwinLayerControl.vue` 新增与 `checkedKeys` 独立的 `selectedKey` + `select` 事件，落实 `DESIGN.md` 中“图层可见性勾选与当前检视对象选中分离”的 GIS 工作台规范。

---

## 2. 色彩、对比度与图表决策

1. **中性优先（Neutral-First）**：
   - 画布 `#F5F6F8`、卡片 `#FFFFFF`、轻分节 `#F8F9FB`、悬停 `#F0F3F7`、选中 `#E8F0FC`、结构边线 `#DDE2E8`、交互边线 `#7B8798`（白底 `3.65:1`）、正文 `#182230`（`16.03:1`）、次级 `#465469`（`7.69:1`）、辅助 `#5E6B7B`（`5.43:1`）。
   - 全局强调色 `#245DB5`（白底 `6.35:1`，实心白字按钮 `6.35:1`）仅用于主按钮、激活态、焦点环与必要交互线，**修改强调色绝不将面板边框、表格网格或图表色板染成单调蓝色**。
2. **WCAG AA 强调色覆写门禁**：
   - `evaluateAccentContrast()` 对任意用户自定义强调色执行实时 sRGB 相对亮度校验，若白底对比度或实心按钮文字对比度 `< 4.5:1`（例如 `#7EADFF`），拒绝静默应用并向用户输出明确告警。
3. **浮层不透明度下限收紧**：
   - 遵循 `DESIGN.md` §2，Scientific Pro 地图浮层默认 `0.98`、覆写下限 `0.92`（不再沿用旧 HUD 的 `0.55` 玻璃下限），确保文字在浅色矢量图与深色高对比图上均稳定保持 `> 12:1` 可读性。
4. **图表色板与品牌色解耦**：
   - `SP-C01` 默认采用 `['#245DB5', '#007F70', '#A35411', '#6953A0', '#536B85', '#B4232C']`，关闭工业末端呼吸光点（`showLivePulse: false`），保留 `connectNulls: false` 缺测断线，提供纯白不透明 Tooltip。

---

## 3. 原创性与合规声明

- 全部新增 Vue 组件、CSS 样式、TypeScript Tokens 及本地 SVG 测试地图均为本仓库原创编写。
- 未复制 Metabase（AGPL）、Mapbox Assembly、Column 或 The Pudding 的任何源码、CSS 文件、图标、品牌标志或付费字体。
- 零新增 npm 依赖（仍为锁定 200 个包，0 copyleft）。
