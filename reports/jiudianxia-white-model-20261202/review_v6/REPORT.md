# 九甸峡下游 Z 字坡道白模 · V6

本地审查版。打开 Blender 后，默认相机从下游朝坝。浅色连续路面属于可编辑的“堆石坝壳_示意”网格，进入编辑模式后可按材质 Z_RAMP 选择路面。四张 1600 × 1000 渲染分别展示库区、库侧、下游和侧面接岸。

**工程依据与示意取值。** 2019 年评估说明载有两层之字形马道、马道宽 8 m、上游坡比 1:1.4、下游综合坡比 1:1.5、坝顶 232 × 11 m 和防浪墙高 3.5 m。六张九甸峡卫星截图仅用于目视比较坝面折返、峡谷及库河相对位置。模型将两个高程层间的路面布置成三段横越、两个圆弧折返，横向宽 8 m。具体折返位置、两端接岸点、9 m 圆弧半径、约 9.35% 纵坡及 36.75 m 路面高差均为本地示意。工程坝高 136.5 m 和 133 m 分别留档，外露坝高沿用 105 m 示意值。[交付总表](https://docs.google.com/document/d/15T50V5IB9MgHlMtG-CKPO2nRFa8ipK0S6v8zdbJiHhw/edit) · [资产评估说明，PDF 第 23 页](https://static.cninfo.com.cn/finalpage/2019-05-28/1206307898.PDF#page=23)

**地形与水岸。** 区域底座沿用授权 GLO-30 DSM 的 20 m 显示网格。两岸和坝脚有人工过渡。上游水面拼接线采用一致的分边，下游水面覆盖坝脚岸地的整条末边。局部坐标以米计，X 东、Y 北、Z 向上。工程坝轴、近坝真实岸线和工程高程相对 EGM2008 的关系待核，2202 m 表示工程正常蓄水位。水下河床及坝基支撑缺少资料。

**成品检查。** Blender 独立重开后，224 个路面三角形沿共享边连通，113 个横断面宽约 8 m、横向等高，中心线经两次反向后连续下降。全部侧缘与坝坡共边，两个路端与岸坡连接。上游及下游各自形成一片按完整共享边连通的水面，退化面为零。下游岸地末边 71 点到河水面的最大网格距离小于 0.000001 m。GLB 重新导入后的十个网格通过三角面坐标及材质比对。这些数值描述数字模型的连接精度。[坡道实测](ramp_verification.json) · [水岸验证](verification_shore.json) · [接岸和水面检查](verification.json) · [导出检查](export_verification.json)

**生成与复核。** 输入为 V5 场景和已处理的授权地形网格。主脚本调用 z_road.py 生成坡面、terrain_and_water.py 生成岸坡与水面。以下 Windows PowerShell 命令在独立临时目录中复现产物。

```powershell
$stage = 'D:\a_lp\ReservoirTwin\reports\jiudianxia-white-model-20261202'
$run = Join-Path ([IO.Path]::GetTempPath()) ('jiudianxia-' + [guid]::NewGuid())
$src = Join-Path $stage 'review_v6'
$out = Join-Path $run 'review_v6'
$prior = Join-Path $run 'review_v5'
New-Item -ItemType Directory -Path $out,$prior | Out-Null
Copy-Item -LiteralPath (Join-Path $stage 'review_v5\jiudianxia_white_model.blend') -Destination $prior
foreach ($file in 'build_v6.py','z_road.py','dam_profile.py','terrain_and_water.py','parameters.json','terrain_grid.json','verify_ramp.py','verify_shore_v6.py','verify_model.py','verify_export.py') {
    Copy-Item -LiteralPath (Join-Path $src $file) -Destination $out
}
$blender = 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe'
foreach ($script in 'build_v6.py','verify_ramp.py','verify_shore_v6.py','verify_model.py','verify_export.py') {
    & $blender -b --python-exit-code 1 -P (Join-Path $out $script)
    if ($LASTEXITCODE -ne 0) { throw "$script 失败" }
}
Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $out 'ramp_verification.json') | ConvertFrom-Json
```
