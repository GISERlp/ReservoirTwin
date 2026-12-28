# 项目背景

> 只写长期有效的信息，保持精简；超过约 15 KB 时按主题拆到 `.agent/knowledge/`，这里只留索引。不写任何凭据。

## 目标与范围
- 项目目标与交付：黄河上游智慧水库数字孪生平台（ReservoirTwin），公共 UI 组件库（`@reservoirtwin/twin-ui`）及 Studio 文档站已独立拆分至同级仓库 `D:\a_lp\TwinUI`（业务端仅作为单网站运行）。提供两条正式业务主路由 `/overview`（A01 `L01` 流域总览，OpenLayers 2D ↔ Cesium 3D World Terrain）与 `/reservoir/:reservoirId`（A02 `L04` 单库三态工作台 `monitor` / `video` / `simulation`，按 `REAL_SCENE_REGISTRY` / `REAL_3D_MODEL_SITES` 自动分流至 1:1 实景 DEM 大坝或通用虚拟枢纽），并已接入 **9 座** 1:1 实景三维模型（`jiudianxia` 九甸峡、`haidianxia` 海甸峡、`longyangxia` 龙羊峡、`laxiwa` 拉西瓦、`liujiaxia` 刘家峡、`gongboxia` 公伯峡、`lijiaxia` 李家峡、`shitouxia` 石头峡、`maerdang` 玛尔挡），其余站点继续由通用虚拟枢纽兜底。
- 范围与不做的事：已由纯前端骨架阶段正式推进至 **前后端 + 数据库垂直闭环 v1**（FastAPI + 独立 PostgreSQL 16 `:5433`，全 9 站 H-A-V 曲线入库 + 玛尔挡 26F 在线径流预测与调度推演闭环）；仍严格禁止真实设备控制、虚假监测/告警或生产视频流，严禁对缺测补零，不加入 AI/PTZ 越权控件；本仓库已移除 `src/twin-ui/`、`src/playground/` 与 `/dev/twin-ui`（不再同仓运行双网站）；正式业务端锁定深色 Industrial HUD 体系。

## 运行环境与入口
- 本地 Windows：
  - 仓库根目录：`D:\a_lp\ReservoirTwin`（前端已对齐模板迁入 `src/app/frontend/`；阶段验收证据保留在 `reports/`；新建模/数据流水线统一放 `src/workflow/<站点>/`）
  - Node / npm：`v22.23.5`（`.nvmrc` 锁定；PowerShell 需确保 `D:\Program Files\nvm\.shim` 与 `%LOCALAPPDATA%\Author Software\nvm` 在 `PATH`）
  - Python / Blender：`D:\ProgramData\anaconda3\python.exe`、`D:\ProgramData\anaconda3\envs\py_tools\python.exe`、`D:\Program Files\Blender Foundation\Blender 5.1\blender.exe`
  - 常用入口（在 `src/app/frontend/` 下执行）：`npm run dev`（业务端单站 `:5180`）、`npm run build`、`npm test`、`npm run test:smoke:route-a`、`npm run test:smoke:p2`
  - 独立组件库与 Studio 仓库：`D:\a_lp\TwinUI`（`packages/twin-ui` 构建为 `@reservoirtwin/twin-ui` 供本仓库消费；`apps/studio` 独立按需运行于 `:5181`）
- 服务器 node06：本项目暂不涉及 node06，如后续接入按全局规则仅写 `/data/user/longp/`。

## 端口与数据库登记
| 位置 | 端口 | 用途 | 归属 | 本项目可写 |
|---|---|---|---|---|
| 本机 `127.0.0.1` | `5180` | ReservoirTwin 前端业务端（单网站 `npm run dev`） | ReservoirTwin | 是 |
| 本机 `127.0.0.1` | `5181` | TwinUI Studio 独立仓库文档站（`D:\a_lp\TwinUI` 按需启动） | TwinUI | 独立仓库 |
| 本机 `127.0.0.1` | `4173` | `vite preview` 生产构建预览 | ReservoirTwin | 是 |
| 本机 `127.0.0.1` | `8089` | ReservoirTwin 独立空间与三维静态资产 Nginx 服务（`/spatial-assets/`、`/health`） | ReservoirTwin | 是 |
| 本机 `127.0.0.1` | `8090` | ReservoirTwin FastAPI 业务与水文仿真后端 API（`/api/v1/*`、`/docs`、`/health`） | ReservoirTwin | 是 |
| 本机 `127.0.0.1` | `5433` | ReservoirTwin 独立 PostgreSQL 16 数据库（数据目录 `runtime/pgdata-16/`，库 `reservoir_twin`） | ReservoirTwin | 是 |
| 本机 `127.0.0.1` | `5173` / `8081–8084` | AnyBasin 前端与服务 | AnyBasin | 否（严禁抢占） |
| 本机 `127.0.0.1` | `5179` / `8087–8088` / `5432` | EcoTwin Wetland 前端、服务与 PostgreSQL 16 | EcoTwin | 否（严禁抢占） |
| 本机 `127.0.0.1` | `80` / `8080` | 原有 FS 平台 Nginx 与后端 | FS 平台 | 否（严禁抢占） |

