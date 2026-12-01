# TwinUI 组件 API 参考手册（P1.1）

> 所有公开导出均收敛于唯一入口：`frontend/src/twin-ui/index.ts`（路径别名 `@twin-ui`）。  
> 下文 Props / Events / Slots 均严格核对自源码定义，不含未实现属性。

---

## 1. 面板与装饰组件（UI-03 / UI-04）

### 1.1 `TwinPanel`

| Prop | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `title` | `string` | （必填） | 面板主标题 |
| `subtitle` | `string` | `''` | 可选副标题 |
| `variant` | `'standard' \| 'highlight' \| 'structural' \| 'overlay'` | `'standard'` | 兼容旧版语义变体；未显式传入 `frameStyle` 时自动映射到 `P01/P04/P06/P07` |
| `frameStyle` | `'P01' \| ... \| 'P10'` | `undefined` | 显式指定 UI-03 工业边框样式（与标题完全解耦） |
| `titleStyle` | `'T01' \| ... \| 'T08'` | `undefined` | 显式指定 UI-04 标题装饰样式（默认 `T01`） |
| `titleAlign` | `'left' \| 'center'` | `'left'` | 标题对齐方式 |
| `status` / `statusLabel` | `TwinStatusKind` / `string` | `undefined` / `''` | 右侧状态标签语义与文案 |
| `cutCorner` | `number` | 随当前主题 | 斜切角像素值（如 `0`、`6`、`10`、`12`） |
| `opacity` | `number` | 随当前主题 | 面板背景不透明度（建议 `0.55–1`） |
| `collapsible` / `collapsed` | `boolean` | `false` / `false` | 开启折叠与双向绑定折叠状态（`v-model:collapsed`） |
| `loading` / `empty` / `emptyText` | `boolean` / `boolean` / `string` | `false` / `false` / `'暂无可用内容'` | 加载骨架态与空状态视图 |
| `animated` | `boolean` | `false` | 开启低频边缘能量流光与标题底轨微扫描（受全局降级动效管控） |
| `hideHeader` / `padded` / `badge` | `boolean` / `boolean` / `string` | `false` / `true` / `''` | 隐藏标题栏、内边距控制与右侧角标 |

- **Events**：`update:collapsed(collapsed: boolean)`、`toggle(collapsed: boolean)`
- **Slots**：`header`、`icon`、`extra`、`default`、`empty`、`footer`

```vue
<TwinPanel
  title="工业监测核心面板"
  subtitle="UI-03 边框 × UI-04 标题解耦组合"
  frame-style="P03"
  title-style="T05"
  :collapsible="true"
  :animated="true"
  v-model:collapsed="collapsed"
>
  <TwinDivider divider-style="D02" label="PRECISION SCALE" />
  <p>面板内容插槽</p>
</TwinPanel>
```

### 1.2 `TwinSectionTitle` & `TwinDivider`

- **`TwinSectionTitle` Props**：`title`（必填）、`subtitle`、`badge`、`titleStyle?: 'T01'..'T08'`（默认 `'T01'`）、`align?: 'left' | 'center'`、`status`、`statusLabel`、`animated?: boolean`、`compact?: boolean`；**Slots**：`icon`、`extra`。
- **`TwinDivider` Props**：`dividerStyle?: 'D01'..'D04'`（默认 `'D01'`）、`label?: string`、`align?: 'left' | 'center' | 'right'`、`spacing?: 'sm' | 'md' | 'lg'`；**Slots**：`default`。

---

## 2. 工业交互控件（UI-05）

### 2.1 `TwinButton`

| Prop | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `variant` | `'chamfer' \| 'armor' \| 'energy-rail' \| 'wireframe' \| 'icon-ring'` | `'chamfer'` | 5 种工业按钮造型（`B01–B05`） |
| `tone` | `'accent' \| 'primary' \| 'neutral' \| 'success' \| 'warning' \| 'danger'` | `'accent'` | 语义色调（自动适配 5 主题） |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | 按钮尺寸 |
| `selected` / `loading` / `disabled` / `block` | `boolean` | `false` | 完整状态机；`disabled`/`loading` 时自动拦截 `click` |
| `type` / `ariaLabel` | `'button' \| 'submit' \| 'reset'` / `string` | `'button'` / `undefined` | 原生按钮类型与无障碍标签 |

- **Events**：`click(event: MouseEvent)`；**Slots**：`icon`、`default`

### 2.2 `TwinSegmented` / `TwinSwitch` / `TwinSlider` / `TwinCheckbox` / `TwinSelect`

