<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton, ElSlider, ElSwitch } from 'element-plus'
import {
  Activity,
  Box,
  Check,
  Copy,
  ExternalLink,
  Gauge,
  Palette,
  RefreshCw,
  Sparkles,
  SunMoon,
  Terminal,
  Video,
} from '@lucide/vue'
import {
  TwinChart,
  TwinHeader,
  TwinLayerControl,
  TwinLegend,
  TwinMapToolbar,
  TwinMetric,
  TwinMetricGrid,
  TwinModuleSwitcher,
  TwinPanel,
  TwinStatusTag,
  TwinTable,
  TwinThemeCustomizer,
  TwinTimeController,
  setGlobalMotionMode,
  useReducedMotion,
  useTwinTheme,
  type TwinPanelVariant,
  type TwinSortOrder,
  type TwinTimeMode,
} from '@twin-ui'
import {
  DEMO_GIS_LAYERS,
  DEMO_LEGEND_ITEMS,
  DEMO_MAP_ACTIONS,
  DEMO_TABLE_COLUMNS,
  DEMO_TABLE_ROWS,
  STUDIO_API_DOCS,
} from './catalogMeta'
import LayoutsShowcase from './sections/LayoutsShowcase.vue'
import HeadersShowcase from './sections/HeadersShowcase.vue'
import ChartsShowcase from './sections/ChartsShowcase.vue'

type StudioSectionId = 'layouts' | 'headers' | 'panels' | 'metrics' | 'table' | 'charts' | 'gis' | 'controls' | 'tokens'

const activeSection = ref<StudioSectionId>('headers')
const lightBackdrop = ref(false)
const themeDrawerOpen = ref(false)
const entranceKey = ref(0)
const copied = ref(false)
const { isReducedMotion, motionMode } = useReducedMotion()
const { tokens, exportConfigJson } = useTwinTheme()

const navItems: { id: StudioSectionId; code: string; label: string; badge?: string }[] = [
  { id: 'layouts', code: 'UI-01', label: '六种大屏布局模板', badge: '6' },
  { id: 'headers', code: 'UI-02', label: '顶部标题栏多风格', badge: '13 风格' },
  { id: 'panels', code: 'UI-03', label: '工业面板容器与变体', badge: '4 变体' },
  { id: 'metrics', code: 'UI-06', label: '指标卡、网格与状态标签', badge: 'rAF' },
  { id: 'table', code: 'UI-08', label: '工业数据表格与状态列表' },
  { id: 'charts', code: 'UI-07', label: 'ECharts 6 动态图表库', badge: '16 类' },
  { id: 'gis', code: 'UI-09', label: 'GIS 图层 / 图例 / 工具条' },
  { id: 'controls', code: 'UI-05/10', label: '模式切换与时间轴控制', badge: '动效' },
  { id: 'tokens', code: 'THEME', label: '主题换肤与色彩工坊', badge: '5 预设' },
]

// Panels section state
const panelTitle = ref('工业 HUD 核心容器（实时动效调参）')
const panelSubtitle = ref('H01 切角边框 + 平滑折叠 + 扫光开关')
const panelVariant = ref<TwinPanelVariant>('highlight')
const panelCutCorner = ref(10)
const panelOpacity = ref(0.92)
const panelCollapsible = ref(true)
const panelCollapsed = ref(false)
const panelLoading = ref(false)
const panelSweep = ref(true)

const panelVariants: { id: TwinPanelVariant; label: string; desc: string }[] = [
  { id: 'highlight', label: 'A. 主信息高亮', desc: '核心指标与重点面板' },
  { id: 'standard', label: 'B. 标准面板', desc: '常规通用信息与图表' },
  { id: 'structural', label: 'C. 结构分区', desc: '多模块结构化聚合' },
  { id: 'overlay', label: 'D. 透明叠加', desc: '空间场景轻量化浮窗' },
]

