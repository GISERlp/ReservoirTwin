# TwinUI P1.3 · 独立组件 API 文档与完整 SFC 编译覆盖报告

- **数据源**：[registry.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/registry.ts) + [apiDocs.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/apiDocs.ts) + [codegen.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/catalog/codegen.ts)
- **自动化验证**：[p1-3-studio-architecture.spec.ts](file:///D:/a_lp/ReservoirTwin/frontend/tests/unit/p1-3-studio-architecture.spec.ts)（通过 `@vue/compiler-sfc` 对全部生成 SFC 实施解析、脚本编译、模板编译及 `@twin-ui` 导出符号存在性校验）

---

## 1. 覆盖统计总览

| 指标 | Industrial HUD | Scientific Pro | 合计 / 结论 |
| :--- | :---: | :---: | :--- |
| 独立组件注册条目 | **28** | **27** | **55 个独立组件详情路由** |
| 独立颗粒度 Props / Events / Slots / Types 文档 | **28 / 28 (100%)** | **27 / 27 (100%)** | 彻底消除“浅色全量共用一个笼统 API 表”的问题 |
| 完整可运行 SFC 编译通过率（`@vue/compiler-sfc`） | **28 / 28 (100%)** | **27 / 27 (100%)** | +4 个实时参数生成器 SFC 编译 **100% PASS** |
| 评审状态保真校验 | 保留 `Approved` / `Reviewing` | 全部保留 `Candidate` | 未擅自升级任何未验收组件状态 |

---

## 2. 全量组件文档与状态矩阵

| 分类 | 组件符号 | Industrial HUD 状态 & 变体数 | Scientific Pro 状态 & 变体数 | 完整 SFC 编译 |
| :--- | :--- | :--- | :--- | :---: |
| 布局模板 | `TwinLayout` | Reviewing · 6 (`L01–L06`) | Candidate · 2 (`SP-L01 / SP-L03`) | PASS |
| 顶部标题栏 | `TwinHeader` / `ScientificHeader` | Approved · 13 (`H01–H13`) | Candidate · 3 (`SP-H01–H03`) | PASS |
| 面板容器 | `TwinPanel` | Reviewing · 10 (`P01–P10`) | Candidate · 4 (`SP-P01–P04`) | PASS |
| 标题与装饰 | `TwinSectionTitle` | Reviewing · 8 (`T01–T08`) | Candidate · 3 (`SP-T01–T03`) | PASS |
| 标题与装饰 | `TwinDivider` | Reviewing · 4 (`D01–D04`) | Candidate · 1 (`SP-D01`) | PASS |
| 基础交互控件 | `TwinButton` | Reviewing · 5 (`B01–B05`) | Candidate · 3 (`SP-B01–B03`) | PASS |
| 基础交互控件 | `TwinSelect` / `TwinSegmented` / `TwinSwitch` / `TwinCheckbox` / `TwinSlider` | Reviewing · 5 独立组件页 | Candidate · 5 独立组件页 (`SP-F01`) | PASS |
| 指标与状态 | `TwinMetric` / `TwinMetricGrid` / `TwinStatusTag` | Reviewing · 10 样式 + 栅格 + 徽标 | Candidate · `SP-M01/M02` + 栅格 + 柔和徽标 | PASS |
| 数据图表 | `TwinChart` | Reviewing · 16 (`C01–C16`) × 3 视觉方案 | Candidate · 3 重点验证 (`C01/C10/C06`) + 13 实验性支持 | PASS |
| 数据表格 | `TwinTable` | Reviewing · 6 (`TB01–TB06`) | Candidate · 1 (`SP-TB01`) | PASS |
| GIS 空间控件 | `TwinLayerControl` / `TwinLegend` / `TwinMapToolbar` / `TwinBasemapPicker` / `TwinViewPresetBar` | Reviewing · 5 独立组件页 | Candidate · 5 独立组件页 (`SP-G01–G05`) | PASS |
| 时间轴与播放 | `TwinTimeController` | Reviewing · 4 形态 | Candidate · 1 (`SP-TL01`) | PASS |
| 时间轴与播放 | `TwinModuleSwitcher` | Reviewing · 工业专属 | —（切换自动回退并提示） | PASS |
| 空间标注与浮窗 | `TwinSpatialMarker` / `TwinCalloutLabel` / `TwinFloatingInfoCard` | Reviewing · 3 独立组件页 | Candidate · 3 独立组件页 (`SP-S01`) | PASS |
| 动画效果 | `TwinMotion` | Reviewing · 9 (`FX01–FX09`) | Candidate · 2 (`SP-FX01/02`) | PASS |
| 主题工坊 | `TwinThemeCustomizer` | Approved · 5 预设（含 Light Glass） | Candidate · `scientific-pro-blue` + WCAG AA | PASS |
