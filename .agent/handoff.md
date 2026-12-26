# 当前交接

> 每次结束覆盖更新，只保留当前状态；历史结论移入 `context.md` 或 `knowledge/`。不写凭据。

- 日期 / 分支或批次：2026-12-27 / 分支 `dev`（本轮完成：9 站全流域扩展 + 后端 v1 + 9 站权威工程资料纠偏与 1A/2A UI 重构 + 全 9 站分级水下地形与三维物理场 + 玛尔挡 34 子流域全链条数字孪生示范站 + **方案 A 下游水力分区静水/泄洪分级控制（修复拉西瓦/石头峡等关闸时水垫塘凭空激流白沫 Bug）**，即将 `git commit` 并推送 `origin/dev`）
- 本次目标与验收状态（PASS / PARTIAL PASS / FAIL / BLOCKED）：
  - **方案 A 水电站下游水力分区静水与泄洪分级控制**：**PASS**（[realDemDamScene.ts](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/engines/three/realDemDamScene.ts) 拆出纯泄洪消力池独立材质/单调相位 `plungeFlowPhaseUniform`/`plungeSpeedUniform` 与河道尾水空间门控 `downstreamOfTail`；0 闸全关时拉西瓦水垫塘与石头峡左岸消力池退化为平静深蓝静水、零导墙白沫/零白浪，尾水口下游保持 `0.22` 温和发电基流且关闭礁石飞溅粒子与河心碎浪；开闸瞬间沸腾起浪、关闸严格单调减速零倒流。`vitest` 158/158、`build` PASS、无头 Chrome 拉西瓦 0/5 vs 5/5 与石头峡 0/3 vs 3/3 实拍均 0 报错）
  - **全部 9 座实景水库水下地形与三维场分级补齐**：**PASS**（严格遵循“有蓄水前实测地形则不用默认开源产品”的分级逻辑：Tier 1A 蓄水前 30 m Copernicus GLO-30 覆盖玛尔挡/石头峡；Tier 1B 蓄水前 30 m SRTM 2000 覆盖拉西瓦/九甸峡/海甸峡/公伯峡，公伯峡面积与 3D-LAKES `14861` 交叉验核 `20.43 vs 20.20 km²`；Tier 2 2000 年前老库采用 Zenodo `15869612` 官方 3D-LAKES L1 + GCS JRC GSW 2021 30 m + GLO-30 + 工程库容守恒联合反演，覆盖龙羊峡 `1358`、李家峡 `14839`、刘家峡 `1363`。全 9 站均生成 `+Z` 正向法线零露头 `reservoir-bathymetry-hd.glb`、`field-grid.json` 与同步重建 `basin-extension.glb`，单库监测页展示水下地形溯源等级）
  - **玛尔挡 `07_results.zip` 深挖与全链条数字孪生示范站（后端 + PostgreSQL + 前端 3D & 图表）**：**PASS**（新增后端 `watershed` 模块与 Alembic `0003_add_watershed_chain_tables` 迁移，入库 34 个子流域 `B001–B034`、`12,402.55 km²`、6 大产流分区、1,977 天 ERA5 降水/HBV-Snow 融雪/积雪/34 子流域逐日产流及 1,791 天上游玛曲实测流量；运行监测补齐上游玛曲 + 下游军功双站纯实测曲线与通道，零模拟混入；虚拟仿真新增全流域 34 子流域产汇流 3D 热力叠加、3 大控制断面实测标牌、水量平衡 HUD 与 `水位 | 径流 | 产汇流` 三态联控曲线，并改用 `O(V)` 网格高程贴地实现 `<5 ms` 零卡顿渲染）
  - **全链路质量门禁与无头 Chrome 实拍复验**：**PASS**（后端 `ruff` 0 错、`pyright` 0 错、`pytest` 8/8 PASS；前端 `sync:assets-manifest` 75/75 文件 `71.35 MB` 校验通过、`vitest` 158/158 PASS、`vue-tsc + vite build` PASS、`src/app/frontend/src/twin-ui/` `0` 改动；无头 Chrome `1600×900` 覆盖玛尔挡监测/全链条仿真、石头峡 Tier 1A、拉西瓦 Tier 1B、刘家峡 Tier 2：`overflowPx = 0`、`pageErrors = 0`、`consoleErrors = 0`、`failedRequests = 0`）
