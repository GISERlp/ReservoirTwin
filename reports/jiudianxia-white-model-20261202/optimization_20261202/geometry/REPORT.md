# 九甸峡白模｜资料对照与优化记录

状态：**供审查的示意白模，尚不能认定为现场基本还原**。本轮仅处理九甸峡；未改 Cesium 设施地图，未开始其他站建模。

## 已审资料与差异

以[交付总表](https://docs.google.com/document/d/15T50V5IB9MgHlMtG-CKPO2nRFa8ipK0S6v8zdbJiHhw/edit)为索引，目视对照六张九甸峡卫星截图（坝区近景、库区概览、两张下游朝坝及其他斜视），以及两期 Sentinel-2 真彩影像、县志下游实拍和库侧航拍。截图和版权不明照片未量测、描摹、贴图或复制到仓库。

- **坝坡**：图中浅色带有弯折与不均匀变化；旧模型两条笔直水平带过于简化。2019 年公开[资产评估说明第 23 页](https://static.cninfo.com.cn/finalpage/2019-05-28/1206307898.PDF#page=23)记载上下两层之字型马道、宽 8 m，上游坡比 1:1.4、下游综合坡比 1:1.5。两条原平台沿用 8 m 宽，在原坡面增加一个**假设性的斜向材质分区**，帮助表达折返概念。它不是物理修建的道路；真实折返点、高程、坡度和接通方式未核。两层实际马道不应理解为本模型中已按竣工图还原。
- **两岸和水面**：参考图中峡谷、岸线与下游河道不对称且有弯折；现有坝肩、库岸和坝脚岸地仍是规则化示意，不能宣称与现场一致。下游坝趾至水面 45 m、下游水位均为假设。
- **地形重要限制**：原始 GLO-30 DSM 仅提供区域约 30 m 地形体量；现有脚本在近坝走廊用人工 V 形谷、肩部过渡和裁切连接替代了部分 DSM，且水面被约束在人工显示范围内。例如相对本地示意零点，在 x=100 m、y=-400 m 的原 DSM 值约 +143.4 m，近坝人工谷值约 -17 m。该比较只说明本模型地形改动幅度，并非现场高程结论。模型水岸并非从原始 DSM 直接确定的真实岸线。
- **可核与未核**：坝顶 232×11 m、防浪墙高 3.5 m 与工程资料一致。资料记载防浪墙为 L 型，但墙脚和厚度未给出，模型仍为无厚度示意面。设计最大坝高 136.5 m 与评估记载 133 m 分开保存，不用作外露坝面高度；2202.0 m 为正常蓄水位，既不是实时水位，也不是可直接使用的 Cesium 椭球高。坝轴、水平与垂直基准、实际坡面高差、坝肩和水下基础未核。

## 修改与验证

本版保留原坝顶、坝趾、两岸和水面边界，仅对下游坝坡做共面切分和示意材质分区，并改进四个审查视角、文字标识及 Blender 场景内证据说明。位置、形状没有根据卫星截图量测或拟合。

已实际重开 `.blend` 和回读 GLB。与切分前坡面双向采样最大偏差 0.000185 m；两岸各 143 点，最大间隙约 0.000020 m；坝坡与示意地形、两水面 BVH 三角相交为 0。防浪墙与其他网格 BVH 相交为 0。GLB 10 个网格的三角面坐标和材质与 Blender 数据一致，墙材质双面。详见 [几何检查](geometry_checks.json)、[最终回读检查](verification_final.json)。这些是当前示意网格的检查，不能证明实地位置或水下基础。

## 最需要的资料

优先取得坝轴、坝顶和左右岸控制点的测绘或竣工总平面图（含坐标系和高程基准），大坝横断面及下游马道布置图，再辅以下游坝脚与岸线实测、无遮挡近照。得到这些资料后才能将近坝人工谷地替换为可核对地形，并确定真实马道与水岸关系。高分辨率授权地形或带控制点的正射资料可改善峡谷细节；不能以截图或 10 m Sentinel-2 定小构件。

## 产物

[Blender 白模](jiudianxia_white_model.blend) · [GLB](jiudianxia_white_model.glb) · [库区概览](01_reservoir_overview.png) · [库侧斜视](02_upstream_oblique.png) · [下游朝坝](03_downstream_toward_dam.png) · [侧视接岸](04_abutment_side.png)。

[视角及元数据脚本](../optimize.py) · [坝坡示意脚本](../geometry_opt.py) · [最终验证脚本](verify_final.py)；原始版本及报告保存在 `evidence_increment_20261202`。

## 复现命令

在 **Windows PowerShell** 中执行。使用新临时目录以保护现有产物；生成过程约重渲染四视图两次。

```powershell
$jtSource = 'D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202'
$jtRun = Join-Path ([System.IO.Path]::GetTempPath()) ('jiudianxia-review-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path (Join-Path $jtRun 'evidence_increment_20261202'),(Join-Path $jtRun 'optimization_20261202') | Out-Null
Copy-Item -LiteralPath (Join-Path $jtSource 'evidence_increment_20261202\jiudianxia_white_model.blend') -Destination (Join-Path $jtRun 'evidence_increment_20261202')
Copy-Item -LiteralPath (Join-Path $jtSource 'optimization_20261202\optimize.py'),(Join-Path $jtSource 'optimization_20261202\geometry_opt.py') -Destination (Join-Path $jtRun 'optimization_20261202')
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'optimization_20261202\optimize.py')
if ($LASTEXITCODE -ne 0) { throw '视角生成失败' }
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'optimization_20261202\geometry_opt.py')
if ($LASTEXITCODE -ne 0) { throw '坝坡增量失败' }
Copy-Item -LiteralPath (Join-Path $jtSource 'optimization_20261202\geometry\verify_final.py') -Destination (Join-Path $jtRun 'optimization_20261202\geometry')
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'optimization_20261202\geometry\verify_final.py')
if ($LASTEXITCODE -ne 0) { throw '最终验证失败' }
Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $jtRun 'optimization_20261202\geometry\verification_final.json') | ConvertFrom-Json
```
