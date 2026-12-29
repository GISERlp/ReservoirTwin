# 当前交接

> 每次结束覆盖更新，只保留当前状态；历史结论移入 `context.md` 或 `knowledge/`。不写凭据。

- 日期 / 分支或批次：2026-12-29 / 分支 `dev`（已完成并推送：**8 站公开水文与卫星遥感接入 + 全 9 站在线调度推演 + 运行监测今日新鲜度核查与实时写入接口收口**）
- 本次目标与验收状态（PASS / PARTIAL PASS / FAIL / BLOCKED）：
  - **公开水文/卫星接入、全 9 站在线调度与监测口径收口（步骤 1）**：**PASS**
    - **公开数据与全 9 站在线推演（[01_fetch_glofas_and_rescn.py](file:///d:/a_lp/ReservoirTwin/src/workflow/public_hydro/01_fetch_glofas_and_rescn.py)、[ingest_initial_data.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/scripts/ingest_initial_data.py)）**：
      - 拉取 Copernicus GloFAS v4.0 全 9 站 2021–2026 日径流（1,977 天/站）与 Zenodo Res-CN 7 座水库质控卫星测高水位（672 点），入库 PostgreSQL（`reservoirs=23, hav_points=1,067, runs=11, daily_series=19,701, monitoring=24,026, ws_subbasins=34, ws_daily=1,977`）；全 9 站 `POST /api/v1/simulations/reservoirs/{site_id}/scenario` 控泄范围扩展至 `20–10,000 m³/s`，水量平衡误差 `0.00000 Mm³`。
    - **运行监测新鲜度核查与实时接入端点（[monitoring/router.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/app/modules/monitoring/router.py)、[monitoring/service.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/app/modules/monitoring/service.py)）**：
      - `GET /api/v1/monitoring/reservoirs/{site_id}/channels` 默认仅返回真实观测（`observed` / `satellite`），将 GloFAS 再分析彻底撤出运行监测、归属虚拟仿真；
      - 自动核查 `UTC+8` 今日日期 `reference_date` 与最新观测日期，返回 `connection_status`（`online` / `offline_archive` / `unconnected`）、`is_live_today`、`stale_days`；
      - 新增幂等写入接口 `POST /api/v1/monitoring/ingest`，实测推送今日数据后状态自动切换为 `online`。
    - **前端运行监测清晰区分“今日”与“历史归档”（[SingleReservoirWorkspace.vue](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/views/SingleReservoirWorkspace.vue)）**：
      - `监测通道` 顶部常驻 `今日 YYYY-MM-DD` 核查状态条（`今日监测在线` / `已离线 · 历史至 YYYY-MM-DD` / `实时离线 · 卫星至 YYYY-MM-DD` / `暂无实时接入`）；
      - 玛尔挡以 `上游玛曲水文站(近似入库)` / `下游军功水文站(近似出库)` 展示历史实测并标 `已离线` 与截至日期；其余 8 站运行监测实测径流严格显示 `未连接`（7 站水位标 `卫星离线`、海甸峡全 `未连接`）。
    - **质量门禁**：后端 `ruff` 0 错 + `pytest` **9/9 PASS**；前端 `npm run build` + `npm test` **27/27 PASS**；无头 Chrome 6 站实拍 `errors=[]`、`overflowY=0`，高分目检 **PASS**。
- 未完成 / 未验证：
  - 步骤 2（虚拟仿真多模型/开源数据集切换 + 指定日期范围推演 UI）、步骤 3（部署师兄 `dPLHBV_ROM` 模型引擎 + 自动提取 ERA5）、步骤 4（方面二：黄河上游 6+2 梯级联调）待后续按序推进。
- 证据路径（日志、结果、截图）：
  - 6 站无头实拍与断言报告：`reports/public-hydro-8sites-20261229/{01..06}_*.png`、[verify_report.json](file:///d:/a_lp/ReservoirTwin/reports/public-hydro-8sites-20261229/verify_report.json)
  - 后端架构文档：[docs/BACKEND_ARCHITECTURE.md](file:///d:/a_lp/ReservoirTwin/docs/BACKEND_ARCHITECTURE.md)
- 运行中任务（本地守护进程）：
  - 独立 PostgreSQL 16：`127.0.0.1:5433`（daemon `task-5770`）
  - Vite 业务端开发服务：`http://127.0.0.1:5180/`（daemon `task-5771`）
  - FastAPI 后端服务：`http://127.0.0.1:8090/`（daemon `task-5773`）
  - Nginx 静态空间资产：`http://127.0.0.1:8089/spatial-assets/`（本机常驻）
- 恢复或复跑命令（Windows PowerShell）：
  - 后端单测：`Set-Location 'D:\a_lp\ReservoirTwin\src\app\backend'; uv run pytest -v`
  - 前端构建与单测：`Set-Location 'D:\a_lp\ReservoirTwin\src\app\frontend'; npm run build; npm test`
  - 全 6 站无头复验：`node 'D:\a_lp\ReservoirTwin\runtime\runs\20261229_public_hydro_verify\verify_public_hydro.mjs'`
- 下次开工先执行的只读检查：
  - `Set-Location 'D:\a_lp\ReservoirTwin'; git status --short; Get-NetTCPConnection -LocalPort 5180,8089,8090,5433 -State Listen -ErrorAction SilentlyContinue`
- 下一步、阻塞与风险：
  - 无阻塞。下一步按计划推进步骤 2（虚拟仿真多数据源/模型切换 + 自定义日期范围推演 UI）与步骤 3（师兄 `dPLHBV_ROM` 模型部署 + ERA5 自动提取）。
