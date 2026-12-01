# TwinUI P1.1 真实浏览器性能与压力测试报告

- **采集时间**：`2026-12-01T13:03:13Z`（本地 `21:03`）
- **原始数据文件**：[smoke-results.json](file:///D:/a_lp/ReservoirTwin/reports/p1.1/smoke-results.json)
- **复现命令**：
  ```powershell
  Set-Location -LiteralPath 'D:\a_lp\ReservoirTwin\frontend'
  npm run test:smoke:p1.1
  ```

---

## 1. 测试环境与硬件配置

| 维度 | 实测环境信息 |
| :--- | :--- |
| 操作系统 | Windows 11 (`Win32`) |
| 浏览器内核 | `HeadlessChrome/158.0.0.0` (Playwright) |
| WebGL2 支持 | `true` |
| GPU 渲染器 | `ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti Laptop GPU (0x00002F58) Direct3D11 vs_5_0 ps_5_0, D3D11)` |
| 屏幕 DPR | `1`（测试视口 `1920×1080`） |
| Node.js | `v22.23.5` |

---

## 2. 真实帧率、Long Tasks 与 JS 堆内存实测

| 采样阶段 | 平均 FPS | 采样帧数 | 最大单帧耗时 (`maxFrameMs`) | Long Tasks (>50ms) | `usedJSHeapMB` | `totalJSHeapMB` | 判定 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **基线采样**（UI-03/04 面板实验台，含 10 款 SVG 面板 + 动效） | **144.0 FPS** | 174 帧 | `7.2 ms` | **0** | `37.21 MB` | `79.64 MB` | **PASS** |
| **压测后 16 图表全亮采样**（`C01–C16` 全部 16 个活跃 ECharts 6 Canvas 同屏渲染） | **139.8 FPS** | 169 帧 | `41.6 ms` | **0** | `68.14 MB` | `125.10 MB` | **PASS** |

- **分析**：
  - 压测后同屏挂载全部 16 个活跃 ECharts 6 画布时，仍稳定保持 **139.8 FPS** 且 **0 个 Long Task（>50ms）**。
  - JS 堆内存从空图表工作台 `37.21 MB` 上升至 16 个完整 ECharts 实例常驻态 `68.14 MB`（净增约 `30.9 MB`，折合单图表约 `1.9 MB`），在多次挂载/卸载循环后未出现异常失控增长。

---

## 3. 连续交互压力测试实测（20 次循环）

| 压力场景 | 执行规格 | 总耗时 | 单次平均耗时 | 控制台 / 页面报错 | 状态 |
| :--- | :--- | :---: | :---: | :---: | :---: |
| 连续切换主题 | 20 次跨 5 套主题全站实时换肤 | `2236 ms` | `~111.8 ms`（含 40ms 稳定等待） | `0` | **PASS** |
| 连续面板折叠与展开 | 20 次 `TwinPanel` Grid `0fr ↔ 1fr` 切换 | `1845 ms` | `~92.3 ms`（含等待） | `0` | **PASS** |
| 连续切换大屏布局 | 20 次 `L01–L06` 布局模板切换 | `1859 ms` | `~93.0 ms`（含等待） | `0` | **PASS** |
| 图表反复挂载与卸载 | 6 轮 × 16 图表（合计 **96 次 ECharts 实例创建与 `dispose()`**） | `5796 ms` | `~60.4 ms / 图表周期` | `0` | **PASS** |
| 连续动效降级切换 | 10 次全局 `data-twin-motion="reduced"` 开关切换 | — | — | `0`（含根节点可见性保护校验） | **PASS** |

---

## 4. 关键性能优化实现核查

- **1:1 非拉伸 SVG 边框 (`TwinPanelFrame`)**：通过单实例 `ResizeObserver` 监听尺寸，卸载自动 `disconnect()`；所有装饰层 `pointer-events: none`；边缘扫光采用低频单光束 SMIL，降级动效自动停用。
- **ECharts 增量更新 (`TwinChart`)**：高频数据点更新采用 `setOption(opt, { notMerge: false, lazyUpdate: true })` 避免整图重建；仅在切换图表类型或三套视觉主题时执行 `notMerge: true`；卸载自动 `disconnect` `ResizeObserver` 并执行 `echarts.dispose()`。
- **后台自动暂停与防泄漏**：`TwinTimeController`、`TwinTable` 自动滚动及 `useVisibilityPause` 在 `document.hidden === true` 时暂停推进；`useNumberTween` 连续更新立即 `cancelAnimationFrame` 清除前序帧。

---

## 5. 未实测项透明披露（`NOT_RUN`）

| 压测项 | 状态 | 说明与复现建议 |
| :--- | :---: | :--- |
| **10 分钟连续运行浸泡测试（Soak Test）** | `NOT_RUN` | 本次交互式交付阶段未连续静置运行 10 分钟以观测长时内存斜率；建议人工开启 `http://127.0.0.1:5173/dev/twin-ui`，切至 `UI-07`（16 图表全亮 + 开启实时跳数）或 `UI-10`（播放时间轴），在 Chrome DevTools `Performance Monitor` / `Memory` 面板静置观察 10 分钟确认堆曲线平稳。 |
