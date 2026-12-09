# P1.2A · Scientific Pro 首批候选实现与验收

## 目标和范围

独立建立浅色视觉语言，先保证少量组件达到真实专业软件的质感，再扩充全套。当前不进入 P2，不接入 Cesium/Three、不开发业务、不改变原深色组件。以 `START_HERE.md`、`DESIGN.md`、组件映射和架构文件为约束。

## Gate 0：执行前基线

1. `git status --short`、`git branch --show-current`、`git rev-parse HEAD`、检查最新提交与未提交工作，保护现有变更。审查基线 `655d83a`，不强制 reset。可创建独立本地分支 `feature/p1.2-scientific-pro`；不推远程。
2. 阅读 `AGENTS.md`、原始交接包、P1/P1.1 报告和已知问题；启动现有 Studio，记录旧 light-glass、Industrial HUD 及其他主题关键截图。
3. 在 `frontend` 按锁文件安装；记录 Node/npm/browser/DPR/GPU 环境，执行下列已有测试（先确认本地 package.json）：

```bash
npm ci
npm run typecheck
npm run test
npm run build
npm run test:smoke
npm run test:smoke:p1
npm run test:smoke:p1.1
npm run audit:licenses
```

原测试若已有失败，保存证据并区分基线问题，不宣称新增功能已通过。重大安全、许可、架构冲突先 STOP；可隔离问题记录 BLOCKED。

## A0 · 参考证据补采（仅正常公开访问，可隔离）

按 `references/SOURCE_REGISTER.md` 查阅指定网页。可选：在本机浏览器打开 OpenDesign 历史规范、Column 公开页面、Metabase 公开 dashboard 文档/公开 demo、Mapbox Assembly sidebar/legend 示例、The Pudding 公开网页。若能正常访问，用 DevTools 或 Playwright 只读抽样：记录 URL、日期、viewport、DPR、元素语义（header/nav/button/panel/chart/table/layer control）、背景/文字/描边/阴影、字体、行高、间距、border radius、transition；对 hover/focus-visible/selected 分别采样。只采少量代表元素，不搜集 cookie/token/登录数据，不绕过限制。截图仅内部参考；不保存第三方源码/资源到生产目录。若访问失败标 UNAVAILABLE，继续其他任务，不能编造 measured 值。历史 OpenDesign 规范与现场 CSS 发现差异时保留两个记录，优先实际证据，不用源站的旧数值覆盖本项目候选设计。

输出 `REFERENCE_EVIDENCE.md`，注明 evidence A/B/C/D 及具体 URL/selector。无实际新采样则标 NOT_RUN。

## A1 · 主题/设计语言基础

- 按 `docs/03_ARCHITECTURE.md` 增加 family 与 scientific-pro-blue 候选，保留旧主题和用户设置。实现独立 CSS token 作用域和 TS/JSON 映射；已有局部主题方法尽量复用。
- 明确组件变体兼容矩阵；Studio 切 family 时不把旧工业 frame 自动应用到科研组件。返回 HUD 恢复选项；测试 v1 存储、非法值、主题恢复、单色 override 对比度。
- 添加当前浅色/深色独立的背景选择，不改地图引擎。严格隔离 Element Plus popup/tooltip、ECharts 和 CSS 变量。不能通过全局隐藏工业元素造成旧样式消失。

## A2 · 首批样式与交互

按 `docs/02_COMPONENT_MAPPING.md` 中 A 阶段映射实现：三种顶栏、四种面板、三种标题、一个分隔线、三种按钮视觉与基础表单控件、两个指标样式、CT02/CT03 浅色图表（至少 C01/C10/C06 实例）、一套表格、图层树/图例/工具条/底图和视角控件、时间轴、空间信息浮窗、两种实用动效。

优先顺序：顶栏+面板+标题 → 交互/数据 → GIS/时间/标注 → 组合样板。不要把所有组件都做出机械细节。若样式重复可合并并说明，不以数量为硬指标，但不能缺少关键功能状态。所有新组件真实渲染、具备 API 文档，示例可直接运行。

## A3 · Studio 真实预览与对照

- 保持工业系列完整，新增 Scientific Pro 家族入口；注册表记录编号、family、支持主题、视觉状态（Candidate/Reviewing）、API。
- 新旧浅色用相同 DEMO 数据、同视口、同底图进行 A/B 比较。可分屏且各主题隔离，若同屏 provider 代价过大，先提供同位切换和成对截图，明确说明。
- L01 与 L03 组合示例必须真实可操作：折叠/恢复、图层勾选、工具事件、时间轴、选择/浮窗、图表提示。禁止静态整图冒充工作台。地图示意可用原创本地数据/矢量，未授权的真实卫星图不得下载或外链；未测试的背景标 NOT_RUN。
- 用户在同一布局中可比较 SP-H01/02/03。保留候选状态，不将某种样式设为 ReservoirTwin 正式页默认。

