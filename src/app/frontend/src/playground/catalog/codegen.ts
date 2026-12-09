import type { StudioFamilyId } from './types'
import type { TwinChartPresetKind, TwinChartVisualTheme, TwinThemeName } from '@twin-ui'

export interface SfcTemplateOptions {
  imports: readonly string[]
  typeImports?: readonly string[]
  vueImports?: readonly string[]
  scriptBody?: string
  template: string
  style?: string
}

/**
 * Generates a complete, TypeScript-clean Vue 3 SFC that developers can paste directly
 * into a project using TwinUI (verified by @vue/compiler-sfc in unit tests).
 */
export function buildFullSfc(opts: SfcTemplateOptions): string {
  const lines: string[] = ['<script setup lang="ts">']
  if (opts.vueImports?.length) {
    lines.push(`import { ${opts.vueImports.join(', ')} } from 'vue'`)
  }
  const twinImports: string[] = [...opts.imports]
  if (opts.typeImports?.length) {
    twinImports.push(...opts.typeImports.map((t) => `type ${t}`))
  }
  if (twinImports.length) {
    if (twinImports.length <= 3) {
      lines.push(`import { ${twinImports.join(', ')} } from '@twin-ui'`)
    } else {
      lines.push('import {')
      for (const sym of twinImports) {
        lines.push(`  ${sym},`)
      }
      lines.push("} from '@twin-ui'")
    }
  }
  if (opts.scriptBody?.trim()) {
    lines.push('')
    lines.push(opts.scriptBody.trim())
  }
  lines.push('</script>')
  lines.push('')
  lines.push('<template>')
  lines.push(opts.template.trimEnd())
  lines.push('</template>')
  if (opts.style?.trim()) {
    lines.push('')
    lines.push('<style scoped>')
    lines.push(opts.style.trim())
    lines.push('</style>')
  }
  return lines.join('\n')
}

export function wrapScopeOpen(family: StudioFamilyId, theme: TwinThemeName): string {
  return `<TwinStyleScope theme="${theme}" family="${family}">`
}

export interface PanelCodeParams {
  family: StudioFamilyId
  theme: TwinThemeName
  title: string
  frameStyle: string
  titleStyle: string
  widthPx: number
  opacity: number
  collapsed: boolean
  loading: boolean
  empty: boolean
  unit?: string
  updatedAt?: string
  animated?: boolean
}

export function generatePanelCode(p: PanelCodeParams): { snippet: string; fullSfc: string } {
  const attrs: string[] = [
    `title="${p.title}"`,
    `frame-style="${p.frameStyle}"`,
    `title-style="${p.titleStyle}"`,
  ]
  if (p.unit) attrs.push(`unit="${p.unit}"`)
  if (p.updatedAt) attrs.push(`updated-at="${p.updatedAt}"`)
  if (p.opacity < 1) attrs.push(`:opacity="${Number(p.opacity.toFixed(2))}"`)
  if (p.animated && p.family === 'industrial-hud') attrs.push(':animated="true"')
  attrs.push('collapsible')
  attrs.push('v-model:collapsed="collapsed"')
  if (p.loading) attrs.push(':loading="loading"')
  if (p.empty) attrs.push(':empty="empty"')
  attrs.push(`style="width: ${p.widthPx}px"`)

  const panelTag = `<TwinPanel\n  ${attrs.join('\n  ')}\n>\n  <TwinMetric label="示例断面水位" :value="2594.62" unit="m" :trend="0.34" observed-at="10:40" demo />\n</TwinPanel>`

  const snippet = `${wrapScopeOpen(p.family, p.theme)}\n  ${panelTag.replace(/\n/g, '\n  ')}\n</TwinStyleScope>`

  const scriptLines = [`const collapsed = ref(${p.collapsed})`]
  if (p.loading) scriptLines.push('const loading = ref(true)')
  if (p.empty) scriptLines.push('const empty = ref(true)')

  const fullSfc = buildFullSfc({
    vueImports: ['ref'],
    imports: ['TwinStyleScope', 'TwinPanel', 'TwinMetric'],
    scriptBody: scriptLines.join('\n'),
    template: `  ${wrapScopeOpen(p.family, p.theme)}
    ${panelTag.replace(/\n/g, '\n    ')}
  </TwinStyleScope>`,
  })

  return { snippet, fullSfc }
}

export interface ScientificHeaderCodeParams {
  theme: TwinThemeName
  variant: 'SP-H01' | 'SP-H02' | 'SP-H03'
  title: string
  subtitle: string
  contextLabel: string
  showUtilityBand: boolean
  status: 'normal' | 'warning' | 'danger' | 'demo' | 'offline'
  statusLabel: string
}

