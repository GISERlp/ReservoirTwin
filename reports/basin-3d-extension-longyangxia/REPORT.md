# ReservoirTwin 完整流域三维场景扩展——龙羊峡试点阶段性交付与性能测试报告

- **试点站点**：龙羊峡水库（`longyangxia`，黄河上游干流，青海省共和县/贵南县交界）
- **交付日期**：2026-12-25
- **阶段定位**：第一阶段——完整上游 D8 集水流域三维扩展、完整库区水面与示意性水下库盆、与既有 1:1 枢纽多尺度无缝融合及 Chrome WebGL2 性能实测（本阶段不接入数值模拟结果）
- **可复用自动化流水线**：`src/workflow/basin_scene/`（`00_extract_basin_node06.py`、`01_prepare_basin_meshes.py`、`02_export_basin_glb_blender.py`）

---

## 一、D8 真实流域提取与水深地形统计（复用 WISE-Flood 工作流）

在计算服务器 `node06` 严格只读数据源（`/data/xujs/data/WEB/queyf/data/Asia/` 90 m MERIT-Hydro 与 `4_level.db`、`/data/xujs/data/HydroLakes/HydroLAKES_polys_v10.shp`、GLOBathy CSV）基础上，直接复用 WISE-Flood 的 `4_level.db` 分区与 ESRI-D8 追踪逻辑，并直接调用 WISE-Flood `code_public/hand/Bathymetry.py`（`calculate_bathymetry_merged`）生成水深栅格。为避免服务器冗余文件，未生成土地利用/土壤栅格，**仅输出 5 个精简文件并已全部拉回本地 `data/basin-raw/longyangxia/`，随即彻底删除 `node06` 临时目录 `/data/user/longp/tmp_lyx_basin_extract`**。

| 统计项 | 实测值 | 说明 |
| --- | --- | --- |
| 坝址输入坐标（WGS84） | `100.91833°E, 36.12222°N` | 对齐 `longyangxia/scene.meta.json` |
| 捕捉后 90 m 河道出口 | `100.918333°E, 36.123333°N` | 偏移 `123.9 m`，MERIT UPA `131,855.39 km²` |
| **D8 完整上游流域面积** | **`132,026.27 km²`** | 球面纬向面积精确积分 |
| **90 m 有效栅格数量** | **`18,635,946` 个像元** | 裁剪包络 `5,283 × 9,028`（`95.89°E–103.41°E, 32.16°N–36.56°N`） |
| 流域高程范围（EGM2008） | `2,563.1 m – 6,264.3 m`（均值 `4,066.7 m`） | 涵盖阿尼玛卿、巴颜喀拉雪峰及扎陵湖/鄂陵湖 |
| **90 m 掩膜 DEM 文件大小** | **`32.03 MB`** | Float32 Deflate 压缩 GeoTIFF（`basin_elv_90m.tif`），本地保留完整原始 90 m 数据 |
| D8 追踪耗时 / 总预处理耗时 | `18.18 s` / `67.57 s` | 含 `Bathymetry.py` 原始与标定两次水深计算及轮廓导出 |
| **预处理峰值内存占用** | **`2,939.5 MB`（~2.87 GB）** | `resource.getrusage(RUSAGE_SELF).ru_maxrss` 实测 |
| 流域内 HydroLAKES 湖泊 | 共 `177` 个，其中 ≥ 1 km² 共 `53` 个 | 龙羊峡水库 `Hylak_id = 1358`（`284.65 km²`, EL. `2569.0 m`） |
| `Bathymetry.py` 水深（原始 GLOBathy） | `Dmax = 246.36 m`, `Dmean = 74.78 m` | 42,587 个 90 m 像元；原始全球经验值高于 178 m 坝高 |
| `Bathymetry.py` 水深（工程水头标定） | **`Dmax = 136.00 m`, `Dmean = 41.28 m`** | 按展示蓄水位 `2592 m` 与坝前河床 `2456 m`（水头 `136 m`）标定，`0.082 MB` |
| 2592 m 展示水位连通库区范围 | `373.1 km²`（长 `60.5 km` × 宽 `28.7 km`） | 融合 HydroLAKES `1358` + `DEM ≤ 2592 m` 连通域，消除 2569–2592 m 岸线台阶 |
| 与局部 `Terrain_FABDEM` 空间配准 | `corr = +0.9620`, 中位高程偏差 `+0.86 m` | 精确验证 UTM `EPSG:32647` -> 局部旋转系（`downstreamAzimuthDeg = 60.8°`, `+Y` 下游、`+X` 右岸） |

---

## 二、多分辨率地形方案实测性能对比

