# TwinUI P1.2A · Scientific Pro 视觉对照与多视口实测索引

> 所有截图均在 Windows 11 + HeadlessChrome 158（WebGL2 / RTX 5070 Ti）下由 `npm run test:smoke:scientific` 对真实运行中的 `/dev/twin-ui` 实拍生成，无任何外部合成图替代。

---

## 1. 新旧浅色同数据 A/B 对照（`light-glass` vs `scientific-pro-blue`）

| 对照场景 | 背景 | 实拍截图 | 核心差异验证 |
| :--- | :--- | :--- | :--- |
| **双屏同数据并列（浅色矢量地图）** | `light-vector` (DEMO) | [sp_ab_split_lightmap_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_ab_split_lightmap_1920x1080.png) | 左侧旧 `light-glass` 保留工业装甲顶栏与斜切 SVG 边框；右侧 `scientific-pro-blue` 为纯白卡片、1px 中性边线、科研排版、无机械 SVG（0 工业框） |
| **双屏同数据并列（深色高对比地图）** | `dark-contrast` (DEMO) | [sp_ab_split_darkmap_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_ab_split_darkmap_1920x1080.png) | 验证 `SP-P03` 高不透明白底浮层在深色地图上保持 16:1 正文可读性 |
| **同位全宽切换对照（新版 vs 旧版）** | `dark-contrast` (DEMO) | [sp_ab_toggle_scientific_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_ab_toggle_scientific_1920x1080.png)<br>[sp_ab_toggle_legacy_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_ab_toggle_legacy_1920x1080.png) | 相同视口、相同文案与数据的一键同位对照 |

---

## 2. 交互式组合工作台（`SP-L01` / `SP-L03`）与三种科研顶栏实景切换

| 样例与顶栏 | 底图背景 | 实拍截图 | 关键验证点 |
| :--- | :--- | :--- | :--- |
| `SP-L01` + `SP-H01`（全屏 100vw×100vh） | `light-vector` | [sp_l01_fullscreen_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_fullscreen_1920x1080.png) | 中央无遮挡地图宽度 `59.3%`（≥55%）；Teleport 脱离 Studio 零遮挡；图例/工具条/时间轴/比例尺互不冲突 |
| `SP-L01` + `SP-H01`（内嵌工作台） | `light-vector` | [sp_l01_h01_lightmap_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_h01_lightmap_1920x1080.png) | 真实拖拽平移、滚轮缩放（`1.25×`）与测点 `WET-02` 点击联动检视卡 |
| `SP-L01` + `SP-H02`（居中顶栏） | `light-vector` | [sp_l01_h02_centered_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_h02_centered_1920x1080.png) | 真实几何居中偏差 `0.0px`，无装甲下沉遮挡 |
| `SP-L01` + `SP-H03`（上下文+展开工具带） | `light-vector` | [sp_l01_h03_context_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_h03_context_1920x1080.png) | 独立次级工具带展开后侧栏自动下移避让，零重叠 |
| `SP-L01` + `SP-H03`（深色高对比底图） | `dark-contrast` | [sp_l01_darkmap_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_darkmap_1920x1080.png) | 暗底图 + 浅色 UI 独立解耦验证 |
| `SP-L03` 单侧分析工作台 | `light-vector` | [sp_l03_single_rail_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l03_single_rail_1920x1080.png) | 单侧图层与指标栏 + 悬浮对象检视卡 `SP-S01` + 最大化地图视野 |

---

## 3. 组件家族细节与四档分辨率 / 高 DPI 验证

- **顶栏、四面板与窄容器（240–360px）**：[sp_surfaces_headers_panels_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_surfaces_headers_panels_1920x1080.png)
- **按钮、表单、指标、科研图表（C01/C10/C06）与表格**：[sp_data_controls_charts_table_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_data_controls_charts_table_1920x1080.png)
- **GIS 控件、时间轴、空间浮窗与注册表**：[sp_gis_timeline_spatial_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_gis_timeline_spatial_1920x1080.png)
- **四分辨率全屏自适应（0 横向溢出）**：
  - `1366×768`：[sp_l01_res_1366x768.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_res_1366x768.png)
  - `1920×1080`：[sp_l01_fullscreen_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_fullscreen_1920x1080.png)
  - `2560×1440`：[sp_l01_res_2560x1440.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_res_2560x1440.png)
  - `3840×2160`：[sp_l01_res_3840x2160.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_l01_res_3840x2160.png)
- **模拟 2× 高 DPI（`1440×900 @ DPR 2`）**：[sp_dpr2_workbench_1440x900.png](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/screenshots/sp_dpr2_workbench_1440x900.png)

---

## 4. 自检像素级发现并立即关闭的 6 项视觉微调

1. 全屏预览改用 `<Teleport to="body">` 脱离 `.studio-main` 动画层叠上下文，消除全屏时 Studio 壳层残留；
2. `SP-H03` 展开次级工具带时向 `<TwinLayout>` 同步 `--twin-header-height: 102px`，侧栏与浮窗完全避让不重叠；
3. 在 `scientific-pro.css` 隐藏 `TwinMetric` 工业 L 型角标与 `TwinCalloutLabel` 斜纹装饰，彻底消除深色工业视觉残留；
4. 修正 A/B 并列分屏窄卡中的指标列宽与图层数统计（`4 / 4`）并增强 `TwinSwitch` 白字对比度；
5. 调整 `C01` 示例水深量程与 `C10` 降雨/径流双轴序列顺序，凸显缺测断线与标准水文倒置柱-线形态。
