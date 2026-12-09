# 海甸峡水电站 1:1 真实 DEM 枢纽与锁林厂区建模验收报告（精校版 v2）

- **日期**：2026-12-09
- **状态**：**PASS**
- **业务验证入口**：`/reservoir/haidianxia`（单库三态工作台 `monitor` / `video` / `simulation` 自动分流至 1:1 实景 DEM 模型）
- **流水线源码**：`src/workflow/haidianxia/01_fetch_haidianxia_dem_and_s2.py` ～ `04_build_haidianxia_dem_v1.py`（原地迭代更新，无平行副本）

## 1. 资料去重、联网工程考证与摄影测量精校

1. **压缩包去重核验**：对 `data/02_海甸峡｜第二批建模-20261209T033257Z-1-001.zip`（11.39 MB）与既有 `data/dam-refs/haidianxia_ref/` 逐文件 SHA-256 比对确认：压缩包内全部 20 个现场照片、卫星截图与 GeoTIFF 均与 `haidianxia_ref/` 完全一致；仅将压缩包新增的 3 个元数据文件（`S2C_48SUD_20261030_0_L2A.json`、`影像索引.csv`、`使用说明.md`）提取至 `data/haidianxia/meta/`，原始 zip 与 `dam-refs/` 保持只读不动。
2. **开放遥感与地形配准（EPSG:32648 / EGM2008）**：
   - `FABDEM v1-2` 裸地 DTM（`N35E103`）+ `Copernicus GLO-30` DSM（`N35_00_E103_00`）
   - 夏季无云 `Sentinel-2 L2A` 10 m（`S2A_48SUD_20260813_0_L2A`，云量 `0.0025%`，与九甸峡同日同源，补齐绿/近红外波段提取 10 m 精确 NDWI 水体，并与本地 2026-10-30 资料交叉核对）
3. **联网公开工程参数 + Google Maps / Google Earth / Sentinel-2 摄影测量精校**：
   - 核验公开工程设计参数：**闸坝结合型式，从左至右依次布置为左岸挡水坝（含截渗墙与引水进水口）→ 3 孔泄洪冲沙闸 → 中隔墙 → 2 孔溢流表孔坝段 → 右岸碾压混凝土（RCC）重力坝**；**坝顶总长 316 m、最大坝高 46 m、坝顶高程 2004.0 m、正常蓄水位 2002.0 m、总装机 60 MW（3×20 MW）**。
   - 利用 Google Maps 比例尺（`100 ft = 61 px → 0.500 m/px`）、Google Earth 锁林影像（`100 m = 104 px → 0.962 m/px`）与 `Sentinel-2` 10 m 红/蓝特征像元交叉配准，锁定精确基准：
     - **拦河大坝中心**：UTM `(387006.5, 3884514.0)` / WGS84 `(103.760304°E, 35.097099°N)`；可见直坝顶 `293.8 m`，含两岸入岩坝肩总长 **`316.0 m`**；下游泄洪方位角 **`132.10°`**（与 Google Maps 量测 `132.05°` 仅差 `0.05°`！）
     - **高程基准（EGM2008，局部 `Z = 0.0 m` 锚定大坝消力池尾水 `1977.0 m`）**：坝顶 `2004.0 m`（`+27.0 m`）、防浪栏墙顶 `2005.2 m`（`+28.2 m`）、实测库水面 `1998.5 m`（`+21.5 m`）、大坝尾水 `1977.0 m`（`0.0 m`）、锁林厂房河段尾水 `1972.0 m`（`-5.0 m`）
     - **全域 2.92 km × 2.92 km（`HALF = 1460 m`）**：旋转四角 100% 落于 4.8 km 原始栅格内；距大坝东北 **1.19 km** 的**锁林 60 MW 厂房、110 kV 升压站、215 m 厂后大护坡、4 层管理楼及石家山 28 m 陶土顶调压井**全在同一实景域内，支持一键跨山飞抵。

## 2. 二次深度精校修复清单（v1 → 精校版 v2）

对照 Google Maps 高清顶视、Google Earth 锁林影像、现场实拍（`海甸峡_B04_02`、`HD_CNS_01`、`HD_GSRB_01`、`海甸峡_B04_01`）及公开设计文献，逐项修正了首版 7 项还原度偏差：

