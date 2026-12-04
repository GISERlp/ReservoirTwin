# 九甸峡白模 review_v3 验收记录

状态为 **PENDING_USER_REVIEW**。本版按用户审查意见调整下游坝坡、左右接岸和坝脚水岸关系，作为独立 Blender 资产供审查。

## 本版调整

- 下游堆石坡分为三段斜坡和两层水平示意马道。每层宽 8 m，与公开资产评估资料一致。马道高程、水平位置和连接路径是示意，尚未复现资料所述的之字形连接。坝顶长 232 m、宽 11 m，示意坝面高差 105 m，坝顶至坝趾综合坡比仍为 1:1.5。两条马道是坝壳网格内可编辑的面，使用独立材质槽便于辨识。 [资产评估资料，第 40 页](https://static.cninfo.com.cn/finalpage/2022-06-21/1213759557.PDF#page=40)
- 左右岸使用不同的示意坡面过渡，并沿分段坝坡两侧共边。过渡岸坡连接区域 DSM，局部形状经人为调整，并非原始测绘成果。
- 下游坝趾与示意水面之间增加可编辑的露出岸地。水面沿地形和水位的交线裁剪。坝趾到水面沿本地 Y 方向的间距为 45 m，属于视觉示意参数。岸地、水面和两岸边界分别保留为独立网格。

## 数据与坐标

区域底座使用原始约 30 m Copernicus GLO-30 DSM，资料说明水平为 WGS 84、垂直为 EGM2008。本地网格间距 20 m 由插值生成，不提高 DSM 精度。水平原点为用户提供的 103°50′02″E、34°55′28″N，折算 UTM 48N E 393490.158 m、N 3865284.854 m。X 为投影东向、Y 为北向、Z 为上，单位米。Z=0 采用 2202 m 作为示意参考，工程高程基准与 DSM 的关系尚待核实。

坝轴沿本地 X、上游为 -Y、105 m 可见坝面高差、两岸过渡和下游水位均为示意。设计论文的最大坝高 136.5 m 与资产评估的趾板基线口径 133 m 分别保留；两者均未用作本版可见坝高。截图仅用于目视参考。 [设计论文](https://sjwj.cbpt.cnki.net/portal/journal/portal/client/paper/d643bedb221930ed20a4091fd376acd4)

## 验证结果

Blender 5.1.0 实际重开 `.blend`，再导入 `.glb`。详细结果与运行日志见 [verification.json](verification.json) 和 [verification.log](verification.log)。下列偏差属于模型自身网格连接结果。

| 检查 | 结果 |
| --- | --- |
| 坝坡分段 | PASS，3 个坡段、2 个水平示意马道，宽度分别为 8 m；实际马道位置和连接路径未核。 |
| 坝面与地形 | PASS，6 m 间隔内部采样无地形露出；坝面与区域地形 BVH 三角面相交对数为 0。 |
| 左右坝侧接岸 | PASS，左右各 63 个可见坝侧边采样点，最大间隙小于 0.000024 m。外侧岸坡与地形采样间隙为 0。 |
| 坝趾、岸地、水线 | PASS，坝趾至岸地、岸地至两岸及水线边界采样最大间隙小于 0.000002 m。模型的坝趾至水面纵向间距为示意 45 m。 |
| 上下游水面 | PASS，两水面各为一个连通区域，坝侧半空间检查通过，水面与坝面 BVH 相交对数为 0。 |
| GLB 回读 | PASS，9 个网格可见顶点世界坐标包围盒与 Blender 源对象一致。 |
| 水下坝脚和基础支撑 | NOT_VERIFIED，缺少水下河床和坝基资料。 |
| 实际坝轴、位置和高程基准 | NOT_VERIFIED，待正式工程图及测绘资料确认。 |

采样、BVH 和网格间距离检查反映当前示意模型的几何状况，不能当作现场精度或工程结构验证。部分岸坡和地形边界保留简化折面，供本轮审查。

## 本地产物

- [可编辑 Blender 文件](jiudianxia_white_model.blend) · [GLB](jiudianxia_white_model.glb)
- [库区概览](01_reservoir_overview.png) · [库侧斜视](02_upstream_oblique.png) · [下游朝坝](03_downstream_toward_dam.png) · [侧视接岸](04_abutment_side.png)
- [生成脚本](build_model.py) · [坝坡剖面](dam_profile.py) · [地形和水面](terrain_and_water.py) · [参数](parameters.json) · [验证脚本](verify_model.py)

## Windows PowerShell 复现

在新临时目录复现，避免覆盖本版审查文件。

```powershell
$jiudianSource = 'D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202\review_v3'
$jiudianRun = Join-Path ([System.IO.Path]::GetTempPath()) ('jiudianxia-v3-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $jiudianRun | Out-Null
Copy-Item -LiteralPath (Join-Path $jiudianSource 'build_model.py'),(Join-Path $jiudianSource 'dam_profile.py'),(Join-Path $jiudianSource 'terrain_and_water.py'),(Join-Path $jiudianSource 'verify_model.py'),(Join-Path $jiudianSource 'terrain_grid.json'),(Join-Path $jiudianSource 'parameters.json') -Destination $jiudianRun
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jiudianRun 'build_model.py')
if ($LASTEXITCODE -ne 0) { throw '白模生成失败' }
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jiudianRun 'verify_model.py')
if ($LASTEXITCODE -ne 0) { throw '白模验证失败' }
Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $jiudianRun 'verification.json') | ConvertFrom-Json
```

2026-12-02 新增证据增量：坝顶长 232 m、宽 11 m 和上游防浪墙高 3.5 m 已由交付总表所列两项工程来源交叉核对；原坝顶尺寸不变，独立增量模型新增 3.5 m 高示意墙面，墙的实际端点、厚度、坝轴及高程基准仍为示意或未核。详见 [增量报告](../evidence_increment_20261202/REPORT.md)。

2026-12-02 数据处理更正：本版 prepare_terrain.py 使用 rasterio.sample 最近邻采样，而非双线性插值；20 m 是显示网格间距，不能提高约 30 m DSM 原始精度。新版另以双线性方式重采样，详见 [review_v5 报告](../review_v5/REPORT.md)。