## 数据与资产边界
- 输入数据（详见 `data/README.md`）：
  - `data/02_海甸峡｜第二批建模-20261209T033257Z-1-001.zip`（海甸峡第二批建模资料，11.39 MB）
  - `data/drive-download-20261222T081336Z-1-001.zip`（共享 Google Drive 7 座水电站模型原包，130.59 MB / 124.54 MiB，只读原件）
  - `data/dam-refs/`（6 处设施参考资料与 `dam-reference-manifest-20261206.json`，合计 65 文件 / 22.91 MB）
  - `reports/jiudianxia-dem-dam-v1/data_local/jiudianxia_aligned_10m.npz`（被九甸峡 v3 构建脚本直接读取，不可移删）
- 只读资产：`docs/handoff/ReservoirTwin_Handoff_20261130/` 与 `docs/handoff/TwinUI_Scientific_Pro_Handoff_20261201/`（历史需求与视觉基准归档）、`src/app/frontend/package-lock.json`（未经确认不随意升级依赖）、Poly Haven CC0 贴图原件、版权未明现场参考照片（仅私有目视参考，严禁纳入公开发布资产）。
- 正式成果位置：前端源码 `src/app/frontend/src/`；后端源码 `src/app/backend/`（`uv` + Python 3.12 + FastAPI + SQLAlchemy 2.0 + Alembic 模块化单体，含 `reservoirs` / `simulations` / `monitoring` / `snapshots` / `watershed` 五大业务模块，详见 `docs/BACKEND_ARCHITECTURE.md`）；独立空间静态资产根目录 `src/app/frontend/static-assets/{scenes,basin-data,textures/virtual-terrain,draco}/`（脱离 `public/`，不打入 `dist/`，由 Nginx `:8089` 与 Vite 中间件直出 `/spatial-assets/`，经 `src/config/assetBase.ts` 支持 `VITE_ASSET_BASE_URL` 与 `?v=<hash8>` 版本破缓存，`npm run verify:assets` 校验 75 文件 / 71.35 MB SHA-256、9 座实景 GLB + 9 站高密水下库盆与三维场网格 + 玛尔挡全链条矢量）；阶段验收报告与截图 `reports/`；静态资产架构评估与落地报告见 `docs/STATIC_ASSET_ARCHITECTURE_REVIEW.md`（Nginx 模板见 `docs/nginx-spatial-assets.conf.example`）。

## 关键决定及理由
- 前端工程迁入 `src/app/frontend/` 对齐 `Agent项目模板_v1.1`，并同步全部烟测、Python 构建脚本与现行文档路径；仅保留 `reports/` 位于仓库根目录作为分阶段 Gate 交付与验收证据目录。
- 新的建模/数据流水线放 `src/workflow/<站点>/`，中间数据放 `data/`，`reports/` 只放验收证据。
- 公共 UI 组件库（`@reservoirtwin/twin-ui`）与 Studio 文档站已独立拆出至同级仓库 `D:\a_lp\TwinUI`（`packages/twin-ui` + `apps/studio`）；ReservoirTwin 通过 `"@reservoirtwin/twin-ui": "file:../../../../TwinUI/packages/twin-ui"` 消费构建产物，且 `tsconfig.app.json` 启用 `preserveSymlinks: true`、`vite.config.ts` 配置 `resolve.dedupe` 与 `server.fs.allow` 保障单实例运行与类型一致。
- 统一 `UnifiedSceneHost` 管理 `ol-2d` / `cesium-3d` / `three-dam` 单一活跃 WebGL 上下文；单库三态切换不卸载中央 3D 场景（`mountCount = 1`）。
- 单库三维入口收敛为单一“进入三维场景”按钮，由 `src/data/realSceneRegistry.ts`（自动同步 `REAL_3D_MODEL_SITES`，含 `loadScenesManifest()` 后端异步预留钩子）驱动通用实景引擎 `realDemDamScene.ts`（内置离线 `DRACOLoader` WASM，支持 6 种地形着色器模式、程序化拱坝裁剪上游水/弯道下游河道、两段式陡槽+挑流射流、`gateToggleNodes` 及 `anchorThree` 融合网格浮窗锚点）自动分流至 1:1 实景模型（当前含 9 座站点，均统一至 `static-assets/scenes/<siteId>/` 并启用 16-bit Draco 压缩与 SHA-256 版本校验）或通用虚拟枢纽。
- `/overview` 支持 4 套在线底图（Esri 卫星 / EOxCloudless 哨兵 / Esri 地形 / Esri 暗色）与无限制缩放；Cesium 3D 采用椭球首帧秒开 + 异步挂载 `createWorldTerrainAsync` 流式世界地形，并隔离 `creditContainer`。
- 本地开发端口由 `5173/5174` 迁至 `5180/5181`，避让 AnyBasin 强占的 `5173` 与 EcoTwin 的 `5179`。

