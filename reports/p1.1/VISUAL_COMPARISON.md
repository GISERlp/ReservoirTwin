# TwinUI P1.1 视觉对比与跨主题/多分辨率审查报告

- **基准版本**：P1 已确认基线（`abdd307`，修改前自动留存 27 张基准图于 `reports/p1.1/screenshots/baseline/`）
- **对比版本**：P1.1 视觉打磨版（`feature/p1.1-twinui-visual-polish`，20 张实测截图于 `reports/p1.1/screenshots/`）
- **评审状态**：自动化截图与像素级人工微调闭环已完成；最终样式选型状态为 `PENDING_USER_REVIEW`

---

## 1. 核心模块修改前后视觉演进对比

| 模块 | 修改前基准截图（P1 基线） | P1.1 升级后实测截图 | 核心视觉与交互提升 |
| :--- | :--- | :--- | :--- |
| **UI-03/04 面板与标题** | [p1_studio_panels_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/baseline/p1_studio_panels_1920x1080.png) | [p1_1_panels_workbench_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_panels_workbench_1920x1080.png)<br>[p1_1_panels_frames_gallery_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_panels_frames_gallery_1920x1080.png)<br>[p1_1_panels_titles_dividers_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_panels_titles_dividers_1920x1080.png) | 从 4 种基础静态面板扩展为 **10 款 1:1 非拉伸机械 SVG 边框（`P01–P10`）× 8 款解耦标题装饰（`T01–T08`）× 4 款工业分割线（`D01–D04`）**，提供实时组合实验台与自动生成 Vue 调用代码。 |
| **UI-05 工业交互控件** | （P1 阶段无独立按钮/开关/滑块系统） | [p1_1_ui05_controls_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui05_controls_1920x1080.png) | 新增 5 类工业按钮（`B01–B05` 斜切/重甲/能量轨/线框/环形图标）、斜切分段器、双棱抓纹摇臂开关、小数刻度工业滑块、工业复选框及 Element Plus 工业皮肤下拉选择器，全交互状态可触发。 |
| **UI-06 数据指标卡片** | [p1_studio_metrics_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/baseline/p1_studio_metrics_1920x1080.png) | [p1_1_ui06_metrics_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui06_metrics_1920x1080.png) | 从 3 种卡片扩展至 **10 类呈现形态（`M01–M10`）**，新增内嵌轻量 SVG 微折线、横向进度条、SVG 环形仪表与 12 格 LED 电平刻度，保留严格 `tabular-nums` 与缺测/无效不补零。 |
| **UI-07 ECharts 图表视觉** | [p1_studio_charts_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/baseline/p1_studio_charts_1920x1080.png) | [p1_1_ui07_charts_hud_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui07_charts_hud_1920x1080.png)<br>[p1_1_ui07_charts_grafana_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui07_charts_grafana_1920x1080.png)<br>[p1_1_ui07_charts_scientific_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui07_charts_scientific_1920x1080.png) | 完整保留 `C01–C16`，新增三套解耦视觉方案实时切换：**Industrial HUD** / **Grafana 专业监测风** / **Okabe-Ito 科研出版风**，并支持实时查看 ECharts Option JSON。 |
| **UI-08 数据表格与列表** | [p1_studio_table_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/baseline/p1_studio_table_1920x1080.png) | [p1_1_ui08_table_ranking_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui08_table_ranking_1920x1080.png)<br>[p1_1_ui08_table_segmented_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui08_table_segmented_1920x1080.png) | 扩展 6 种工业风变体（`TB01–TB06`，含工程排行、分段卡片行、高密监测表等）、异常态展示及悬停/隐藏自动暂停的安全滚动。 |
| **UI-09 GIS 专业控件** | [p1_studio_gis_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/baseline/p1_studio_gis_1920x1080.png) | [p1_1_ui09_gis_controls_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui09_gis_controls_1920x1080.png) | 新增树状/紧凑/胶囊 3 形态图层控制、连续色带 Colorbar 图例、底图选择器与空间视角预设栏（100% 引擎无关）。 |
| **UI-10 时间轴控制器** | [p1_studio_controls_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/baseline/p1_studio_controls_1920x1080.png) | [p1_1_ui10_timeline_variants_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui10_timeline_variants_1920x1080.png) | 统一 rAF 引擎驱动 4 种外观形态（底部播放栏 / 紧凑单行 / 精密工程标尺 / 悬浮胶囊）并同步时间状态。 |
| **UI-11 空间标注与浮窗** | （P1 阶段未提供空间标注组件） | [p1_1_ui11_spatial_overlays_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui11_spatial_overlays_1920x1080.png) | 新增 4 类空间点位标识、45° 折线 HUD 引导标注卡与悬浮详情信息窗，并配 Studio 2D 模拟画布交互预览。 |
| **UI-12 公共动态效果库** | （P1 阶段分散在单组件内） | [p1_1_ui12_motion_lab_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_ui12_motion_lab_1920x1080.png) | 统一 `FX01–FX09` 动效预设与交互实验室，支持实时验证降级动效与高频 rAF 取消安全。 |

