# ReservoirTwin 完整流域三维场景生产流水线 (`src/workflow/basin_scene/`)

本目录提供可复用的“完整 D8 集水流域 + 完整库区水面/水下库盆 + 与现有 1:1 精细枢纽多分辨率无缝镶嵌”自动化建模流水线。首次以**龙羊峡水库（`longyangxia`）**验证通过，后续可直接通过命令行参数复用到**玛尔挡（`maerdang`）**及其他黄河上游水库。

## 流水线阶段

1. **`00_extract_basin_node06.py`**（运行于 `node06` `/data/user/longp/envs/lp_flood/bin/python`）
   - 复用 WISE-Flood 工作流的 `4_level.db` 与 ESRI-D8 反向追踪算法，基于 90 m MERIT-Hydro DEM 提取真实坝址上游完整集水流域；
   - 直接调用 WISE-Flood `code_public/hand/Bathymetry.py`（`calculate_bathymetry_merged`）结合 HydroLAKES v1.0 与 GLOBathy 生成 90 m 示意性水下库盆水深栅格（若新建水库如玛尔挡尚未收录于 HydroLAKES v1.0，则传 `--hylak-id 0` 跳过 HydroLAKES，由阶段 2 基于正常蓄水位 DEM 连通域与距离变换自动生成水下库盆）；
   - 仅输出 5 个精简文件（`basin_elv_90m.tif`、`basin_boundary.geojson`、`reservoir_hydrolakes.geojson`、`reservoir_bathymetry_90m.tif`、`basin_stats.json`），拉回本地 `data/basin-raw/<siteId>/` 后即清理 `node06` 临时目录。

2. **`fetch_s2_mosaic.mjs`**（运行于本机 Node 22，可选但强烈推荐）
   - 拉取并本地缓存开源 **EOxCloudless Sentinel-2 2025（CC-BY 4.0）** 无云真彩卫星瓦片（中环库区 `z=12` 约 20–25 m/px，外环全流域 `z=9` 约 200 m/px），输出 `s2_mid_tiles.json` 与 `s2_outer_tiles.json` 供步骤 3 精确重投影。

3. **`01_prepare_basin_meshes.py`**（运行于本机 `py_tools` Python 3.11）
   - 读取 `static-assets/scenes/<siteId>/scene.meta.json`、`data/basin-raw/<siteId>/`、本地 `rivers.geojson`、`s2_*_tiles.json` 及局部 `Terrain_FABDEM` 顶点与 Sentinel-2 色彩；
   - 使用经校验的 UTM -> 局部旋转坐标系（`+Y_blender` 为下游方位角，`+X_blender` 为面向下游右岸）对齐局部工程模型；
   - 严格仅在 D8 流域掩膜内建网，自动生成：中环 146 m 地形（含 4K 真实哨兵二号卫星贴图 + 0–136 m 连续水下库盆等深线）、外环 584 m 全流域（含 2K 哨兵二号卫星贴图）、3D 全库区水面、HydroRIVERS 分级三维贴地河网（`Basin_River_Network`）、SDF 平滑外缘全息立体边界墙（`Basin_Edge_Skirt`）及向上发光青蓝边界光幕（`Basin_Glow_Curtain`）。

4. **`02_export_basin_glb_blender.py`**（运行于本机 Blender 5.1 后台）
   - 使用 Blender C 级 `foreach_set` 批量构建网格与材质，导出 Draco 压缩 `.glb` 资产（基准方案输出至 `runtime/runs/...`，定稿输出至 `src/app/frontend/static-assets/scenes/<siteId>/basin-extension.glb`）。

## 典型复现命令（Windows PowerShell，龙羊峡示例）

```powershell
# 1. 生成多分辨率对比与推荐镶嵌方案几何与纹理
$env:PATH = "D:\ProgramData\anaconda3\envs\py_tools;D:\ProgramData\anaconda3\envs\py_tools\Library\bin;D:\ProgramData\anaconda3\envs\py_tools\Scripts;" + $env:PATH
$env:PROJ_LIB = "D:\ProgramData\anaconda3\envs\py_tools\Library\share\proj"
$env:GDAL_DATA = "D:\ProgramData\anaconda3\envs\py_tools\Library\share\gdal"
& "D:\ProgramData\anaconda3\envs\py_tools\python.exe" "D:\a_lp\ReservoirTwin\src\workflow\basin_scene\01_prepare_basin_meshes.py" `
  --site longyangxia `
  --variants 180m,270m,500m,multi_res_mosaic `
  --out-dir "D:\a_lp\ReservoirTwin\runtime\runs\20261225_lyx_basin_benchmark"

# 2. 使用 Blender 5.1 导出 Draco GLB
& "D:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python `
  "D:\a_lp\ReservoirTwin\src\workflow\basin_scene\02_export_basin_glb_blender.py" -- `
  --in-dir "D:\a_lp\ReservoirTwin\runtime\runs\20261225_lyx_basin_benchmark" `
  --variants 180m,270m,500m,multi_res_mosaic
```
