# 来源登记 · 2026-12-01

证据分级：A = 实际读取的公开源码；B = 可访问官方网页/文档；C = OpenDesign 历史规范（含分析成分，非实时测量）；D = TwinUI 原创设计候选。下面的 GitHub SHA 链接用于复核本次读取的版本，不声称每个原站所有源码已取得。

## OpenDesign（C）

- Column: https://opendesign.cc/zh-CN/sites/column ; https://opendesign.cc/en/sites/column
- Metabase: https://opendesign.cc/en/sites/metabase ; https://opendesign.cc/zh-CN/?open=metabase
- The Pudding: https://opendesign.cc/zh-CN/sites/pudding ; https://opendesign.cc/en/sites/pudding
- Mapbox: https://opendesign.cc/zh-CN/sites/mapbox （本次该详情/pack 未能重新读取，不使用未经复核的 token 值）
- OpenDesign 项目/许可：https://github.com/qiuyiwu1989-star/opendesign 。README 声明代码 MIT、策展 specs CC BY 4.0、原站资产归各权利人；最新详情又提示历史截图/规范未逐项校验、不附带源码、字体或品牌授权。这里仅少量引用事实/数值、原创归纳，保留作者及链接。若后续直接复用策展规范，保留 CC BY 4.0 署名、许可链接和修改说明（https://creativecommons.org/licenses/by/4.0/）；不要把原站截图字体等错误地视为同许可。
- Pack 路径示例（由网站文档提供，当前直接访问失败；不声称下载成功）：https://opendesign.cc/packs/column/manifest.json ; https://opendesign.cc/packs/column/DESIGN.md ; 其他 slug 为 metabase/mapbox/pudding。需本地正常访问后核实。

## Column（B）

- https://column.com/ （公开网页内容可读；未获取 raw HTML/CSS 或内部产品源码；不复制任何素材）。
- https://docs.column.com/ （原站导航指向，作为可选补采目标，本次未核验其具体组件样式）。

## Metabase（A/B）

- https://www.metabase.com/
- https://www.metabase.com/docs/latest/dashboards/introduction
- https://www.metabase.com/docs/latest/embedding/appearance
- https://www.metabase.com/docs/latest/embedding/appearance-reference
- 源码基准：https://github.com/metabase/metabase/tree/b052d762229aade7103963f2adb53fd3b105cb35
- 已读（路径相对上述 SHA）：
  - `frontend/src/metabase/ui/colors/constants/themes/light.ts`
  - `frontend/src/metabase/ui/colors/constants/base-colors.ts`
  - `frontend/src/metabase/ui/components/buttons/Button/Button.module.css`
  - `frontend/src/metabase/ui/components/data-display/Card/Card.config.ts`
  - `frontend/src/metabase/ui/components/data-display/Card/Card.module.css`
  - `frontend/src/metabase/ui/components/data-display/TreeTable/TreeTable.module.css`
  - `frontend/src/metabase/dashboard/components/DashCard/DashCard.module.css`
- 许可：https://github.com/metabase/metabase/blob/master/LICENSE.txt （AGPL 与商业许可，按目录区分）。严格只读分析，禁止复制进入 TwinUI。

## Mapbox Studio / Assembly（A/B）

- https://docs.mapbox.com/console-tools/studio/
- https://docs.mapbox.com/console-tools/studio/studio-interface/
- https://labs.mapbox.com/assembly/ （公开 CSS 设计体系/交互示例）。
- 源码基准：https://github.com/mapbox/assembly/tree/2e10d1416890e28677627cf64f442238a015a07f
- 已读：`src/preset/layout-scales.js`、`src/preset/base.css`、`src/preset/colors.js`、`docs/examples/sidebar-apps.md`、`docs/examples/legends.md`。
- Assembly 不等于 Mapbox Studio 私有产品内部源码；不宣称两者相同。当前不引入 Assembly 依赖或复制实现，完整源码许可未在本次独立核实。Mapbox 地图、图标、服务和字体有各自条款；不引入它们作为生产素材。

## The Pudding（A/B）

- https://pudding.cool/
- https://github.com/the-pudding/website/tree/e793de363a6619bf73db88077a8fe385c08d532c
- 已读：`properties/color.json`、`properties/font-size.json`、`src/styles/app.css`、`src/styles/variables.css`、`src/styles/reset.css`、公开 README。
- README 明确限制 logo/字体复用，GitHub 仓库显示 MIT；不推定所有素材同许可。本项目只研究设计原则，不复制代码/字体/Logo。

## ReservoirTwin 本项目（A，私有，不可公开）

- https://github.com/GISERlp/ReservoirTwin/tree/655d83ae5473ce8702586f6bf6cd5fe69cb473b2
- 核对 `frontend/src/twin-ui/themes/{tokens.ts,useTwinTheme.ts,industrial-hud.css}`、`components/{TwinHeader.vue,TwinPanel.vue,TwinThemeCustomizer.vue}`、`decorations/TwinPanelFrame.vue`、`charts/chartThemes.ts`、`index.ts`、`playground/sections/LayoutsShowcase.vue`、`frontend/package.json` 和 `reports/p1.1/KNOWN_ISSUES.md`。
- `REJECTED_light_glass.png` 为用户提供的实际界面截图，仅作内部对照，不公开发布；原图不修改。

## 研究限制 / 禁止扩大授权

当前没有下载外站完整 pack、raw CSS 或实时截图，没有绕过登录/访问限制；不存在一个经验证的 Column 或 Studio 产品源码副本。已确认的事实来自上述网页和公开源文件；推导数值与原创 tokens 明确标 D。用户未授权修改 GitHub、公布私有代码、安装 MCP 或发布任何软件包。
