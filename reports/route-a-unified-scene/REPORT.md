# 路线 A（Route A）阶段验收报告：二三维统一 SceneHost 与单库三态工作台

**日期**：2026-12-06  
**分支**：`dev`  
**前置验收基准**：九甸峡 1:1 实景 DEM 大坝 `v3`（提交 `6b24f67`）

---

## 1. 架构交付总览

本阶段严格遵循 `AGENTS.md` 的双主路由与组件边界约束（`frontend/src/twin-ui/` 零引擎/业务依赖；正式业务路由仅 `/overview` 与 `/reservoir/:reservoirId`；开发预览路由 `/dev/twin-ui` 不进入生产构建），完成**路线 A（OpenLayers 2D + Cesium 3D + Three.js 1:1 实景大坝）**的统一接入与单库三态工作台落地：

| 模块 | 新增 / 修改文件 | 核心能力 |
| --- | --- | --- |
| 统一工程名录与占位契约 | `frontend/src/data/basinCatalog.ts` | 封装 `/basin-data/catalog.json`（23 处真实工程）并合并洮河工程参数；提供诚实的 `"— / 待接入"` 监测通道骨架与只读视频占位目录（零虚构数值、零 AI/PTZ） |
| 空间引擎契约与路由归一化 | `frontend/src/engines/sceneTypes.ts` | 统一 `UnifiedSpatialAdapter`、`OverviewSpatialEngine`（`2d/3d`）、`SingleSceneKind`（`reservoir/engineering`）、`DamTerrainVariant`（九甸峡默认 `real-dem` `v3`） |
| 泛化 Cesium 3D 流域/库区适配器 | `frontend/src/engines/cesium/basinGlobe.ts` | 基于离线 `NaturalEarthII` + HydroBASINS/HydroRIVERS GeoJSON + 23 处工程点位与洮河梯级虚线 + 可选 `Sentinel-2 2025` 卫星叠层，同时支持流域 3D 总览与单库 `scene=reservoir` 聚焦，退场彻底销毁 WebGL 上下文 |
| 统一空间宿主组件 | `frontend/src/components/UnifiedSceneHost.vue` | 单一空间画布宿主，按需懒加载 `ol-2d` / `cesium-3d` / `three-dam`；引擎切换前同步 `abort` 与 `dispose`，确保任意时刻至多一个活跃 WebGL 上下文；集成 `useVisibilityPause` |
| 流域总览 `/overview`（A01 `L01`） | `frontend/src/views/UpperYellowWorkspace.vue` | 接入 `UnifiedSceneHost`，底部新增 **2D 地图（OpenLayers）↔ 3D 地球（Cesium）** 切换（`?engine=2d|3d`，默认 2D 零提前加载 3D chunk），右侧提供直达单库数字孪生及 `监测/视频/仿真` 快捷入口 |
| 单库三态工作台 `/reservoir/:reservoirId`（A02 `L04`） | `frontend/src/views/SingleReservoirWorkspace.vue`、`frontend/src/views/ReservoirEntry.vue` | 23 处真实工程统一进入 `L04` 工业 HUD 三态布局：右侧平级切换 **`monitor`（运行监测）/ `video`（视频监控）/ `simulation`（虚拟仿真）** 期间底层 `UnifiedSceneHost` **全程保持挂载（`mountCount = 1`）**；底部 `#scene-switcher` 独立切换 **`库区三维（Cesium）` ↔ `枢纽三维（Three.js 1:1 实景大坝）`** 并保留当前业务模式。同时完整保留 `demo-*`（P2）、`?map=taohe`（洮河 Cesium）与 `?scene=virtual`（历史三维演示）向后兼容 |

---

## 2. 可复现验证命令与实测结果

在 `D:\a_lp\ReservoirTwin\frontend` 下执行（Node `v22.23.5`，Chrome `158.0.8127.108`，GPU `NVIDIA GeForce RTX 5070 Ti Laptop GPU`）：