// Metrics section state (with rAF tween trigger)
const metricWave = ref(0)
const metricPrimary = computed(() => (metricWave.value % 2 === 0 ? 1284.62 : 1368.15))
const metricRatio = computed(() => (metricWave.value % 2 === 0 ? 78.4 : 86.9))
const metricFlow = computed(() => (metricWave.value % 2 === 0 ? 412.5 : 368.0))
const metricSpark = computed(() =>
  metricWave.value % 2 === 0 ? [32, 36, 35, 42, 40, 48, 46] : [35, 40, 44, 41, 49, 54, 58],
)

// Table section state
const selectedRowId = ref<string | number>('row-1')
const sortBy = ref<string | null>(null)
const sortOrder = ref<TwinSortOrder>(null)
const tableLoading = ref(false)
const tableEmpty = ref(false)

const sortedTableRows = computed(() => {
  if (tableEmpty.value) return []
  const list = [...DEMO_TABLE_ROWS]
  if (!sortBy.value || !sortOrder.value) return list
  const key = sortBy.value
  const dir = sortOrder.value === 'asc' ? 1 : -1
  return list.sort((a, b) => {
    const va = a[key as keyof typeof a]
    const vb = b[key as keyof typeof b]
    if (va === null || va === undefined) return 1
    if (vb === null || vb === undefined) return -1
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir
    return String(va).localeCompare(String(vb), 'zh-CN') * dir
  })
})

function handleTableSort(payload: { key: string; order: TwinSortOrder }) {
  sortBy.value = payload.order ? payload.key : null
  sortOrder.value = payload.order
}

// GIS section state
const checkedLayers = ref<string[]>(['terrain', 'waterway', 'stations'])
const activeMapTools = ref<string[]>(['layers'])
const gisEventLog = ref<string[]>(['等待 GIS 语义命令事件…'])

function recordGisEvent(msg: string) {
  gisEventLog.value = [msg, ...gisEventLog.value].slice(0, 6)
}

function handleLayerToggle(payload: { key: string; checked: boolean }) {
  recordGisEvent(`set-layer-visible: ${payload.key} → ${payload.checked ? '显示' : '隐藏'}`)
}

function handleMapAction(id: string) {
  if (id === 'layers' || id === 'measure') {
    activeMapTools.value = activeMapTools.value.includes(id)
      ? activeMapTools.value.filter((k) => k !== id)
      : [...activeMapTools.value, id]
  }
  recordGisEvent(`scene-command: ${id}`)
}

// Controls section state
const activeMode = ref('monitor')
const timeMode = ref<TwinTimeMode>('simulation')
const timeValue = ref(720)
const timePlaying = ref(false)
const timeSpeed = ref(1)

const modeOptions = [
  { value: 'monitor', label: '运行监测', description: '实时水情与测点', icon: Activity },
  { value: 'video', label: '视频监控', description: '只读多路画面', icon: Video },
  { value: 'simulation', label: '虚拟仿真', description: '独立可视化演示', icon: Box, badge: '隔离' },
]

const timeModeOptions = [
  { value: 'realtime', label: '实时态' },
  { value: 'history', label: '历史回溯' },
  { value: 'simulation', label: '相对仿真时间' },
]

const colorEntries = computed(() =>
  Object.entries(tokens.value.colors).map(([key, value]) => ({ key, value })),
)

const themeJsonPreview = computed(() => exportConfigJson())
const currentApiSpec = computed(() => STUDIO_API_DOCS[activeSection.value] ?? STUDIO_API_DOCS.layouts)

function toggleMotionMode() {
  setGlobalMotionMode(isReducedMotion.value ? 'full' : 'reduced')
}

function replayEntrance() {
  entranceKey.value += 1
}

