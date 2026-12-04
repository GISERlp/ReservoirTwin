# 九甸峡白模｜新增证据增量验收

状态：待用户审查。仅九甸峡建模；六站资料见 [索引](SIX_STATION_INDEX.md)，[云盘交付总表](https://docs.google.com/document/d/15T50V5IB9MgHlMtG-CKPO2nRFa8ipK0S6v8zdbJiHhw/edit)为唯一来源索引。

本次新增证据：总表第 I 节载明 2023 年业主招标公告 §2.1 和 2019 年资产评估第 23 页均记载坝顶长 232 m、宽 11 m，上游防浪墙高 3.5 m；现有坝顶尺寸一致，不改。新增 3.5 m 高上游防浪墙**单面示意**；沿整个坝顶延伸只是占位假设，实际端点、厚度和构造未核。它不是竣工测绘结果。

原 v3 的坡面、接岸、水体和地形 9 个网格的顶点、面、世界变换与材质引用经散列比对保持不变。墙底与坝顶上游边界相接。米制、232×11 m 坝顶、3.5 m 墙高通过；GLB 实际导回，10 个网格名称及世界包围盒与 Blender 一致（误差小于 0.001 m）。四个视图为在原相机上包含新增墙面的增量渲染。[增量检查详情](incremental_verification.json)；原有几何检查沿用 [v3 验证](../review_v3/verification.json)，未重新运行。

设计最大坝高 136.5 m 与资产评估 133 m 分别留档，均不直接视为外露坝坡高度。总表另载设计坝顶 2206.5 m，评估为坝顶 EL2205.3 m、趾板基准线建基 EL2073.5 m，差值 131.8 m 与其所记 133 m 同时保留，不能混算。2202.0 m 为正常蓄水位，并非实时水位或可直接用于 Cesium 的椭球高。坝轴、上下游方位、105 m 可见高度、马道、接岸、坝趾水线距离、墙端点及当地高程对应关系均为示意；水下河床、基础支撑、现场地理配准缺证据，NOT_VERIFIED。

Google 截图及版权不明实拍只作目视比对，未量测、贴图或复制入仓库。原 Cesium 地图和已有工作树改动保留。

## 产物与复现

- [Blender](jiudianxia_white_model.blend) · [GLB](jiudianxia_white_model.glb) · [增量脚本](increment.py) · [验证脚本](verify_increment.py)
- [库区概览](01_reservoir_overview.png) · [库侧斜视](02_upstream_oblique.png) · [下游朝坝](03_downstream_toward_dam.png) · [侧视接岸](04_abutment_side.png)
- [渲染日志](increment.log) · [验证日志](verification.log)。原模型与原验证报告保留在 [review_v3](../review_v3/REPORT.md)。

以下命令在 **Windows PowerShell** 中执行；在全新临时目录运行，避免覆盖审查产物。脚本要求其目录的父目录下存在 `review_v3/jiudianxia_white_model.blend`。

```powershell
$jtSource = 'D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202'
$jtRun = Join-Path ([System.IO.Path]::GetTempPath()) ('jiudianxia-increment-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path (Join-Path $jtRun 'review_v3'),(Join-Path $jtRun 'increment') | Out-Null
Copy-Item -LiteralPath (Join-Path $jtSource 'review_v3\jiudianxia_white_model.blend') -Destination (Join-Path $jtRun 'review_v3')
Copy-Item -LiteralPath (Join-Path $jtSource 'evidence_increment_20261202\increment.py'),(Join-Path $jtSource 'evidence_increment_20261202\verify_increment.py') -Destination (Join-Path $jtRun 'increment')
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'increment\increment.py')
if ($LASTEXITCODE -ne 0) { throw '增量生成失败' }
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jtRun 'increment\verify_increment.py')
if ($LASTEXITCODE -ne 0) { throw '增量验证失败' }
Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $jtRun 'increment\incremental_verification.json') | ConvertFrom-Json
```
