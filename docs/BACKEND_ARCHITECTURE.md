# ReservoirTwin 后端与数据库架构说明（v1）

> 更新日期：2026-12-29  
> 技术栈：**Python 3.12 (`uv`) + FastAPI + Pydantic v2 + SQLAlchemy 2.0 (async/asyncpg) + Alembic + PostgreSQL 16**  
> 目录位置：`src/app/backend/`

---

## 1. 整体三层静动分离架构

| 层级 | 服务与端口 | 职责边界 |
| :--- | :--- | :--- |
| **前端业务端** | Vite / Nginx `127.0.0.1:5180` | Vue 3 + TypeScript + Three.js / Cesium / OpenLayers，`/api` 自动代理至 `:8090` |
| **静态空间与三维资产层** | Nginx `127.0.0.1:8089` (`/spatial-assets/`) | 直出 9 座 1:1 实景 GLB、全流域扩展网格、贴图与离线 Draco 解码器（**大文件不进数据库**） |
| **动态业务与仿真后端** | FastAPI `127.0.0.1:8090` (`/api/v1/*`, `/docs`, `/health`) | 水库台账、H-A-V 库容插值、水文模拟过程线查询、运行监测与仿真快照持久化 |
| **关系与时序数据库** | 独立 PostgreSQL 16 `127.0.0.1:5433` (`reservoir_twin`) | 数据目录位于 `runtime/pgdata-16/`（Git 忽略），与 EcoTwin（`:5432`）完全物理隔离 |

---

## 2. 后端模块化单体目录（按业务域切片）

```text
src/app/backend/
├── app/
│   ├── main.py                  # FastAPI 应用入口、CORS、健康检查、全局异常处理
│   ├── core/                    # 基础设施：强类型配置(config)、异步库连接(database)、异常与日志
│   ├── shared/                  # 跨模块通用模型与阶段中文映射
│   └── modules/                 # 按业务域切片（每域固定 5 文件：router/schemas/service/repository/models）
│       ├── reservoirs/          # 水库基础台账与 H-A-V 水位-面积-库容曲线
│       ├── simulations/         # 模拟模型批次与日尺度出入库/库容/水位过程线
│       ├── cascade/             # 黄河上游干支流 6+2 实景梯级拓扑与串联联调求解引擎
│       ├── monitoring/          # 运行监测通道最新状态与时序（严格保留 quality，缺测存 NULL）
│       ├── snapshots/           # 三维仿真场景快照（新建/查询/恢复/删除）
│       └── watershed/           # 全链条流域产汇流（34 子流域台账、ERA5 降水/HBV-Snow 融雪/日产流过程）
├── engines/                     # 二期计算引擎预留（在线可微水库模型推理与异步任务适配）
├── scripts/                     # 运维与幂等数据入库脚本（start_pg16.ps1 / start_backend.ps1 / ingest_initial_data.py）
├── alembic/                     # 数据库表结构版本迁移脚本（0001 → 0002 → 0003_add_watershed_chain_tables.py）
├── tests/                       # pytest 自动化测试（使用独立测试库 reservoir_twin_test）
└── pyproject.toml               # uv 依赖锁定 + ruff / pyright / pytest 质量门禁
```

---

## 3. 8 张核心数据表（Alembic `0001` → `0002` → `0003_add_watershed_chain_tables`）