| 验证项 | 命令 | 结果 | 关键实测指标 |
| --- | --- | --- | --- |
| 类型检查与生产构建 | `npm run build` | **PASS** | `vue-tsc -b --noEmit` 0 错误；31 个 JS 分块；零 `/dev/twin-ui` 或 `TwinUI Studio` 泄漏 |
| 单元测试（含 Route A 边界测试） | `npm test` | **PASS** | **10 个测试文件 / 157 项测试全部通过**（含 `route-a-scene-host.spec.ts` 7 项） |
| 依赖许可审计 | `npm run audit:licenses` | **PASS** | 255 个依赖包，0 个 Copyleft / 未知许可 |
| 路线 A 全链路 WebGL2 冒烟 | `npm run test:smoke:route-a` | **PASS** | 0 控制台/页面错误；2D→3D→2D→3D 无泄漏；三态切换 `mountCount = 1`；Three.js v3 `median 7 ms / p95 7 ms`（~143 FPS）；`1366×768` 中央画布占比 `57.5%`、零溢出/重叠 |
| 九甸峡 v3 实景大坝回归 | `node tests/smoke/run-smoke-jiudianxia-dem-dam.mjs` | **PASS** | 0 错误；`median 6.9 ms / p95 7.1 ms` |
| 九甸峡 DSM 试点回归 | `node tests/smoke/run-smoke-jiudianxia-terrain.mjs` | **PASS** | 0 错误；`procedural ↔ dsm` 及缺失回退均正常 |
| 黄河上游总览与移动端回归 | `node tests/smoke/run-smoke-upper-yellow.mjs` | **PASS** | 0 错误；含 `390×844` 移动端面板折叠与闸门控制 |
| 洮河 Cesium 离线底图回归 | `npm run test:smoke:taohe` | **PASS** | 0 错误；零外部请求；`NaturalEarthII` 离线渲染正常 |
| P2 业务骨架与 Studio 隔离回归 | `npm run test:smoke:p2` | **PASS** | 9/9 检查项全部通过；4 档分辨率与双进程隔离正常 |

详细 JSON 证据见 `reports/route-a-unified-scene/browser-verification.json`。

---

## 3. 截图证据清单

位于 `reports/route-a-unified-scene/`：

1. `01_overview_ol_2d.png` — `/overview` 默认 OpenLayers 2D 流域视图与九甸峡工程档案
2. `02_overview_cesium_3d.png` — `/overview?engine=3d&facility=jiudianxia` Cesium 3D 流域地球视图
3. `03_reservoir_monitor_real_dem.png` — `/reservoir/jiudianxia` `monitor` 运行监测模式（默认直达 v3 1:1 实景大坝，缺失指标显式标注 `"— / 待接入"`）
4. `04_reservoir_video_float.png` — `video` 视频监控模式（L04 原生悬浮只读窗口，底层 Three.js 保持挂载）
5. `05_reservoir_video_grid2x2.png` — `video` 模式非破坏性 2×2 宫格叠层（底层三维持续存活）
6. `06_reservoir_simulation_jets.png` — `simulation` 虚拟仿真模式（DEMO 隔离横幅 + 三孔左岸泄洪洞实时抛物线水柱 + 雨天 + 相对仿真时间轴）
7. `07_reservoir_cesium_3d.png` — 底部独立切换 `库区三维（Cesium）`（保留 `mode=simulation`，无缝聚焦九甸峡地理坐标与河网）
8. `08_reservoir_1366x768.png` — `1366×768` 窄屏响应式清障验证（零横向滚动、零顶栏/工具栏/时间轴重叠）

---

## 4. 缺陷与后续事项清单

- **已在本轮发现并修复**：
  1. `390×844` 移动端下旧 `UpperYellowWorkspace` 底部 3 链接换行导致遮挡闸门“全关”按钮 -> 已在小屏隐藏冗余链接并增加底部留白，回归通过。
  2. `SingleReservoirWorkspace` 初版截图中左上双列指标略截断、表格状态列微裁剪及 Cesium 视角下孔数分母显示为 `3/4` -> 已调整为单列紧凑指标、加宽状态列宽并按地形模式稳定计算孔数（`3/3`），复拍截图验证清晰无裁切。
- **后续阶段范围（不在当前框架阶段实现）**：
  - 除九甸峡外的其余 22 处水库尚未构建 1:1 真实 DEM 精细建模（当前进入 `枢纽三维` 时自动回退至可交互 Three.js 示意大坝，后续可按海甸峡、莲麓一级等已整理参考资料逐库扩展）。
  - 实时水情/工情遥测数据与真实视频流接入属于后续后端/数据接入阶段（P6），当前全部诚实标注 `"— / 待接入"` 与 `"只读占位 / 未接入流"`。