export function generateScientificHeaderCode(p: ScientificHeaderCodeParams): { snippet: string; fullSfc: string } {
  const attrs: string[] = [
    `title="${p.title}"`,
    `variant="${p.variant}"`,
  ]
  if (p.variant === 'SP-H02' && p.subtitle) attrs.push(`subtitle="${p.subtitle}"`)
  if (p.variant === 'SP-H03' && p.contextLabel) attrs.push(`context-label="${p.contextLabel}"`)
  if (p.variant === 'SP-H03') attrs.push(`:show-utility-band="showUtilityBand"`)
  attrs.push('timestamp="2026-12-01 10:40"')
  attrs.push(`status="${p.status}"`)
  attrs.push(`status-label="${p.statusLabel}"`)

  const utilitySlot =
    p.variant === 'SP-H03'
      ? `\n  <template #utility>\n    <span>独立上下文工具带（仅渲染传入插槽）</span>\n  </template>`
      : ''

  const inner = `<ScientificHeader\n  ${attrs.join('\n  ')}\n>\n  <template #actions>\n    <TwinButton variant="sp-outline" size="sm" @click="onExport">导出数据</TwinButton>\n    <TwinButton variant="sp-solid" size="sm" @click="onCreate">新建分析</TwinButton>\n  </template>${utilitySlot}\n</ScientificHeader>`

  const snippet = `<TwinStyleScope theme="${p.theme}" family="scientific-pro">\n  ${inner.replace(/\n/g, '\n  ')}\n</TwinStyleScope>`

  const scriptLines = [
    ...(p.variant === 'SP-H03' ? [`const showUtilityBand = ref(${p.showUtilityBand})`] : []),
    'function onExport() {',
    "  console.info('export triggered')",
    '}',
    'function onCreate() {',
    "  console.info('create analysis triggered')",
    '}',
  ]

  const fullSfc = buildFullSfc({
    vueImports: p.variant === 'SP-H03' ? ['ref'] : [],
    imports: ['TwinStyleScope', 'ScientificHeader', 'TwinButton'],
    scriptBody: scriptLines.join('\n'),
    template: `  <TwinStyleScope theme="${p.theme}" family="scientific-pro">
    ${inner.replace(/\n/g, '\n    ')}
  </TwinStyleScope>`,
  })

  return { snippet, fullSfc }
}

export interface ChartCodeParams {
  family: StudioFamilyId
  theme: TwinThemeName
  kind: Exclude<TwinChartPresetKind, 'custom'>
  chartTheme: TwinChartVisualTheme
  height: string
  connectNulls: boolean
  title: string
}

export function generateChartCode(p: ChartCodeParams): { snippet: string; fullSfc: string } {
  const snippet = `<TwinStyleScope theme="${p.theme}" family="${p.family}">
  <TwinChart
    kind="${p.kind}"
    chart-theme="${p.chartTheme}"
    height="${p.height}"
    :data="chartData"
    demo
    @point-select="onPointSelect"
  />
</TwinStyleScope>`

  const fullSfc = buildFullSfc({
    vueImports: ['ref'],
    imports: ['TwinStyleScope', 'TwinChart'],
    typeImports: ['TwinChartDataInput'],
    scriptBody: `const chartData = ref<TwinChartDataInput>({
  categories: ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'],
  unit: 'm',
  connectNulls: ${p.connectNulls},
  series: [
    { name: '${p.title}（DEMO）', data: [12.4, 13.8, 15.6, null, 18.2, 16.7, 15.1] },
  ],
})

function onPointSelect(payload: { seriesName: string; name: string; value: unknown; dataIndex: number }) {
  console.info('selected point:', payload)
}`,
    template: `  ${snippet.replace(/\n/g, '\n  ')}`,
  })

  return { snippet, fullSfc }
}

export interface ButtonCodeParams {
  family: StudioFamilyId
  theme: TwinThemeName
  variant: string
  tone: string
  size: 'sm' | 'md' | 'lg'
  selected: boolean
  disabled: boolean
  loading: boolean
  label: string
}

export function generateButtonCode(p: ButtonCodeParams): { snippet: string; fullSfc: string } {
  const attrs = [
    `variant="${p.variant}"`,
    `tone="${p.tone}"`,
    `size="${p.size}"`,
  ]
  if (p.selected) attrs.push(':selected="true"')
  if (p.disabled) attrs.push(':disabled="true"')
  if (p.loading) attrs.push(':loading="loading"')
  attrs.push('@click="onAction"')

  const btnTag = `<TwinButton ${attrs.join(' ')}>${p.label}</TwinButton>`
  const snippet = `${wrapScopeOpen(p.family, p.theme)}\n  ${btnTag}\n</TwinStyleScope>`
  const fullSfc = buildFullSfc({
    vueImports: ['ref'],
    imports: ['TwinStyleScope', 'TwinButton'],
    scriptBody: `const loading = ref(${p.loading})
const clicks = ref(0)

function onAction() {
  clicks.value += 1
}`,
    template: `  ${wrapScopeOpen(p.family, p.theme)}
    ${btnTag}
  </TwinStyleScope>`,
  })

  return { snippet, fullSfc }
}
