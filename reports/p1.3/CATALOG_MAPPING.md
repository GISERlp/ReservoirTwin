# TwinUI P1.3 · 双系列语义分类与组件目录映射表

> 导航目录、分类角标与搜索索引全部由 [registry.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/registry.ts) 和 [categories.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/categories.ts) 自动生成；界面主导航彻底移除 `UI-01`、`P1.2A` 等内部任务编号。

---

## 1. 旧导航 → 新双系列语义分类映射

| 旧版 Studio 导航（内部任务导向） | 新版语义分类（开发者导向） | Industrial HUD 路由 | Scientific Pro 路由 |
| :--- | :--- | :--- | :--- |
| 无独立系列着陆页 | **系列总览** | `/dev/twin-ui/industrial-hud/overview` | `/dev/twin-ui/scientific-pro/overview` |
| 无独立指南页 | **开发指南** | `/dev/twin-ui/industrial-hud/guides` | `/dev/twin-ui/scientific-pro/guides` |
| `UI-01 六种大屏布局模板` / `SP Tab 1` | **布局模板** | `/dev/twin-ui/industrial-hud/layouts`（6 种 L01–L06） | `/dev/twin-ui/scientific-pro/layouts`（SP-L01 / SP-L03 组合工作台） |
| `UI-02 顶部标题栏多风格` / `SP Tab 2` | **顶部标题栏** | `/dev/twin-ui/industrial-hud/headers`（13 款 `TwinHeader`） | `/dev/twin-ui/scientific-pro/headers`（3 款 `ScientificHeader`） |
| `UI-03/04 工业面板边框与标题` / `SP Tab 2` | **面板容器** | `/dev/twin-ui/industrial-hud/panels`（10 款 P01–P10） | `/dev/twin-ui/scientific-pro/panels`（4 款 SP-P01–P04） |
| 混入 `UI-03/04` 与 `SP Tab 2` | **标题与装饰** | `/dev/twin-ui/industrial-hud/decorations`（8 标题 + 4 分隔线） | `/dev/twin-ui/scientific-pro/decorations`（3 标题 + 1 分隔线） |
| `UI-05 工业按钮与表单控件` / `SP Tab 3` | **基础交互控件** | `/dev/twin-ui/industrial-hud/controls`（6 独立组件页） | `/dev/twin-ui/scientific-pro/controls`（6 独立组件页） |
| `UI-06 数据指标卡片与标签` / `SP Tab 3` | **指标与状态** | `/dev/twin-ui/industrial-hud/metrics`（3 独立组件页） | `/dev/twin-ui/scientific-pro/metrics`（3 独立组件页） |
| `UI-07 ECharts 6 动态图表库` / `SP Tab 3` | **数据图表** | `/dev/twin-ui/industrial-hud/charts`（16 类缩略图 + 16 独立详情页） | `/dev/twin-ui/scientific-pro/charts`（3 重点验证 + 13 实验性支持） |
| `UI-08 数据表格与状态列表` / `SP Tab 3` | **数据表格** | `/dev/twin-ui/industrial-hud/tables`（6 变体 TB01–TB06） | `/dev/twin-ui/scientific-pro/tables`（SP-TB01 科研数据表） |
| `UI-09 GIS 专业交互控件` / `SP Tab 4` | **GIS 空间控件** | `/dev/twin-ui/industrial-hud/gis`（5 独立组件页） | `/dev/twin-ui/scientific-pro/gis`（5 独立组件页） |
| `UI-10 时间轴与模式控制` / `SP Tab 4` | **时间轴与播放** | `/dev/twin-ui/industrial-hud/timeline`（2 独立组件页） | `/dev/twin-ui/scientific-pro/timeline`（SP-TL01 平面时间轴） |
| `UI-11 空间标注与悬浮浮窗` / `SP Tab 4` | **空间标注与浮窗** | `/dev/twin-ui/industrial-hud/spatial`（3 独立组件页） | `/dev/twin-ui/scientific-pro/spatial`（3 独立组件页） |
| `UI-12 公共动态效果实验室` / `SP Tab 4` | **动画效果** | `/dev/twin-ui/industrial-hud/motion`（9 预设 FX01–FX09） | `/dev/twin-ui/scientific-pro/motion`（2 轻量过渡 SP-FX01/02） |
| `THEME 主题换肤与色彩工坊` | **主题工坊** | `/dev/twin-ui/industrial-hud/themes`（5 预设含 Light Glass） | `/dev/twin-ui/scientific-pro/themes`（科研蓝 + WCAG AA 校验） |

---

## 2. 跨系列对等组件切换规则

- **自动保持对等组件**：`TwinHeader` ↔ `ScientificHeader`、`TwinPanel` ↔ `TwinPanel`、`TwinChart/:preset` ↔ `TwinChart/:preset`、`TwinButton` ↔ `TwinButton` 等 27 对组件在切换系列时自动定位到目标系列的对应组件详情页。
- **不支持组件的显式回退**：在 Industrial HUD 查看专属组件 `TwinModuleSwitcher`（`/industrial-hud/timeline/twin-module-switcher`）时点击切换至 `Scientific Pro`，系统自动跳转至 `/dev/twin-ui/scientific-pro/overview` 并显示说明横幅；在查看非首批重点验证的图表（如 `C04`）切入 `Scientific Pro` 时保留该图表页面并明确提示“实验性支持”。
- **Light Glass 定位边界**：保留在 `Industrial HUD` 的 5 套预设中作为浅色兼容主题，不再与 `Scientific Pro` 混淆入口。
