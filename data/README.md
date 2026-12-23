# 数据登记

大数据与原始参考资料不纳入 Git 跟踪（除本文件外 `/data/*` 均忽略），统一在此登记来源、路径、版本与校验信息。只读资产不在原位置修改。

## 1. 原始建模包与多站点参考资料（`data/`）

| 名称 | 位置（本地路径） | 来源 | 版本或日期 | 校验（SHA-256 / 大小） | 只读 / 可写 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 海甸峡第二批建模压缩包 | `D:\a_lp\ReservoirTwin\data\02_海甸峡｜第二批建模-20261209T033257Z-1-001.zip` | 项目云盘 / 第二批建模资料 | 2026-12-09 | `SHA-256: 1484829888AEEFA04B1FCAFBDB7889F0C3F89187B9FB1185A0702BB6C79BAB8A` / 11,947,935 B（11.39 MB） | 只读 | 已完成与 `data/dam-refs/haidianxia_ref/` 去重核验（20 个照片/截图/TIF SHA-256 全一致，仅提取 3 个元数据文件至 `data/haidianxia/meta/`），原包只读保留 |
| 共享云盘 7 站点模型总包 | `D:\a_lp\ReservoirTwin\data\drive-download-20261222T081336Z-1-001.zip` | 共享 Google Drive `data/`（`07_龙羊峡`、`08_拉西瓦`、`09_刘家峡`、`10_公伯峡`、`11_李家峡`、`12_石头峡`、`12_玛尔挡`） | 2026-12-22 | `SHA-256: 07E594EEECE7F1166B003988F96AFB3D981765BCE4004343AA627EF2F287ECC2` / 130,586,781 B（124.54 MB） | 只读 | 全部 7 站点已完成体检与选优改造入库（龙羊峡 v5 经 Blender 5.1 转 16-bit Draco `-65.6%`，其余 6 站沿用原 16-bit Draco GLB；所有版权未明参考照片与独立 HTML 未进入前端资产） |
| 海甸峡建模中间数据目录 | `D:\a_lp\ReservoirTwin\data\haidianxia\` | `src/workflow/haidianxia/01–04` 流水线生成（FABDEM v1-2 `N35E103` + Copernicus GLO-30 + Sentinel-2 L2A `2026-08-13`） | 2026-12-09 | 含 `raw/`（7 TIF）、`meta/`（3 文件）、`haidianxia_aligned_10m.npz`、`haidianxia_mesh_inputs.npz`、`haidianxia_terrain_2048.jpg`、`haidianxia_dem_v1.blend` | 可复现产物（Git 忽略） | 海甸峡 1:1 实景 DEM 建模源与中间产物，由 `src/workflow/haidianxia/` 脚本 100% 复现 |
| 参考资料总清单 | `D:\a_lp\ReservoirTwin\data\dam-refs\dam-reference-manifest-20261206.json` | Google Drive 拉取核验清单 | 2026-12-06 | 28,366 B（内含 64 个参考文件 SHA-256） | 只读 | 旧位置为仓库根目录 `rubish/`；历史报告 `reports/jiudianxia-dem-dam-v2/REPORT.md` 仍写着旧路径 |
| 九甸峡参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\jiudianxia_ref\` | Google Drive 实景照片与遥感地形 | 2026-12-06 | 25 文件 / 5.67 MB | 只读 | 旧位置为 `rubish/jiudianxia_ref/`；历史报告 `reports/jiudianxia-dem-dam-v2/REPORT.md` 仍写着旧路径；版权未明照片及 Google 截图仅私有目视参考 |
| 海甸峡参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\haidianxia_ref\` | Google Drive 实景照片与遥感地形 | 2026-12-06 | 20 文件 / 7.41 MB | 只读 | 旧位置为 `rubish/haidianxia_ref/`；与上方海甸峡 zip 有重复，待建模时去重 |
| 莲麓一级参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\lianlu_yiji_ref\` | Google Drive 实景与地形参考 | 2026-12-06 | 4 文件 / 1.15 MB | 只读 | 旧位置为 `rubish/lianlu_yiji_ref/`；仅私有目视参考 |
| 古城候选坝参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\gucheng_ref\` | Google Drive 遥感与说明 | 2026-12-06 | 4 文件 / 2.17 MB | 只读 | 旧位置为 `rubish/gucheng_ref/`；归属状态沿用资料标注 |
| 吉利项目区参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\jili_ref\` | Google Drive 遥感与说明 | 2026-12-06 | 5 文件 / 2.71 MB | 只读 | 旧位置为 `rubish/jili_ref/`；归属状态沿用资料标注 |
| 三甲候选坝参考包 | `D:\a_lp\ReservoirTwin\data\dam-refs\sanjia_ref\` | Google Drive 遥感与说明 | 2026-12-06 | 6 文件 / 3.78 MB | 只读 | 旧位置为 `rubish/sanjia_ref/`；归属状态沿用资料标注 |

> `data/dam-refs/` 合计 65 文件 / 24,027,461 B（22.91 MB），于 2026-12-09 从原根目录 `rubish/` 整体迁入，与待删过程文件彻底隔离。

## 2. 前端独立空间静态资产目录（`src/app/frontend/static-assets/`，由 Nginx `:8089` 与 Vite 中间件直出 `/spatial-assets/`，不打包进 `dist/`）

| 名称 | 位置（本地路径） | 来源 / 重建入口 | 版本或日期 | 校验 / 大小 | 只读 / 可写 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 黄河上游流域 GeoJSON 与工程名录 | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\basin-data\` | `src/app/frontend/scripts/build_upper_yellow_data.py`（HydroBASINS v1c / HydroRIVERS v1.0 / GDW v1 Delta） | 2026-12-09 | 4 个生成文件（`basin.geojson`、`rivers.geojson`、`endorheic.geojson`、`catalog.json`）/ 0.99 MB | 脚本生成（Git 忽略） | 2D OpenLayers、3D Cesium 与单测经 `/spatial-assets/basin-data/` 读取 |
| 离线 Draco glTF WASM 解码器 | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\draco\` | Three.js `0.180.0` 官方 Apache-2.0 解码器（`node_modules/three/examples/jsm/libs/draco/gltf/`） | 2026-12-09 | `draco_decoder.wasm` (187.9 KB) + `draco_wasm_wrapper.js` (57.1 KB) + `draco_decoder.js` (500.5 KB) | Git 跟踪 | 100% 本地离线解码 16-bit Draco 压缩 GLB，零外网 CDN 依赖 |
| 山体 PBR 贴图组 | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\textures\virtual-terrain\` | Poly Haven 官方 CC0 1.0（由 `reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py` 拉取并 MD5 校验） | 2026-12-06 | 9 张 Diffuse/Normal/ARH 贴图（~3.85 MB）及 `ATTRIBUTION.md` | Git 跟踪 | 跨站点共享，全库仅存一份 |
| 九甸峡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\jiudianxia\` | `reports/jiudianxia-dem-dam-v3/01–02` 脚本生成（已由原 `models/`+`reservoir-terrain/` 统一迁入） | 2026-12-09 | `model.glb`（**1.74 MB**，16-bit Draco `-76.5%`，忽略）+ `scene.meta.json` / `geo-splat.png` / `water-data.png` / `foliage.bin` | 混合（`.glb` 忽略，其余 Git 跟踪） | 历史旧白模 `jiudianxia-current.glb` 与旧 `jiudianxia.json` 已移入 `runtime/rubish/` |
| 海甸峡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\haidianxia\` | `src/workflow/haidianxia/03–04` 脚本生成 | 2026-12-09 | `model.glb`（**1.20 MB**，16-bit Draco `-79.9%`，忽略）+ `scene.meta.json` / `geo-splat.png` / `water-data.png` / `foliage.bin` | 混合（`.glb` 忽略，其余 Git 跟踪） | 摄影测量精校 316 m 闸坝与锁林 60 MW 厂区 |
| 龙羊峡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\longyangxia\` | 云盘 `07_龙羊峡 v5` + Blender 5.1 16-bit Draco 压缩与水体/闸门适配 | 2026-12-22 | `model.glb`（**1.75 MB**，16-bit Draco `-65.6%`，忽略）+ `scene.meta.json` / `water-data.png` | 混合（`.glb` 忽略，其余 Git 跟踪） | 178 m 重力拱坝、5 孔泄洪闸门、S 型河道水体与黄河吊桥 |
| 拉西瓦 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\laxiwa\` | 云盘 `08_拉西瓦 v3_iter30` 标准化改造 | 2026-12-22 | `model.glb`（**1.58 MB**，16-bit Draco，忽略）+ `scene.meta.json` / `water-data.png` | 混合（`.glb` 忽略，其余 Git 跟踪） | 250 m 双曲薄拱坝、5 孔表深孔挑流、水垫塘与 750 kV GIS |
| 刘家峡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\liujiaxia\` | 云盘 `09_刘家峡 v2` 标准化改造 | 2026-12-22 | `model.glb`（**1.75 MB**，16-bit Draco，忽略）+ `scene.meta.json` / `water-data.png` | 混合（`.glb` 忽略，其余 Git 跟踪） | 147 m 重力坝、5 孔泄洪闸门、1,660 MW 混合厂房与丹霞片岩三向着色 |
| 公伯峡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\gongboxia\` | 云盘 `10_公伯峡 v4` 标准化改造 | 2026-12-22 | `model.glb`（**3.12 MB**，16-bit Draco，忽略）+ `scene.meta.json` / `water-data.png` | 混合（`.glb` 忽略，其余 Git 跟踪） | 132.2 m 面板堆石坝、2 孔开敞溢洪道与内嵌泄槽水流、1,500 MW 厂房与胡杨林 |
| 李家峡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\lijiaxia\` | 云盘 `11_李家峡 v2_iter20` 标准化改造 | 2026-12-22 | `model.glb`（**0.94 MB**，16-bit Draco，忽略）+ `scene.meta.json` / `water-data.png` | 混合（`.glb` 忽略，其余 Git 跟踪） | 155 m 三心圆双曲拱坝、双侧 4 孔溢洪与 2,000 MW 双排机厂房 |
| 石头峡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\shitouxia\` | 云盘 `12_石头峡 v4_iter10` 标准化改造 | 2026-12-22 | `model.glb`（**1.48 MB**，16-bit Draco，忽略）+ `scene.meta.json` / `water-data.png` | 混合（`.glb` 忽略，其余 Git 跟踪） | 114.5 m 面板堆石坝、左岸 3 孔挑流溢洪道与大通河 90 MW 厂房 |
| 玛尔挡 1:1 自包含实景资产包（Draco） | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\maerdang\` | 云盘 `12_玛尔挡 v1` 标准化改造 | 2026-12-22 | `model.glb`（**1.72 MB**，16-bit Draco，忽略）+ `scene.meta.json` / `water-data.png` | 混合（`.glb` 忽略，其余 Git 跟踪） | 211 m 高原面板堆石坝、430 m 三孔陡槽溢洪与 2,320 MW 地下厂房 |
| 全局实景资产清单与 SHA-256 校验 | `D:\a_lp\ReservoirTwin\src\app\frontend\static-assets\scenes\manifest.json` | `npm run sync:assets-manifest` / `npm run verify:assets` | 2026-12-22 | `reservoir-scenes-manifest/v2`（校验 9 座实景站点 + 16 项共享资产） | Git 跟踪 | 记录全部站点与共享资产 SHA-256、字节数、Draco 状态与重建命令 |

## 3. 历史脚本本地缓存与离线库（`reports/**/data_local/`、`reports/**/data-local/`，原位保留）

| 名称 | 位置（本地路径） | 来源 | 版本或日期 | 校验 / 大小 | 只读 / 可写 | 备注 |
| --- | --- | --- | --- | --- | --- | --- |
| 九甸峡 v1 对齐栅格与建模源 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1\data_local\` | FABDEM v1-2 (CC-BY 4.0) + Copernicus GLO-30 + Sentinel-2 L2A (2026-08-13) | 2026-12-05 | 12 文件（含 `jiudianxia_aligned_10m.npz`、`jiudianxia_dem_v1.blend` 与原始 `.tif`） | **关键依赖 / 不可移删** | **重要依赖**：`reports/jiudianxia-dem-dam-v3/01_prepare_v3_mountain.py` 直接读取此目录下的 `jiudianxia_aligned_10m.npz` |
| 九甸峡 v2 建模源缓存 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v2\data_local\` | v2 地形与 Blender 脚本产物 | 2026-12-06 | 5 文件（含 `jiudianxia_dem_v2.blend`、`jiudianxia_v2_mesh_inputs.npz`） | 只读归档（Git 忽略） | 已由 v3 取代；`.blend1` 自动备份已移入 `runtime/rubish/` |
| 九甸峡 v3 建模源缓存 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v3\data_local\` | v3 4 m 侵蚀地形与 Blender 5.1 工程 | 2026-12-06 | 4 文件（含 `jiudianxia_dem_v3.blend`、`jiudianxia_v3_mesh_inputs.npz`、`jiudianxia_v3_terrain_2048.jpg`） | 可复现产物（Git 忽略） | 现用 v3 大坝源工程；`.blend1` 自动备份已移入 `runtime/rubish/` |
| 黄河上游离线 SQLite 目录库 | `D:\a_lp\ReservoirTwin\reports\upper-yellow-river\data-local\upper-yellow-river.sqlite3` | `src/app/frontend/scripts/build_upper_yellow_data.py` | 2026-12-04 | 5.23 MB | 脚本生成（Git 忽略） | 本地离线流域数据库 |
| 九甸峡白模精修 Blender 源 | `D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202\material_refined\jiudianxia_material_refined.blend` | 早期白模精修阶段 | 2026-12-02 | — | 只读归档（Git 忽略） | 被 `src/app/frontend/scripts/export-jiudianxia.py` 直接引用 |

> 后续新站点（如海甸峡）的建模与数据流水线代码统一放入 `src/workflow/<站点>/`，中间数据统一放入 `data/<站点>/` 并在此表登记，`reports/` 仅放验收报告与实拍截图证据。
