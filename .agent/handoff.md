# 当前交接

> 每次结束覆盖更新，只保留当前状态；历史结论移入 `context.md` 或 `knowledge/`。不写凭据。

- 日期 / 分支或批次：2026-12-29 / 分支 `dev`（在 `ea1c4e3` 之上完成步骤 2：**深色 HUD 单位角标风格修正 + 虚拟仿真多方案/数据源切换 + 自定义起止日期范围推演 UI**，待确认后提交或继续步骤 3）
- 本次目标与验收状态（PASS / PARTIAL PASS / FAIL / BLOCKED）：
  - **步骤 2（深色单位角标 + 虚拟仿真多方案与日期推演）**：**PASS**
    - **深色 Industrial HUD 单位角标统一（[main.css](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/styles/main.css)）**：覆盖 `.twin-sec-title__meta-chip` 浅色回退样式，所有面板 `m` / `m³/s` / `°C` 角标改为深色青边直角 HUD 风格。
    - **多方案/数据源与自定义日期推演（[SingleReservoirWorkspace.vue](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/views/SingleReservoirWorkspace.vue)、[ingest_initial_data.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/scripts/ingest_initial_data.py)）**：
      - 为玛尔挡补齐 `SOP-G4` 开源 GloFAS v4 对照方案（`is_default=False`），全库现 `runs=12`、`daily_series=21,492`；玛尔挡单站可自由切换 4 套方案（`26F / 26C / 26G` 自研 + `SOP-G4` 开源），其余 8 站接入统一方案选择器；
      - 新增起止日期选择器（`2021-07-06 ~ 2026-05-31` 任意子时段）与 `推演` 按钮，直连 `POST /api/v1/simulations/reservoirs/{site_id}/scenario`，经各库 H-A-V 曲线实时驱动 3D 水面与闸门且水量平衡误差 `0.0 Mm³`；
      - 独立 `apiMonitorTimeseries`，确保切换仿真方案不影响运行监测地面实测曲线。
    - **验收**：`npm run build` + `npm test` **27/27 PASS**；无头 Chrome 4 组实拍 `errors=[]`、`overflowY=0`，高分目检 **PASS**。
- 未完成 / 未验证：
  - 本轮步骤 2 改动尚未 `git commit` / `push`；
  - 步骤 3（部署师兄 `dPLHBV_ROM` 模型引擎 + 自动提取 ERA5）与步骤 4（方面二：黄河上游 6+2 梯级联调）待后续按序推进。
- 证据路径（日志、结果、截图）：
  - 步骤 2 无头实拍与断言报告：`reports/step2-sim-scheme-and-dates-20261229/{01..04}_*.png`、[verify_step2.json](file:///d:/a_lp/ReservoirTwin/reports/step2-sim-scheme-and-dates-20261229/verify_step2.json)
- 运行中任务（本地守护进程）：
  - 独立 PostgreSQL 16：`127.0.0.1:5433`（daemon `task-5770`）
  - Vite 业务端开发服务：`http://127.0.0.1:5180/`（daemon `task-5771`）
  - FastAPI 后端服务：`http://127.0.0.1:8090/`（daemon `task-5773`）
  - Nginx 静态空间资产：`http://127.0.0.1:8089/spatial-assets/`（本机常驻）
- 恢复或复跑命令（Windows PowerShell）：
  - 步骤 2 无头复验：`node 'D:\a_lp\ReservoirTwin\runtime\runs\20261229_step2_sim_controls\verify_step2.mjs'`
- 下次开工先执行的只读检查：
  - `Set-Location 'D:\a_lp\ReservoirTwin'; git status --short; Get-NetTCPConnection -LocalPort 5180,8089,8090,5433 -State Listen -ErrorAction SilentlyContinue`
- 下一步、阻塞与风险：
  - 无阻塞。待确认是否提交步骤 2 并开启步骤 3（师兄模型引擎 + 自动提取 ERA5）。