1. **`reservoirs`**：23 座黄河上游名录水库基础台账（含工程类别 `kind`、坝型 `dam_type`、调节能力 `regulation_type`、9 座 1:1 实景三维标记、闸孔数、特征水位、库容与流域扩展元信息 `metadata_json`；未核实站点的坝型/调节能力严格存 `NULL`）。
2. **`reservoir_hav_curves`**：水位–面积–库容（H-A-V）严格单调关系曲线（已导入全部 **9 座实景站共 `1,067` 点**：玛尔挡 167 点实测归一化曲线 + 龙羊峡 137 / 拉西瓦 211 / 李家峡 126 / 公伯峡 111 / 刘家峡 81 / 石头峡 105 / 九甸峡 103 / 海甸峡 26 点蓄水前/3D-LAKES 率定水下地形积分曲线）。
3. **`simulation_runs`**：水文/水库调度模型方案批次与分阶段精度指标（共 `12` 套方案：玛尔挡 `26F` 默认、`26C`、`26G` 实测率定方案 + 全 9 座实景站基于 Copernicus GloFAS v4.0 天然来水与实测/反演 H-A-V 曲线生成的严格水量守恒 `SOP-G4` 开源对照/规则基线方案）。
4. **`simulation_daily_series`**：日尺度模拟与实测过程线（已导入全部 9 座实景站 2021-07-06 至 2026-05-31 共 `21,492` 行；非玛尔挡实测方案 `level_obs_m` / `downstream_obs_m3s` 严格存 `NULL`，绝不补零或伪造）。
5. **`monitoring_observations`**：多源运行监测通道时序（共 `24,026` 条，按 `source` 严格区分来源：`observed` 玛尔挡地面历史实测水位 374 天 + 玛曲/军功实测流量各 1,791 天；`satellite` Zenodo Res-CN 7 座水库多星卫星测高水位质控点共 `672` 条，无高程偏差且与 EGM2008 设计区间一致；`reanalysis` 其余 8 座站 Copernicus GloFAS v4.0 日径流再分析共 `15,816` 条；`simulated` 玛尔挡 26F 率定出入库参考）。
6. **`scene_snapshots`**：用户在三维虚拟仿真模式下创建的工况快照（水位、闸门状态、天气、水面模式、视角、关联方案与日期）。
7. **`watershed_subbasins`**：流域子流域属性与多年产汇流统计表（已导入玛尔挡玛曲–军功控制区 `B001–B034` 共 34 个子流域、12,402.55 km²、6 大产流分区与质心经纬度）。
8. **`watershed_daily_processes`**：流域日尺度气象–融雪–产汇流全链条过程表（已导入 2021-01-01 至 2026-05-31 共 `1,977` 天 ERA5 降水/气温/蒸散发、HBV-Snow 降雪/融雪/积雪当量、上游玛曲与下游军功实测流量、34 子流域逐日产流 JSON）。

---

## 4. 核心 REST 接口清单（交互文档见 `http://127.0.0.1:8090/docs`）