| 序号 | 首版偏差 | 精校版 1:1 实景还原 |
| --- | --- | --- |
| 1 | 泄洪冲沙闸与溢流表孔左右顺序颠倒 | 严格按设计改为 **东北左中段 3 孔泄洪冲沙闸（`Gate__1..3`，紧邻左岸引水口“正面引水、侧向排沙”，配宽大平顶检修平台、胸墙窗带与红色叠梁）+ 西南右中段 2 孔溢流表孔坝段（`Gate__4..5`，配双联深蓝灰启闭机室顶盖与光滑实用堰泄槽）** |
| 2 | 消力池左右等长 | 1:1 还原标志性 **L 形错台双槽消力池**：东北 3 孔冲沙池更长更深并设 **4 座 T 形尾槛齿墩**，西南 2 孔溢流池短约 **26 m**；两池下游布 **3 排交错防冲消力墩**，左岸顺接连续光滑斜向护岸道路 |
| 3 | 坝长仅 235 m、右岸坝面有突出肋条且缺盘山路 | 右岸碾压混凝土（RCC）坝段延展至全长 **316 m**，改为光滑折坡面 + 细密伸缩缝 + 嵌入式坝面中段巡检台，并新增 **西南右坝肩白色盘山进场路** |
| 4 | 植被禁区过宽导致右岸坝脚光秃 | 将 `foliage_block`（紧致混凝土禁树区）与 `prot`（地形保护）彻底解耦，增密至 **12,000 株** Sentinel-2 染色乔灌，恢复 **右岸 RCC 坝脚茂林、左岸峭坡林带及锁林河岸东北/南侧杨柳半岛** |
| 5 | 双门机同色且缺进水口细节 | 精准区分 **朱红橙色坝顶门机**（按 `HD_CNS_01` 复刻锥腿、双箱梁、四窗机房与悬臂小车）与 **金橙/琥珀黄色进水口门机**；垂直坝轴新建 **3 层白色进水口启闭机楼**、2×3 方格绿篱树池庭院及 2 座灰顶控制小屋 |
| 6 | 锁林厂房偏小、护坡为 3 个零散方块 | 按 `Muse06 (0.96 m/px)` 放大并精转 **72 m × 26 m 钴蓝双坡顶主厂房**（正中东立面玻璃幕墙、东南蓝顶附房）、西侧紧贴 **48 m 平顶副厂房**、**215 m 连续弯月形光滑混凝土大护坡**（双级马道 + 斜排水肋 + 顶部白护栏，地形同步阶梯整平零露土）、正东西向 **4 层管理楼 + 蓝色球场**、**2 座锥形格构式 110 kV 高压铁塔**与 **28 m 红褐陶土顶调压井** |
| 7 | 下游锁林河槽偏东且局部共面重影 | 增设锁林洮河中心中继锚点 `(387822, 3885500)` 并展宽锁林河段至 86 m 宽谷河面，优化短阔喇叭尾水湾；消除消力池与河带、尾水湾与主槽的共面 Z-fighting 缝线，增强下游河道消力墩白水涡旋着色 |

## 3. 自包含资产包与许可合规清单

海甸峡为首个按新目录规范 `src/app/frontend/public/scenes/<siteId>/` 落地的自包含实景资产包（并在 `public/scenes/manifest.json` 登记）：

| 资产路径 | 大小 | Git 状态 | 来源与许可 |
| --- | ---: | --- | --- |
| `src/app/frontend/public/scenes/haidianxia/model.glb` | 5.98 MB (44 meshes) | Git 忽略（脚本 100% 复现） | FABDEM v1-2 + Copernicus GLO-30 + Sentinel-2 L2A (2026-08-13) + 原创建模 |
| `src/app/frontend/public/scenes/haidianxia/scene.meta.json` | 13.5 KB | Git 跟踪 | 自研场景元数据（坐标、高程、相机预设、5 孔泄槽参数、碰撞包络、构筑物目录） |
| `src/app/frontend/public/scenes/haidianxia/geo-splat.png` | 78.4 KB | Git 跟踪 | 1024×1024 RGBA 曲率 / 陡崖 / 8 方位 AO / 消落带与河滩掩膜 |
| `src/app/frontend/public/scenes/haidianxia/water-data.png` | 27.9 KB | Git 跟踪 | 512×512 RGB 水深 / 岸距 / 峡谷日照数据图 |
| `src/app/frontend/public/scenes/haidianxia/foliage.bin` | 164.1 KB | Git 跟踪 | 12,000 株 Sentinel-2 染色河谷林木紧凑 Int16 二进制 |
| `src/app/frontend/public/scenes/manifest.json` | 0.9 KB | Git 跟踪 | 多站点实景场景资产总索引（`version: 2`） |

