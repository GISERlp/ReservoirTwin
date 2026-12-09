# ReservoirTwin 项目后续逻辑实现、后端架构与真实数据融合交付说明（Codex 执行指南）

> **目标读者**：项目负责人与负责后续工程实施的 Codex CLI 代理。
> **文档定位**：在**保持当前已验收前端视觉框架、双进程隔离与 TwinUI 公共层不变**的前提下，定义后端整体架构、数据库模型、前后端接口契约、真实空间/水文/三维/视频数据采集与预处理流水线，以及可直接分步交由 Codex 执行的任务包（`T1`–`T6`）。

---

## 1. 当前前端冻结基线与 Codex 不可触碰红线

截至当前分支 `feature/p2-business-layout`，前端框架与组件基线已经完成并锁死，**Codex 后续实施项目逻辑时不得推倒重做前端样式或破坏以下架构边界**：

1. **双进程与构建边界（不可回退）**
   - 正式业务端：`npm run dev`（`vite --mode app --port 5180`），仅挂载 `/overview` 与 `/reservoir/:reservoirId`，严禁重新挂接 Studio 路由或顶栏 Studio 入口。
   - 组件资源中心：`npm run dev:studio`（`vite --mode studio --port 5181`），独立进程与浏览器源运行。
   - 生产构建：`npm run build` 自动 Tree-shake 剔除全部 `src/app/frontend/src/playground/` 与 `/dev/twin-ui`。
