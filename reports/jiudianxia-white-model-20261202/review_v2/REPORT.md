# 九甸峡 Blender 白模验收记录

状态：可见白模几何检查完成，**等待用户审查**。本版使用可编辑的 Blender 集合，坝顶、上游面板、下游堆石坡、左右接岸、上游库水和下游水面分开。地理配准和水下坝脚支撑待资料核验。

## 数据与参考系

- 区域地形来自上级目录的 Copernicus GLO-30 DSM，原始 EPSG:4326、约 30 m，资料说明垂直基准为 EGM2008。20 m 局部采样是插值网格，不提高原始数据精度。坝附近的峡谷、水岸和接岸采用示意过渡，局部位置人为调整，不能用作测量结果。
- 本地坐标原点采用用户给出的经纬度 103°50′02″E、34°55′28″N，换算 UTM 48N 坐标为 E 393490.158 m、N 3865284.854 m。X 为投影坐标东向、Y 为北向、Z 向上，单位米。Z=0 采用 2202 m 的示意参考平面，不能直接当作椭球高或实测瞬时水位。工程高程与 EGM2008 的关系需另行核实。
- 公开资料给出坝顶长 232 m、宽 11 m，上游坡比 1:1.4、下游坡比 1:1.5。设计论文最大坝高 136.5 m，资产评估资料的 133 m 采用河床趾板基线口径，两值分别保留。本版可见高度 105 m、上游方向为本地 -Y、坝轴为本地 X，均为示意。 [设计论文](https://sjwj.cbpt.cnki.net/portal/journal/portal/client/paper/d643bedb221930ed20a4091fd376acd4) · [工程公告](https://manage.gsei.com.cn/index.php/cms/item-view-id-189069-page-1)
- 水面由局部地形与示意水位平面相交得到，水下地表裁切留空。未采用 Google 截图做量测、重建或贴图。闸门、洞口、坝基和厂房尚无可建模依据。

## 实测验证

Blender 5.1.0 在 Windows 上实际重开 `.blend`，回读 `.glb`。详细记录见 [verification.json](verification.json) 和 [verification.log](verification.log)。下面的数值反映示意网格之间的连续性，不代表现场测量精度。

| 项目 | 结果 |
| --- | --- |
| 场景单位、集合和坝顶尺寸 | PASS，米制、1 Blender 单位为 1 m，坝顶 232 × 11 m。 |
| 坝面与地形 | PASS，坝面与坝顶 4,448 个内部采样点没有地形露出。三角面 BVH 检测坝面和地形相交对数为 0。 |
| 可见接岸 | PASS，左右各 55 个坝侧接岸采样点，最大间隙小于 0.000036 m。接岸外缘与地形各 93 个点的采样间隙为 0。 |
| 水面与地形 | PASS，上游 11,882 个和下游 1,555 个内部采样点无地形露出。 |
| 水面与坝面 | PASS，上游水面最靠坝处 Y = −11.8 m，下游最靠坝处 Y = 154.75 m，各自处于对应坝面水线一侧；两水面分离。每个水面为一个连通区域。 |
| GLB 回读 | PASS，8 个网格可见顶点世界坐标包围盒与 Blender 源对象差值为 0。 |
| 水下坝脚、基础支撑 | NOT_VERIFIED，缺水下河床与坝基资料。可见接岸共边检查不能替代水下支撑核验。 |
| 实际地理位置、坝轴和上下游方向 | NOT_VERIFIED，待正式工程图和坐标基准确认。 |

可见区域 6 m 间隔的采样和共边距离用于检查本模型。较小尺度的细节需更密采样和更高精度资料。

## 四张 Blender 实渲染

- [库区概览](01_reservoir_overview.png)
- [库侧斜视](02_upstream_oblique.png)
- [下游朝坝](03_downstream_toward_dam.png)
- [侧视接岸](04_abutment_side.png)

## 可复现命令

在 Windows PowerShell 执行，使用一个新的空目录保存输出。以下命令复制本版脚本、参数和已处理地形格网，生成和验收过程的输出留在该目录。

```powershell
$jiudianSource = 'D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202\review_v2'
$jiudianRun = Join-Path ([System.IO.Path]::GetTempPath()) ('jiudianxia-review-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $jiudianRun | Out-Null
Copy-Item -LiteralPath (Join-Path $jiudianSource 'build_model.py'),(Join-Path $jiudianSource 'terrain_and_water.py'),(Join-Path $jiudianSource 'verify_model.py'),(Join-Path $jiudianSource 'terrain_grid.json'),(Join-Path $jiudianSource 'parameters.json') -Destination $jiudianRun
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jiudianRun 'build_model.py')
if ($LASTEXITCODE -ne 0) { throw '白模生成失败' }
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python (Join-Path $jiudianRun 'verify_model.py')
if ($LASTEXITCODE -ne 0) { throw '白模验证失败' }
Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $jiudianRun 'verification.json') | ConvertFrom-Json
```