## QA 矩阵

| 类别 | 执行要求 | 验收 |
|---|---|---|
| 静态 | typecheck/test/build/现有全部 smoke/许可证 | 现有基线无新增失败；实际报告退出码 |
| 新测试 | 新增 `test:smoke:scientific` 或明确等价脚本 | SP 样式、交互、状态、family 切换、Storage、插槽与作用域覆盖 |
| 尺寸 | 1366×768、1920×1080、2560×1440、3840×2160；容器 240/280/320/360px | 无裁切、横向溢出、关键控件遮挡；窄容器合理折叠 |
| 高 DPI | 浏览器 DPR 1/1.5/2（可模拟） | 细线、文字与 SVG 边界稳定；物理设备未测另标 NOT_RUN |
| 对比度 | 普通文字 4.5:1、较大文字 3:1、必要控件边界/焦点 3:1，实际计算值 | 同时测试浅灰、白、浅/深地图；不能只用 token 计算代替实际渲染 |
| 可交互性 | hover、focus-visible、pressed、selected、disabled、loading、empty、error | 真实鼠标与键盘，不能用静态图标假装交互 |
| 地图布局 | click/wheel/pan/折叠、透明区指针、工具栏/图例/比例尺/署名 | 无装饰层拦截，不遮地图重要交互；中心可见宽度目标符合 DESIGN.md |
| 图表 | 缺测、长图例、双轴、空态、数据更新/resize、切换主题 | 数值和单位正确；普通数据刷新不重建实例；减少动效正确 |
| 回归 | 深色 13 顶栏、6 布局、16 图表、5 旧主题及 P1.1 样式 | 与 baseline 同数据同视口截图比对；固定时钟与暂停动画后比较；差异有解释，不宣称未测的像素等价 |
| 动效 | 首批 SP 无常驻装饰循环；reduce-motion / visibility | 背景恢复正确，无残留动画、定时器 |
| 生命周期 | 主题往返、面板折叠、图表挂卸载各≥20次 | 无错误、监听器泄漏或明显内存增长；记录测量方法 |
| 性能 | 组合样板至少 10min（条件允许），统计帧耗时/FPS、长任务、内存趋势 | 原始记录与环境；未测标 NOT_RUN，不捏造绝对指标 |
| 浏览器 | Chromium 必测；可用时 Firefox/Safari | 未支持或无法运行列 NOT_RUN；不假设跨引擎一致 |
| 生产 | 原正式路由正常，dev-only Studio 未进入产物 | build/实际路由 smoke；不泄漏参考素材与 DEMO Studio |

所有验收分 PASS / FAIL / BLOCKED / NOT_RUN / PENDING_USER_REVIEW。先修复明确新增回归再 STOP；无法隔离的核心问题不继续扩充。人工审美是独立 Gate，不因为测试全 PASS 就认为视觉已批准。

## 交付物（建议 `reports/p1.2a/`）

- `P1_2A_STAGE_REPORT.md`：提交 SHA、分支、范围、实际变更、逐项测试、问题、结论。
- `REFERENCE_EVIDENCE.md`：补采结果及限制。
- `DESIGN_DECISIONS.md`：设计候选与本规范偏差的理由，来源/原创说明。
- `COMPONENT_CATALOG.md` + `COMPONENT_API.md`：已实现编号、状态、参数/插槽/调用代码。
- `VISUAL_COMPARISON.md` + `screenshots/`：新旧对照、三个顶栏、四面板、L01/L03、至少四视口；标注截图背景和版本。配对图不得借用生成稿替代。
- `PERFORMANCE_REPORT.md` + `smoke-results.json`：真实测量，测试脚本和未执行项。
- `KNOWN_ISSUES.md` + `ASSET_LICENSE_CHECK.md`：现有/新增问题、来源许可、无第三方代码复制的声明。

## STOP Gate

只完成 P1.2A。交付本地启动命令、Studio URL、实际截图、测试记录、视觉候选及用户需要选定的关键差异。等待用户确认 SP 顶栏、面板密度、主色和组合布局；不得自动执行 P1.2B、P2 或任何公开发布。所有用户未批准项保持 Reviewing/Candidate。