- 已知轻微瑕疵（可后续微调，不阻塞使用）：
  - 拉西瓦超窄 100 m 花岗岩峡谷弯道处在半透明水下视图下可见 3–4 处局部 `Basin_River_Network` 蓝带穿过窄峡弯（与 HydroRIVERS 中心线略偏出窄槽有关），三维立体场与 204 m 实测峡谷等深线完全正常。
- 未完成 / 未验证：
  - 本轮及前序改动均尚未 `git commit` / `git push`，待用户实机检验确认后再提交（保留 `runtime/backup/src/app/frontend/static-assets/scenes/maerdang/model.glb`）。
- 证据路径（日志、结果、截图）：
  - 9 站分级水下地形构建汇总：`reports/all-reservoirs-bathymetry-20261227/summary.json`
  - 本轮全链条 + 9 站分级水下地形与三维场实拍证据：`reports/fullchain-and-9bath-20261227/{01_maerdang_monitor_dual_obs.png,02_maerdang_sim_fullchain_34subbasins.png,03_maerdang_sim_runoff_tab.png,04a_shitouxia_tier1a_underwater.png,04b_shitouxia_tier1a_field3d.png,05a_laxiwa_tier1b_underwater.png,05b_laxiwa_tier1b_field3d.png,06a_liujiaxia_tier2_3dlakes_underwater.png,06b_liujiaxia_tier2_3dlakes_field3d.png,verify_report.json}`
  - 方案 A 下游水力分区关/开闸对比实拍：`reports/plunge-calm-fix-20261227/{01_laxiwa_closed_dam_plunge.png,02_laxiwa_closed_river.png,03_laxiwa_open5_river.png,04_shitouxia_closed_river.png,05_shitouxia_open3_river.png,verify.json}`
  - 自动化验证脚本：`runtime/runs/20261227_fullchain_and_9bath/verify_all.mjs`、`runtime/runs/20261227_plunge_calm_fix/verify_plunge_fix.mjs`
  - 新增工作流脚本：`src/workflow/basin_scene/06_build_all_reservoirs_bathymetry.py`、`src/workflow/maerdang/01_export_watershed_chain_geojson.py`
- 运行中任务（本地守护进程）：
  - 独立 PostgreSQL 16：`127.0.0.1:5433`（daemon `task-3994`，数据目录 `runtime/pgdata-16/`）
  - Vite 业务端开发服务：`http://127.0.0.1:5180/`（daemon `task-3995`）
  - FastAPI 后端服务：`http://127.0.0.1:8090/`（daemon `task-4070`，含 `/api/v1/watershed/*`）
  - Nginx 静态空间资产：`http://127.0.0.1:8089/spatial-assets/`（本机常驻）
- 恢复或复跑命令（Windows PowerShell）：
  - 9 站水下地形重建：`$env:PATH = "D:\ProgramData\anaconda3\envs\py_tools;D:\ProgramData\anaconda3\envs\py_tools\Library\bin;D:\ProgramData\anaconda3\envs\py_tools\Scripts;$env:PATH"; python -B 'D:\a_lp\ReservoirTwin\src\workflow\basin_scene\06_build_all_reservoirs_bathymetry.py' --sites shitouxia laxiwa jiudianxia haidianxia gongboxia lijiaxia liujiaxia`
  - 后端门禁：`Set-Location 'D:\a_lp\ReservoirTwin\src\app\backend'; uv run ruff check app scripts tests; uv run pyright; uv run pytest -q`
  - 前端门禁与实拍：`$nvmHome = Join-Path $env:LOCALAPPDATA 'Author Software\nvm'; $env:PATH = "D:\Program Files\nvm\.shim;$nvmHome;$env:PATH"; Set-Location 'D:\a_lp\ReservoirTwin\src\app\frontend'; npm run sync:assets-manifest; npm test -- --run; npm run build; node 'D:\a_lp\ReservoirTwin\runtime\runs\20261227_fullchain_and_9bath\verify_all.mjs'`
- 下次开工先执行的只读检查：
  - `Set-Location 'D:\a_lp\ReservoirTwin'; git status --short; Get-NetTCPConnection -LocalPort 5180,8089,8090,5433 -State Listen -ErrorAction SilentlyContinue`
- 下一步、阻塞与风险：
  - 无阻塞。请按 `Ctrl + F5` 强刷浏览器检验玛尔挡全链条示范站及其他 8 站分级水下地形与三维物理场，满意后可指示推送 GitHub。
