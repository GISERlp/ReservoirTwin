# ReservoirTwin P3 动效与切换验收

**Gate 为 `PENDING_USER_REVIEW`，STOP。** 2026-12-02，`codex/p3-motion`，P2 基线 `bab8c0b`。P2 已获人工确认。P3 实现、浏览器验收、录像与性能采样已完成，P4 已完成只读分析。

## 交付与验证

正式页启用了标题与左右栏错峰入场。单库业务面板在模式变更后独立入场，快速交叉点击合并最新的模式与场景请求。中央舞台保持挂载，在两种测试几何之间淡入。Studio 的 Industrial HUD → 动画效果 → TwinMotion 提供 M01–M08 独立预览和停用动效开关。

| 动效 | 状态 | 浏览器证据 |
| --- | --- | --- |
| M01 首次入场 | PASS | 标题、左栏、右栏分别延迟 0 / 45 / 90 ms，可重放。 |
| M02 左右栏展开与收起 | PASS | 两栏快速反向后恢复初始位置。ECharts canvas 宽度随容器由 210 px 变为 143 px。离开预览后原 canvas 与观察目标清理。 |
| M03 模式切换 | PASS | 快速交叉点击后只显示最新面板，URL 同时保留最终模式与场景，中央场景 DOM 节点保持同一实例。 |
| M04 数字更新 | PASS | 缺测立即取消补间并显示缺测，连续更新收敛到最新数值。 |
| M05 选中、悬浮与流光 | PASS | 测点选中采用局部高亮，关闭预览动效后环形与边框动效停用。 |
| M06 加载与异常回退 | PASS | 不确定加载，失败后仍保留原场景，可以重试或回退。 |
| M07 场景交接 | PASS | Studio 快速三次切换只提交最后目标，取消后保留已显示场景，正式页使用测试几何淡入。 |
| M08 播放与时间轴 | PASS | 独立 Chrome 窗口通过真实标签切换触发隐藏与恢复。隐藏期间游标固定且时间轴 rAF 归零，前台恢复播放，暂停与重置生效。 |

| 检查 | 状态 | Windows PowerShell 命令与结果 |
| --- | --- | --- |
| 锁定依赖安装 | PASS | 临时目录以原 `package-lock.json` 执行 `npm ci`，退出码 0，安装 150 个依赖。 |
| 类型、单测、构建 | PASS | `npm run typecheck`、`npm run test`、`npm run build` 均退出码 0。单测 7 文件、143 项全通过。 |
| 许可与生产依赖 | PASS | `npm run audit:licenses` 退出码 0，锁文件 200 项无传染性或未明许可证。 `npm audit --omit=dev --json` 当次结果为 0 项。 |
| P0–P2 回归 | PASS | `npm run test:smoke`、`npm run test:smoke:p1`、`npm run test:smoke:p1.1`、`npm run test:smoke:scientific`、`npm run test:smoke:p1.3`、`npm run test:smoke:p2` 分别通过 10、9、10、9、7、9 项，退出码均为 0。回归产物写入临时副本。 |
| P3 浏览器与性能 | PASS | `npm run test:smoke:p3` 退出码 0，13 项全通过，0 控制台或页面错误。完成 24 轮页面往返、各 24 次模式、场景和侧栏反转，另加 24 轮页面往返用于资源对照。 |
| 响应式与系统降级 | PASS | 两条业务页在 1366×768、1920×1080、2560×1440、3840×2160 无横向溢出，中央可用宽度均至少 50%。Chrome 模拟系统减少动效后，模式入场停用，侧栏过渡缩短至 1 ms。 |
| 人工 Gate | PENDING_USER_REVIEW | 待确认业务页动效与 Studio 实验结果。 |

## 性能与资源

业务端为本地生产构建预览。Windows 11 10.0.26200，Node 22.23.5、npm 10.9.9，Chrome 158.0.8127.37，1920×1080，DPR 1。Chrome 报告 GPU 合成开启，WebGL2 探测为 NVIDIA GeForce RTX 5070 Ti Laptop GPU、ANGLE D3D11。性能采样与录像分开，以下帧间隔采自浏览器 rAF。

| 窗口 | 帧间隔样本 | 平均帧率 | P50 / P95 / 最大帧间隔 | ≥50 ms 主线程长任务 |
| --- | ---: | ---: | --- | ---: |
| 切换前 | 171 | 135.27 FPS | 6.9 / 7.1 / 83.5 ms | 0 |
| 连续切换 | 213 | 86.15 FPS | 7.0 / 27.8 / 55.5 ms | 0 |
| 切换后稳定 | 180 | 144.00 FPS | 6.9 / 7.1 / 7.1 ms | 0 |

压测期间存在超过 16.7 ms 的帧间隔。平均帧率和长任务计数分别衡量浏览器帧间隔与主线程任务，详细窗口见原始记录。

| 资源快照 | JS 堆 MiB | DOM 文档 / 节点 / 监听器 | Chrome GPU 进程专用 / 共享 MiB |
| --- | ---: | --- | --- |
| 切换前，主动 GC 后 | 9.73 | 2 / 1688 / 179 | 285.88 / 4.39 |
| 第一轮切换刚完成 | 49.13 | 117 / 90183 / 4352 | 353.98 / 5.39 |
| 第一轮稳定窗口 | 53.89 | 10 / 76453 / 4352 | 347.41 / 5.27 |
| 第一轮主动 GC 后 | 13.90 | 2 / 1476 / 178 | 326.67 / 5.27 |
| 第二轮主动 GC 后 | 14.49 | 2 / 1476 / 178 | 315.85 / 5.27 |

