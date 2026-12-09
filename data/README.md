# 数据登记

大数据与原始参考资料不纳入 Git 跟踪（除本文件外 `/data/*` 均忽略），统一在此登记来源、路径、版本与校验信息。只读资产不在原位置修改。

## 1. 原始建模包与多站点参考资料（`data/`）

| 名称 | 位置（本地路径） | 来源 | 版本或日期 | 校验（SHA-256 / 大小） | 只读 / 可写 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 海甸峡第二批建模压缩包 | `D:\a_lp\ReservoirTwin\data\02_海甸峡｜第二批建模-20261209T033257Z-1-001.zip` | 项目云盘 / 第二批建模资料 | 2026-12-09 | `SHA-256: 1484829888AEEFA04B1FCAFBDB7889F0C3F89187B9FB1185A0702BB6C79BAB8A` / 11,947,935 B（11.39 MB） | 只读 | 已完成与 `data/dam-refs/haidianxia_ref/` 去重核验（20 个照片/截图/TIF SHA-256 全一致，仅提取 3 个元数据文件至 `data/haidianxia/meta/`），原包只读保留 |
| 海甸峡建模中间数据目录 | `D:\a_lp\ReservoirTwin\data\haidianxia\` | `src/workflow/haidianxia/01–04` 流水线生成（FABDEM v1-2 `N35E103` + Copernicus GLO-30 + Sentinel-2 L2A `2026-08-13`） | 2026-12-09 | 含 `raw/`（7 TIF）、`meta/`（3 文件）、`haidianxia_aligned_10m.npz`、`haidianxia_mesh_inputs.npz`、`haidianxia_terrain_2048.jpg`、`haidianxia_dem_v1.blend` | 可复现产物（Git 忽略） | 海甸峡 1:1 实景 DEM 建模源与中间产物，由 `src/workflow/haidianxia/` 脚本 100% 复现 |
| 参考资料总清单 | `D:\a_lp\ReservoirTwin\data\dam-refs\dam-reference-manifest-20261206.json` | Google Drive 拉取核验清单 | 2026-12-06 | 28,366 B（内含 64 个参考文件 SHA-256） | 只读 | 旧位置为仓库根目录 `rubish/`；历史报告 `reports/jiudianxia-dem-dam-v2/REPORT.md` 仍写着旧路径 |
| 九甸峡参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\jiudianxia_ref\` | Google Drive 实景照片与遥感地形 | 2026-12-06 | 25 文件 / 5.67 MB | 只读 | 旧位置为 `rubish/jiudianxia_ref/`；历史报告 `reports/jiudianxia-dem-dam-v2/REPORT.md` 仍写着旧路径；版权未明照片及 Google 截图仅私有目视参考 |
| 海甸峡参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\haidianxia_ref\` | Google Drive 实景照片与遥感地形 | 2026-12-06 | 20 文件 / 7.41 MB | 只读 | 旧位置为 `rubish/haidianxia_ref/`；与上方海甸峡 zip 有重复，待建模时去重 |
| 莲麓一级参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\lianlu_yiji_ref\` | Google Drive 实景与地形参考 | 2026-12-06 | 4 文件 / 1.15 MB | 只读 | 旧位置为 `rubish/lianlu_yiji_ref/`；仅私有目视参考 |
| 古城候选坝参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\gucheng_ref\` | Google Drive 遥感与说明 | 2026-12-06 | 4 文件 / 2.17 MB | 只读 | 旧位置为 `rubish/gucheng_ref/`；归属状态沿用资料标注 |
| 吉利项目区参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\jili_ref\` | Google Drive 遥感与说明 | 2026-12-06 | 5 文件 / 2.71 MB | 只读 | 旧位置为 `rubish/jili_ref/`；归属状态沿用资料标注 |
| 三甲候选坝参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\sanjia_ref\` | Google Drive 遥感与说明 | 2026-12-06 | 6 文件 / 3.78 MB | 只读 | 旧位置为 `rubish/sanjia_ref/`；归属状态沿用资料标注 |

> `data/dam-refs/` 合计 65 文件 / 24,027,461 B（22.91 MB），于 2026-12-09 从原根目录 `rubish/` 整体迁入，与待删过程文件彻底隔离。

## 2. 前端运行时生成资产（`src/app/frontend/public/`，原位保留）

| 名称 | 位置（本地路径） | 来源 / 重建入口 | 版本或日期 | 校验 / 大小 | 只读 / 可写 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 黄河上游流域 GeoJSON 与工程名录 | `D:\a_lp\ReservoirTwin\src\app\frontend\public\basin-data\` | `src/app/frontend/scripts/build_upper_yellow_data.py`（HydroBASINS v1c / HydroRIVERS v1.0 / GDW v1 Delta） | 2026-12-04 | 4 个生成文件（`basin.geojson`、`rivers.geojson`、`endorheic.geojson`、`catalog.json`）/ 0.99 MB | 脚本生成（Git 忽略） | 2D OpenLayers、3D Cesium 与单测直接读取，不可移动 |
| 九甸峡 3D 大坝模型 | `D:\a_lp\ReservoirTwin\src\app\frontend\public\models\` | `jiudianxia-dem-v3.glb`（由 `reports/jiudianxia-dem-dam-v3/02_build_jiudianxia_dem_v3.py` 导出）；`jiudianxia-current.glb`（由 `src/app/frontend/scripts/export-jiudianxia.py` 导出） | 2026-12-06 | 2 文件 / 11.02 MB（v3 为 7,769,800 B；current 为 3,783,584 B） | 脚本生成（Git 忽略） | `jiudianxia-dem-v3.glb` 为现用 1:1 实景模型；`jiudianxia-current.glb` 仍被旧 `jiudianxiaScene.ts` 与 `run-smoke-jiudianxia.mjs` 引用 |
| 九甸峡地形、水深、地质与植被辅助数据 | `D:\a_lp\ReservoirTwin\src\app\frontend\public\reservoir-terrain\` | `reports/jiudianxia-dem-dam-v3/01_prepare_v3_mountain.py`、`src/app/frontend/scripts/build_local_reservoir_terrain.py` | 2026-12-06 | 5 文件 / 0.40 MB（`jiudianxia-dem-v3-{meta.json,geo-splat.png,water-data.png,foliage.bin}`、`jiudianxia.json`） | Git 跟踪 | Three.js 运行时直接加载 |
| 山体 PBR 贴图组 | `D:\a_lp\ReservoirTwin\src\app\frontend\public\textures\virtual-terrain\` | Poly Haven 官方 CC0 1.0（由 `reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py` 拉取并 MD5 校验） | 2026-12-06 | 含 `rock_face`、`rocky_terrain`、`aerial_grass_rock` Diffuse + Normal + ARH 打包图及 `ATTRIBUTION.md` | Git 跟踪 | 许可登记见 `reports/jiudianxia-dem-dam-v3/cc0_pbr_manifest.json` |
| 海甸峡 1:1 自包含实景资产包与总索引 | `D:\a_lp\ReservoirTwin\src\app\frontend\public\scenes\` | `src/workflow/haidianxia/03–04` 脚本生成 | 2026-12-09 | `manifest.json` + `scenes/haidianxia/{model.glb (5.98 MB, 44 meshes, 忽略), scene.meta.json, geo-splat.png, water-data.png, foliage.bin}` | 混合（`.glb` 忽略，其余 Git 跟踪） | 首个按自包含目录规范落地的站点实景包（摄影测量精校 316 m 闸坝与锁林 60 MW 厂区），经 `assetBase.ts` 统一解析 |

## 3. 历史脚本本地缓存与离线库（`reports/**/data_local/`、`reports/**/data-local/`，原位保留）

| 名称 | 位置（本地路径） | 来源 | 版本或日期 | 校验 / 大小 | 只读 / 可写 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 九甸峡 v1 对齐栅格与建模源 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1\data_local\` | FABDEM v1-2 (CC-BY 4.0) + Copernicus GLO-30 + Sentinel-2 L2A (2026-08-13) | 2026-12-05 | 12 文件（含 `jiudianxia_aligned_10m.npz`、`jiudianxia_dem_v1.blend` 与原始 `.tif`） | **关键依赖 / 不可移删** | **重要依赖**：`reports/jiudianxia-dem-dam-v3/01_prepare_v3_mountain.py` 直接读取此目录下的 `jiudianxia_aligned_10m.npz` |
| 九甸峡 v2 建模源缓存 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v2\data_local\` | v2 地形与 Blender 脚本产物 | 2026-12-06 | 5 文件（含 `jiudianxia_dem_v2.blend`、`jiudianxia_v2_mesh_inputs.npz`） | 只读归档（Git 忽略） | 已由 v3 取代；`.blend1` 自动备份已移入 `runtime/rubish/` |
| 九甸峡 v3 建模源缓存 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v3\data_local\` | v3 4 m 侵蚀地形与 Blender 5.1 工程 | 2026-12-06 | 4 文件（含 `jiudianxia_dem_v3.blend`、`jiudianxia_v3_mesh_inputs.npz`、`jiudianxia_v3_terrain_2048.jpg`） | 可复现产物（Git 忽略） | 现用 v3 大坝源工程；`.blend1` 自动备份已移入 `runtime/rubish/` |
| 黄河上游离线 SQLite 目录库 | `D:\a_lp\ReservoirTwin\reports\upper-yellow-river\data-local\upper-yellow-river.sqlite3` | `src/app/frontend/scripts/build_upper_yellow_data.py` | 2026-12-04 | 5.23 MB | 脚本生成（Git 忽略） | 本地离线流域数据库 |
| 九甸峡白模精修 Blender 源 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202\material_refined\jiudianxia_material_refined.blend` | 早期白模精修阶段 | 2026-12-02 | — | 只读归档（Git 忽略） | 被 `src/app/frontend/scripts/export-jiudianxia.py` 直接引用 |

> 后续新站点（如海甸峡）的建模与数据流水线代码统一放入 `src/workflow/<站点>/`，中间数据统一放入 `data/<站点>/` 并在此表登记，`reports/` 仅放验收报告与实拍截图证据。
