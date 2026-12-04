# 九甸峡白模 review_v5｜资料对照与验收

状态：待用户审查的本地示意白模；未进行真实地理配准，不进入正式 Cesium 地图。本轮仅九甸峡。

## 本轮变化

1. 根据[交付总表](https://docs.google.com/document/d/15T50V5IB9MgHlMtG-CKPO2nRFa8ipK0S6v8zdbJiHhw/edit)索引的六张卫星截图、两期 Sentinel-2 与实拍作目视对照。坝坡上一版的单条长斜带改为靠岸的多段折返**示意材质分区**。工程资料记载上下两层之字型马道、宽 8 m；原有两层横向 8 m 平台及总体 1:1.5 轮廓保留。分区本身不是已核实的实体道路，位置、弯折、坡度及连接方式均为假设；未从截图量测或描摹。[2019 年资产评估说明，第 23 页](https://static.cninfo.com.cn/finalpage/2019-05-28/1206307898.PDF#page=23)
2. 原报告曾称旧 20 m 网格使用双线性插值；经查其 `rasterio.sample` 实为最近邻，现予更正。新版从已授权约 30 m GLO-30 DSM 原栅格，在局部 UTM 48N 网格上以双线性方法重采样，显示间距 20 m，**不提高原数据精度**。缩短人工 V 形谷的纵向过渡区域，让模型更早过渡至 DSM 采样；两岸接岸仍为人工示意，分段增密并调整过渡曲线，非竣工地形。
3. 重新裁切示意水岸，保持坝趾和岸坡衔接；上下游水面用不同占位色便于辨认，颜色不表示水质。下游坝脚至水线 45 m、下游水位和岸线形状仍为假设。水面不包含水下河床。
4. 保持已核的坝顶 232×11 m 和防浪墙高度 3.5 m；墙的端点、厚度、L 型底脚未核。可见坝坡高度、坝轴、两岸过渡和折返位置仍为示意。设计最大坝高 136.5 m 与资产评估 133 m 分别保存，不作为外露坝高。2202.0 m 是正常蓄水位，不是实时水位，也不能直接用作 Cesium 椭球高；DSM EGM2008 与工程高程基准的关系未核。

截图和版权不明图片仅供目视，未量测、描摹、摄影测量、贴图或复制到仓库。当前模型的近坝地形和水线仍大量依赖人为示意过渡，不能称为原始 DSM 的真实岸线，也不能声称现场基本还原。

## 验证结果

Blender 5.1 实际重开 `.blend` 并回读 `.glb`。`verification.json` 中单位、坝面与地形、两层平台剖面、坝趾岸地、两岸连接、上下游水面分离和 GLB 包围盒检查均通过。左右坝侧各 63 个采样点，最大间隙约 0.000023 m；两水面各一个连通区域，坝面与地形、水面 BVH 三角面相交为 0。`export_verification.json` 进一步核对 10 个网格的导出三角面坐标和材质、墙面双面材质与几何关系，均通过。

这些检查只验证示意网格的相互关系；不证明现场的坝轴、工程基准、水下坝脚或基础。坡岸、水体与远处地形的裁切边缘仍可见，属于本地预览范围和简化过渡。

## 产物与复现

[Blender](jiudianxia_white_model.blend) · [GLB](jiudianxia_white_model.glb) · [库区概览](01_reservoir_overview.png) · [库侧斜视](02_upstream_oblique.png) · [下游朝坝](03_downstream_toward_dam.png) · [侧视接岸](04_abutment_side.png)。[几何验证](verification.json) · [GLB 验证](export_verification.json) · [生成日志](build.log)。

以下在 **Windows PowerShell** 中执行；在新临时目录运行，避免覆盖审查文件。输入 DSM 为原阶段授权文件，`basin_flood_py37` 环境提供 rasterio。

```powershell
$jtSource = 'D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202'
$jtRun = Join-Path ([System.IO.Path]::GetTempPath()) ('jiudianxia-v5-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $jtRun | Out-Null
New-Item -ItemType Directory -Path (Join-Path $jtRun 'review_v5'),(Join-Path $jtRun 'optimization_20261202\geometry') | Out-Null
Copy-Item -LiteralPath (Join-Path $jtSource 'JD_Copernicus_GLO30_DSM.tif') -Destination $jtRun
Copy-Item -LiteralPath (Join-Path $jtSource 'optimization_20261202\geometry\jiudianxia_white_model.blend') -Destination (Join-Path $jtRun 'optimization_20261202\geometry')
Copy-Item -LiteralPath (Join-Path $jtSource 'review_v5\prepare_terrain.py'),(Join-Path $jtSource 'review_v5\dam_update.py'),(Join-Path $jtSource 'review_v5\terrain_and_water.py'),(Join-Path $jtSource 'review_v5\dam_profile.py'),(Join-Path $jtSource 'review_v5\parameters.json'),(Join-Path $jtSource 'review_v5\build_update.py'),(Join-Path $jtSource 'review_v5\verify_model.py'),(Join-Path $jtSource 'review_v5\verify_export.py') -Destination (Join-Path $jtRun 'review_v5')
conda run -n basin_flood_py37 python (Join-Path $jtRun 'review_v5\prepare_terrain.py')
if ($LASTEXITCODE -ne 0) { throw 'DSM 重采样失败' }
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'review_v5\build_update.py')
if ($LASTEXITCODE -ne 0) { throw '白模生成失败' }
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'review_v5\verify_model.py')
if ($LASTEXITCODE -ne 0) { throw '几何验证失败' }
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'review_v5\verify_export.py')
if ($LASTEXITCODE -ne 0) { throw 'GLB 回读失败' }
Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $jtRun 'review_v5\verification.json') | ConvertFrom-Json
```
