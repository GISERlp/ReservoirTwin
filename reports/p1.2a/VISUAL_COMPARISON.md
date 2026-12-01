# TwinUI P1.2A · Scientific Pro 视觉验收索引与精修记录

> 所有截图均在 Windows 11 + HeadlessChrome 158（WebGL2 / RTX 5070 Ti）下由 `npm run test:smoke:scientific` 对真实运行中的 `/dev/twin-ui` 实拍生成，无任何外部合成图替代。根据用户评审意见，Studio 已移除“新旧浅色 A/B 对照”页签，聚焦展示 Scientific Pro 组合工作台与全部组件细节。

---

## 1. 交互式组合工作台（`SP-L01` / `SP-L03`）与三种科研顶栏实景切换

| 样例与顶栏 | 底图背景 | 实拍截图 | 关键验证点 |
| :--- | :--- | :--- | :--- |
| `SP-L01` + `SP-H01`（全屏 100vw×100vh） | `light-vector` | [sp_l01_fullscreen_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_fullscreen_1920x1080.png) | 中央无遮挡地图宽度 `59.3%`（≥55%）；Teleport 脱离 Studio 零遮挡；图例/工具条/时间轴/比例尺/地图点位清晰克制 |
| `SP-L01` + `SP-H01`（默认首屏工作台） | `light-vector` | [sp_l01_h01_lightmap_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_h01_lightmap_1920x1080.png) | 真实拖拽平移、滚轮缩放（`1.25×`）、测点 `WET-02` 联动与窄侧栏折叠箭头置顶对齐 |
| `SP-L01` + `SP-H02`（居中顶栏） | `light-vector` | [sp_l01_h02_centered_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_h02_centered_1920x1080.png) | 真实几何居中偏差 `0.0px`，无装甲下沉遮挡 |
| `SP-L01` + `SP-H03`（上下文+展开工具带） | `light-vector` | [sp_l01_h03_context_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_h03_context_1920x1080.png) | 独立次级工具带展开后侧栏自动下移避让，零重叠 |
| `SP-L01` + `SP-H03`（深色高对比底图） | `dark-contrast` | [sp_l01_darkmap_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_darkmap_1920x1080.png) | 暗底图 + 浅色 UI 独立解耦，白底卡片与地图点位保持高可读性 |
| `SP-L03` 单侧分析工作台 | `light-vector` | [sp_l03_single_rail_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l03_single_rail_1920x1080.png) | 单侧图层与指标栏 + 纯白无渐变对象检视浮窗 `SP-S01` + 最大化地图视野 |

---

## 2. 全部组件展区实拍与四档分辨率 / 高 DPI 验证

- **Tab 2 · 顶栏与面板候选（`SP-H01..03` / `SP-P01..02`）**：[sp_surfaces_headers_panels_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_surfaces_headers_panels_1920x1080.png)
- **Tab 2 · 地图浮层、检视面板与窄容器（`SP-P03..04` / 240–360px / Vue 示例）**：[sp_surfaces_panels_narrow_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_surfaces_panels_narrow_1920x1080.png)
- **Tab 3 · 按钮、表单、指标卡片与科研图表（`SP-B` / `SP-F01` / `SP-M` / `C01`/`C10`/`C06`）**：[sp_data_controls_charts_table_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_data_controls_charts_table_1920x1080.png)
- **Tab 3 · 科研数据表格 `SP-TB01`**：[sp_data_table_sp_tb01_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_data_table_sp_tb01_1920x1080.png)
- **Tab 4 · GIS 控件、时间轴、空间点位与浮窗（`SP-G` / `SP-TL01` / `SP-S01`）**：[sp_gis_timeline_spatial_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_gis_timeline_spatial_1920x1080.png)
- **Tab 4 · 完整候选样式注册表**：[sp_gis_registry_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_gis_registry_1920x1080.png)
- **四分辨率全屏自适应（0 横向溢出）**：
  - `1366×768`：[sp_l01_res_1366x768.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_res_1366x768.png)
  - `1920×1080`：[sp_l01_fullscreen_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_fullscreen_1920x1080.png)
  - `2560×1440`：[sp_l01_res_2560x1440.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_res_2560x1440.png)
  - `3840×2160`：[sp_l01_res_3840x2160.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_res_3840x2160.png)