在统一 Chrome WebGL2 基准环境（**NVIDIA GeForce RTX 5070 Ti Laptop GPU / ANGLE Direct3D11，`1600 × 960`**，Three.js `0.180.0` + 离线 16-bit Draco WASM 解码器，严格仅在 D8 流域掩膜内建网、流域外零顶点）下，对 **90 m 原始基线**、**180 m / 270 m / 500 m 均匀网格** 以及 **推荐多分辨率整倍谐波嵌套方案（`multi_res_mosaic`）** 进行实测对比：

| 方案 | 空间分辨率策略 | GLB 体积 (MB) | 顶点数 | 三角面数 | 总加载+解析+首次上传 (ms) | JS 堆内存 (MB) | 估算总显存 VRAM (MB)<br>*(几何 + 纹理)* | Draw Calls | 实测帧率 Median / P95 FPS<br>*(中位 / P95 帧时)* | 综合结论 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **90 m 原始基线** | 全流域 90 m 均匀（离线统计） | ~115.5 *(估算)* | 18,635,946 | 37,235,019 | — *(超实时预算)* | >1,200 *(估算)* | >994.8 *(仅几何缓冲)* | — | 不适用（易触发 WebGL OOM） | 保留为本地原始 DEM 基线，不直接建单网格 |
| **180 m 均匀** | 全流域 180 m 均匀 + 4K 贴图 | 13.27 | 4,074,002 | 8,131,001 | 2,115.3 | 251.9 | 302.69 *(217.38 + 85.31)* | 1 | 142.9 / 140.8 FPS *(7.0 / 7.1 ms)* | 体积、解析耗时与显存偏重，远山过采样浪费 |
| **270 m 均匀** | 全流域 270 m 均匀 + 2K 贴图 | 5.78 | 1,810,677 | 3,610,324 | 961.1 | 115.6 | 117.90 *(96.57 + 21.33)* | 1 | 144.9 / 142.9 FPS *(6.9 / 7.0 ms)* | 显存与耗时中等，库区及水下库盆精度不如中环 146 m |
| **500 m 均匀** | 全流域 500 m 均匀 + 2K 贴图 | 1.90 | 527,999 | 1,050,303 | 419.0 | 39.1 | 49.46 *(28.13 + 21.33)* | 1 | 142.9 / 140.8 FPS *(7.0 / 7.1 ms)* | 极致轻量化，但库区岸线与 0–136 m 水下河槽过于粗糙 |
| **`multi_res_mosaic`（选定）** | **30 m 局部枢纽 + 146 m 全库区/水下库盆 + 584 m 全流域 + 3D 水面 + 地质厚边** | **2.71** | **549,521** | **1,060,307** | **~355** | **~42** | **71.9 *(29.2 + 42.7)*** | **5** | **142.9–144.9 FPS *(6.9–7.0 ms)*** | **最优平衡：加载最快、显存/内存极低、无接缝三向融合与平滑分水岭轮廓** |

### 方案选型理由（避免过度工程化）
1. **无须复杂动态四叉树 LOD**：静态三层整倍谐波嵌套（`146 m = 1460 / 10` 中环 + `584 m = 4 × 146 m` 外环）总面数仅 `105 万`（与 500 m 均匀网格持平），在桌面 GPU 上稳定满帧 `142.9–144.9 FPS`、加载仅 `340.4 ms`、显存仅 `70.81 MB`，完全无需引入易出接缝/跳变的动态 CDLOD 系统。
2. **多尺度无缝边界融合与外轮廓精修**：
   - **局部 30 m ↔ 中环 146 m（地形）**：中环向内延伸 `438 m`（至 `±1022 m`）并逐点贴合局部 `Terrain_FABDEM - 0.8 m` 精准托底，贴图基于 90 m 原生 DEM 重采样（60 m 采样网格 -> 2K）并融合 `Terrain_FABDEM` 真实 Sentinel-2 边界色调，同时复用已有 PBR 贴图挂载同款距离衰减 `triplanar-granite` 微肌理着色器；局部 `Terrain_FABDEM` 外缘 `300 m` 采用分形噪声 + 交错梯度抖动有机溶解融合，彻底消除方形“贴片”硬边。
   - **局部水面 ↔ 全库区水面**：`Basin_Reservoir_Water` 向内延伸 `438 m` 托底承接，局部 `Water_Upstream_Reflector` 外缘 `400 m` 做噪声平滑透明羽化并校准明暗色温，彻底消除水面直线接缝。
   - **中环 146 m ↔ 外环 584 m 与 D8 外轮廓**：中环外包络严格取 `584 m` 整数倍、4:1 共线对齐消除 T-junction；对 90 m 流域掩膜计算高斯平滑带符号距离场（SDF）并将外缘顶点吸附至 `sdf = 0` 曲线消除阶梯锯齿，附加暗岩地质剖面厚边裙摆（`Basin_Edge_Skirt`）与天空球地平线下深蓝灰数字孪生底色。