async function copySnippet() {
  try {
    await navigator.clipboard.writeText(currentApiSpec.value.snippet)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <div
    class="studio-shell"
    :class="{ 'studio-shell--light-stage': lightBackdrop }"
    data-testid="twin-ui-studio"
  >
    <TwinHeader
      title="TwinUI Studio · 工业 HUD 组件库"
      subtitle="DEV ONLY · 13 精密顶栏 · 16 动态图表 · 5 主题预设"
      variant="left-forge"
      fx="subtle"
      timestamp="2026.12.01 P1 STUDIO"
      status="demo"
      status-label="开发预览（生产自动排除）"
    >
      <template #actions>
        <button
          type="button"
          class="studio-top-btn twin-focus-ring"
          :class="{ 'studio-top-btn--active': themeDrawerOpen }"
          data-testid="studio-theme-drawer-btn"
          @click="themeDrawerOpen = !themeDrawerOpen"
        >
          <Palette :size="14" aria-hidden="true" />
          <span>主题工坊：{{ tokens.label.split('（')[0] }}</span>
        </button>

        <button
          type="button"
          class="studio-top-btn twin-focus-ring"
          data-testid="studio-motion-toggle"
          @click="toggleMotionMode"
        >
          <Sparkles :size="14" aria-hidden="true" />
          <span>动效：{{ isReducedMotion ? '降级' : '完整' }}</span>
        </button>

        <button
          type="button"
          class="studio-top-btn twin-focus-ring"
          data-testid="studio-backdrop-toggle"
          @click="lightBackdrop = !lightBackdrop"
        >
          <SunMoon :size="14" aria-hidden="true" />
          <span>底板：{{ lightBackdrop ? '亮色对比' : '深空' }}</span>
        </button>

        <RouterLink to="/overview" class="studio-top-btn twin-focus-ring">
          <ExternalLink :size="14" aria-hidden="true" />
          <span>/overview</span>
        </RouterLink>
      </template>
    </TwinHeader>

    <!-- Collapsible Global Quick Theme Customizer Drawer -->
    <Transition name="studio-section">
      <div v-if="themeDrawerOpen" class="theme-drawer-bar" data-testid="studio-theme-drawer">
        <TwinThemeCustomizer compact />
      </div>
    </Transition>

    <div class="studio-workspace">
      <!-- Left Catalog Sidebar -->
      <aside class="studio-nav twin-scroll" aria-label="TwinUI 组件目录">
        <div class="studio-nav__head">
          <span>COMPONENT CATALOG</span>
          <span class="twin-tabular">P1</span>
        </div>

        <nav class="studio-nav__list">
          <button
            v-for="item in navItems"
            :key="item.id"
            type="button"
            class="studio-nav__item twin-focus-ring"
            :class="{ 'studio-nav__item--active': activeSection === item.id }"
            :data-testid="`studio-nav-${item.id}`"
            @click="activeSection = item.id"
          >
            <span class="studio-nav__code twin-tabular">{{ item.code }}</span>
            <span class="studio-nav__label">{{ item.label }}</span>
            <span v-if="item.badge" class="studio-nav__badge">{{ item.badge }}</span>
          </button>
        </nav>

        <div class="studio-nav__foot">
          <button type="button" class="replay-btn twin-focus-ring" @click="replayEntrance">
            <RefreshCw :size="13" aria-hidden="true" />
            <span>重放错峰入场动效 (M01)</span>
          </button>
        </div>
      </aside>

      <!-- Main Interactive Showcase Area -->
      <main class="studio-main twin-scroll" :key="entranceKey">
        <Transition name="studio-section" mode="out-in">
          <!-- 1. UI-01 Six Large-Screen Layouts -->
          <section v-if="activeSection === 'layouts'" key="layouts" data-testid="section-layouts" class="section-stack twin-hud-enter">
            <LayoutsShowcase :light-backdrop="lightBackdrop" />
          </section>

          <!-- 1.5. UI-02 Global Header 10 Redesigned Styles -->
          <section v-else-if="activeSection === 'headers'" key="headers" class="section-stack twin-hud-enter">
            <HeadersShowcase />
          </section>

          <!-- 2. TwinPanel -->
          <section v-else-if="activeSection === 'panels'" key="panels" data-testid="section-panels" class="section-stack twin-hud-enter">
            <div class="two-col">
              <TwinPanel title="面板交互与动效调参" subtitle="实时调节切角、折叠动画、加载态与扫光" variant="structural">
                <div class="form-stack">
                  <label class="field-row">
                    <span>标题</span>
                    <input v-model="panelTitle" type="text" class="hud-input twin-focus-ring" />
                  </label>
                  <label class="field-row">
                    <span>副标题</span>
                    <input v-model="panelSubtitle" type="text" class="hud-input twin-focus-ring" />
                  </label>
                  <div class="field-row">
                    <span>H01 四类面板变体</span>
                    <div class="pill-group">
                      <button
                        v-for="v in panelVariants"
                        :key="v.id"
                        type="button"
                        class="pill-btn twin-focus-ring"
                        :class="{ 'pill-btn--active': panelVariant === v.id }"
                        @click="panelVariant = v.id"
                      >
                        {{ v.label }}
                      </button>
                    </div>
                  </div>
                  <div class="field-row">
                    <span>斜切角大小：<strong class="twin-tabular">{{ panelCutCorner }}px</strong></span>
                    <ElSlider v-model="panelCutCorner" :min="0" :max="16" :step="1" />
                  </div>
                  <div class="field-row">
                    <span>背景不透明度：<strong class="twin-tabular">{{ panelOpacity.toFixed(2) }}</strong></span>
                    <ElSlider v-model="panelOpacity" :min="0.55" :max="1" :step="0.02" />
                  </div>
                  <div class="switch-row">
                    <label><span>可折叠</span><ElSwitch v-model="panelCollapsible" /></label>
                    <label><span>折叠态</span><ElSwitch v-model="panelCollapsed" :disabled="!panelCollapsible" /></label>
                    <label><span>加载骨架</span><ElSwitch v-model="panelLoading" /></label>
                    <label><span>顶缘扫光</span><ElSwitch v-model="panelSweep" /></label>
                  </div>
                </div>
              </TwinPanel>

              <div class="section-stack">
                <TwinPanel
                  :title="panelTitle"
                  :subtitle="panelSubtitle"
                  :variant="panelVariant"
                  :cut-corner="panelCutCorner"
                  :opacity="panelOpacity"
                  :collapsible="panelCollapsible"
                  v-model:collapsed="panelCollapsed"
                  :loading="panelLoading"
                  :sweep="panelSweep"
                  badge="LIVE"
                  interactive
                >
                  <p class="body-note">
                    采用 CSS Grid <code>grid-template-rows</code> 实现零跳动平滑折叠（M02），角标与顶缘扫光均自动遵循 <code>prefers-reduced-motion</code>，且边框与发光色完全跟随全局主题联动。
                  </p>
                  <template #footer>
                    <span>鼠标悬停可观察角标微光聚焦效果（M05）。</span>
                  </template>
                </TwinPanel>

                <div class="four-col">
                  <TwinPanel
                    v-for="(v, idx) in panelVariants"
                    :key="v.id"
                    :title="v.label"
                    :variant="v.id"
                    :cut-corner="panelCutCorner"
                    collapsible
                    interactive
                    class="twin-hud-enter"
                    :style="{ '--twin-stagger-index': idx }"
                  >
                    <p class="body-note">{{ v.desc }}</p>
                  </TwinPanel>
                </div>
              </div>
            </div>
          </section>

          <!-- 3. TwinMetric, TwinMetricGrid & TwinStatusTag -->
          <section v-else-if="activeSection === 'metrics'" key="metrics" class="section-stack twin-hud-enter">
            <TwinPanel title="指标卡 rAF 数值补间与质量状态演示（M04）" variant="highlight" badge="DEMO">
              <template #extra>
                <button
                  type="button"
                  class="studio-top-btn twin-focus-ring"
                  data-testid="metric-tween-btn"
                  @click="metricWave += 1"
                >
                  <RefreshCw :size="13" aria-hidden="true" />
                  <span>触发平滑数字跳变</span>
                </button>
              </template>

              <TwinMetricGrid :columns="3" :gap="12">
                <TwinMetric
                  label="示例核心数值 A（带微趋势）"
                  :value="metricPrimary"
                  unit="m"
                  :trend="metricWave % 2 === 0 ? 0.42 : -0.18"
                  trend-label="较上周期"
                  observed-at="12:00 DEMO"
                  variant="highlight"
                  demo
                >
                  <template #icon><Gauge :size="14" color="var(--twin-color-accent)" /></template>
                  <template #sparkline>
                    <TwinChart kind="C08" :data="{ sparklineValues: metricSpark }" height="30px" />
                  </template>
                </TwinMetric>

                <TwinMetric
                  label="示例占比指标 B"
                  :value="metricRatio"
                  unit="%"
                  :precision="1"
                  :trend="1.2"
                  trend-label="环比"
                  observed-at="12:00 DEMO"
                  demo
                />

                <TwinMetric
                  label="示例瞬时流量 C"
                  :value="metricFlow"
                  unit="m³/s"
                  :precision="1"
                  :trend="0"
                  trend-label="持平"
                  demo
                />

                <TwinMetric
                  label="缺测 / 待接入（不补零）"
                  :value="null"
                  unit="m"
                  quality="missing"
                  observed-at="待接入"
                />

                <TwinMetric
                  label="数据已过期（保留最后时刻）"
                  :value="41.8"
                  unit="mm"
                  quality="stale"
                  observed-at="最后更新 08:15"
                />

                <TwinMetric
                  label="异常越界值（立即切换无补间）"
                  :value="9999"
                  unit="m"
                  quality="invalid"
                  observed-at="质量校验拦截"
                />
              </TwinMetricGrid>
            </TwinPanel>

            <TwinPanel title="TwinStatusTag 语义状态标签（色 + 图标 + 文字三重冗余）" variant="standard">
              <div class="status-row">
                <TwinStatusTag status="normal" label="正常运行（脉冲）" pulse />
                <TwinStatusTag status="warning" label="关注阈值（脉冲）" pulse />
                <TwinStatusTag status="danger" label="异常告警（脉冲）" pulse />
                <TwinStatusTag status="offline" label="设备离线" />
                <TwinStatusTag status="unknown" label="未知状态" />
                <TwinStatusTag status="demo" label="DEMO 占位" />
              </div>
            </TwinPanel>
          </section>

          <!-- 4. TwinTable -->
          <section v-else-if="activeSection === 'table'" key="table" class="section-stack twin-hud-enter">
            <TwinPanel title="TwinTable 工业状态列表（支持排序、选中高亮动画与键盘导航）" variant="standard">
              <template #extra>
                <div class="pill-group">
                  <button type="button" class="pill-btn twin-focus-ring" @click="tableLoading = !tableLoading">
                    Loading: {{ tableLoading ? 'ON' : 'OFF' }}
                  </button>
                  <button type="button" class="pill-btn twin-focus-ring" @click="tableEmpty = !tableEmpty">
                    Empty: {{ tableEmpty ? 'ON' : 'OFF' }}
                  </button>
                </div>
              </template>

              <TwinTable
                :columns="DEMO_TABLE_COLUMNS"
                :rows="sortedTableRows"
                row-key="id"
                :selected-key="selectedRowId"
                :sort-by="sortBy"
                :sort-order="sortOrder"
                :loading="tableLoading"
                @select="(id) => (selectedRowId = id)"
                @sort-change="handleTableSort"
              >
                <template #cell-status="{ value }">
                  <TwinStatusTag :status="(value as 'normal' | 'warning' | 'danger' | 'unknown')" compact />
                </template>
              </TwinTable>

              <template #footer>
                <span class="twin-tabular">当前选中行 ID：{{ selectedRowId }}（支持方向键 ↑/↓ 与 Enter 切换）</span>
              </template>
            </TwinPanel>
          </section>

          <!-- 5. TwinChart 16 Dynamic Presets -->
          <section v-else-if="activeSection === 'charts'" key="charts" class="section-stack twin-hud-enter">
            <ChartsShowcase />
          </section>

          <!-- 6. GIS Engine-Agnostic Controls -->
          <section v-else-if="activeSection === 'gis'" key="gis" class="section-stack twin-hud-enter">
            <div class="three-col">
              <TwinPanel title="TwinLayerControl 图层控制" subtitle="分组、禁用与全选" variant="standard">
                <TwinLayerControl
                  :layers="DEMO_GIS_LAYERS"
                  v-model:checked-keys="checkedLayers"
                  @toggle="handleLayerToggle"
                />
              </TwinPanel>

              <TwinPanel title="TwinLegend 空间图例" subtitle="明确单位与色带" variant="standard">
                <TwinLegend title="矢量与专题图例（DEMO）" :items="DEMO_LEGEND_ITEMS" :columns="1" />
              </TwinPanel>

              <TwinPanel title="TwinMapToolbar 语义工具条" subtitle="零 Cesium/Three 耦合" variant="structural">
                <div class="toolbar-demo-box">
                  <TwinMapToolbar
                    :actions="DEMO_MAP_ACTIONS"
                    :active-ids="activeMapTools"
                    orientation="horizontal"
                    @action="handleMapAction"
                  />
                  <div class="event-log twin-tabular">
                    <div class="event-log__title">语义事件日志（适配器消费接口）</div>
                    <div v-for="(line, i) in gisEventLog" :key="i" class="event-log__line">{{ line }}</div>
                  </div>
                </div>
              </TwinPanel>
            </div>
          </section>

          <!-- 7. TwinModuleSwitcher & TwinTimeController -->
          <section v-else-if="activeSection === 'controls'" key="controls" class="section-stack twin-hud-enter">
            <TwinPanel title="TwinModuleSwitcher 模式切换器（平滑滑动指示条 M03/M05）" variant="highlight">
              <div class="section-stack">
                <div>
                  <div class="sub-label">Tabs 变体（滑动高亮框 + 左右方向键支持）</div>
                  <TwinModuleSwitcher :options="modeOptions" v-model="activeMode" variant="tabs" />
                </div>
                <div>
                  <div class="sub-label">Dock 底部停靠变体（斜切外框）</div>
                  <TwinModuleSwitcher :options="modeOptions" v-model="activeMode" variant="dock" />
                </div>
                <div>
                  <div class="sub-label">Cards 快捷卡片变体（A01/A02 右下角入口）</div>
                  <TwinModuleSwitcher :options="modeOptions" v-model="activeMode" variant="cards" />
                </div>
              </div>
              <template #footer>
                <span class="twin-tabular">当前激活模式：{{ activeMode }}</span>
              </template>
            </TwinPanel>

            <TwinPanel title="TwinTimeController 时间轴与 rAF 播放控制器（M08）" variant="standard">
              <template #extra>
                <TwinModuleSwitcher :options="timeModeOptions" v-model="timeMode" variant="tabs" size="sm" />
              </template>
              <TwinTimeController
                v-model="timeValue"
                v-model:playing="timePlaying"
                v-model:speed="timeSpeed"
                :min="0"
                :max="3600"
                :step="30"
                :mode="timeMode"
              />
              <template #footer>
                <span>支持真实播放/暂停、0.5×–4× 倍速、步进、重置，实时/历史/仿真时间严格隔离标识。</span>
              </template>
            </TwinPanel>
          </section>

          <!-- 8. Interactive Theme Customizer & Live Design Tokens -->
          <section v-else key="tokens" data-testid="section-tokens" class="section-stack twin-hud-enter">
            <TwinPanel
              title="主题换肤与色彩工坊（普通用户零代码调色）"
              subtitle="三层色彩联动：预设主题 / 单色自动派生 → CSS Tokens → 全站组件 + SVG 顶栏 + ECharts 6 图表"
              variant="highlight"
              badge="LIVE THEME"
            >
              <template #icon><Palette :size="15" color="var(--twin-color-accent)" /></template>
              <TwinThemeCustomizer />
            </TwinPanel>

            <div class="two-col">
              <TwinPanel title="当前生效的 Design Tokens（实时跟随主题变化）" variant="standard">
                <div class="token-grid">
                  <div v-for="entry in colorEntries" :key="entry.key" class="token-swatch">
                    <span class="token-swatch__chip" :style="{ background: entry.value }" />
                    <div class="token-swatch__meta">
                      <strong>{{ entry.key }}</strong>
                      <span class="twin-tabular">{{ entry.value }}</span>
                    </div>
                  </div>
                </div>
                <template #footer>
                  <span>当前模式：{{ tokens.mode.toUpperCase() }} · 动效偏好：{{ motionMode }}（reduced={{ isReducedMotion }}）</span>
                </template>
              </TwinPanel>

              <TwinPanel title="实时导出主题配置 JSON（可持久化或写入项目配置）" variant="structural">
                <pre class="code-block code-block--tall"><code>{{ themeJsonPreview }}</code></pre>
              </TwinPanel>
            </div>
          </section>
        </Transition>

        <!-- Shared Live API Docs & Copyable Vue Code Panel -->
        <TwinPanel
          :title="`API 文档与 Vue 调用示例 · ${currentApiSpec.component}`"
          variant="structural"
          class="api-panel"
        >
          <template #icon><Terminal :size="15" color="var(--twin-color-highlight)" aria-hidden="true" /></template>
          <template #extra>
            <ElButton size="small" type="primary" plain @click="copySnippet">
              <Check v-if="copied" :size="13" />
              <Copy v-else :size="13" />
              <span style="margin-left: 5px">{{ copied ? '已复制' : '复制 Vue 代码' }}</span>
            </ElButton>
          </template>

          <div class="api-grid">
            <dl class="api-dl">
              <div><dt>Props</dt><dd><code>{{ currentApiSpec.props }}</code></dd></div>
              <div><dt>Events</dt><dd><code>{{ currentApiSpec.events }}</code></dd></div>
              <div><dt>Slots</dt><dd><code>{{ currentApiSpec.slots }}</code></dd></div>
            </dl>
            <pre class="code-block"><code>{{ currentApiSpec.snippet }}</code></pre>
          </div>
        </TwinPanel>
      </main>
    </div>
  </div>
</template>

<style scoped>
.studio-shell {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(circle at 18% 0%, rgba(var(--twin-color-accent-rgb), 0.08), transparent 46%),
    var(--twin-color-canvas);
  overflow: hidden;
}

.studio-shell--light-stage .studio-main {
  background: linear-gradient(135deg, rgba(196, 214, 232, 0.32) 0%, rgba(122, 152, 180, 0.24) 100%);
}

.theme-drawer-bar {
  padding: 12px 20px;
  background: rgba(var(--twin-color-bg-rgb), 0.96);
  border-bottom: 1px solid var(--twin-color-border-strong);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
  z-index: 25;
}

.studio-top-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  font-size: 12px;
  color: var(--twin-color-highlight);
  text-decoration: none;
  background: rgba(var(--twin-color-bg-rgb), 0.88);
  border: 1px solid var(--twin-color-border-subtle);
  cursor: pointer;
  white-space: nowrap;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.studio-top-btn:hover,
.studio-top-btn--active {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  color: var(--twin-color-text);
}

.studio-workspace {
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  min-height: 0;
}

.studio-nav {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  border-right: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-bg-rgb), 0.9);
  padding: 12px 10px;
  overflow-y: auto;
}

