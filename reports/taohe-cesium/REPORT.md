# 洮河设施分布 · Cesium 阶段验证

2026-12-02，工作树 `codex/p3-motion`。从流域总览进入「洮河设施地图」，对应 `/overview?map=taohe`。本轮验收范围为设施分布、底图与点选。

## 数据与底图

| 设施 | 地图表达 | 资料所给坐标换算 |
| --- | --- | --- |
| 九甸峡水库 | 用户给定坐标的点要素 | 东经 103.833889°，北纬 34.924444° |
| 海甸峡水电站 | 用户给定坐标范围的矩形 | 东经 103.750000°–103.866667°，北纬 35.083333°–35.113889° |

坐标水平基准和水位高程基准待核。总库容、正常蓄水位、控制流域面积与相邻设施距离采用用户提供的工程资料。相邻电站和城镇以资料文字展示。

CesiumJS `1.147.0` 以精确版本锁定，Apache-2.0。自然地球 Natural Earth II 为 Cesium 随包提供的公有领域区域级底图。Cesium 库、瓦片和 Worker 均由应用本地提供，构建输出附带 Cesium 许可文本，页面保留底图署名。 [Cesium 影像提供器文档](https://cesium.com/learn/cesiumjs/ref-doc/TileMapServiceImageryProvider.html)

## 验证

| 项目 | 结果 |
| --- | --- |
| 类型检查与生产构建 | PASS |
| 单测 | PASS，7 文件、143 项 |
| 许可证与生产依赖审计 | PASS，232 个锁定项通过许可证检查，本次生产依赖安全审计为 0 项 |
| Chrome 浏览器验证 | PASS。地图入口、底图加载、地图点选详情、设施列表定位、24 次定位切换、1366×768 resize、返回和重新进入均通过。 |
| 真实 GPU 与帧间隔采样 | Windows 11、Chrome 158、DPR 1、RTX 5070 Ti Laptop GPU、ANGLE D3D11。1920×1080 短采样 178 个帧间隔，P95 7.1 ms，最大 90.2 ms。生产浏览器验证加载 4 张本地底图瓦片，0 页面错误，0 外部请求。 |
| 精细影像和坝体建模 | NOT_RUN，等待原始影像、坐标和高程资料。 |

- [洮河总览 1920×1080](taohe_1920x1080.png) · [海甸峡范围 1366×768](taohe_haidianxia_1366x768.png)
- [验证录像](taohe_facilities.webm) · [浏览器原始结果](smoke-results.json)

**Windows PowerShell 复现**

```powershell
Set-Location -LiteralPath 'D:\a_lp\ReservoirTwin\frontend'
npm run build
npm run test
npm run audit:licenses
$env:TAOHE_REPORT_DIR = Join-Path ([System.IO.Path]::GetTempPath()) ('ReservoirTwin-taohe-' + [guid]::NewGuid())
npm run test:smoke:taohe
```

## 影像到手后的工作

优先检查原始 GeoTIFF 或正射影像的采集日期、坐标系、分辨率、覆盖范围和使用许可。确认两处精确坝址与坝轴线后，把配准影像作为 Cesium 局部图层，按资料精度提取坝体轮廓、库岸和设施。精细立体建模还需要同区域 DEM、无人机倾斜影像或有比例的工程图/BIM，并记录高程基准和局部模型锚点。
