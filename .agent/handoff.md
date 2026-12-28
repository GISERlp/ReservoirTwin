# 当前交接

> 每次结束覆盖更新，只保留当前状态；历史结论移入 `context.md` 或 `knowledge/`。不写凭据。

- 日期 / 分支或批次：2026-12-29 / 分支 `dev`（本轮里程碑已完成并双仓推送：**TwinUI 独立拆包与 ReservoirTwin 单网站化改造**，已创建公开 GitHub 仓库 `https://github.com/GISERlp/TwinUI`，ReservoirTwin 转为纯单业务网站 `:5180` 消费 `@reservoirtwin/twin-ui` 并同步推送 `origin/dev`）
- 本次目标与验收状态（PASS / PARTIAL PASS / FAIL / BLOCKED）：
  - **TwinUI 独立拆包与单网站化**：**PASS**
    - **独立组件库与文档站仓库 `D:\a_lp\TwinUI`**（npm workspaces）：
      - `packages/twin-ui/`（包名 `@reservoirtwin/twin-ui`，`0.1.0`，`MIT`）：完整迁入原 50 个 `src/twin-ui/` 文件，经 Vite Library Mode + `vue-tsc -p tsconfig.build.json` 输出 `dist/index.js`（`393.05 kB`，externalize `vue`/`echarts`/`element-plus`/`@lucide/vue`）、`dist/style.css`（`108.81 kB`）、`dist/themes/{industrial-hud,scientific-pro}.css` 及完整 `.d.ts` 类型声明。
      - `apps/studio/`（独立 TwinUI Studio 文档站，默认端口 `:5181`）：完整迁入原 47 个 `src/playground/` 文件与 5 个组件/Studio 单元测试文件（加 1 个包边界单测）。
      - 验收：`npm run build`（`build:lib` + `build:studio`）**PASS**；`npm test` **6/6 文件、131/131 用例 PASS**。
    - **ReservoirTwin 单网站精简（`D:\a_lp\ReservoirTwin\src\app\frontend\`）**：
      - [package.json](file:///d:/a_lp/ReservoirTwin/src/app/frontend/package.json) 接入 `"@reservoirtwin/twin-ui": "file:../../../../TwinUI/packages/twin-ui"`，移除 `dev:studio` 与 P1 Studio 烟测脚本；
      - [vite.config.ts](file:///d:/a_lp/ReservoirTwin/src/app/frontend/vite.config.ts)、[vitest.config.ts](file:///d:/a_lp/ReservoirTwin/src/app/frontend/vitest.config.ts)、[tsconfig.app.json](file:///d:/a_lp/ReservoirTwin/src/app/frontend/tsconfig.app.json)（新增 `preserveSymlinks: true` 与 `resolve.dedupe`）、[router/index.ts](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/app/router/index.ts)、[main.ts](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/main.ts)、[main.css](file:///d:/a_lp/ReservoirTwin/src/app/frontend/src/styles/main.css) 及全部业务 `.vue`/单测迁移至 `@reservoirtwin/twin-ui`，彻底移除 `src/twin-ui/`、`src/playground/`、`/dev/twin-ui` 路由与 `__APP_RUNTIME_TARGET__`；
      - 验收：`npm run build`（`vue-tsc -b --noEmit && vite build`）**PASS**；`npm test` **5/5 文件、27/27 业务/路由/引擎用例 PASS**；`npm run audit:licenses` **PASS**。
    - **双仓无头 Chrome 端到端目检（[verify_split.mjs](file:///d:/a_lp/ReservoirTwin/runtime/runs/20261229_twinui_split_verify/verify_split.mjs)、[verify_split.json](file:///d:/a_lp/ReservoirTwin/reports/twinui-split-verify-20261229/verify_split.json)）**：**PASS**
      - ReservoirTwin `:5180` 访问 `/dev/twin-ui` 自动跳回 `/overview`（`studioNodes=0`），`/overview` 与 `/reservoir/maerdang?mode=simulation` 样式/交互/3D/H-A-V 全部正常，`overflowY=0`，`errors.app=[]`；
      - 独立 `D:\a_lp\TwinUI\apps\studio` 构建预览渲染完整，`errors.studio=[]`；全部 3 张实拍图高分目检 PASS。
- 未完成 / 未验证：
  - 方面二（黄河上游干支流梯级联调）暂仅交付 4K 概念示意图，尚未启动代码实现，待用户确认后推进。
- 证据路径（日志、结果、截图）：
  - 独立组件库与 Studio 仓库：[D:\a_lp\TwinUI\README.md](file:///d:/a_lp/TwinUI/README.md)
  - 双仓拆分无头实拍与断言报告：`reports/twinui-split-verify-20261229/{01..03}_*.png`、[verify_split.json](file:///d:/a_lp/ReservoirTwin/reports/twinui-split-verify-20261229/verify_split.json)
- 运行中任务（本地守护进程）：
  - 独立 PostgreSQL 16：`127.0.0.1:5433`（daemon `task-4785`，数据目录 `runtime/pgdata-16/`）
  - FastAPI 后端服务：`http://127.0.0.1:8090/`（daemon `task-5043`）
  - Vite 业务端开发服务（单网站）：`http://127.0.0.1:5180/`（daemon `task-5312`，已切换消费 `@reservoirtwin/twin-ui`）
  - Nginx 静态空间资产：`http://127.0.0.1:8089/spatial-assets/`（本机常驻）
- 恢复或复跑命令（Windows PowerShell）：
  - 修改组件库后重新打包：`Set-Location 'D:\a_lp\TwinUI'; npm run build:lib`
  - 单独查看 TwinUI Studio 文档站：`Set-Location 'D:\a_lp\TwinUI'; npm run dev`（`http://127.0.0.1:5181/`）
  - 启动 ReservoirTwin 单业务网站：`Set-Location 'D:\a_lp\ReservoirTwin\src\app\frontend'; npm run dev`（`http://127.0.0.1:5180/`）
  - 双仓拆分无头复验：`node 'D:\a_lp\ReservoirTwin\runtime\runs\20261229_twinui_split_verify\verify_split.mjs'`
- 下次开工先执行的只读检查：
  - `Set-Location 'D:\a_lp\ReservoirTwin'; git status --short; Get-NetTCPConnection -LocalPort 5180,8089,8090,5433 -State Listen -ErrorAction SilentlyContinue`
- 下一步、阻塞与风险：
  - 无阻塞。`ReservoirTwin` (`dev`) 与 `TwinUI` (`main`, public) 均已推送至 GitHub；下一步可按概念示意图启动方面二（黄河上游干支流 6+2 实景梯级联调）。
