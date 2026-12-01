# Scientific Pro · 公开参考证据补采与来源记录（P1.2A · A0）

- **采样时间**：`2026-12-01T14:49:13Z`（本地 `22:49`）
- **采样环境**：Windows 11 + HeadlessChrome 158 (Playwright 只读公开访问)，视口 `1440×900`，`DPR = 1`
- **合规声明**：全部为正常公开网页只读抽样，未登录、未收集 Cookie/Token、未绕过任何访问控制，未保存任何第三方源码、品牌素材或字体到生产目录。
- **证据分级**：`A` = 已读开源代码；`B` = 公开网页与本次实时浏览器计算样式抽样；`C` = OpenDesign 历史规范摘要；`D` = TwinUI 原创设计候选决策。

---

## 1. 本次真实浏览器只读抽样汇总（Evidence B — 4/4 成功）

| 参考站点 | 采样 URL | HTTP 状态 | 页面标题 | 关键实测计算样式（1440×900, DPR 1） | 迁移与不迁移裁决（D） |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **Column** | `https://column.com/` | `200` | `Column \| The platform bank built for scale` | • `header`：高 `62px`，文字 `rgb(18, 22, 30)`，底边中性色 `rgb(227, 228, 232)`，无阴影，`padding: 16px 0`<br>• `card`：`#FFFFFF` 纯白底，`border-radius: 8px`，细线+轻影 `rgba(17,26,74,0.05) 0 0 0 1px, rgba(0,0,0,0.1) 0 1px 2px`，`padding: 20px`<br>• `button`：`14px / 21px`，`fontWeight: 500`，`padding: 8px 16px`，高 `37px` | **迁移**：单层平直 56–60px 顶栏、纯白纸面+1px 中性细线+极轻纸面投影、克制留白与按钮字重。<br>**不迁移**：52–60px 营销大标题、8px 营销圆角（TwinUI 候选收敛为 4px）、`SuisseIntl` 付费字体、金融业务内容与品牌资产。 |
| **Metabase Docs** | `https://www.metabase.com/docs/latest/dashboards/introduction` | `200` | `Introduction to dashboards \| Metabase Documentation` | • `body`：平静浅灰背景 `rgb(249, 250, 251)` (`#F9FAFB`)，次级文字 `rgb(90, 96, 114)`<br>• `header`：纯白 `#FFFFFF`，`border-bottom: 1px solid rgb(226, 228, 233)`，无阴影<br>• `navLink`：`13px / 19.5px`，`0.15s cubic-bezier(0.4, 0, 0.2, 1)`，hover 颜色由 `rgb(90,96,114)` 变为 `rgb(34,36,43)`<br>• `h1`/`h2`：`rgb(34, 36, 43)` | **迁移**：中性浅灰画布（`#F5F6F8`）+ 纯白卡片 + 1px 底线、清晰的次级与正文色差、快捷 120–150ms hover 颜色反馈、结合交接包 A 级源码分析的语义色角色划分。<br>**不迁移**：Metabase AGPL 源码/CSS 任何实现片段、大圆角卡片、`Lato` 字体。 |
| **Mapbox Assembly** | `https://labs.mapbox.com/assembly/` | `200` | `Assembly.css` | • `body`：沉静墨色 `rgb(26, 34, 36)`，`16px / 24px`，零装饰投影<br>• `h2`：`20px / 30px`，底部分隔线 `2px solid rgb(247, 248, 248)`<br>• `code`：`monospace`，`14.4px / 21.6px` | **迁移**：结合交接包 A 级 `mapbox/assembly` 源码分析：外层非拦截/面板可交互的浮层指针策略、紧凑图层树与色带图例、清晰焦点与降级动效。<br>**不迁移**：6px 间距基准（TwinUI 保持 4px）、Mapbox SDK/Token/瓦片/品牌图标。 |
| **The Pudding** | `https://pudding.cool/` | `200` | `The Pudding` | • `body`：纯白 `#FFFFFF`，沉静正文 `rgb(38, 38, 38)`，零阴影<br>• `button`：`border-radius: 2px`，紧凑克制，无发光 | **迁移**：数据叙事优先（标题→单位→数值→时间→来源）、机器可读 JSON/TS tokens 驱动 CSS 与图表一致性、横向细线表格。<br>**不迁移**：杂志衬线标题、商业字体（`Gooper` / `Atlas Grotesk`）、品牌 Logo 与滚动叙事布局。 |

---

## 2. 历史规范（Evidence C）与现场抽样（Evidence B）差异记录

1. **OpenDesign Column（C）vs 现场抽样（B）**：
   - OpenDesign 历史条目记录 `#F6F6F8` 画布、`#121620` 正文、`#E3E4E8` 边线及 `#7EADFF` 强调色；现场 `column.com` 实测 `header` 正文 `rgb(18, 22, 30)`（`#12161E`）与分隔线 `rgb(227, 228, 232)`（`#E3E4E8`）高度吻合，而浅蓝 `#7EADFF` 在纯白表面上对比度低于 4.5:1，因此 **TwinUI Scientific Pro 原创候选（D）** 改用深科研蓝 `#245DB5`（白底对比度 `6.35:1`，白字按钮对比度 `6.35:1`）。
2. **OpenDesign Metabase（C）vs 公开源码（A）& 现场文档（B）**：
   - OpenDesign 记录 `#509EE3` 品牌蓝；但 Metabase 源码与现场文档显示现代浅色界面的核心阅读体验来自 `#F9FAFB` 浅灰画布、`#FFFFFF` 表面、`rgb(226,228,233)` 1px 底线及 `#22242B`/`#5A6072` 的中性文字层次，而非大面积蓝色。TwinUI 遵循此中性优先原则。

---

## 3. 未获取 / 受限说明（诚实披露）

- **Column 产品后台组件内部源码**、**Mapbox Studio 私有产品内部源码**、**OpenDesign 完整历史 zip/manifest 包**：均未取得，不声称已核验其内部实现。
- **第三方实景卫星底图**：未外链任何未授权瓦片服务，地图四背景测试中将实景卫星明确标为 `NOT_RUN`。