2. **视觉与布局冻结基线**
   - 主题：正式业务端经 [main.ts](file:///D:/a_lp/ReservoirTwin/src/app/frontend/src/main.ts)、[router/index.ts](file:///D:/a_lp/ReservoirTwin/src/app/frontend/src/app/router/index.ts) 与 `<TwinStyleScope>` 三重锁死为深色 `industrial-hud`，禁止回渗浅色或 `Scientific Pro` 主题。
   - 顶栏：统一使用 `TwinHeader`（`variant="telemetry-circuit"` H-11、`fx="full"`、`pulse-mode="symmetric"`）。
   - 布局：[BasinOverviewView.vue](file:///D:/a_lp/ReservoirTwin/src/app/frontend/src/views/BasinOverviewView.vue) 使用 `L01`；[ReservoirTwinView.vue](file:///D:/a_lp/ReservoirTwin/src/app/frontend/src/views/ReservoirTwinView.vue) 使用 `L04`（原生 `#video-float` 悬浮窗）；侧栏 `TwinPanel` 统一不启用上下折叠按钮（仅保留 `TwinLayout` 左右整栏收起）。
3. **代码与合规红线**
   - `src/app/frontend/src/twin-ui/` **绝对禁止**导入业务 store、API service、水库业务类型、CesiumJS 或 Three.js。
   - 严禁复制旧项目 `OpenFloodLab`（`AGPL-3.0-only`）或任何未核实许可的第三方代码与版权素材。
   - 真实数据原件、大体积瓦片/模型、数据库密码、API Token、`.env`、SSH 密钥**严禁提交到 Git 仓库**（须全部纳入 `.gitignore` 并通过环境变量注入）。
   - 诚实数据语义：缺测统一返回 `null` + `quality: "missing"`（严禁填 `0`）；缓存滞后标 `"stale"`；虚拟仿真严格物理/接口隔离于实测表，严禁向真实设备发送控制指令，未经水文校核不输出定量 `P=1%` 淹没云图、风险区划或安全评分。

---

## 2. 后端整体架构设计（模块化单体，先轻后稳）

对齐原始交接架构规范，推荐采用 **模块化单体（Modular Monolith）** 而非过早拆分为复杂微服务，降低部署运维和跨服务一致性成本。

### 2.1 推荐技术栈与部署拓扑

- **主推荐后端框架**：**Spring Boot 3.4 + Java 21 + Spring Web / WebFlux (SSE) + Flyway + Spring Security (JWT)**（贴合国内水利/政企交付与长期维护习惯；若前期需快速对接 Python 水文/GDAL 脚本做科研原型，可先以 **FastAPI (Python 3.12) + SQLAlchemy/GeoAlchemy2 + Alembic** 实现同等 REST/SSE 契约，因前后端通过 OpenAPI 解耦，未来替换无感）。
- **核心数据库**：**PostgreSQL 16 + PostGIS 3.4（空间矢量/坐标系）+ TimescaleDB（水情/测站高密时序超表）**，单库同时承载 GIS 空间查询与亿级时序历史回溯，避免同时维护多套异构库。
- **空间与三维资产托管**：**Nginx 静态切片服务 + MinIO（对象存储）**，托管 Quantized-Mesh 地形、3D Tiles、Draco/KTX2 压缩 `.glb` 大坝模型及 COG 遥感影像；矢量瓦片可用 **PostGIS `ST_AsMVT` + Martin** 直出。
- **视频流只读网关**：**MediaMTX**（或 ZLMediaKit），将内网/现场 RTSP 或国标 GB28181 视频流转封装为浏览器原生可播的 **WebRTC (WHEP) / LL-HLS**，**只暴露只读拉流地址，禁止开放云台 PTZ 与写操作接口**。

```mermaid
flowchart LR
  subgraph FE["已冻结前端框架 (Vue 3 + TwinUI)"]
    OV["/overview (L01)"]
    RV["/reservoir/:id (L04)"]
    SH["SceneHost (Cesium / Three)"]
    SVC["services/ (demo | api 适配器)"]
  end

  subgraph GW["统一反向代理 (Nginx)"]
    API_GW["/api/v1/* & /api/v1/stream/*"]
    ASSET_GW["/assets/terrain|3dtiles|models/*"]
    MEDIA_GW["/media/whep|hls/*"]
  end

  subgraph BE["后端模块化单体 (Spring Boot 3 / FastAPI)"]
    M1["reservoir-catalog\n水库档案与梯级拓扑"]
    M2["telemetry-ingestion\n时序接入与 QC 质控"]
    M3["realtime-gateway\nREST + SSE 推送"]
    M4["spatial-asset-service\n三维锚点与资产登记"]
    M5["media-gateway-ctrl\n摄像头名录与只读鉴权"]
    M6["simulation-service\n隔离快照与虚拟演示"]
  end

  subgraph STORE["存储与媒体基础设施"]
    PG[("PostgreSQL 16\nPostGIS + TimescaleDB")]
    MINIO[("MinIO / 静态切片目录")]
    MTX["MediaMTX\nRTSP/GB28181 -> WebRTC/HLS"]
  end

  FE --> GW
  API_GW --> BE
  ASSET_GW --> MINIO
  MEDIA_GW --> MTX
  BE --> PG
  M4 --> MINIO
  M5 --> MTX
```

### 2.2 核心数据库建模（Schema 分离：`obs` 实测域 vs `sim` 仿真域）

1. **基础空间与档案表（Schema: `catalog`）**
   - `dim_reservoir`：`reservoir_id (PK)`, `name`, `code`, `cascade_order`, `region_tag`, `project_type`, `dam_type`, `normal_water_level_m`, `dead_water_level_m`, `flood_limit_level_m`, `total_capacity_mcm`, `dam_geom GEOMETRY(Point, 4326)`, `polygon_geom GEOMETRY(MultiPolygon, 4326)`, `has_live_data BOOLEAN`, `source_license`。
   - `dim_cascade_edge`：`upstream_id`, `downstream_id`, `river_reach_name`, `distance_km`（仅表达真实拓扑位置与河段长度，不虚构影响百分比）。
   - `dim_station`：`station_id (PK)`, `reservoir_id (FK)`, `name`, `kind` (`water-level|rain|deformation|seepage|flow`), `geom GEOMETRY(PointZ, 4326)`, `elevation_m`, `sampling_interval_sec`。
   - `dim_device`：`device_id (PK)`, `reservoir_id (FK)`, `name`, `device_group`, `channel_code`, `last_heartbeat_at`, `status` (`normal|warning|danger|offline|unknown`)。
   - `dim_camera`：`camera_id (PK)`, `reservoir_id (FK)`, `name`, `group_code` (`dam|reservoir|spillway|channel`), `geom GEOMETRY(PointZ, 4326)`, `stream_key`, `protocol` (`webrtc|hls`), `read_only BOOLEAN DEFAULT TRUE`（严禁存明文 RTSP 账号密码于前端返回字段）。
   - `dim_spatial_asset`：`asset_id (PK)`, `reservoir_id (FK)`, `scene_kind` (`basin|reservoir|engineering`), `asset_type` (`terrain|imagery|3dtiles|glb|geojson`), `url`, `anchor_lon`, `anchor_lat`, `anchor_alt_m`, `heading_deg`, `scale`, `vertical_datum` (`WGS84|EGM2008|CGCS2000`), `up_axis` (`Y|Z`), `license_note`。
2. **水情与工程监测时序超表（Schema: `obs`）**
   - `ts_monitoring_observation`（TimescaleDB Hypertable，按 `observed_at` 分区）：
     - 列：`observed_at TIMESTAMPTZ NOT NULL`, `received_at TIMESTAMPTZ NOT NULL`, `reservoir_id TEXT NOT NULL`, `station_id TEXT NOT NULL`, `metric_id TEXT NOT NULL`（如 `water_level_m`, `inflow_cms`, `outflow_cms`, `rain_mm`, `seepage_lps`, `gate_opening_pct`）, `value DOUBLE PRECISION NULL`, `unit TEXT`, `quality TEXT NOT NULL` (`valid|stale|missing|invalid|unknown`), `source TEXT NOT NULL` (`observed|satellite|demo`), `origin_tag TEXT`。
     - 索引：`(reservoir_id, metric_id, observed_at DESC)`；连续聚合视图 `ts_obs_hourly` / `ts_obs_daily` 支撑大跨度历史回溯。
   - **自动化 QC 质控规则（后端入库/查询强制执行）**：
     - 原始值缺失 -> `value = NULL, quality = 'missing'`（绝不补 `0`）；
     - 越过物理合理上下界（如水位低于库底高程或高于坝顶 + 10m）-> `quality = 'invalid'`；
     - `NOW() - observed_at > 2 * sampling_interval_sec` -> 查询时实时降级标记 `quality = 'stale'`。
3. **虚拟仿真沙箱表（Schema: `sim`，独立数据库角色权限，对 `obs` 只读）**
   - `sim_snapshot`：`snapshot_id (PK)`, `reservoir_id`, `created_at`, `base_observed_at`, `base_level_m`, `base_gate_openings_json`, `source DEFAULT 'simulated'`。
   - `sim_scenario_run`：`run_id (PK)`, `snapshot_id (FK)`, `virtual_level_m`, `virtual_gate_openings_json`, `duration_sec`, `visual_keyframes_json`（仅驱动前端 `BusinessSceneStage` / Three.js 闸门与水面高度视觉演示；除非引入经水文校核的 Z-V 曲线或泄流公式，否则绝不返回预测流量或下游风险等级）。

### 2.3 前后端 API 契约映射（直接对接现有 `src/app/frontend/src/types/contracts.ts`）

在前端新增 `src/app/frontend/src/services/` 目录（含 `dataProvider.ts` 抽象接口、`demoProvider.ts` 保留现有离线 DEMO、`apiProvider.ts` 对接真实后端），通过环境变量 `VITE_DATA_SOURCE=demo|api` 与 `VITE_API_BASE_URL` 切换，**保持视图组件 Props 不变**：

| 方法与路径 | 前端消费者 | 核心响应结构（与 `contracts.ts` 字段一致） |
| :--- | :--- | :--- |
| `GET /api/v1/basin/overview` | `BasinOverviewView.vue` | `{ reservoirs: ReservoirSummary[], cascadeEdges: CascadeEdge[], basinBounds, dataScopeNote }` |
| `GET /api/v1/reservoirs/{id}/summary` | `BasinOverviewView` / `ReservoirTwinView` | 工程档案 + 最新核心 `MonitoringValue[]`（含 `quality/observedAt/receivedAt/source`）；无效 ID 返回 HTTP `404` 触发前端已有 `invalid-reservoir-state` |
| `GET /api/v1/reservoirs/{id}/telemetry/series` | `TwinChart (C01)` + `TwinTimeController (history)` | 参数 `metricIds`, `from`, `to`, `stepSec`；返回按时间桶对齐的 `categories[]` 与 `series[]`，**缺测时间桶必须显式输出 `null`** 以配合前端 `connectNulls: false` |
| `GET /api/v1/reservoirs/{id}/stations` | `monitor-device-table` & 空间测点 | 测站列表 + 最新观测值 + WGS84 经纬度高程 |
| `GET /api/v1/reservoirs/{id}/devices` | 右侧设备通道表 | 设备状态列表（仅真实心跳判定，无心跳回 `unknown`/`offline`） |
| `GET /api/v1/reservoirs/{id}/cameras` | `video-camera-table` & `L04 #video-float` | 只读摄像头目录 + 短期签名 `webrtcUrl` / `hlsUrl`（`readOnly: true`） |
| `GET /api/v1/reservoirs/{id}/assets/3d` | P4 `SceneHost` (Cesium / Three) | 地形、影像、3D Tiles、`.glb` URL 及 WGS84↔ENU 锚点/旋转/缩放元数据 |
| `POST /api/v1/reservoirs/{id}/simulation/snapshots` | `sim-create-snapshot-btn` | 从 `obs` 拍摄只读快照写入 `sim.sim_snapshot`，返回 `SimulationState` 初始化基线 |
| `POST /api/v1/reservoirs/{id}/simulation/preview` | `TwinSlider` / `sim-play-toggle` | 接收虚拟水位与闸门开度参数，返回插值视觉关键帧（`source: 'simulated'`，不触碰 `obs`） |
| `GET /api/v1/stream/reservoirs/{id}` (SSE) | `core/realtime/` 订阅器 | 按需推送最新测点/设备心跳事件；切库或卸载组件时 `AbortController.abort()` 立即断开 |

---

## 3. 真实数据采集、处理与融合规划（黄河上游梯级水库群）

为确保项目在**甲方私有实测数据到位前**即可基于合法、真实、可溯源的公开地理与观测数据完成高保真融合验证，并在**甲方数据到位后**平滑替换，请严格按以下两阶段清单收集与处理数据。

> **存储规范**：仓库根目录建立 `datasets/`（仅 `datasets/MANIFEST.json` 与处理脚本 `pipelines/` 入库，`datasets/raw/` 和 `datasets/processed/` 写入 `.gitignore` 严禁提交大文件）。空间处理范围覆盖黄河上游龙羊峡—拉西瓦—李家峡—刘家峡干流段（约 `99.5°E – 103.8°E, 35.5°N – 36.6°N`）。

### 3.1 数据集清单与来源矩阵

| 类别 | 数据项 | 现阶段可下载公开真实数据源（合规开放） | 后续甲方真实数据替换项（P6） | 空间参考 / 目标格式 |
| :--- | :--- | :--- | :--- | :--- |
| **1. 数字高程地形 (DEM)** | 流域与库区 3D 地形 | **Copernicus DEM GLO-30**（30m，ESA 开放许可）或 NASA SRTM 1-ArcSecond（30m） | 甲方 1:2000/1:5000 实测 DEM 或 LiDAR 机载点云（1–5m） | `EPSG:4326` + EGM2008 -> **Quantized-Mesh**（Cesium 地形瓦片） |
| **2. 遥感影像底图 (DOM)** | 流域/库区真彩色底图 | **Sentinel-2 L2A** 无云夏季合成影像（10m，Copernicus Data Space 开放数据）或合规授权天地图/审图号底图 | 甲方 0.2m–0.5m 无人机正射影像 DOM | Web Mercator / `EPSG:4326` -> **XYZ / TMS / COG** 瓦片 |
| **3. 流域边界与河网水系** | 子流域面、干支流线、水库库面 | **HydroBASINS** (Lv6–8) + **HydroRIVERS** + **OpenStreetMap (OSM)** 水库多边形与黄河干流 | 甲方勘界库区红线、管理范围线与精细水下地形等深线 | `EPSG:4326` -> 入 PostGIS (`dim_*`) + **GeoJSON / MVT** |
| **4. 水库工程基础档案** | 坝址坐标、坝型、特征水位、梯级序 | **GRanD v1.3** (Global Reservoir and Dam Database) + 公开工程志（龙羊峡/拉西瓦/李家峡/刘家峡公开设计指标） | 甲方核定工程特性表、精准库容曲线（Z-V 表）与泄流曲线 | JSON / CSV -> PostGIS `catalog.dim_reservoir`（显式标 `origin_tag`） |
| **5. 历史水文/卫星水位** | 真实时序曲线与历史回溯 | **NASA/CNES SWOT** 卫星测高湖库产品 / **HydroWeb (THEIA)** 雷达测高水库水位时间序列（含真实采样间隔断点！） | 甲方 SCADA / 水情自动测报系统实时与历史库水位、入出库流量、闸门开度、渗流变形 | UTC ISO-8601 CSV/NetCDF -> TimescaleDB `obs.ts_monitoring_observation`（卫星源明确标注 `source='satellite'`） |
| **6. 流域气象与降水** | 降雨过程与气温辅助指标 | **ERA5-Land**（小时/日降水气温，CDS 免费开放）或 **NASA GPM IMERG** 卫星降水 | 流域雨量站实时遥测接口 | NetCDF -> 子流域面雨量聚合 -> TimescaleDB |
| **7. 枢纽大坝三维模型** | Three.js 精细工程场景 | 自建 Blender 参数化拱坝/重力坝 `.glb`（含可编程命名节点 `Gate_01`、`Gate_02`、`WaterSurface`、`Spillway_Flow`，自主版权） | 甲方无人机倾斜摄影 **OSGB -> 3D Tiles** + 枢纽 **BIM (Revit/IFC -> GLB)** | 局部 ENU 米制坐标（Y-up）+ 锚点元数据登记至 `dim_spatial_asset` |
| **8. 视频流媒体** | `L04 #video-float` / 宫格只读流 | 自拍或 CC0 开源水体/工程测试 MP4，经本地 **MediaMTX + ffmpeg** 推流转 HLS / WebRTC 验证 | 甲方 NVR / GB28181 / RTSP 内网视频源（经 MediaMTX 只读代理） | WebRTC (WHEP) / LL-HLS，前端零直连 RTSP |

### 3.2 真实数据预处理流水线设计（`pipelines/`）

建议由 Codex 在 `pipelines/` 目录下构建可重复运行的 Python CLI 流水线（独立虚拟环境 `uv` / `venv`，绝不污染前端）：

1. `pipelines/01_dem_and_imagery.py`：裁剪指定 BBOX 的 Copernicus DEM 瓦片 -> `gdalwarp` 统一 `EPSG:4326` -> 校验高程范围（青海—甘肃段约 `1600m–4800m`）-> 调用 `ctb-tile`（Docker 容器）输出 Quantized-Mesh 地形切片到 `datasets/processed/terrain/`。
2. `pipelines/02_hydro_vectors.py`：使用 `geopandas` / `ogr2ogr` 裁剪 HydroBASINS、HydroRIVERS 与 OSM 库区水面 -> 简化拓扑（按缩放级别分 LOD）-> 导出 `GeoJSON` 并批量 `UPSERT` 至 PostGIS `catalog` 表。
3. `pipelines/03_timeseries_etl.py`：解析 SWOT/HydroWeb 水位序列与 ERA5-Land 降水 NetCDF -> 统一转为 UTC 时间戳、执行物理边界检查、保留缺失 `NULL` 不插值 -> 批量写入 TimescaleDB `obs.ts_monitoring_observation`，自动填充 `quality` 与 `origin_tag`。
4. `pipelines/04_model_optimize.py`：使用 `gltf-transform` 对 `.glb` 大坝模型执行 Draco 几何压缩与 KTX2 纹理压缩 -> 校验必选可控节点名称（`Gate_*`, `WaterSurface`）与包络盒尺寸 -> 生成 `anchor.json` 注册入 `dim_spatial_asset`。
5. `pipelines/05_generate_manifest.py`：扫描全部已处理资产，生成可追溯的 `datasets/MANIFEST.json`（含数据源 URL、下载时间、坐标系、许可证类型、SHA256 校验值与是否涉密标记）。

---

## 4. 交付给 Codex 的分阶段任务包（Task Queue & `codex exec` 模板）

每个任务均独立验收、边界清晰，按 `T1 -> T2 -> T3 -> T4 -> T5 -> T6` 顺序执行；**严禁让 Codex 在单个任务中同时修改后端、三维引擎和 TwinUI 样式**。

### 任务 T1：后端工程脚手架与 PostGIS/TimescaleDB 数据模型
- **目标**：初始化 `backend/` 模块化单体与 `deploy/docker-compose.dev.yml`（PostgreSQL 16 + PostGIS + TimescaleDB + MinIO + MediaMTX），编写 Flyway/Alembic 初始迁移脚本建立 `catalog` / `obs` / `sim` 三大 Schema 与健康检查端点 `/api/v1/health`。
- **允许修改**：`backend/`、`deploy/`、`.gitignore`（补充忽略 `datasets/raw/`、`datasets/processed/`、`.env`）。
- **禁止触碰**：`src/app/frontend/src/twin-ui/`、`src/app/frontend/src/views/`、`src/app/frontend/src/playground/`。
- **验收标准**：`docker compose up -d` 启动全部容器健康；迁移脚本幂等执行通过；后端单测与 OpenAPI 文档可访问。

### 任务 T2：公开真实 GIS 与卫星/气象数据预处理流水线
- **目标**：搭建 `pipelines/`（Python + GDAL/GeoPandas）脚本，完成龙羊峡—刘家峡段公开 DEM、流域水系、水库基准档案及 SWOT/ERA5 真实公开时序样本的清洗、质检与 PostGIS/TimescaleDB 入库，并输出 `datasets/MANIFEST.json`。
- **允许修改**：`pipelines/`、`datasets/MANIFEST.json`（仅元信息清单，不提交二进制原件）。
- **禁止触碰**：`src/app/frontend/`。
- **验收标准**：PostGIS 中可查询到 4 座水库真实经纬度与库面多边形；TimescaleDB 含真实卫星水位/降雨序列且缺测保持 `NULL` 与 `quality='missing'`，无伪造实时读数。

### 任务 T3：后端业务 REST/SSE API 与前端 `services/` 适配器对接
- **目标**：实现 2.3 节全部 REST + SSE 接口与 QC 状态判定；在前端新增 `src/app/frontend/src/services/`（支持 `VITE_DATA_SOURCE=demo|api` 切换），将 `BasinOverviewView.vue`、`ReservoirTwinView.vue` 与 `appShell.ts` 接入该抽象层（保持默认 `demo` 模式下全部 142 项单测与 6 套 Playwright 烟测继续通过，切换 `api` 模式即渲染真实数据库数据）。
- **允许修改**：`backend/`、`src/app/frontend/src/services/`、`src/app/frontend/src/types/contracts.ts`（仅向后兼容扩展）、`src/app/frontend/src/stores/`、`src/app/frontend/src/views/`（仅数据绑定，不动布局与主题配置）。
- **禁止触碰**：`src/app/frontend/src/twin-ui/`、`src/app/frontend/src/playground/`。
- **验收标准**：`demo` 模式全部前端既有 10 项测试 100% 通过；`api` 模式下联调 `/overview` 与 `/reservoir/:id`，验证 404 非法 ID 恢复、断线 `stale` 提示、仿真快照读写隔离（零写入 `obs` 表）。

### 任务 T4：P4 双引擎接入（CesiumJS 流域/库区 + Three.js 枢纽大坝 `SceneHost`）
- **目标**：安装并审计兼容版本的 `cesium` 与 `three`（记录许可证），在 `src/app/frontend/src/core/scene/` 与 `src/app/frontend/src/engines/` 实现 `SceneHost`、`CesiumAdapter`（加载 T2 真实地形/影像/PostGIS 水系与水库点位）及 `ThreeAdapter`（加载大坝 `.glb` 并驱动 `Gate_*` / `WaterSurface` 视觉状态），平滑替换 `BusinessSceneStage.vue` 内部画布；外层 `TwinLayout (L01/L04)`、`TwinMapToolbar`、`TwinLayerControl` 与 `TwinSpatialMarker` 交互语义保持完全不变。
- **允许修改**：`src/app/frontend/package.json`（仅经审批添加 `cesium`/`three` 并锁定 `package-lock.json`）、`src/app/frontend/src/core/`、`src/app/frontend/src/engines/`、`src/app/frontend/src/components/BusinessSceneStage.vue`、新增 P4 引擎测试。
- **禁止触碰**：`src/app/frontend/src/twin-ui/`、`src/app/frontend/src/playground/`。
- **验收标准**：WebGL2 实测通过；`basin`/`reservoir` ↔ `engineering` 连续切换 ≥ 20 次无 WebGL 上下文泄漏、显式 `dispose()` 销毁旧场景资源、`npm run audit:licenses` 无传染许可。

### 任务 T5：视频只读网关与真实 WebRTC/HLS 播放器对接
- **目标**：配置 MediaMTX 本地测试流推流脚本（合法 CC0 样片），在 `src/app/frontend/src/modules/video/` 封装只读播放器（`hls.js` / 原生 WebRTC），接入 `ReservoirTwinView.vue` 的 `L04 #video-float` 与 `2×2`/`3×2` 非破坏性叠层，保持默认暂停、切模式/切库立即销毁拉流连接、绝不含 AI/PTZ 控制。
- **允许修改**：`deploy/mediamtx/`、`backend/`（流鉴权）、`src/app/frontend/src/modules/video/`、`src/app/frontend/src/views/ReservoirTwinView.vue`（仅替换视频占位槽内容）。
- **禁止触碰**：`src/app/frontend/src/twin-ui/`。
- **验收标准**：点击播放可流畅解码测试流，离开视频模式或切换水库后网络请求立即停止且无内存残留。

### 任务 T6：全栈联调、安全脱敏审计与生产部署交付
- **目标**：编写 `deploy/docker-compose.prod.yml` 与 Nginx 配置（反代 `/api`、`/assets`、`/media` 与静态构建 `src/app/frontend/dist`）；完成权限与脱敏检查、甲方 P6 真实数据替换清单与全链路端到端 Playwright 回归验收。

---

### 4.1 Codex CLI 标准调用示例（Windows PowerShell）

遵从本机 Codex 安全协议：先只读方案核查（`--sandbox read-only`），确认无误后再授权单任务目录写入（`--sandbox workspace-write`），严禁使用 `danger-full-access`，且不暴露任何密钥或凭据。

```powershell
# 1. 只读让 Codex 审查交付文档并输出 T1 详细文件清单（不修改任何文件）
Set-Location -LiteralPath 'D:\a_lp\ReservoirTwin'
codex exec --skip-git-repo-check -m gpt-6.2-sol -c 'model_reasoning_effort="high"' --sandbox read-only `
  "阅读 docs/CODEX_DELIVERY_AND_BACKEND_ARCHITECTURE.md 和 src/app/frontend/src/types/contracts.ts，只读检查项目现状并输出任务 T1（backend/ 脚手架与 PostGIS/TimescaleDB 迁移脚本）的详细实施计划、依赖版本清单和验证命令，禁止修改任何文件。"

# 2. 人工确认方案后，授权 Codex 执行单个任务包（例如 T1）
Set-Location -LiteralPath 'D:\a_lp\ReservoirTwin'
codex exec --skip-git-repo-check -m gpt-6.2-sol -c 'model_reasoning_effort="high"' --sandbox workspace-write `
  "严格按照 docs/CODEX_DELIVERY_AND_BACKEND_ARCHITECTURE.md 执行任务 T1：仅在 backend/、deploy/ 和 .gitignore 内操作，严禁修改 src/app/frontend/src/twin-ui/、src/app/frontend/src/views/ 与 src/app/frontend/src/playground/。完成后运行构建与测试并如实报告结果与未验证项。"
```

---

## 5. 给甲方的 P6 真实资料对接核对清单（后续准备）

待完成 `T1`–`T5` 后，向甲方收集以下正式资料即可无缝替换公开数据进入 P6 实景上线：
1. **水库名录与工程台账**：正式水库清单、经核定特征水位（死水位/汛限/正常蓄水位/校核洪水位）与 Z-V 库容曲线表。
2. **高精度空间资产**：授权 DOM 正射影像、高精度 DEM、库区管理红线矢量、无人机倾斜摄影（OSGB/3D Tiles）或大坝 BIM 模型（须附坐标系说明、高程基准与局部锚点坐标）。
3. **只读监测数据接口**：水情/雨情/渗流/变形/闸门开度的只读 API、数据库只读视图或 MQTT/Kafka 主题规范（含字段单位、采集频率、质量码定义与历史补录方式）。
4. **只读视频通道清单**：摄像头编码、所属工程部位、坐标、RTSP/GB28181 只读拉流凭据（仅注入服务端环境变量/密钥管理，不进代码仓库）。
