# TwinUI P1.2A · 依赖、资产与来源许可合规声明

- **核查日期**：2026-12-01
- **复现命令**：`cd frontend && npm run audit:licenses`（退出码 `0`）

---

## 1. npm 依赖锁与许可证核查结果

- **是否新增 npm 依赖**：**否（0 新增依赖）**；`frontend/package-lock.json` 与已通过 P1.1 Gate 的锁文件完全一致。
- **已解析包总数**：`200`
- **许可证分布**：
  - `MIT`：175
  - `ISC`：9
  - `BlueOak-1.0.0`：5
  - `Apache-2.0`：4（含 `echarts`、`playwright-core`、`typescript`）
  - `BSD-3-Clause`：4
  - `BSD-2-Clause`：2
  - `0BSD`：1
- **Copyleft / AGPL / GPL / LGPL 风险**：**0 个**（PASS）。

---

## 2. 参考来源与原创边界合规声明

| 参考对象 | 许可 / 限制 | 本轮使用方式 | 合规判定 |
| :--- | :--- | :--- | :---: |
| **Column** (`column.com`) | 商业品牌站点、专有字体 `SuisseIntl` 与品牌素材 | 仅只读公开网页计算样式观察中性表面与克制排版原则；未复制任何源码、字体、图标、品牌标识 | **PASS** |
| **Metabase** (`metabase/metabase`) | AGPL-3.0 / 商业双许可 | 严格零代码复制；仅研究语义色彩角色与卡片留白设计思路 | **PASS** |
| **Mapbox Studio / Assembly** | Mapbox 条款 / 专有瓦片与 SDK | 零 Mapbox SDK、零 Token、零在线瓦片、零 Assembly CSS 拷贝；沿用 TwinUI 原有 4px 间距基准与引擎无关事件契约 | **PASS** |
| **The Pudding** (`the-pudding/website`) | 仓库 MIT，但 README 明确限制 Logo 与商业字体 | 零代码/字体/Logo 复制；仅借鉴数据层次与机器可读 token 理念 | **PASS** |
| **OpenDesign** (`opendesign.cc`) | 代码 MIT、策展 specs CC BY 4.0（未含原站资产授权） | 仅作背景研究参考；本轮设计 Tokens 为 TwinUI 原创候选（Provenance D），未直接复用其规范包 | **PASS** |
| **本地测试地图 (`ScientificMapCanvas.vue`)** | 本仓库 100% 原创矢量 SVG | 纯前端原创几何示意底图并显式标注 `DEMO`；未外链未授权卫星瓦片，未使用 AI 风景图冒充 GIS | **PASS** |
| **字体策略** | 零付费字体、零外链 CDN 字体 | 仅使用系统字体回退栈（`system-ui, Noto Sans SC, Microsoft YaHei, PingFang SC, sans-serif` / `ui-monospace, Consolas`） | **PASS** |
| **原项目内部旧图 (`REJECTED_light_glass.png`)** | 内部审查对照图 | 原图只读参考、未修改、未打包进生产构建 | **PASS** |
