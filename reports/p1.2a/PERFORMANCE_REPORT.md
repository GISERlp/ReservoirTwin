# TwinUI P1.2A · Scientific Pro 性能、对比度与生命周期压测报告

- **原始数据文件**：[smoke-results.json](file:///D:/a_lp/ReservoirTwin/reports/p1.2a/smoke-results.json)
- **复现命令**：`cd frontend && npm run test:smoke:scientific`
- **环境**：Windows 11 / Node.js `v22.23.5` / `HeadlessChrome/158.0.0.0` / WebGL2 `NVIDIA GeForce RTX 5070 Ti Laptop GPU`

---

## 1. 真实渲染 DOM 对比度与 `-webkit-text-fill-color` 实测（非仅静态 Token 计算）

直接在运行中的浏览器 DOM 读取 `getComputedStyle()` 的前景 `color`、实际绘制 `webkitTextFillColor`、背景与描边 RGB 并计算 WCAG 2.1 相对亮度比值（在按钮默认未点击态采集）：

| 检查对象 | 实测前景色 | 实测背景色 | 实测比值 | 目标 | 判定 |
| :--- | :--- | :--- | :---: | :---: | :---: |
| `SP-B01` 实心主按钮文字（含 `-webkit-text-fill-color` 同步校验） | `rgb(255, 255, 255)` | `rgb(36, 93, 181)` | **6.35:1** | ≥ 4.5:1 | **PASS** |
| `SP-B02` 描边按钮（选中态）文字 | `rgb(36, 93, 181)` | `rgb(232, 240, 252)` | **5.53:1** | ≥ 4.5:1 | **PASS** |
| `SP-B02` 描边轮廓 vs 纯白背景 | `rgb(36, 93, 181)` | `rgb(255, 255, 255)` | **6.35:1** | ≥ 3.0:1 | **PASS** |
| `SP-M01` 核心指标数值 | `rgb(24, 34, 48)` | `rgb(255, 255, 255)` | **16.03:1** | ≥ 4.5:1 | **PASS** |
| `SP-M01` 指标标签文字 | `rgb(70, 84, 105)` | `rgb(255, 255, 255)` | **7.69:1** | ≥ 4.5:1 | **PASS** |
| `SP-TB01` 表格表头文字 | `rgb(70, 84, 105)` | `rgb(248, 249, 251)` | **7.30:1** | ≥ 4.5:1 | **PASS** |

补充实绘结构断言（均 **PASS**）：
- `TwinStatusTag` `.twin-status-tag__dot-wrap`: `display: none`（无双重小点冗余）
- `TwinSwitch` 开启态滑块：`background: rgb(255, 255, 255)`，`border-radius: 999px`
- `TwinSlider` / `TwinTimeController` 拖拽点：`border-radius: 999px`
- `TwinSpatialMarker` 外层容器：`background: rgba(0, 0, 0, 0)`，`border-top-width: 0px`（无白色外胶囊）；定位点 `border-radius: 999px`
- `TwinFloatingInfoCard` 头部：`background-image: none`、`background-color: rgb(255, 255, 255)`；数据行 `border-top-width: 0px`

---

## 2. 帧率、Long Tasks、堆内存与 20× 生命周期压测

| 阶段 / 压测项 | 实测指标 | 状态 |
| :--- | :--- | :---: |
| **SP-L01 组合工作台基线**（双侧栏 + 交互矢量图 + C01/C10 活跃图表 + 时间轴） | **144.0 FPS**（174 帧），`maxFrameMs = 7.1ms`，**0 Long Tasks**，`usedJSHeap = 27.77 MB` | **PASS** |
| **20× 家族主题往返切换**（`industrial-hud` ↔ `scientific-pro`） | 总耗时 `1330 ms`，0 控制台/页面报错 | **PASS** |
| **20× 图表反复挂载与销毁**（`C01 / C10 / C06` 合计 60 次实例周期） | 总耗时 `3662 ms`，0 内存泄漏告警 | **PASS** |
| **20× 面板折叠与展开** | 总耗时 `1162 ms`，0 报错 | **PASS** |
| **压测后性能采样**（活跃图表页） | **144.0 FPS**（174 帧），`maxFrameMs = 7.1ms`，**0 Long Tasks**，`usedJSHeap = 89.30 MB` | **PASS** |
| **模拟高 DPI（DPR 1.5 / 2.0）** | `measuredDpr = 1.5 / 2.0`，0 横向溢出，1px 边界稳定 | **PASS** |

---

## 3. 未实测项透明披露（`NOT_RUN`）

- **10 分钟连续运行浸泡测试（Soak Test）**：`NOT_RUN`（交互式开发阶段未静置 10 分钟；可在 Chrome DevTools Performance Monitor 打开 `http://127.0.0.1:5173/dev/twin-ui` → `SP · P1.2A` → `1. 组合工作台 SP-L01 / L03` 播放时间轴并静置观察 10 分钟复现）。
- **物理高分屏（真实 150%/200% 物理显示设备）人工目视核验**：`NOT_RUN`（当前已通过 Playwright `deviceScaleFactor: 1.5 / 2` 完成软件级高 DPI 验证）。
- **Firefox / Safari 跨浏览器实测**：`NOT_RUN`（当前自动化环境为 Chromium 158，不假设跨引擎像素完全一致）。
- **经授权的真实卫星影像底图验证**：`NOT_RUN`（按合规要求未外链未授权第三方影像瓦片）。