3. **非阻塞异步加载与原有架构零重构**：保留全部既有 `longyangxia/model.glb`（1:1 拱坝、五孔泄洪、三层动态水体、光照与点击波纹），仅通过 `scene.meta.json` 新增可选 `basinExtension` 字段异步挂载 `basin-extension.glb`；在 `realDemDamScene.ts` 中增量加入动态裁剪面（`near 1.2–900 m / far 135–3,800 km`）、高空 `FogExp2` 反比光学厚度衰减、天空球自适应跟随及水体正常/半透明/隐藏与水位联动。

---

## 三、全系统实景渲染与五视角验收结果

在完整 ReservoirTwin 应用（`/reservoir/longyangxia?mode=simulation`，`1600 × 960`，RTX 5070 Ti WebGL2）实测全部 6 个核心视角与连续鼠标滚轮缩放，控制台与页面错误 `0` 条，所有视角均稳定 `142.9–144.9 FPS`：

| 验收视角 | 截图路径 | 实测帧率 | 目视与功能核查结论 |
| --- | --- | ---: | --- |
| 1. 完整流域俯视（`132,026 km²`） | [01_full_basin_overview.png](screenshots/01_full_basin_overview.png) | `144.9 FPS` (`6.9 ms`) | 严格仅在 D8 流域掩膜内建模，流域外零冗余地形；阿尼玛卿雪峰、扎陵湖/鄂陵湖及出口龙羊峡库区脉络清晰 |
| 2. 完整库区俯视（`60.5 km`） | [02_full_reservoir_overview.png](screenshots/02_full_reservoir_overview.png) | `144.9 FPS` (`6.9 ms`) | 完整呈现在 2592 m 展示水位下 60.5 km 龙羊峡全库区 3D 水面（浅岸碧青 -> 深槽黛蓝渐变）与两岸高原山体 |
| 3. 大坝近景与泄洪/远景融合 | [03_dam_closeup_and_seam.png](screenshots/03_dam_closeup_and_seam.png) | `144.9 FPS` (`6.9 ms`) | 完整保留 1:1 拱坝、双孔泄洪动态水流与尾水特效，坝后远景延伸山脉自然衔接无接缝 |
| 4. 水下库盆地形（隐藏水体） | [04_underwater_bathymetry_hidden.png](screenshots/04_underwater_bathymetry_hidden.png) | `142.9 FPS` (`7.0 ms`) | 完整呈现 0–136 m 连续光滑雕刻的水下库盆与 20 m / 40 m 连续等深线，清晰展示淹没黄河古河槽向坝前深切汇流 |
| 5. 三维水体半透明叠加透视 | [05_3d_water_translucent_xray.png](screenshots/05_3d_water_translucent_xray.png) | `142.9 FPS` (`7.0 ms`) | 半透明 3D 库区水面与水下库盆地形同屏清晰叠合，支持水体 `正常水面 / 半透明 / 隐藏水体` 一键切换及模拟水位联动 |
| 6. 坝前库区近景接缝核查 | [06_reservoir_seam_closeup.png](screenshots/06_reservoir_seam_closeup.png) | `144.9 FPS` (`6.9 ms`) | `±1460 m` 局部水体与全库区水面无缝羽化过渡无闪烁 |
| 7. 中空俯视多尺度边界融合核查 | [07_mid_alt_seam_fusion.png](screenshots/07_mid_alt_seam_fusion.png) | `144.9 FPS` (`6.9 ms`) | 局部方形硬边与水面直线接缝消除，SDF 平滑外轮廓 + 暗岩厚边裙摆过渡自然，连续滚轮缩放流畅 |

---

## 四、后续复用至玛尔挡水库（`maerdang`）及其他水库的自动化流程

只需按以下 3 步复用 `src/workflow/basin_scene/` 脚本（无需改写任何 Three.js 引擎代码）：
1. 在 `node06` 执行 `00_extract_basin_node06.py --site maerdang --site-name 玛尔挡水电站 --lon 100.692 --lat 34.671 --hylak-id 0 --dmax-cal 203 --out-dir /data/user/longp/tmp_md_basin`（因玛尔挡 2024 年蓄水不在 2016 年 HydroLAKES v1.0 中，脚本自动跳过 HydroLAKES，阶段 2 自动按正常蓄水位 `3275 m` DEM 连通域 + 距离变换生成水下库盆），`scp` 拉回 `data/basin-raw/maerdang/` 后删除服务器临时目录；
2. 在本机执行 `01_prepare_basin_meshes.py --site maerdang --variants multi_res_mosaic` + `02_export_basin_glb_blender.py` 导出 `basin-extension.glb` 放入 `static-assets/scenes/maerdang/`；
3. 在 `maerdang/scene.meta.json` 添加 `basinExtension` 视角配置，在 `realSceneRegistry.ts` 标记 `hasBasinExtension: true`，运行 `npm run sync:assets-manifest` 即刻生效。
