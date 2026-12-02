# 黄河上游数据与本地 SQLite 验收

范围以黄河源至内蒙古托克托县河口镇为上游。河口镇附近的 HydroRIVERS 出口为 `40344825`（111.16458° E、40.23125° N），与 HydroBASINS L8 的 `4080448990` 出口匹配。该成果适合流域工作台浏览。资料出处为[靖远县水务局 · 黄河上游分段及梯级工程](https://www.jingyuan.gov.cn/zfxxgk/zc/zczxwdk/xswj/art/2024/art_245a31e3686d496196ad9282c50cceb0.html)和[地理学报头道拐站研究](https://www.geog.com.cn/article/2018/0375-5444/0375-5444-73-11-2075.shtml)。

| 数据 | 本地实际读入或生成 | 口径与出处 |
| --- | ---: | --- |
| L8 子流域 | 619 | 545 个直接连通、74 个通过数据集虚拟边归并的内流单元。[HydroBASINS v1c](https://www.hydrosheds.org/products/hydrobasins) |
| 上游外轮廓 | 414,833 km² | 对 619 个 L8 多边形合并，采用局部等积投影计算；显示时简化。出口属性 UP_AREA 为 369,069.1 km²，口径为直接连通汇水面积。传统规划资料中的 42.8 万 km² 包含其他口径的内流区域，不以近似几何替换规划数。[HydroBASINS 技术文档](https://data.hydrosheds.org/file/technical-documentation/HydroBASINS_TechDoc_v1c.pdf) |
| 河网 | 18,218 库内河段，4,802 显示河段 | 沿 NEXT_DOWN 反向追溯，仅主干和 Strahler ≥3 河段进入显示文件；其中 1,034 段标为主干。在分叉处按上游距离追踪，属于数据集概化。[HydroRIVERS v1.0](https://www.hydrosheds.org/products/hydrorivers) |
| 水库及设施 | 展示 23 条，GDW 底册 164 条 | 22 条有具名目录，海甸峡以用户资料坐标范围中心显示。九甸峡使用用户点位；其余位置为 GDW 河网定位，精确坝轴和状态待核。GDW 底册按集水范围加 0.012° 边缘容差筛选，含未核定名称与类型的原候选点。[JRC 发布 GDW v1 Delta](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GDW/GDW_v1_delta_shp/) |

SQLite 落盘于 `reports/upper-yellow-river/data-local/upper-yellow-river.sqlite3`。表有 `metadata`、`sources`、`facilities`、`barrier_inventory`、`subbasins` 和 `river_reaches`。库内两个空间表保存 WGS84 WKB。前端通过同一次生成的 `frontend/public/basin-data/` JSON 和 GeoJSON 取数。实际水位、入出库实测、运维状态和生产数据尚未导入；数据库包含[国家冰川冻土沙漠科学数据中心黄河流域水库水文资料入口](https://www.ncdc.ac.cn/portal/metadata/3ebc1722-dc0f-4114-82b7-34bfffb01816)的元数据索引。

GDW 底册为 JRC 托管的预发行 Delta，原版发布者与编制者归属保留。成果应用了空间筛选、名称约定、坐标小数截留和水系状态说明。版权 © European Union 1995–2026，数据按 CC BY 4.0；研究引用 Lehner et al. (2024)。[JRC 数据版权通知](https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GDW/GDW_v1_delta_shp/copyright.txt) · [同行评议文献](https://doi.org/10.1038/s41597-024-03752-9)

本产品使用 HydroSHEDS v1 数据库资料，© World Wildlife Fund, Inc. (2006–2022)，依许可使用。WWF 未评价本系统对原数据的改动。原数据中也包含 USGS、NASA、ESRI、CIAT、UNEP-WCMC、WWF、澳大利亚联邦和英国王室的受保护资料。参见完整许可 Exhibit B。科学引用 Lehner, Verdin & Jarvis (2008), Eos 89(10), 93–94，以及 Lehner & Grill (2013), Hydrological Processes 27, 2171–2186。[HydroSHEDS v1 许可及归属](https://data.hydrosheds.org/file/technical-documentation/HydroSHEDS_TechDoc_v1_4.pdf#page=29) · [HydroSHEDS](https://www.hydrosheds.org/)

大陆级下载只用于本机处理，保存在临时缓存。当地数据文件为可重建成果，已在相应目录内忽略，避免提交数据库及数据快照。HydroSHEDS 的独立再分发受限。当前应用仅用于本地开发。

Windows PowerShell，在仓库根目录重建。

```powershell
$cache = Join-Path $env:TEMP 'reservoir-twin-hydro-v1'
New-Item -Path $cache -ItemType Directory -Force | Out-Null
python -m pip install --target (Join-Path $cache 'deps') pyshp==3.1.11 shapely==2.2.0 pyproj==3.8.0
if ($LASTEXITCODE -ne 0) { throw 'GIS 依赖安装失败' }
$env:PYTHONPATH = Join-Path $cache 'deps'
python -X utf8 frontend/scripts/build_upper_yellow_data.py --download
if ($LASTEXITCODE -ne 0) { throw '数据生成失败' }
```

实际重建验证包括 SQLite `integrity_check` 及 `foreign_key_check`，四个前端文件均能读取。经 Shapely 检查，交付的流域外轮廓、内流区多边形及 4,802 个显示河段均通过 geometry validity。来源 SHA-256 如下。

| 源文件 | SHA-256 |
| --- | --- |
| basins.zip | 878c56bb4253a7c86273dbf5babb0b7093d344f8448d71163b88605860074c16 |
| rivers.zip | 29780b0a75f90024f22e7e2029e5e3045f7325cda0528db65c5cc4c864b98525 |
| gdw.shp | a2d220560372784bf883025842719705f169894be9be263c83bc9b6aa5294b7d |
| gdw.dbf | 937341c0524321e27db50f5e8f4732f27770dc52618395da0d4155ce5c184e58 |
| gdw.shx | 4a22b6d555bee804d8ad4ab169e87f587363d0183a802fcb6b50d773bffbb785 |
