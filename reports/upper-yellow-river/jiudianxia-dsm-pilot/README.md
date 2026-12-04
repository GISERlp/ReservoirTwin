# 九甸峡 Copernicus DSM 地形试点

打开 `/reservoir/jiudianxia?scene=virtual&terrain=dsm`，也可在左侧「场景控制」切换。现有虚拟坝、四孔闸门、取水塔等设施模型沿用。近坝范围保留原有设施连接地形，并向外平滑过渡到采样地形。上游库面、下游河面及放水仍为演示，水面沿 DSM 低地形成展示范围。未构建水下河床。 [示意地形](procedural-dam.png) · [DSM 枢纽](dsm-dam.png) · [DSM 库区](dsm-reservoir.png) · [DSM 下游](dsm-downstream.png)

## 坐标、数据与过渡

- 沿用本地授权的 `JD_Copernicus_GLO30_DSM.tif`，原件 216 × 180、约 1 角秒，SHA-256 为 `D21C25A21DF0EB5E967996E009820A09C75ADD102CB00D36EDF84907E68B812F`。裁切后显示范围约 3.60 × 3.69 km，使用 UTM 48N 下 30 m 双线性取样，121 × 124 点。源图、裁切参数和许可标记保存在 JSON 元数据中。 [Copernicus 产品说明](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) · [GLO-30 许可](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf)
- 项目原位置仍为 103.8338889°E、34.9244444°N。试点临时采用 Global Dam Watch 的 7114 号河道参考点 103.8325389°E、34.9220655°N 对齐显示网格。两点相距约 292 m。正 Z 沿暂定的 UTM 网格方位 350° 指向下游，正 X 指向其右侧，正 Y 向上。真实坝轴和坝肩控制点待核。 [Global Dam Watch 数据库](https://www.globaldamwatch.org/database)
- 源高程基于 EGM2008。以栅格上游平水区约 2186 m、示意下游参照值 2118 m 对齐现有场景 Y=32 和 Y=2.4。显示高差系数约 0.435，水平取样保留 DSM 地貌轮廓。工程正常蓄水位 2202 m 另属工程资料口径。坝区约 ±150 m 的原场景方向保留连接，150–420 m 沿河过渡，局部两岸也有过渡和水面遮罩。 [Copernicus 高程基准](https://dataspace.copernicus.eu/sites/default/files/media/files/2024-06/geo1988-copernicusdem-spe-002_producthandbook_i5.0.pdf#page=13)

## 复验

以下命令在 Windows PowerShell 执行。复算输出到新临时文件。

```powershell
Set-Location 'D:\a_lp\ReservoirTwin'
$pilotCheck = Join-Path $env:TEMP ('reservoir-dsm-repro-' + [guid]::NewGuid().ToString('N') + '.json')
conda run --no-capture-output -n py_tools python -X utf8 frontend/scripts/build_local_reservoir_terrain.py --source reports/jiudianxia-white-model-20261202/JD_Copernicus_GLO30_DSM.tif --output $pilotCheck
if ($LASTEXITCODE -ne 0) { throw '地形复算失败' }
Get-FileHash -Algorithm SHA256 $pilotCheck,frontend/public/reservoir-terrain/jiudianxia.json
Set-Location frontend
npm run build
if ($LASTEXITCODE -ne 0) { throw '构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-jiudianxia-terrain.mjs
```

复算 JSON 的 SHA-256 与页面资产一致，为 `13AD1E74FC7E89F0805C08CE19640703A9F76530431D720DF4F2BB6BD7B0C532`。生产构建、150 项单元测试及 Chrome 回归通过。已验证双向地形切换、切换时闸门保持开启、缺失资产回退、三种相机预设、环视、构件浮窗、天气及一键全关。1600 × 960 下，本机各取 20 帧的帧间隔中位数为原场景 6.9 ms、DSM 场景 7.0 ms。长时性能和真机触屏为 NOT_RUN。 [浏览器回归记录](browser-verification.json)
