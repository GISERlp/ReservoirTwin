# TwinUI 与 Studio 非阻塞易用性改进待办（P2 业务反哺记录）

以下是在 P2 迁移 `/overview` 与 `/reservoir/:reservoirId` 真实双层界面时，实际暴露出但不阻塞当前阶段验收的公共组件库/文档中心体验项，供后续 TwinUI 迭代统一排期打磨：

1. **窄侧栏（`250px` / `1366×768`）下 `TwinMetricGrid` 与 `TwinMetric` 标签自适应**：
   - **现象**：在 `1366×768` 视口中，侧栏有效宽度缩窄至约 `250px`，使用 `columns="2"` 的 `TwinMetricGrid` 单卡宽度仅约 `105px`；当前 `TwinMetric` 的 `.twin-metric__head` 即使配合外部 `:deep()` 允许换行，因内部 `.twin-metric__label` 默认带有单行溢出省略，长中文标题（如“梯级目录数”、“入/出库流量”）搭配 `TwinStatusTag` 时仍会出现字符省略（见 `p2_overview_1366x768.png`）。
   - **建议**：在 `TwinMetric` 内部增加 `compactHeader?: 'inline' | 'stacked'` 或窄容器容器查询 `@container` / `flex-basis` 规则，使状态徽标与单位标签自动折行至第二行。
2. **`TwinModuleSwitcher` 等分自适应宽度属性 (`stretch` / `fit`)**：
   - **现象**：P2 右侧栏宽度窄于常规居中大页，`TwinModuleSwitcher` 放置 3 个汉字+图标标签时，需业务页面通过 `:deep(.twin-switcher)` 设为 3 列网格才能在 `1366×768` 下完整不截断。
   - **建议**：为 `TwinModuleSwitcher` 原生补充 `stretch?: boolean` 属性，自动以等分栅格撑满容器宽度并在窄幅下等比收紧字号/内边距。
3. **`TwinTable` 窄列徽标适配与列内边距紧凑预设**：
   - **现象**：侧栏表格（约 `250px–300px`）中，3 列并排携带 `TwinStatusTag` 徽标时，状态徽标在最窄视口下边缘易略显紧凑（见 `p2_overview_1366x768.png` 左侧状态列）。
   - **建议**：在 `TwinTable` 中增加 `density="dense"` 或针对侧栏的 `narrow` 单元格内边距样式预设，减少右侧微徽标挤压。
4. **`TwinLayout` 内置 `layerPopover` 联动插槽支持**：
   - **现象**：目前 `L02` 单库视图需在 `#toolbar` 内部自行封装相对定位的图层弹出层容器，并手动监听空白画布点击关闭。
   - **建议**：后续可在 `TwinLayout` 增加具名插槽 `#toolbar-popover` 与可选的点击画布自动收起约定。
