# 当前交接

> 每次结束覆盖更新，只保留当前状态；历史结论移入 `context.md` 或 `knowledge/`。不写凭据。

- 日期 / 分支或批次：2026-12-09 / 分支 `dev`（第二阶段静态资产分离与压缩改造 + 三维水面/泄洪/降水动画定格修复已完成并通过全量验收，已提交推送至 `origin/dev`）
- 本次目标与验收状态（PASS / PARTIAL PASS / FAIL / BLOCKED）：
  - 第二阶段静态资产物理分离（`static-assets/` + 本机 Nginx `:8089`）、九甸峡目录统一、旧过渡资产清理、Blender 5.1 16-bit Draco 压缩 + 离线 WASM 解码、SHA-256 清单与版本破缓存：**PASS**
  - 三维放水/水面/降水动画定格诊断与修复（`Reflector` uniform 重绑 + 移除 `prefers-reduced-motion` 时钟冻结 + 泄洪水流/水雾/下游尾水/雨丝视觉动态增强）：**PASS**
- 已完成：
  - **静态资产物理剥离与目录统一**：将原 `public/` 下全部空间资产（`basin-data/`、`textures/virtual-terrain/`、`scenes/haidianxia/`）迁至 `src/app/frontend/static-assets/`（脱离 `publicDir`，永不打入 `dist/`）；将九甸峡 v3 从旧拆分路径（`models/` + `reservoir-terrain/`）统一迁入 `static-assets/scenes/jiudianxia/`；同步更新两座水库构建脚本与 `build_upper_yellow_data.py` 输出路径；将已淘汰旧白模 `jiudianxia-current.glb`（3.70 MB）与旧 `jiudianxia.json`（124.5 KB）移入 `runtime/rubish/20261209_phase2_legacy_assets/` 登记暂存，`jiudianxiaScene.ts` 改用统一 Draco `scenes/jiudianxia/model.glb`。
  - **16-bit Draco 压缩与离线解码**：在 `02_build_jiudianxia_dem_v3.py` 与 `04_build_haidianxia_dem_v1.py` 开启 16-bit Draco 压缩并重导出两库模型——九甸峡 `7.41 MB → 1.74 MB`（`-76.5%`）、海甸峡 `5.98 MB → 1.20 MB`（`-79.9%`），双库合计压降 **-78.0%** 且 4 张 WebGL2 截图目视零精度损失；拷贝 Three.js 官方 Apache-2.0 离线 Draco WASM 解码器至 `static-assets/draco/` 并新建 `src/engines/three/gltfLoader.ts`。
  - **版本破缓存、清单校验与 Vite/Nginx 双轨直出**：升级 `assetBase.ts`（默认 `/spatial-assets/`，支持 `VITE_ASSET_BASE_URL` 与 `?v=<hash8>`）、`vite.config.ts`（开发/预览零拷贝直出中间件）、`scripts/sync-and-verify-assets.mjs`（`npm run sync:assets-manifest` / `npm run verify:assets` 校验 26 文件 SHA-256 及 `public/` 洁净度）、`.env.example` 与 `docs/nginx-spatial-assets.conf.example`；备份并更新本机 `E:\software\Nginx\nginx-1.28.0\conf\nginx.conf`，上线 `127.0.0.1:8089` 独立静态资产服务（`nginx -t` + 热重载通过，EcoTwin `:8088` 与 AnyBasin `:8081` 零影响）。
  - **三维实时动画定格根因修复**：
    1. 修复 `realDemDamScene.ts` `makeAlpineReservoirWater` 中 Three.js `Reflector` 内部深拷贝 `shader.uniforms` 导致上游库水 `time` / `uSunIntensity` / `uSkyColor` 永久定格在 `t=0` 的 Bug（改为构造后按引用重绑）；
    2. 移除 `realDemDamScene.ts` 与 `virtualDam.ts` 中 `prefers-reduced-motion: reduce` 冻结 `clock.value = 0` 的逻辑（无障碍减动效由 TwinUI CSS 独立处理，不再冻结三维放水与下雨仿真），并加固 `IntersectionObserver` 最新条目判定；
    3. 升级 `realDemDamScene.ts` 泄洪着色器（高对比度碧绿急流 + 高速白色掺气泡沫带与翻滚波峰，替换原过曝平白条带）、增强消力池水雾与下游尾水翻涌，并提升 `virtualDamWeather.ts` 雨丝密度（`2300 → 6500`、视角近景收敛、下落速度与对比度增强）；
    4. Chrome WebGL2 实测 0.9 s 帧间像素差（正常与 `prefers-reduced-motion: reduce` 双模式均通过，0 报错）：上游库水由 `0.12`（完全定格）提升至 `6.33`（65.8% 区域动态波纹），泄洪区 `9.80`，下游河道 `10.87`。
  - **全量验证**：`npm run verify:assets`（PASS，26 文件 / 8.99 MB）、`npm run build`（PASS，`dist/` 保持 `14.39 MB`，`.glb` 数量 `0`）、`npm test`（10 文件 / 158/158 PASS）、`test:smoke:haidianxia`（PASS，6.9 ms）、`test:smoke:jiudianxia-dem`（PASS，7.0 ms）、`test:smoke:nginx-assets`（直连本机 `http://127.0.0.1:8089/spatial-assets/` 跨源加载 34 个文件 PASS，0 错误）。