> 全部私有现场照片与 Google 卫星截图保留于 `data/dam-refs/haidianxia_ref/`（Git 忽略），严格仅作私有目视形态与尺寸参考，未复制或嵌入任何像素或商业标语文字。

## 4. 可复现构建与验证命令（Windows PowerShell）

```powershell
# 1. 拉取并裁剪海甸峡开放 DEM 与夏季无云 Sentinel-2 L2A
$env:PATH = "D:\ProgramData\anaconda3\envs\py_tools;D:\ProgramData\anaconda3\envs\py_tools\Library\bin;D:\ProgramData\anaconda3\envs\py_tools\Scripts;" + $env:PATH
D:\ProgramData\anaconda3\envs\py_tools\python.exe D:\a_lp\ReservoirTwin\src\workflow\haidianxia\01_fetch_haidianxia_dem_and_s2.py

# 2. 对齐 10 m 栅格并输出四联诊断图
D:\ProgramData\anaconda3\envs\py_tools\python.exe D:\a_lp\ReservoirTwin\src\workflow\haidianxia\02_analyze_dem_and_anchor.py

# 3. 生成 4 m 微地貌地形、2.70 km 曲流河道与自包含运行时数据图（12,000 株林木）
D:\ProgramData\anaconda3\envs\py_tools\python.exe D:\a_lp\ReservoirTwin\src\workflow\haidianxia\03_prepare_haidianxia_terrain.py

# 4. Blender 5.1 构建 model.glb / scene.meta.json 并渲染 4 张 Cycles 几何检视图
& "D:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python D:\a_lp\ReservoirTwin\src\workflow\haidianxia\04_build_haidianxia_dem_v1.py

# 5. 前端构建、单测、许可审计与 Chrome WebGL2 全链路回归验证
$nvmHome = Join-Path $env:LOCALAPPDATA 'Author Software\nvm'
$env:PATH = "D:\Program Files\nvm\.shim;$nvmHome;$env:PATH"
Set-Location D:\a_lp\ReservoirTwin\src\app\frontend
npm run build
npm test
npm run audit:licenses
npm run test:smoke:haidianxia
node tests/smoke/run-smoke-jiudianxia-dem-dam.mjs
npm run test:smoke:route-a
npm run test:smoke:taohe
```

## 5. 实测验收结果

| 检查项 | 结果 | 实测证据与指标 |
| --- | --- | --- |
| Blender Cycles 4 视角几何检视 | **PASS** | `01_v1_downstream_dam_hero.png` ～ `04_v1_wide_meander_overview.png`（316 m RCC 闸坝、左 3 冲沙闸/右 2 溢流坝、错台双槽与 4 座 T 形尾槛齿墩、红橙/金橙双色门机、28 m 陶土顶调压井、锁林 72 m 蓝顶厂房与 215 m 连续弯月大护坡全部零穿模、零露土、零共面黑缝） |
| `npm run build` (`vue-tsc` + `vite build`) | **PASS** | 0 TS 错误，6,377 模块构建成功（18.23 s） |
| `npm test` (`vitest run`) | **PASS** | 10 文件 / **158 / 158 通过** |
| `npm run audit:licenses` | **PASS** | 255 依赖包，0 Copyleft / 0 未声明许可 |
| `npm run test:smoke:haidianxia` (Chrome WebGL2) | **PASS** | `version: 2`，0 控制台/Shader/页面错误；5.98 MB GLB（6,272,552 B）+ 4 项辅助资产全加载；右岸坝脚茂林、5 孔充气白水泄槽、双色门机库面倒影、锁林 60 MW 蓝顶厂房+215 m 大护坡+河岸杨柳林跨山飞抵、雨天工况全部目视复核通过；RTX 5070 Ti 20 帧采样 **median `6.9 ms` / p95 `7.0 ms`（~144 FPS）**；详见 `browser-verification.json` 与 `browser_01`～`05` |
| `run-smoke-jiudianxia-dem-dam.mjs` (九甸峡回归) | **PASS** | 零回归，0 错误，**median `6.9 ms` / p95 `7.1 ms`** |
| `npm run test:smoke:route-a` (多站点全链路) | **PASS** | 2D/3D 总览、九甸峡 → 海甸峡 → 龙羊峡无缝切换、三态不卸载（`mountCount=1`）、1366×768 零溢出全通过，**median `6.9 ms` / p95 `7.0 ms`** |
| `npm run test:smoke:taohe` (洮河设施验收) | **PASS** | 0 错误，`p95Ms: 7.1 ms`，5 s 视频录制正常 |