## 踩坑与废弃方案（禁止重踩）
- Cesium 3D 启动时若直接把未解析的 `Terrain.fromWorldTerrain(...)` 传入 `new Viewer(...)`，会导致首屏黑屏 3–5 秒且延迟离线 `NaturalEarthII` 渲染；必须先在椭球启动，再异步 `createWorldTerrainAsync`。
- Cesium 3D 启动时全量加载 4,802 条 `rivers.geojson` 的 `clampToGround` 线会打满 Worker 导致假死；必须勾选图层时懒加载且过滤主干/高级别支流。
- `TwinTable` 内部 `.twin-table` 是 `<table>` 元素，禁止对其设 `display: flex`（会导致表格横向坍缩裁切）；应使用 `compact` + `width: 100%; table-layout: fixed;`。
- CartoDB Dark Matter 瓦片在国内网络易超时，暗色底图改用 Esri Dark Gray Canvas。
- 禁止使用 OpenFloodLab AGPL-3.0-only vendor 代码或任何未审查专有素材；禁止在 UI 中出现开发/占位元文案（如“坐标基准待核”“点击联动三维视角”“切换模式不卸载”等，已纳入 `run-smoke-route-a.mjs` 黑名单）。
- Three.js `Reflector` 构造函数内部会 `UniformsUtils.clone(shader.uniforms)` 深拷贝 uniform，凡通过 `Reflector` 创建的水面（如 `realDemDamScene.ts` 上游库水）必须在 `new Reflector(...)` 之后按引用重绑 `time` / `uSunIntensity` / `uSkyColor`，否则水面波纹与天气光照会永久定格在 `t = 0`；同时三维水力/降水仿真时钟禁止在 `prefers-reduced-motion: reduce` 下冻结为 0（无障碍减动效仅作用于 TwinUI CSS 过渡）。
- 新接入外部 GLB 时需遵守四项数据防踩坑检查：① 对缺少 `NORMAL` 属性的网格（如公伯峡 `Terrain_Canyon`、`Dam_CFRD_DownstreamFace`）必须在挂接自定义地形着色器前执行 `geometry.computeVertexNormals()`，否则 `mat3(modelMatrix) * normal` 会产生 `NaN` 导致山体全黑；② 共享 1K PBR 贴图在 linear 空间比部分单文件预览内置的 512px 贴图暗约 3.3 倍，三向映射采样需做 `pow(max(raw, 0.001), 0.45)` 亮度校准以免重复拷贝贴图；③ `water-data.png` 需确保上游（`z > 0`）位于图像下半区（玛尔挡、拉西瓦、李家峡原图上下颠倒需翻转）；④ 跨左右岸融合为单一网格的构件（如石头峡 `StructConcrete`、`PowerhouseFacade`）需在 `scene.meta.json` 的 `damParts` 中配置 `anchorThree`，防止局部视角下边界框中心出屏导致浮窗隐藏。
- 完整流域三维扩展（`src/workflow/basin_scene/` + `basin-extension.glb`）防踩坑：① 整倍谐波嵌套网格（`mid_res = domainHalfExtentM / round(domainHalfExtentM / 150)`、`outer_res = 4 * mid_res`）可与局部 `±domainHalfExtentM` 及中/外环边界零 T-junction 裂缝对齐；② Blender glTF 导出会翻转 `UV.y`，在着色器中读取编码于 `uv.y` 的水深等标量属性须取 `1.0 - uv.y`；③ 高空缩放（1.8 km -> 650 km）下 `FogExp2.density` 必须按 `1 / camDist` 反比衰减，否则中空（10–35 km）会出现乳白雾幕。
- 全 9 站水下地形分级溯源与防踩坑（`06_build_all_reservoirs_bathymetry.py`）：① 严禁一刀切使用默认外推——2014 后蓄水站优先用蓄水前 30 m GLO-30（Tier 1A：玛尔挡、石头峡），2000–2010 蓄水站优先用蓄水前 30 m SRTM 2000（Tier 1B：拉西瓦、九甸峡、海甸峡、公伯峡），仅 2000 前老库采用 GEE 开源 3D-LAKES L1（Zenodo `15869612` + GCS JRC GSW 2021 30 m 同源直下，零 GEE 鉴权依赖）+ GLO-30 + 库容守恒联合反演（Tier 2：龙羊峡 `1358`、李家峡 `14839`、刘家峡 `1363`）；② 3D-LAKES L1 为 WGS84 椭球高，青海–甘肃段 EGM2008 大地水准面差距约 `-42 ~ -45 m`，必须以 `L1_max` 锚定 EGM2008 正常蓄水位；③ 超窄花岗岩峡谷（如拉西瓦）在 SRTM 2000 中存在 1–2 像元雷达叠掩堵口，须用蓄水后 GLO-30+JRC 仅做水平连通掩膜而水下高程严格取蓄水前 SRTM，方能使库盆连至大坝 `74 m` 内且库容误差 `< 0.1%`。

## 知识切片索引（`.agent/knowledge/`）
| 文件 | 内容 | 何时读 |
|---|---|---|
| *(暂未拆分，待海甸峡或后端阶段按需新增 `00_环境与端口.md`、`01_三维建模流水线.md`)* | — | — |
