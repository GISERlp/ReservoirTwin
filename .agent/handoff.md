# 当前交接

> 每次结束覆盖更新，只保留当前状态；历史结论移入 `context.md` 或 `knowledge/`。不写凭据。

- 日期 / 分支或批次：2026-12-29 / 分支 `dev`（本轮里程碑已完成并提交推送：① 全 9 站三维构件拆分与 TwinChart 切页残留修复；② **方面一闭环完成**——全部 9 座实景站 H-A-V 库容曲线入库 + 玛尔挡 26F 在线径流预测与调度推演引擎前后端联调；③ **方面二概念示意图** 4K 交付；④ **TwinUI 独立拆包与双站解耦方案**梳理）
- 本次目标与验收状态（PASS / PARTIAL PASS / FAIL / BLOCKED）：
  - **方面一（数据与在线径流预测/调度调节闭环，跳过 34 子流域详情，暂不做二维淹没）**：**PASS**
    - **1A 全 9 座实景站 H-A-V 曲线入库（`1,067` 点）**：[ingest_initial_data.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/scripts/ingest_initial_data.py) 新增 `ingest_other_8_sites_hav()`，基于各站率定水下库盆 `field-grid.json` 与 `summary.json` 按 1.0 m 等距严格单调积分至 `simLevelMaxM`，并补齐缺失特征库容。全部 9 站（玛尔挡 167 / 龙羊峡 137 / 拉西瓦 211 / 李家峡 126 / 公伯峡 111 / 刘家峡 81 / 石头峡 105 / 九甸峡 103 / 海甸峡 26）均可通过 `/api/v1/reservoirs/<site>/hav` 驱动前端虚拟仿真水位滑块实时换算 `库容 (Mm³) · 水面 (km²)`。
    - **1B 后端 26F 在线径流预测与调度推演引擎**：新增 `POST /api/v1/simulations/reservoirs/{site_id}/scenario`（[router.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/app/modules/simulations/router.py)、[schemas.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/app/modules/simulations/schemas.py)、[service.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/app/modules/simulations/service.py) 与逆向 H-A-V 插值 [reservoirs/service.py](file:///d:/a_lp/ReservoirTwin/src/app/backend/app/modules/reservoirs/service.py)）。精准复现率定 26F 可微水库物理方程 + 库容硬约束 + 军功下游演进：基准参数回算 791 天最大水位误差 `0.0006 m`、平均误差 `0.0002 m`、水量平衡误差 `0.0 Mm³`、单次求解耗时 `35–90 ms`。
    - **1C 前端在线情景调节交互**：[reservoirApi.ts](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/api/reservoirApi.ts) 与 [SingleReservoirWorkspace.vue](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/views/SingleReservoirWorkspace.vue) 移除多余的 `26F/26C/26G` 多方案径流对比下拉，替换为紧凑在线情景控制条（`基准 / 偏丰1.3× / 预泄防洪 / 枯水保蓄` + `来水 / 控蓄 / 控泄`），实时驱动三维水面、溢洪道闸门开度、水位/径流曲线与削峰/防漫顶指标条。
    - **验收证据**：
      - 后端 `uv run pytest -v`：**PASS**（9/9，含逆向 H-A-V 与在线推演水量守恒/控泄测试）
      - 前端 `npm run build`（`vue-tsc -b --noEmit && vite build`）与 `npm test -- --run`：**PASS**（10/10 测试文件，158/158 用例）
      - 无头 Chrome 端到端实测（[verify_aspect1.mjs](file:///d:/a_lp/ReservoirTwin/runtime/runs/20261228_aspect1_verify/verify_aspect1.mjs)、[verify_report.json](file:///d:/a_lp/ReservoirTwin/reports/aspect1-online-regulation-and-9hav-20261228/verify_report.json)）：`pageErrors=0`、`consoleErrors=0`、`failedRequests=0`；`1600×900` 与 `1366×768` 左右外栏均 `overflowY=0`；全部 5 张截图高分目检 PASS（`预泄防洪` 与 `枯水保蓄` 按钮即时高亮、单行指标条不挤压 X 轴、三维泄洪孔由 2/3 自动收敛至 1/3、龙羊峡/拉西瓦滑块实时联动 H-A-V）。
  - **方面二概念示意图（仅示意图，未实施代码）**：**PASS**
    - 4K 出版级概念图 [upper_yellow_cascade_concept.png](file:///d:/a_lp/ReservoirTwin/reports/cascade-concept-20261228/upper_yellow_cascade_concept.png)（高分目检无重叠、精确高程轴 `3275m → 1735m`，涵盖干流 6 座实景梯级 + 洮河支流 2 座实景梯级汇入刘家峡 + 大通河石头峡支流标注 + 四层联动架构）。
  - **TwinUI 独立拆包架构方案（仅方案，未执行删除）**：**PASS**（已完成代码级依赖审计：`src/twin-ui/` 共 50 文件、0 业务/GIS/3D 耦合、仅 12 个业务文件引用 `@twin-ui`、`src/playground/` 共 47 文件）。
  - **前期已验收未提交项**：9 座实景水库三维构件无损拆分（`reports/asset-split-9sites-20261228/`）与 `TwinChart.vue` 切页残留修复（`reports/maerdang-data-visual-check-20261228/`）均 PASS。
- 未完成 / 未验证：
  - 未实施方面二（梯级联动代码）与 TwinUI 拆仓删除操作（均按用户要求先出图/方案，待确认下一步优先级后执行）。
- 证据路径（日志、结果、截图）：
  - 方面一截图与报告：`reports/aspect1-online-regulation-and-9hav-20261228/{01..05}_*.png`、[verify_report.json](file:///d:/a_lp/ReservoirTwin/reports/aspect1-online-regulation-and-9hav-20261228/verify_report.json)
  - 方面二 4K 概念示意图：[upper_yellow_cascade_concept.png](file:///d:/a_lp/ReservoirTwin/reports/cascade-concept-20261228/upper_yellow_cascade_concept.png)
  - 后端架构更新：[BACKEND_ARCHITECTURE.md](file:///d:/a_lp/ReservoirTwin/docs/BACKEND_ARCHITECTURE.md)
- 运行中任务（本地守护进程）：
  - 独立 PostgreSQL 16：`127.0.0.1:5433`（daemon `task-4785`，数据目录 `runtime/pgdata-16/`）
  - FastAPI 后端服务：`http://127.0.0.1:8090/`（daemon `task-5043`，已加载 9 站 H-A-V 与在线推演 `/scenario`）
  - Vite 业务端开发服务：`http://127.0.0.1:5180/`（daemon `task-4790`）
  - Nginx 静态空间资产：`http://127.0.0.1:8089/spatial-assets/`（本机常驻）
- 恢复或复跑命令（Windows PowerShell）：
  - 后端单测：`Set-Location 'D:\a_lp\ReservoirTwin\src\app\backend'; uv run pytest -v`
  - 9 站 H-A-V 与初始数据幂等重入库：`Set-Location 'D:\a_lp\ReservoirTwin\src\app\backend'; $env:PYTHONPATH='.'; uv run python scripts/ingest_initial_data.py`
  - 方面一无头复验：`node 'D:\a_lp\ReservoirTwin\runtime\runs\20261228_aspect1_verify\verify_aspect1.mjs'`
- 下次开工先执行的只读检查：
  - `Set-Location 'D:\a_lp\ReservoirTwin'; git status --short; Get-NetTCPConnection -LocalPort 5180,8089,8090,5433 -State Listen -ErrorAction SilentlyContinue`
- 下一步、阻塞与风险：
  - 无阻塞。`dev` 已同步至本里程碑；等待用户确认下一步优先执行 **TwinUI 独立拆包（彻底单站化）** 还是 **方面二（黄河上游干支流梯级联调）**。