---

## 2. 多主题与多底板对比核验

- **Tactical Amber（战术琥珀）**：[p1_1_panels_amber_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_panels_amber_1920x1080.png) — 全部 `P01–P10` 边框、`T01–T08` 标题与新控件零蓝色残留，实时联动琥珀金主色。
- **Light Glass（浅色实景 R01）**：[p1_1_panels_light_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_panels_light_1920x1080.png) — 深蓝工程色与浅雾白面板对比清晰，边框、开关、滑块、代码块均无刺眼发光或字迹发虚。
- **模拟浅色地图底板（Map Backdrop）**：[p1_1_panels_map_backdrop_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_panels_map_backdrop_1920x1080.png) — 验证 `P07` 半透明实景框与通用面板在地图底纹上叠加时的边缘清晰度与文字可读性。

---

## 3. 四档分辨率自适应核验（0 横向溢出）

| 分辨率 | 横向溢出 | 边框 1:1 清晰度 | 实测截图 | 状态 |
| :---: | :---: | :---: | :--- | :---: |
| `1366×768` | `false` | 清晰无拉伸 | [p1_1_res_1366x768.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_res_1366x768.png) | **PASS** |
| `1920×1080` | `false` | 清晰无拉伸 | [p1_1_panels_workbench_1920x1080.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_panels_workbench_1920x1080.png) | **PASS** |
| `2560×1440` | `false` | 清晰无拉伸 | [p1_1_res_2560x1440.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_res_2560x1440.png) | **PASS** |
| `3840×2160` | `false` | 清晰无拉伸 | [p1_1_res_3840x2160.png](file:///D:/a_lp/ReservoirTwin/reports/p1.1/screenshots/p1_1_res_3840x2160.png) | **PASS** |

---

## 4. 自检发现并当场修复的 4 项细节问题

1. **Vue 3 `<style scoped>` `:global(...)` 降级动效选择器误伤根节点（关键 Bug）**：修复前点击「降级动效」会因 `:global([data-twin-motion='reduced']) .child` 编译为 `[data-twin-motion='reduced'] { display: none; }` 而隐藏整页。已全面改为不包裹 `:global(...)` 的正确写法并在 `run-smoke-p1-1.mjs` 增加 `html` 可见性断言回归保护。
2. **`TwinSwitch` 滑块层级**：补充 `z-index: 2` 后，滑动机械手柄完整覆盖未激活的 `ON/OFF` 文本，杜绝文字穿透。
3. **`TwinSlider` 小数区间中位刻度**：将中位刻度由整数四舍五入修正为自适应小数位，`0.55–1` 区间准确显示 `0.78`。
4. **`GisShowcase` 窄列面板标题避让**：清理窄 3 列卡片冗余副标题与角标，`TwinLayerControl` 标题与 `树状 / 紧凑 / 胶囊` 三态按钮完整显示零截断。