- **`TwinSegmented`**：Props `options: TwinSegmentedOption[]`, `modelValue: string`, `size?: 'sm' | 'md'`, `ariaLabel?: string`；Events `update:modelValue`, `change`。
- **`TwinSwitch`**：Props `modelValue: boolean`, `activeText?: string` (`'ON'`), `inactiveText?: string` (`'OFF'`), `label?: string`, `disabled?: boolean`, `size?: 'sm' | 'md'`；Events `update:modelValue`, `change`。
- **`TwinSlider`**：Props `modelValue: number`, `min?: number` (`0`), `max?: number` (`100`), `step?: number` (`1`), `label?: string`, `unit?: string`, `showTicks?: boolean` (`true`), `disabled?: boolean`；Events `update:modelValue`, `change`。
- **`TwinCheckbox`**：Props `modelValue: boolean`, `label?: string`, `indeterminate?: boolean`, `disabled?: boolean`, `color?: string`, `badge?: string`；Events `update:modelValue`, `change`；Slots `default`。
- **`TwinSelect`**（Element Plus `ElSelect` 工业封装）：Props `modelValue: string | number | null`, `options: TwinSelectOption[]`, `placeholder?: string`, `disabled?: boolean`, `clearable?: boolean`, `filterable?: boolean`, `size?: 'small' | 'default' | 'large'`；Events `update:modelValue`, `change`。

---

## 3. 数据指标卡片与状态标签（UI-06）

### 3.1 `TwinMetric` & `TwinMetricGrid`

| Prop (`TwinMetric`) | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `label` | `string` | （必填） | 指标名称 |
| `value` | `number \| null` | `null` | 核心数值（`null` 显示 `—`，绝不补零） |
| `unit` / `precision` | `string` / `number` | `''` / `2` | 工程单位与小数位控制 |
| `quality` | `'valid' \| 'stale' \| 'missing' \| 'invalid' \| 'unknown'` | `'valid'` | 数据质量态；`missing`/`invalid` 强制渲染 `—` |
| `displayStyle` | `'standard' \| 'hero' \| 'icon-kpi' \| 'unit-split' \| 'trend-delta' \| 'sparkline' \| 'progress' \| 'ring' \| 'scale' \| 'compact'` | `undefined`（按 `variant` 推断） | UI-06 十类指标呈现样式 |
| `progress` / `max` | `number \| null` / `number` | `null` / `100` | 用于 `progress` / `ring` / `scale` 百分比计算 |
| `sparkline` | `readonly (number \| null)[]` | `undefined` | 内置轻量 SVG 微折线序列 |
| `trend` / `trendLabel` / `animate` / `demo` | `number \| null` / `string` / `boolean` / `boolean` | `null` / `''` / `true` / `false` | 变化趋势、rAF 数值补间开关与 `DEMO` 标识 |

- **Slots**：`icon`、`sparkline`、`extra`
- **`TwinMetricGrid` Props**：`items?: TwinMetricGridItem[]`, `columns?: 1 | 2 | 3 | 4`, `gap?: number` (`10`)；支持直接声明式数组或默认插槽。
- **`TwinStatusTag` Props**：`status: TwinStatusKind`, `label?: string`, `size?: 'sm' | 'md'`, `variant?: 'default' | 'solid' | 'outline' | 'bevel'`。

---

## 4. ECharts 6 动态图表（UI-07）

### 4.1 `TwinChart`

| Prop | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `kind` | `'C01' \| ... \| 'C16' \| 'custom'` | `'C01'` | 16 类工业/水文 ECharts 6 预设或自定义模式 |
| `chartTheme` | `'industrial-hud' \| 'professional-monitoring' \| 'scientific-visualization'` | `'industrial-hud'` | 三套与图表类型解耦的视觉主题方案 |
| `data` | `TwinChartDataInput` | `undefined` | 结构化数据输入（默认 `connectNulls: false` 缺测断线） |
| `option` | `EChartsCoreOption \| null` | `null` | `kind="custom"` 或覆盖原生 ECharts 配置 |
| `height` / `loading` / `empty` / `errorText` / `demo` | `string` / `boolean` / `boolean` / `string` / `boolean` | `'240px'` / `false` / `false` / `''` / `false` | 完整状态与 `DEMO` 水印徽标 |

- **Events**：`point-select(payload)`、`error(err)`
- **Exposed Methods**：`resize()`、`getChartInstance()`、`getResolvedOption()`

---

## 5. 数据表格与状态列表（UI-08）

### 5.1 `TwinTable`

