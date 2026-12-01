# TwinUI P1.2A · 已知问题、技术债与未测项清单

---

## 1. 待人工决策项（`PENDING_USER_REVIEW`）

1. 全部 P1.2A Scientific Pro 样式（`SP-H01..03`、`SP-P01..04`、`SP-T01..03`、`SP-D01`、`SP-B01..03`、`SP-F01`、`SP-M01..02`、`SP-C01..02`、`SP-TB01`、`SP-G01..05`、`SP-TL01`、`SP-S01`、`SP-FX01..02`、`SP-L01`、`SP-L03`）均处于 **`Candidate`** 状态，等待用户在 Studio 审阅选型后决定是否定稿及进入 P1.2B。
2. 未将任何 Scientific Pro 样式设为 ReservoirTwin 正式业务页（`/overview`、`/reservoir/:reservoirId`）默认主题。

---

## 2. 本轮未执行项（`NOT_RUN`）与网络说明

| 项目 | 状态 | 说明 |
| :--- | :---: | :--- |
| 10 分钟连续运行浸泡测试（Soak Test） | `NOT_RUN` | 已完成 20× 生命周期循环压测与基线/压测后 FPS/Heap 采样，10 分钟长时静置测试留待人工或 CI 晚间执行 |
| Firefox / Safari 浏览器核验 | `NOT_RUN` | 当前自动化仅覆盖 Chromium 158 |
| 物理高 DPI 显示设备实眼检查 | `NOT_RUN` | 已完成 Chromium 模拟 `DPR = 1.5` 与 `DPR = 2.0` 截图与零溢出检查 |
| 经授权实景卫星影像底图叠字验证 | `NOT_RUN` | 严禁外链未授权瓦片或 AI 生成山水底图；已在工作台保留独立 `satellite-not-run` 占位状态 |
| `opendesign.cc` 站点在线实采 | `BLOCKED (网络)` | 本机访问 `https://opendesign.cc` 返回 `net::ERR_CONNECTION_CLOSED`，本轮改为结合 OpenDesign 公开 GitHub 规范、Column / Metabase / Mapbox Assembly / The Pudding 实时计算样式采样与 Radix / Element Plus / Primer 成熟浅色设计模式完成精修（零复制第三方受限源码或专有资产） |

---

## 3. 已知技术债与既有问题追踪（本轮不阻塞 P1.2A Gate）

| 编号 | 位置 | 说明 | 后续建议 |
| :---: | :--- | :--- | :--- |
| `TD-01` | `TwinHeader.vue` | 2630 行大文件（已在本轮修复 3 处 `:global([data-twin-mode='light'])` 被 Vue SFC 截断导致 `-webkit-text-fill-color` 污染浅色子树的编译缺陷，同时通过 `test:smoke:p1` 确认深色 13 款顶栏零回退） | 独立开源整理阶段按顶栏家族拆分并同步做像素回归 |
| `TD-04` | `TwinHeader.vue` vs `ScientificHeader.vue` | 本轮为彻底保护深色顶栏零回归，将 `ScientificHeader` 作为独立导出组件；两者尚未合并为统一 facade 组件 | P1.2A 人工确认最终保留的 SP 顶栏后，在 P1.2B 评估是否提供薄分发封装 |
| `TD-05` | `frontend/src/twin-ui/charts/presets.ts` | P1.2A 首批重点验证 `C01` / `C10` / `C06` 在 Scientific Pro 浅色下的表现；其余 `C02–C16` 虽已自动继承 SP 色板与去发光配置，但逐图精细排布验收属于 P1.2B 计划 | 通过 A Gate 后在 P1.2B 逐项覆盖全部 `C01–C16` |
