# 九甸峡 1:1 真实 DEM 贴合可交互大坝工作流验收报告（方案一打样）

> **状态**：`PENDING_USER_REVIEW`（请人工肉眼审查模型外形、地形贴合与交互效果；确认满意后即进入路线 A 二三维切换 `SceneHost` 收拢）。
> **入口地址**：`/reservoir/jiudianxia?scene=virtual&terrain=real-dem`（亦可在流域总览选中九甸峡后点击「进入 1:1 实景 DEM 大坝」，或在单库左栏「场景控制」切换 `1:1 实景大坝`）。

---

## 1. 数据源核验与地形底板升级（替代人工 V 形谷与 0.435 压缩）

经实测核查本机环境与公开数据源：
- **GEE（Google Earth Engine）**：本机 `ee 1.7.42` 调用 `ee.Initialize()` 返回 `Not signed up for Earth Engine or project is not registered`（未在当前默认配置中绑定已注册 GCP Project，且严禁读取或改动认证凭据）。
- **全球 <30 m 公开 DEM 覆盖核查**：NASA High Mountain Asia 8 m DEM（NSIDC-0772）东界止于 `103°E`，九甸峡位于 `103.833°E` 不在覆盖范围内；ASF ALOS PALSAR 12.5 m RTC 实为 SRTM 30 m 重采样，垂直精度低于 Copernicus GLO-30。
- **本轮实采并融合的 3 套公开真实数据（全量匿名 HTTPS COG 流式裁剪，无凭据风险）**：
  1. **FABDEM v1-2 裸地 DTM（30 m，EGM2008，University of Bristol `N34E103`）**：由 Copernicus GLO-30 去除森林冠层与建筑高度生成，更贴近真实山体裸地断面（与 GLO-30 差值 P95 达 `10.93 m`）；仅限本地科研与非商用评估，须遵守 CC BY-NC-SA 4.0 许可。
  2. **Copernicus GLO-30 DSM（30 m，EGM2008，AWS Open Data `N34_00_E103_00`）**：扩大裁剪至 `4.4 km × 4.4 km` 作为对照基线。
  3. **Copernicus Sentinel-2 L2A 10 m 无云夏季正射影像（`S2A_48SUD_20260813_0_L2A`，云量 `0.002%`，原生 `EPSG:32648` UTM 48N）**：
     - 通过 10 m 光学影像与 NDWI 水体掩膜精确定位九甸峡真实坝顶直边，测得真实坝轴中心约 `E = 393385 m, N = 3865242 m`（WGS84 `103.83275°E, 34.92403°N`），下游流向方位角 `0.61°`（近正北），并纠正了此前 GDW 7114 点位偏入库区上游约 200 m 的误差。
     - 沿实测坝轴线提取的 FABDEM 横断面在 `2206.5 m` 高程处的自然峡谷净宽约 `218 m`，与公开工程资料记载的 `232 m` 坝顶长高度吻合。

---

## 2. 1:1 米制分节点语义 GLB 构建与 Three.js 交互融合

全部采用 **1:1 真实米制坐标（1 单位 = 1 m，取消 0.435 高差压缩，取消人工对称 V 形谷）**：
- **局部基准**：原点位于实测坝顶中心，`Z = 0` 对应下游实测尾水 `2110.0 m EGM2008`；坝顶 `+96.5 m`（`2206.5 m`）、防浪墙顶 `+100.0 m`（`2210.0 m`）、展示库水位 `+84.0 m`（`2194.0 m`，匹配 10 m Sentinel-2 岸线）。
- **地形与水体处理（透明披露限制）**：
  - 保留 `3.6 km × 3.6 km` 真实不对称 FABDEM 峡谷山坡，10 m 核心区自适应网格（`201 × 201` 顶点），叠加 2048 px Sentinel-2 正射贴图 + 运行时 Poly Haven CC0 岩壁/地表微纹理；
  - 仅在 10 m Sentinel-2 水体掩膜内及主坝体占压的中部河床/左岸泄槽/右岸厂房台地做局部开挖与防穿模处理（不破坏两侧真实山坡），水下河床仍为示意（缺实测水下地形）；
  - 上游库面使用 Blender 导出的真实 10 m 岸线网格升级为 Three.js 实时平面反射 `Reflector`；下游洮河沿 FABDEM 实测谷底线顺坡流向下游并采用流动着色器。