| Prop | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `columns` / `rows` / `rowKey` | `TwinTableColumn[]` / `Record<string, unknown>[]` / `string` | （必填） | 列配置、数据行与唯一主键字段 |
| `variant` | `'industrial' \| 'dense-monitor' \| 'segmented' \| 'equipment' \| 'ranking' \| 'quality'` | `'industrial'` | 6 种工业风表格与列表形态 |
| `selectedKey` / `sortBy` / `sortOrder` | `string \| number \| null` / `string \| null` / `'asc' \| 'desc' \| null` | `null` | 行高亮选中与三态排序状态 |
| `loading` / `errorText` / `emptyText` | `boolean` / `string` / `string` | `false` / `''` / `'暂无可用数据'` | 完整加载/错误/空态处理 |
| `autoScroll` / `autoScrollSpeed` | `boolean` / `number` | `false` / `18` | 可控平滑滚动（悬停/聚焦/滚轮/降级动效/标签页隐藏自动暂停） |
| `compact` / `maxHeight` | `boolean` / `string` | `false` / `'320px'` | 紧凑行高与吸顶滚动区域上限 |

- **Events**：`select(key, row)`、`sort-change({ key, order })`
- **Slots**：`cell-<columnKey>({ row, value, rowIndex })`、`empty`

---

## 6. GIS、时间轴与空间标注组件（UI-09 / UI-10 / UI-11）

### 6.1 GIS 专业控件（UI-09 — 100% 引擎无关）
- **`TwinLayerControl`**：Props `layers: TwinLayerItem[]`, `checkedKeys: string[]`, `showSelectAll?: boolean` (`true`), `layout?: 'tree' | 'compact' | 'pills'` (`'tree'`)；Events `update:checkedKeys`, `toggle({ key, checked })`。
- **`TwinLegend`**：Props `items: TwinLegendItem[]`, `colorbar?: TwinLegendColorbar | null`, `columns?: 1 | 2`, `title?: string`, `compact?: boolean`；Slots `default`。
- **`TwinMapToolbar`**：Props `actions: TwinMapAction[]`, `activeIds?: string[]`, `orientation?: 'vertical' | 'horizontal'`；Events `action(id)`。
- **`TwinBasemapPicker`**：Props `options: TwinBasemapOption[]`, `modelValue: string`；Events `update:modelValue`, `change(id)`。
- **`TwinViewPresetBar`**：Props `presets: TwinViewPresetItem[]`, `activeId?: string | null`；Events `select(id)`。

### 6.2 时间轴控制器（UI-10：`TwinTimeController`）
- **Props**：`modelValue: number`、`min` (`0`)、`max` (`3600`)、`step` (`60`)、`playing` (`false`)、`speed` (`1`)、`speeds` (`[0.5, 1, 2, 4]`)、`mode?: 'realtime' | 'history' | 'simulation'` (`'history'`)、`layout?: 'bottom-bar' | 'compact' | 'scale-ruler' | 'floating'` (`'bottom-bar'`)、`rangeLabel`、`formatter`、`disabled`。
- **Events**：`update:modelValue`、`update:playing`、`update:speed`、`seek`、`play`、`pause`、`reset`。

### 6.3 空间标注与信息浮窗（UI-11 — 100% 引擎无关）
- **`TwinSpatialMarker`**：Props `label`, `kind?: 'point' | 'equipment' | 'metric-bubble' | 'anomaly'`, `value`, `unit`, `status`, `selected`, `pulse` (`true`)；Events `select`。
- **`TwinCalloutLabel`**：Props `title`, `subtitle`, `value`, `unit`, `status`, `statusLabel`, `direction?: 'top-right' | 'top-left'`, `selected`；Events `select`。
- **`TwinFloatingInfoCard`**：Props `title`, `subtitle`, `status`, `statusLabel`, `rows?: TwinInfoRow[]`, `closable` (`true`), `width` (`'276px'`)；Events `close`；Slots `default`, `actions`。

---

## 7. 公共动态效果与主题引擎（UI-12 / THEME）

- **`TwinMotion`**：Props `preset?: 'panel-fade' | 'mechanical-unfold' | 'sidebar-slide-left' | 'sidebar-slide-right' | 'module-switch' | 'state-fade'`, `mode?: 'in-out' | 'out-in' | 'default'`, `disabled?: boolean`；Slots `default`。
- **组合式工具**：
  - `useNumberTween(sourceRef, { duration, decimals, enabled })`：360ms `easeOutCubic` rAF 数值补间（快速连续变化自动取消前序 rAF）。
  - `useReducedMotion()` / `setGlobalMotionMode('system' | 'full' | 'reduced')`：全局动效降级控制。
  - `useVisibilityPause()`：响应 `document.visibilitychange`，供轮询/动画在隐藏页签自动暂停。
  - `useTwinTheme()` / `setTwinTheme(name)` / `updateTwinThemeOverrides(overrides)` / `resetTwinTheme()`：五套内置主题与主高亮色实时派生。
