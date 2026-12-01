# TwinUI P1.2A · Scientific Pro 组件调用与 API 参考

> 所有新增组件、作用域提供者、Tokens 与类型均由唯一出口 `@twin-ui`（`frontend/src/twin-ui/index.ts`）导出，与既有 Industrial HUD API 100% 向后兼容。

---

## 1. 作用域与主题引擎（`TwinStyleScope` / `useTwinTheme`）

### 1.1 `TwinStyleScope`（支持同屏隔离多设计体系）

| Prop | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `theme` | `TwinThemeName`（含 `'scientific-pro-blue'`） | （必填） | 当前子树生效主题 |
| `family` | `'industrial-hud' \| 'scientific-pro'` | 随 `theme` 自动推断 | 设计语言家族 |
| `density` | `'comfortable' \| 'compact'` | `'comfortable'` | 局部界面密度 |
| `overrides` | `TwinThemeOverrides` | `{}` | 局部覆写（强调色经 WCAG AA 校验） |

### 1.2 全局主题与家族控制 API

```ts
import {
  setTwinFamily,
  setTwinTheme,
  setTwinDensity,
  updateTwinThemeOverrides,
  evaluateAccentContrast,
} from '@twin-ui'

// 切换至 Scientific Pro（自动记忆原 Industrial HUD 主题与覆写，切回时无损恢复）
setTwinFamily('scientific-pro')
setTwinDensity('compact')

// 单色覆写自动校验 WCAG AA >= 4.5:1；若不达标则返回告警并拒绝静默应用
const res = updateTwinThemeOverrides({ accent: '#0F6A68' })
```

---

## 2. 科研浅色顶栏（`ScientificHeader`：`SP-H01` / `SP-H02` / `SP-H03`）

| Prop | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `title` | `string` | （必填） | 平台或页面中文主标题（长标题自动省略并保留原生 `title`） |
| `subtitle` | `string` | `''` | 可选次级说明 |
| `variant` | `'SP-H01' \| 'SP-H02' \| 'SP-H03'` | `'SP-H01'` | 左品牌 / 几何居中 / 对象上下文三种候选顶栏 |
| `contextLabel` | `string` | `''` | `SP-H03` 左侧对象上下文标签（如 `示例流域 / 断面 HYD-01`） |
| `showUtilityBand` | `boolean` | `false` | `SP-H03` 是否展开次级独立工具带（仅渲染传入的 `#utility` 插槽） |
| `timestamp` / `status` / `statusLabel` | `string` / `TwinStatusKind` / `string` | `''` / `undefined` / `''` | 右侧时间与语义状态标签 |
| `showBrandMark` / `compact` | `boolean` | `true` / `false` | 品牌几何微标与紧凑高度切换 |

- **Slots**：`left`、`brand`、`center`、`actions`、`right`、`utility`（仅 `SP-H03`）

```vue
<ScientificHeader
  title="流域水文与生态数字孪生工作台"
  variant="SP-H03"
  context-label="示例流域 / 断面 HYD-01"
  :show-utility-band="showTools"
  timestamp="2026-12-01 10:40"
  status="demo"
  status-label="DEMO"
>
  <template #actions>
    <TwinButton variant="sp-outline" size="sm">返回流域</TwinButton>
  </template>
  <template #utility>
    <TwinViewPresetBar :presets="viewPresets" :active-id="activeView" @select="onFly" />
  </template>
</ScientificHeader>
```

---

## 3. 科研面板、标题与分隔线（`TwinPanel` / `TwinSectionTitle` / `TwinDivider`）

- **`TwinPanel`** 新增扩展参数：
  - `frameStyle`: 支持 `'SP-P01' | 'SP-P02' | 'SP-P03' | 'SP-P04'`（或在 `scientific-pro` 作用域内自动映射为 `SP-P01` / `SP-P03` / `SP-P04`，跳过工业 SVG 边框）。
  - `titleStyle`: 支持 `'SP-T01' | 'SP-T02' | 'SP-T03'`。
  - `unit?: string`、`updatedAt?: string`：供 `SP-T03` 展示数据单位与观测时间。
- **`TwinDivider`**：支持 `dividerStyle="SP-D01"`（在 `scientific-pro` 作用域下自动默认启用）。

```vue
<TwinPanel
  title="断面水文指标"
  frame-style="SP-P03"
  title-style="SP-T03"
  unit="m / m³/s"
  updated-at="10:40"
  :collapsible="true"
>
  <TwinMetric label="示例水位" :value="2594.62" unit="m" demo />
  <TwinDivider divider-style="SP-D01" label="过程趋势" />
  <TwinChart kind="C01" height="180px" :data="c01Data" demo />
</TwinPanel>
```

---

## 4. 按钮、表单、图表、GIS 与实用动效扩展

- **`TwinButton`**：`variant` 新增 `'sp-solid' | 'sp-outline' | 'sp-ghost'`（且在 `scientific-pro` 作用域内平滑映射既有按钮变体，零切角零发光）。
- **`TwinSelect`**：在 `scientific-pro` 作用域内自动挂载 `.twin-sp-popper` 类名，确保 Teleported 下拉弹层视觉与聚焦状态隔离正确。
- **`TwinLayerControl`**：新增 `selectedKey?: string | null`、`@update:selectedKey` 与 `@select(item)`，使图层行选中与复选框可见性勾选完全解耦。
- **`TwinChart`**：在 `scientific-pro` 作用域下未传 `chartTheme` 时自动选用 `'scientific-visualization'`（`SP-C01` 科研色板，零脉冲），可按需切 `'professional-monitoring'`（`SP-C02`）。
- **`TwinMotion`**：新增 `preset="sp-fade"`（`SP-FX01`, 180ms）与 `preset="sp-slide"`（`SP-FX02`, 200ms 短距 8px），统一 `cubic-bezier(0.2, 0, 0, 1)`，无常驻循环。