.studio-nav__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 10px;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--twin-color-muted);
  border-bottom: 1px solid rgba(var(--twin-color-structure-rgb), 0.8);
}

.studio-nav__list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin: 10px 0 auto;
}

.studio-nav__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  text-align: left;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud);
}

.studio-nav__item:hover {
  color: var(--twin-color-text);
  background: rgba(var(--twin-color-accent-rgb), 0.08);
  border-color: var(--twin-color-border-subtle);
}

.studio-nav__item--active {
  color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  border-color: var(--twin-color-border-strong);
  box-shadow: inset 3px 0 0 var(--twin-color-accent);
}

.studio-nav__code {
  font-size: 10.5px;
  color: var(--twin-color-highlight);
  flex-shrink: 0;
}

.studio-nav__label {
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.studio-nav__badge {
  padding: 0 5px;
  font-size: 10px;
  color: var(--twin-color-accent);
  border: 1px solid var(--twin-color-border-strong);
  flex-shrink: 0;
}

.studio-nav__foot {
  padding-top: 10px;
  border-top: 1px solid rgba(var(--twin-color-structure-rgb), 0.8);
}

.replay-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px;
  font-size: 12px;
  color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  border: 1px solid var(--twin-color-border-strong);
  cursor: pointer;
}

.studio-main {
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px 20px 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.section-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.two-col {
  display: grid;
  grid-template-columns: minmax(300px, 0.95fr) minmax(0, 1.25fr);
  gap: 14px;
  align-items: start;
}

.three-col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  align-items: start;
}