- **模拟 2× 高 DPI（`1440×900 @ DPR 2`）**：[sp_dpr2_workbench_1440x900.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_dpr2_workbench_1440x900.png)

---

## 3. 本轮针对 Tab 2–4 的 11 项系统级样式精修日志

1. **根治浅色模式全站文字被染黑的 Vue 编译泄漏（CRITICAL）**：发现 `TwinHeader.vue` `<style scoped>` 中 `:global([data-twin-mode='light']) .twin-header__title` 被 Vue 编译器截断为裸 `[data-twin-mode="light"]`，将 `-webkit-text-fill-color: var(--twin-color-text)` 泄漏至整棵浅色 DOM 子树，覆盖了主按钮白字、状态标签语义色及次要文字层级。将 3 处浅色顶栏规则迁移至显式限定的非 scoped `<style>` 块后，全站浅色文字渲染恢复精准，且深色 13 款工业顶栏零改动。
2. **提高 `scientific-pro.css` 级联特异性 + `TwinButton` 原生 `sp-*` 变体**：统一采用 `[data-twin-family='scientific-pro'][data-twin-mode='light']` 覆盖规则，并在 `TwinButton.vue` 补齐 `sp-solid` / `sp-outline` / `sp-ghost` 及 `danger`/`success` 原生样式，主按钮与危险按钮实绘纯白字（对比度 `6.35:1`）。
3. **`TwinSpatialMarker`（`SP-S01`）彻底移除错位白色大胶囊**：将外层 `.twin-marker` 还原为透明无边框布局容器，仅对 `.twin-marker__badge` 应用精致 6px 白底浮标卡片 + 1.5px 细引针 + 10px 带白色光环的圆形定位点（参考 Mapbox Studio 制图点位规范）。
4. **`TwinFloatingInfoCard`（`SP-S01`）与 `TwinCalloutLabel` 去蓝渐变与去套娃方框**：清除工业蓝渐变头部背景和四边方框行，改为纯白头部 + 轻灰 1px 底线 + 幽灵关闭按钮 + 无边框水平细线键值行，并加宽浮窗避免标题截断或换行。
5. **`TwinSwitch` 重做为 Radix / Element Plus 胶囊拨钮**：`36×20px` 圆润轨道 + `16×16px` 纯白圆形滑块 + 隐藏拥挤的 `ON/OFF` 工业文字。
6. **`TwinStatusTag` 修正类名并去除双重图标冗余**：修正 `.twin-status-tag` 选择器，隐藏重复方形小点 `.twin-status-tag__dot-wrap`，改为柔和浅色底 + 单一语义图标 + 清晰状态文字（Column / Primer 风格）。
7. **`TwinCheckbox` 与 `TwinSlider` 轻量化**：复选框改为无外框行内样式（`16×16px` 4px 圆角方框 + 实心蓝勾选/半选）；滑块改为 `4px` 细圆轨 + `16×16px` 纯白蓝边圆形滑块。
8. **`TwinTable`（`SP-TB01`）科研表排版精修**：`#F8F9FB` 吸顶浅灰表头、`9px 12px` 舒适内边距、`#EEF2F6` 细水平分割线、`#E8F0FC` 选中行 + `3px` 左侧科研蓝强调条。
9. **`TwinBasemapPicker` 与 `TwinViewPresetBar`（`SP-G`）**：改为纯白 6px 圆角缩略卡 + 清晰 1px 蓝色激活环 + `#F1F5F9` 快捷键 `<kbd>` 标签。
10. **`TwinTimeController`（`SP-TL01`）修正类名**：匹配真实 `.twin-time__track` / `.twin-time__fill` / `.twin-time__thumb`，采用 `4px` 圆润进度轨与 `14px` 圆形白底拖拽点。
11. **`SP-T03` 窄侧栏折叠箭头对齐、`sp-grid-2` 顶部对齐与 `C10` 坐标轴单位修正**：`SP-T03` 容器禁用外层换行使折叠箭头恒定置顶右侧；`sp-grid-2` 增加 `align-items: start` 消除空洞留白；`C10` 修正为左轴径流 `m³/s` + 右轴倒置降雨 `mm`。