| 方法与路径 | 用途 |
| :--- | :--- |
| `GET /health` & `GET /api/v1/health` | 服务存活与 PostgreSQL `SELECT 1` 探活（反代入口使用 `/api/v1/health` 避免与静态资产 `/health` 重名） |
| `GET /api/v1/reservoirs` | 获取 23 座水库台账，支持 `?kind=水电站/水库`、`?dam_type=`、`?regulation_type=`、`?river=`、`?region=`、`?has_real_3d_model=` 筛选 |
| `GET /api/v1/reservoirs/{site_id}/summary` | 单库汇总、最新实测/模拟指标与默认方案摘要 |
| `GET /api/v1/reservoirs/{site_id}/hav` | 获取单库 H-A-V 库容曲线点集 |
| `GET /api/v1/reservoirs/{site_id}/hav/interpolate?elevation_m=` | 按目标水位在线线性插值计算库容、水面面积与库容比 |
| `GET /api/v1/simulations/reservoirs/{site_id}/runs` | 获取单库全部模拟模型方案列表及 NSE/KGE/RMSE 指标 |
| `GET /api/v1/simulations/runs/{run_id}/timeseries` | 查询日尺度过程线（支持 `start_date`、`end_date`、`stage`、`stride`） |
| `POST /api/v1/simulations/reservoirs/{site_id}/scenario` | **全 9 座实景站在线径流预测与调度推演引擎**：玛尔挡基于率定 `26F` 可微物理方程，其余 8 站基于 `SOP-G4` 规则与 1,067 点真实 H-A-V 曲线，毫秒级在线求解“来水倍率 / 目标控蓄偏移 / 下游最大控泄上限（支持 `20–10,000 m³/s` 跨干支流量级）”情景下的逐日水位、库容、出库流量与削峰/防漫顶指标（全站水量平衡误差 `0.0 Mm³`） |
| `GET /api/v1/cascade/topology` | 获取黄河上游干流 6 库（玛尔挡→龙羊峡→拉西瓦→李家峡→公伯峡→刘家峡）+ 洮河支流 2 库（九甸峡→海甸峡）拓扑结构、河段滞时与 4 套预置联调方案 |
| `POST /api/v1/cascade/simulate` | **6+2 梯级联合调度求解引擎**：全线统一 Copernicus GloFAS v4.0 天然来水口径 + 非负区间产流剥离 + 河道滞时坦化演进 + 8 库 H-A-V 严格水量守恒串联求解（支持干支流分倍率、自定义起止日期及龙羊峡/刘家峡/九甸峡控蓄控泄联控，全线总误差 `0.00 Mm³`） |
| `GET /api/v1/monitoring/reservoirs/{site_id}/channels` | 获取单库真实观测通道（默认仅返回 `observed`/`satellite`，排除 GloFAS 再分析），含后端 `UTC+8` 今日日期新鲜度核查（`online` / `offline_archive` / `unconnected`、`is_live_today`、`stale_days`） |
| `POST /api/v1/monitoring/ingest` | 实时/批量幂等写入监测数据（`ON CONFLICT DO UPDATE`），任意通道写入今日数据后自动从 `已离线/未连接` 切换为 `实时在线` |
| `GET /api/v1/monitoring/reservoirs/{site_id}/series` | 查询单通道历史/实时观测时序 |
| `GET / POST /api/v1/snapshots/reservoirs/{site_id}` | 列出或创建并持久化三维仿真快照 |
| `DELETE /api/v1/snapshots/{snapshot_id}` | 删除指定快照 |
| `GET /api/v1/watershed/reservoirs/{site_id}/summary` | 获取全链条流域控制区汇总、3 大实测/枢纽控制站、6 大产流分区贡献与 Top 子流域 |
| `GET /api/v1/watershed/reservoirs/{site_id}/subbasins` | 获取全部 34 子流域属性、面积、ERA5/HBV-Snow 多年均值与质心坐标 |
| `GET /api/v1/watershed/reservoirs/{site_id}/daily` | 查询日尺度 ERA5 降水/融雪/积雪/34 子流域产流入库与玛曲/军功实测过程线（支持 `start_date`/`end_date`/`stride`） |
| `GET /api/v1/watershed/reservoirs/{site_id}/daily/{obs_date}` | 按单日查询全部 34 子流域逐个产流快照 `subbasin_q_json`（驱动 3D 流域热力图着色） |

---

## 5. 本地 Windows PowerShell 常用启动与验收命令

```powershell
# 1. 启动独立 PostgreSQL 16（127.0.0.1:5433）
& 'D:\a_lp\ReservoirTwin\src\app\backend\scripts\start_pg16.ps1'

# 2. 执行数据库迁移与初始数据幂等入库
Set-Location -LiteralPath 'D:\a_lp\ReservoirTwin\src\app\backend'
$env:PYTHONPATH = '.'
uv run alembic upgrade head
uv run python scripts/ingest_initial_data.py

# 3. 启动 FastAPI 后端（127.0.0.1:8090）
& 'D:\a_lp\ReservoirTwin\src\app\backend\scripts\start_backend.ps1' -Reload

# 4. 质量门禁（风格 + 静态类型 + 数据库接口测试）
uv run ruff check app scripts tests
uv run pyright
uv run pytest -v

# 5. 停止独立 PostgreSQL 16
& 'D:\a_lp\ReservoirTwin\src\app\backend\scripts\stop_pg16.ps1'
```

## 6. 反向代理与生产部署约定

- 统一入口参考模板见 `docs/nginx-production.conf.example`（整合前端 `dist/`、静态 3D 资产 `/spatial-assets/` 与后端 `/api/` 反代）；
- 生产环境设置 `APP_ENV=production` 自动关闭 `/docs` 与 `/openapi.json`；子路径反代通过 `APP_ROOT_PATH` 配置；
- `start_backend.ps1` 已默认启用 Uvicorn `--proxy-headers --forwarded-allow-ips 127.0.0.1` 透传真实客户端 IP 与协议。