- 未完成 / 未验证：
  - 无（本批第二阶段改造与三维动画修复已全部通过自动化与目视验收并推送 `origin/dev`）。
- 证据路径（日志、结果、截图）：
  - 架构评估与落地报告：`docs/STATIC_ASSET_ARCHITECTURE_REVIEW.md`、`docs/nginx-spatial-assets.conf.example`
  - 资产校验总清单：`src/app/frontend/static-assets/scenes/manifest.json`
  - Draco 渲染验收截图：`reports/haidianxia-dem-dam-v1/browser_01_v1_dam_hero.png`–`browser_05_v1_rain_discharge.png`、`reports/jiudianxia-dem-dam-v3/browser_01_v3_hero.png`–`browser_05_v3_rain_hero.png`、`reports/route-a-unified-scene/browser-verification.json`
  - 本机 Nginx 配置备份：`runtime/backup/external/nginx.conf`；旧资产暂存登记：`runtime/rubish/README.md`
- 改动文件（正式改动）：
  - 新增：`src/app/frontend/src/engines/three/gltfLoader.ts`、`src/app/frontend/scripts/sync-and-verify-assets.mjs`、`src/app/frontend/tests/smoke/run-smoke-nginx-assets.mjs`、`src/app/frontend/.env.example`、`src/app/frontend/public/.gitkeep`、`src/app/frontend/static-assets/*`、`docs/nginx-spatial-assets.conf.example`。
  - 修改：`src/app/frontend/vite.config.ts`、`src/app/frontend/package.json`、`src/app/frontend/src/config/assetBase.ts`、`src/app/frontend/src/data/realSceneRegistry.ts`、`src/app/frontend/src/engines/three/{realDemDamScene,jiudianxiaScene,virtualDam,virtualDamWeather}.ts`、`src/app/frontend/scripts/build_upper_yellow_data.py`、`src/workflow/haidianxia/{03,04}*.py`、`reports/jiudianxia-dem-dam-v3/{01,02}*.py`、`src/app/frontend/tests/unit/route-a-scene-host.spec.ts`、`src/app/frontend/tests/smoke/{run-smoke-haidianxia-dem-dam,run-smoke-jiudianxia-dem-dam,run-smoke-upper-yellow}.mjs`、`docs/STATIC_ASSET_ARCHITECTURE_REVIEW.md`、`data/README.md`、`.agent/{context,handoff}.md`。
  - 本机外部配置：`E:\software\Nginx\nginx-1.28.0\conf\nginx.conf`（仅追加 `127.0.0.1:8089` 服务块，原件备份于 `runtime/backup/external/nginx.conf`）。
- 运行中任务（本地或 node06 / PID / 核段 / 日志 / 停止条件）：
  - 本机常驻 Nginx `1.28.0` 新增监听 `127.0.0.1:8089`（与 `:80`/`:8081`/`:8082`/`:8084`/`:8088` 共享同一主进程）；开发端口 `5180`/`5181`/`4173` 当前空闲。
- 恢复或复跑命令（Windows PowerShell）：
  - 资产校验 + 构建 + 全套回归（含 Nginx `:8089`）：`$nvmHome = Join-Path $env:LOCALAPPDATA 'Author Software\nvm'; $env:PATH = "D:\Program Files\nvm\.shim;$nvmHome;$env:PATH"; Set-Location 'D:\a_lp\ReservoirTwin\src\app\frontend'; npm run verify:assets; npm run build; npm test; npm run audit:licenses; npm run test:smoke:haidianxia; npm run test:smoke:jiudianxia-dem; npm run test:smoke:route-a; npm run test:smoke:nginx-assets`
  - 直连 Nginx `:8089` 本地开发：`$env:VITE_ASSET_BASE_URL='http://127.0.0.1:8089/spatial-assets/'; npm run dev`
- 下次开工先执行的只读检查：
  - `Set-Location 'D:\a_lp\ReservoirTwin'; git status --short; Invoke-WebRequest http://127.0.0.1:8089/health -UseBasicParsing`
- 下一步、阻塞与风险：
  - 无阻塞。后续可按需推进：① 将本机 `:8089` 同步登记至用户全局端口台账；② 按统一流水线与自包含资产规范推进下一批站点（莲麓一级）建模；③ 接入后端后用对象存储/CDN 地址覆盖 `VITE_ASSET_BASE_URL` 并消费 `/scenes/manifest.json`。