- **19 个语义网格（`jiudianxia-dem-v1.glb`，2.82 MB）**：
  - 主坝（混凝土面板堆石坝 CFRD）：`Part__dam-crest`（11 m 宽沥青坝顶与路灯）、`Part__wave-wall`（3.5 m 防浪墙）、`Part__upstream-face`（1:1.4 混凝土防渗面板）、`Part__rockfill-slope`（1:1.5 下游堆石壳，两端过伸嵌岸且严格贴合溢洪道右导墙零穿插）、`Part__z-berm-road`（两层 8 m 之字形马道）。
  - 枢纽与附属设施：`Part__spillway-chute`（左岸 3 孔溢洪道与曲形陡槽）、`Gate__1..3`（3 扇独立可升降钢闸门）、`Part__stilling-basin`（下游消能海漫区）、`Part__powerhouse`（右岸 300 MW 地面发电厂房与开关站）、`Part__intake-tower`（右岸引洮与发电取水塔及栈桥）、`Part__service-house`（坝顶右岸管理调度楼）、`Part__river-gauge`（下游水文监测站）。
- **前端交互闭环**：在 [jiudianxiaDemScene.ts](../../frontend/src/engines/three/jiudianxiaDemScene.ts) 中自动绑定现有构件高亮拾取与锚点跟随浮窗（14 项九甸峡真实语义构件）、3 孔溢洪闸门独立启闭与曲形泄槽水流/消能雾化动画、3 组 1:1 相机预设、晴/阴/雨/雾天气切换及显式 WebGL 资源释放。

---

## 3. 验收产物与实测结果

| 验收项 | 结果 | 实测证据 |
| --- | --- | --- |
| 数据采集与 10 m 对齐分析 | PASS | [00_diagnostic_dem_s2.png](00_diagnostic_dem_s2.png)、[provenance.json](provenance.json)、[jiudianxia_anchor_spec.json](jiudianxia_anchor_spec.json) |
| Blender 5.1 建构、GLB 回读与 5 视角渲染 | PASS | `2.82 MB` / 19 网格，[geometry_verification.json](geometry_verification.json)、`01_downstream_dam_hero.png`–`05_wide_canyon_overview.png` |
| TypeScript 类型检查 & 生产构建 | PASS | `npm run build` 退出码 0（18.07 s） |
| 单元测试（兼容零回归） | PASS | `npm test` 9 文件 / 150 项全通过 |
| Chrome WebGL2 实测与性能采样 | PASS | [browser-verification.json](browser-verification.json)：0 错误，20 帧间隔中位数 `6.9 ms` / P95 `7.0 ms`（NVIDIA RTX 5070 Ti ANGLE D3D11），4 张实拍 `browser_01`–`browser_04` |
| 长时稳定性 / 跨设备 / 真机触屏 | NOT_RUN | 待路线 A 收拢阶段统一回归 |

---

## 4. 完整可复现命令（Windows PowerShell）

```powershell
# 1. 下载裁剪多源真实底板（原始 GeoTIFF 仅留本地 data_local/，不入 Git）
$cert = & 'D:\ProgramData\anaconda3\python.exe' -c "import certifi; print(certifi.where())"
$env:CURL_CA_BUNDLE = $cert; $env:SSL_CERT_FILE = $cert; $env:REQUESTS_CA_BUNDLE = $cert
$env:PATH = "D:\ProgramData\anaconda3\envs\py_tools;D:\ProgramData\anaconda3\envs\py_tools\Library\bin;D:\ProgramData\anaconda3\envs\py_tools\Scripts;$env:PATH"
& 'D:\ProgramData\anaconda3\envs\py_tools\python.exe' -X utf8 'D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1\01_fetch_jiudianxia_dem_and_s2.py'
& 'D:\ProgramData\anaconda3\envs\py_tools\python.exe' -X utf8 'D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1\02_analyze_dem_and_anchor.py'
& 'D:\ProgramData\anaconda3\envs\py_tools\python.exe' -X utf8 'D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1\04_prepare_terrain_and_texture.py'

# 2. Blender 5.1 导出 1:1 语义 GLB 与 5 视角渲染
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --python-exit-code 1 --python 'D:\a_lp\ReservoirTwin\reports\jiudianxia-dem-dam-v1\05_build_jiudianxia_dem_glb.py'

# 3. 前端构建、单测与 Chrome WebGL2 回归
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
npm test
node tests/smoke/run-smoke-jiudianxia-dem-dam.mjs
```

> **已知限制（诚实声明）**：30 m FABDEM 仍受限于原始格网分辨率，水下河床及工程竣工图缺失；溢洪道孔口尺寸、厂房与取水塔细部外形仍属基于公开文献与 10 m 影像约束的工程示意表达，后续接入甲方 1:2000 DEM / 倾斜摄影 / BIM 后可直接按同节点名替换。