.four-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.field-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.hud-input {
  width: 100%;
  padding: 6px 9px;
  background: rgba(var(--twin-color-canvas-rgb), 0.8);
  border: 1px solid var(--twin-color-structure);
  color: var(--twin-color-text);
}

.pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pill-btn {
  padding: 4px 9px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
}

.pill-btn--active {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.switch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.switch-row label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.body-note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--twin-color-muted);
}

.status-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.toolbar-demo-box {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.event-log {
  padding: 8px 10px;
  background: rgba(var(--twin-color-canvas-rgb), 0.76);
  border: 1px solid var(--twin-color-structure);
  font-size: 11.5px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.event-log__title {
  color: var(--twin-color-highlight);
  margin-bottom: 3px;
}

.event-log__line {
  color: var(--twin-color-muted);
}

.sub-label {
  font-size: 12px;
  color: var(--twin-color-muted);
  margin-bottom: 6px;
}

.token-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.token-swatch {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  background: rgba(var(--twin-color-canvas-rgb), 0.7);
  border: 1px solid var(--twin-color-structure);
}

.token-swatch__chip {
  width: 22px;
  height: 22px;
  border: 1px solid var(--twin-color-border-subtle);
  flex-shrink: 0;
}

.token-swatch__meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: 11px;
}

.token-swatch__meta strong {
  color: var(--twin-color-text);
}

.token-swatch__meta span {
  color: var(--twin-color-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.api-grid {
  display: grid;
  grid-template-columns: minmax(260px, 1fr) minmax(300px, 1.15fr);
  gap: 14px;
  align-items: start;
}

.api-dl {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
}

.api-dl dt {
  color: var(--twin-color-highlight);
  font-weight: 600;
  margin-bottom: 2px;
}

.api-dl dd {
  margin: 0;
  color: var(--twin-color-muted);
  word-break: break-word;
}

.code-block {
  margin: 0;
  padding: 10px 12px;
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.86);
  border: 1px solid var(--twin-color-structure);
  overflow-x: auto;
}

.code-block--tall {
  max-height: 310px;
  overflow: auto;
}

/* Smooth Studio section transition (M03) */
.studio-section-enter-active,
.studio-section-leave-active {
  transition:
    opacity var(--twin-motion-mode) var(--twin-ease-hud),
    transform var(--twin-motion-mode) var(--twin-ease-hud);
}

.studio-section-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.studio-section-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 1280px) {
  .studio-workspace {
    grid-template-columns: 210px minmax(0, 1fr);
  }

  .two-col,
  .three-col,
  .api-grid {
    grid-template-columns: 1fr;
  }

  .token-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