两轮回收后，DOM 与监听器计数稳定，第二轮 JS 堆比第一轮净增 0.59 MiB。采样期间的应用侧可见性监听器为 2，ResizeObserver 为 13，已脱离 DOM 的观察目标为 0。rAF 待执行队列峰值为 3，稳定窗口恢复到基线的 1。GPU 数据来自 Windows 进程级计数器，覆盖 Chrome GPU 进程的分配。以上为本机短窗口结果。

## 产物与复现

- [浏览器原始记录与性能采样](smoke-results.json)
- [交互录像](p3_motion_walkthrough.webm) · VP9 WebM，1440×900，16.16 秒，291 个采集帧，已解码并抽查业务切换、失败、重试与停用动效片段。
- [业务总览 1920×1080](screenshots/overview_1920x1080.png) · [单库 1366×768](screenshots/reservoir_1366x768.png) · [Studio 图表缩放](screenshots/studio_M02_chart_resize.png) · [Studio 加载失败与回退](screenshots/studio_M06_load_failed.png)。目录内共 10 张截图。

在 **Windows PowerShell** 执行。需要仓库锁定的 Node，以及 Chrome、`ffmpeg`、`ffprobe`。以下命令把浏览器证据写到新的临时路径。

```powershell
Set-Location -LiteralPath 'D:\a_lp\ReservoirTwin\frontend'
npm run typecheck
npm run test
npm run build
npm run audit:licenses
$env:P3_REPORT_DIR = Join-Path ([System.IO.Path]::GetTempPath()) ('ReservoirTwin-p3-' + [guid]::NewGuid())
$env:P3_NATIVE_CHROME = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
npm run test:smoke:p3
Get-Content -Raw -LiteralPath (Join-Path $env:P3_REPORT_DIR 'smoke-results.json') | ConvertFrom-Json | Select-Object -ExpandProperty checks | Format-Table name,status
ffprobe -v error -show_entries stream=codec_name,width,height:format=duration,size (Join-Path $env:P3_REPORT_DIR 'p3_motion_walkthrough.webm')
```

## 缺陷、限制与未测项

- 连续切换的 P95 为 27.8 ms。低配目标终端、跨 GPU、长期稳定性采样为 `NOT_RUN`。
- 1366×768 的侧栏表格仍有 P2 已记录的局部文字省略。无横向溢出。
- 现有锁文件的开发依赖审计报出 8 项中危和 3 项严重，严重项涉及 `happy-dom`、`vitest`、`tinypool`。P3 测试使用仓库已有本地夹具和回环服务，锁文件未改。构建保留 ECharts、Element Plus chunk 大于 500 kB 的提示。
- 位移和场景交接基于本地测试几何。真实引擎的渲染、坐标、相机与资源释放属于 P4 实测项。

## P4 只读分析

1. **先扩充已有契约。** `frontend/src/types/contracts.ts` 的 `SceneAdapter` 已有挂载取消、resize、语义 command、暂停／恢复和销毁。P4 应增加可观察的就绪／失败、拾取事件和各引擎可序列化相机状态。现有 `xPct/yPct` 与 `SceneViewportState` 表示屏幕位置与 CSS 平移缩放，下一阶段需要独立的 DEMO 地理坐标和局部工程坐标。相机状态按场景和库 ID 保存。 [现有契约](../../frontend/src/types/contracts.ts) · [P4 任务](../../ReservoirTwin_Handoff_20261130/tasks/P4_DUAL_ENGINE.md)
2. **先在最小资产上验证适配器。** 流域、库区使用 Cesium 椭球及程序化点线面，枢纽使用 Three.js 程序化几何。验证本地 Cesium Worker 等静态资源在 Vite 开发与生产预览均可加载。候选 `cesium 1.147.0` 为 Apache-2.0，要求 Node ≥22.17，满足仓库 `.nvmrc` 的 22.23.5，前端 `engines` 当前仍声明 ≥20.19。候选 `three 0.187.0` 与 `@types/three 0.187.0` 为 MIT。版本信息已查，安装、锁定和构建兼容性待 P4 实测。 [Cesium Viewer](https://cesium.com/learn/cesiumjs/ref-doc/Viewer.html) · [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer)
3. **SceneHost 验证可中断的渲染交接。** 进入目标前保存源相机，目标首帧就绪时提交切换，旧请求过期后释放已分配资源。失败时恢复源场景和渲染状态。目标准备阶段最多渲染必要的首帧，稳定时只保留一个活动引擎。业务模式继续独立更新。验收覆盖真实容器 resize、拾取与图层、飞行与复位、20 次以上切换、控制台、rAF、内存与释放计数。用本机真实 GPU 验证 WebGL2，WebGPU 单独记结果。 [Cesium 显式渲染选项](https://cesium.com/learn/cesiumjs/ref-doc/CesiumWidget.html) · [Three.js 资源释放](https://threejs.org/manual/pages/how-to-dispose-of-objects.html)
4. **阶段任务边界。** P4 按交接任务使用小型合法测试资源。后端交付文档的 T4 另含 T2 真实资产依赖，归入后续数据接入规划。
