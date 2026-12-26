# ReservoirTwin 全 9 座实景水库完整流域三维场景扩展与系统负荷实测报告

- **执行日期**：2026-12-25
- **验收状态**：**PASS**（全部 9 座 1:1 实景水库均已完成 D8 流域提取、地理配准、多尺度三维建网、全息发光流域边界与前端无缝耦合，Chrome WebGL2 零报错，158/158 单元测试通过，56/56 静态资产校验通过）
- **复现与实测脚本**：
  - `node06` 批量流域与水深提取：[00_extract_basin_node06.py](file:///D:/a_lp/ReservoirTwin/src/workflow/basin_scene/00_extract_basin_node06.py)（SciPy C 级 CSR 上游图广度优先追踪 + `Bathymetry.py`）
  - 局部模型点云提取与方位角精配准：[00b_extract_local_terrain_verts.py](file:///D:/a_lp/ReservoirTwin/src/workflow/basin_scene/00b_extract_local_terrain_verts.py)、[00c_calibrate_site_coordinates.py](file:///D:/a_lp/ReservoirTwin/src/workflow/basin_scene/00c_calibrate_site_coordinates.py)
  - 多尺度网格/4K 哨兵二号影像/20 m 水密侧壁/Draco 导出：[01_prepare_basin_meshes.py](file:///D:/a_lp/ReservoirTwin/src/workflow/basin_scene/01_prepare_basin_meshes.py)、[fetch_s2_mosaic.mjs](file:///D:/a_lp/ReservoirTwin/src/workflow/basin_scene/fetch_s2_mosaic.mjs)、[02_export_basin_glb_blender.py](file:///D:/a_lp/ReservoirTwin/src/workflow/basin_scene/02_export_basin_glb_blender.py)
  - 全 9 站 GPU 负荷与 9 站连续 SPA 切换压测：[verify_all9_load_and_views.mjs](file:///D:/a_lp/ReservoirTwin/runtime/runs/20261225_all_basins/verify_all9_load_and_views.mjs)（原始数据：[all9_load_benchmark.json](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/all9_load_benchmark.json)）

---

## 一、系统负荷增量实测总评

> 测试环境：Chrome WebGL2 硬件加速（NVIDIA GeForce RTX 5070 Ti Laptop GPU，`1600×960`），`npm run build` 生产构建 + Vite `/spatial-assets/` 直出。

| 负荷维度 | 扩展前基线（仅龙羊峡含流域扩展） | 全 9 座实景水库配齐后（实测） | 实际增幅 | 结论 |
| --- | --- | --- | --- | --- |
| **前端打包体积 `dist/`** | `14.53 MB`（392 文件） | **`14.53 MB`** | **`+0 KB`** | 零增长；流域 GLB 全部走独立静态目录，不影响首屏与 `/overview` |
| **独立静态资产 `static-assets/`** | `28.03 MB`（52 文件） | **`60.20 MB`**（56 文件） | **`+32.17 MB`** | 8 座新站 `basin-extension.glb` 合计仅 `+32.17 MB`（9 站合计 `37.41 MB`） |
| **单站异步下载增量** | `5.25 MB`（龙羊峡） | **`2.43–5.69 MB` / 站** | 按需拉取单站 | 仅进入当前水库时后台异步加载，**不阻塞** 1:1 局部大坝首帧 |
| **单站切站加载耗时（SPA 路由切换）** | — | **`1.02–1.18 s`**（全量含局部+流域） | 极快 | 1 秒左右完成前站销毁 + 新站大坝与完整流域同步就绪 |
| **单站运行 JS Heap 内存** | `78.6 MB`（龙羊峡） | **`58.6–159.3 MB`**（按流域规模） | 仅驻留当前 1 站 | 切换至石头峡回落至 `58.6 MB`，回到龙羊峡回落至 `99.4 MB` |
| **9 站连续 SPA 切换内存稳定性** | — | `148.7 → 92.7 → 82.8 → 140.9 → 100.2 → 155.3 → 76.9 → 123.8 → 99.4 MB` | **零累积泄漏** | `dispose()` 严格销毁几何/材质/贴图并中止在途请求 |
| **实时渲染帧率（全流域/全库区/近景接缝）** | `142.9–144.9 FPS` | **全部 9 站均稳定 `142.9–144.9 FPS`** | **`0 FPS` 损失** | 满帧率运行（显示器 144 Hz 上限），9 站零 WebGL/Shader 报错 |
| **本地原始 90 m DEM 留档 `data/basin-raw/`** | `32.66 MB`（龙羊峡） | **`209.65 MB`**（9 站共 40+ 文件） | **`+176.99 MB`** | Git 忽略、不上线；`node06` 临时目录 `/data/user/longp/tmp_all8_basin_extract` 已清空 |

---

## 二、全 9 座实景水库流域提取、配准与性能实测明细

| 站点 | 河系 | D8 集水面积 (`km²`) | 90 m 原始 DEM (`MB`) | 局部 DEM 配准方位角 & 相关系数 `r` | 中/外环步长 | 流域扩展 GLB (`MB`) | 顶点 / 三角面 | 全流域/库区/接缝 FPS | 稳定 JS Heap (`MB`) |
| --- | --- | ---: | ---: | --- | --- | ---: | --- | --- | ---: |
| **龙羊峡** (`longyangxia`) | 黄河干流 | `132,026.3` | `32.66` | `60.80°` (`r=+0.9689`) | `146/584 m` | `5.25` | `602,259 / 1,098,631` | `142.9 / 144.9 / 144.9` | `78.6` |
| **玛尔挡** (`maerdang`) | 黄河干流 | `98,584.3` | `22.75` | `294.92°`（D8 主河谷轴，手工雕琢局部峡谷） | `145/582 m` | `4.13` | `433,435 / 777,507` | `142.9 / 144.9 / 142.9` | `138.9` |
| **拉西瓦** (`laxiwa`) | 黄河干流 | `133,153.2` | `31.41` | `77.47°` (`r=+0.9958`) | `147/587 m` | `4.50` | `501,553 / 897,861` | `142.9 / 144.9 / 144.9` | `106.3` |
| **李家峡** (`lijiaxia`) | 黄河干流 | `137,654.0` | `32.59` | `91.55°` (`r=+0.9951`，HydroLAKES `14839`) | `147/587 m` | `4.22` | `499,811 / 892,760` | `142.9 / 142.9 / 142.9` | `80.9` |
| **公伯峡** (`gongboxia`) | 黄河干流 | `144,636.5` | `34.41` | `50.59°` (`r=+0.9934`，HydroLAKES `14861`) | `147/587 m` | `4.92` | `555,441 / 1,001,012` | `142.9 / 142.9 / 144.9` | `99.8` |
| **刘家峡** (`liujiaxia`) | 黄河干流 | `182,785.0` | `44.24` | `284.00°` (`r=+0.8796`，HydroLAKES `1363`) | `146/584 m` | `5.69` | `699,822 / 1,274,792` | `142.9 / 144.9 / 142.9` | `159.3` |
| **九甸峡** (`jiudianxia`) | 洮河 | `17,210.2` | `4.54` | `0.61°` (`r=+0.9827`) | `150/300 m` | `3.23` | `244,797 / 446,651` | `144.9 / 142.9 / 142.9` | `85.9` |
| **海甸峡** (`haidianxia`) | 洮河 | `18,968.3` | `5.00` | `132.10°` (`r=+0.9663`) | `146/292 m` | `3.06` | `260,564 / 476,509` | `144.9 / 144.9 / 144.9` | `115.8` |
| **石头峡** (`shitouxia`) | 大通河 | `7,868.6` | `2.06` | `116.80°` (`r=+0.7702`，校准真实正常蓄水位 `3086 m`) | `147/293 m` | `2.43` | `135,636 / 234,341` | `144.9 / 142.9 / 144.9` | `58.6` |

> **关键科学修正记录**：
> 1. **石头峡水电站真实高程校准**：原 `scene.meta.json` 误标正常蓄水位 `3320 m`（偏高 `234 m`），已依据大通河门源石头峡真实工程参数校准为正常蓄水位 **`3086.0 m`**、坝顶 **`3091.3 m`**、河床高程基准 `2982.0 m`，与 MERIT 90 m 实测河床（`2995 m`）严格吻合；
> 2. **刘家峡东侧洮河库湾完整水面**：放开中环水面裁剪对 `by > 0` 区域的误裁（仅保留对局部坝址下游区的剔除），完整保留刘家峡 `115.6 km²` 全库区（含洮河/大夏河库湾）3D 水面。

---

## 三、27 张实景 GPU 验收截图索引

全部 9 座水库的 **全流域全息边界 (`_01_full_basin.png`)**、**全库区卫星与水体 (`_02_full_reservoir.png`)** 与 **中空大坝接缝与 20 m 水密侧壁 (`_03_dam_seam.png`)** 均已实拍存档于 `reports/basin-3d-extension-all-sites/screenshots/`：

- 龙羊峡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/longyangxia_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/longyangxia_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/longyangxia_03_dam_seam.png)
- 玛尔挡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/maerdang_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/maerdang_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/maerdang_03_dam_seam.png)
- 拉西瓦：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/laxiwa_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/laxiwa_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/laxiwa_03_dam_seam.png)
- 李家峡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/lijiaxia_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/lijiaxia_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/lijiaxia_03_dam_seam.png)
- 公伯峡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/gongboxia_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/gongboxia_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/gongboxia_03_dam_seam.png)
- 刘家峡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/liujiaxia_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/liujiaxia_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/liujiaxia_03_dam_seam.png)
- 九甸峡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/jiudianxia_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/jiudianxia_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/jiudianxia_03_dam_seam.png)
- 海甸峡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/haidianxia_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/haidianxia_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/haidianxia_03_dam_seam.png)
- 石头峡：[全流域](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/shitouxia_01_full_basin.png) · [全库区](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/shitouxia_02_full_reservoir.png) · [接缝](file:///D:/a_lp/ReservoirTwin/reports/basin-3d-extension-all-sites/screenshots/shitouxia_03_dam_seam.png)
