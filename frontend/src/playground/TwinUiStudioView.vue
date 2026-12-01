<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElButton } from 'element-plus'
import {
  Check,
  Copy,
  ExternalLink,
  Info,
  Palette,
  RefreshCw,
  Sparkles,
  SunMoon,
  Terminal,
} from '@lucide/vue'
import {
  REVIEW_STATUS_META,
  ScientificHeader,
  TwinHeader,
  TwinPanel,
  TwinStatusTag,
  TwinThemeCustomizer,
  setGlobalMotionMode,
  useReducedMotion,
  useTwinTheme,
} from '@twin-ui'
import { STUDIO_API_DOCS } from './catalogMeta'
import LayoutsShowcase from './sections/LayoutsShowcase.vue'
import HeadersShowcase from './sections/HeadersShowcase.vue'
import PanelsShowcase from './sections/PanelsShowcase.vue'
import ControlsShowcase from './sections/ControlsShowcase.vue'
import MetricsShowcase from './sections/MetricsShowcase.vue'
import ChartsShowcase from './sections/ChartsShowcase.vue'
import TablesShowcase from './sections/TablesShowcase.vue'
import GisShowcase from './sections/GisShowcase.vue'
import TimelineShowcase from './sections/TimelineShowcase.vue'
import SpatialShowcase from './sections/SpatialShowcase.vue'
import MotionShowcase from './sections/MotionShowcase.vue'
import ScientificProShowcase from './sections/ScientificProShowcase.vue'

type StudioSectionId =
  | 'scientific'
  | 'layouts'
  | 'headers'
  | 'panels'
  | 'buttons'
  | 'metrics'
  | 'charts'
  | 'table'
  | 'gis'
  | 'controls'
  | 'spatial'
  | 'motion'
  | 'tokens'

type BackdropKind = 'dark' | 'light' | 'map'

const activeSection = ref<StudioSectionId>('headers')
const backdropKind = ref<BackdropKind>('dark')
const themeDrawerOpen = ref(false)
const entranceKey = ref(0)
const copied = ref(false)
const { isReducedMotion, motionMode } = useReducedMotion()
const { family, tokens, setTwinFamily, exportConfigJson } = useTwinTheme()

const isScientificFamily = computed(() => family.value === 'scientific-pro')
const lightBackdrop = computed(() => backdropKind.value === 'light')

const navItems: { id: StudioSectionId; code: string; label: string; badge?: string }[] = [
  { id: 'scientific', code: 'SP · P1.2A', label: 'Scientific Pro 浅色体系', badge: '候选' },
  { id: 'layouts', code: 'UI-01', label: '六种大屏布局模板', badge: '6' },
  { id: 'headers', code: 'UI-02', label: '顶部标题栏多风格', badge: '13 风格' },
  { id: 'panels', code: 'UI-03/04', label: '工业面板边框与标题', badge: 'P10×T8' },
  { id: 'buttons', code: 'UI-05', label: '工业按钮与表单控件', badge: 'B01–B05' },
  { id: 'metrics', code: 'UI-06', label: '数据指标卡片与标签', badge: '10 样式' },
  { id: 'charts', code: 'UI-07', label: 'ECharts 6 动态图表库', badge: '16×3' },
  { id: 'table', code: 'UI-08', label: '数据表格与状态列表', badge: '6 变体' },
  { id: 'gis', code: 'UI-09', label: 'GIS 专业交互控件', badge: '5 组件' },
  { id: 'controls', code: 'UI-10', label: '时间轴与模式控制', badge: '4 形态' },
  { id: 'spatial', code: 'UI-11', label: '空间标注与悬浮浮窗', badge: '2D 画布' },
  { id: 'motion', code: 'UI-12', label: '公共动态效果实验室', badge: 'FX01–09' },
  { id: 'tokens', code: 'THEME', label: '主题换肤与色彩工坊', badge: '双系列' },
]

const backdropLabel = computed(() => {
  if (backdropKind.value === 'light') return '亮色对比'
  if (backdropKind.value === 'map') return '地图测试底板'
  return '深空'
})

function cycleBackdrop() {
  backdropKind.value =
    backdropKind.value === 'dark' ? 'light' : backdropKind.value === 'light' ? 'map' : 'dark'
}

const colorEntries = computed(() =>
  Object.entries(tokens.value.colors).map(([key, value]) => ({ key, value })),
)

const themeJsonPreview = computed(() => exportConfigJson())
const currentApiSpec = computed(() => STUDIO_API_DOCS[activeSection.value] ?? STUDIO_API_DOCS.layouts)
const currentStatusMeta = computed(() => REVIEW_STATUS_META[currentApiSpec.value.reviewStatus])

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
    :class="{
      'studio-shell--light-stage': backdropKind === 'light',
      'studio-shell--map-stage': backdropKind === 'map',
    }"
    data-testid="twin-ui-studio"
  >
    <ScientificHeader
      v-if="isScientificFamily"
      title="TwinUI · Scientific Pro 浅色科研组件库"
      subtitle="P1.2A 独立浅色设计语言 · 与 Industrial HUD 平行独立"
      variant="SP-H01"
      timestamp="2026-12-01 P1.2A STUDIO"
      status="demo"
      status-label="开发预览（生产自动排除）"
    >
      <template #actions>
        <button
          type="button"
          class="studio-top-btn twin-focus-ring"
          data-testid="studio-family-toggle"
          @click="setTwinFamily('industrial-hud')"
        >
          <span>切回 Industrial HUD</span>
        </button>

        <button
          type="button"
          class="studio-top-btn twin-focus-ring"
          :class="{ 'studio-top-btn--active': themeDrawerOpen }"
          data-testid="studio-theme-drawer-btn"
          @click="themeDrawerOpen = !themeDrawerOpen"
        >
          <Palette :size="14" aria-hidden="true" />
          <span>主题工坊：Scientific Pro</span>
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
          @click="cycleBackdrop"
        >
          <SunMoon :size="14" aria-hidden="true" />
          <span>底板：{{ backdropLabel }}</span>
        </button>

        <RouterLink to="/overview" class="studio-top-btn twin-focus-ring">
          <ExternalLink :size="14" aria-hidden="true" />
          <span>/overview</span>
        </RouterLink>
      </template>
    </ScientificHeader>

    <TwinHeader
      v-else
      title="TwinUI 工业 HUD 组件库"
      subtitle="开发预览 · UI-01 至 UI-12 全量工业视觉与交互中心"
      variant="left-forge"
      fx="subtle"
      timestamp="2026.12.01 P1.2A STUDIO"
      status="demo"
      status-label="开发预览（生产自动排除）"
    >
      <template #actions>
        <button
          type="button"
          class="studio-top-btn twin-focus-ring"
          data-testid="studio-family-toggle"
          @click="setTwinFamily('scientific-pro'); activeSection = 'scientific'"
        >
          <span>切换 Scientific Pro</span>
        </button>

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
          @click="cycleBackdrop"
        >
          <SunMoon :size="14" aria-hidden="true" />
          <span>底板：{{ backdropLabel }}</span>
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
          <span class="twin-tabular">P1.1</span>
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
          <section v-if="activeSection === 'scientific'" key="scientific" class="section-stack twin-hud-enter">
            <ScientificProShowcase />
          </section>

          <section v-else-if="activeSection === 'layouts'" key="layouts" data-testid="section-layouts" class="section-stack twin-hud-enter">
            <LayoutsShowcase :light-backdrop="lightBackdrop" />
          </section>

          <section v-else-if="activeSection === 'headers'" key="headers" class="section-stack twin-hud-enter">
            <HeadersShowcase />
          </section>

          <section v-else-if="activeSection === 'panels'" key="panels" class="section-stack twin-hud-enter">
            <PanelsShowcase />
          </section>

          <section v-else-if="activeSection === 'buttons'" key="buttons" class="section-stack twin-hud-enter">
            <ControlsShowcase />
          </section>

          <section v-else-if="activeSection === 'metrics'" key="metrics" class="section-stack twin-hud-enter">
            <MetricsShowcase />
          </section>

          <section v-else-if="activeSection === 'charts'" key="charts" class="section-stack twin-hud-enter">
            <ChartsShowcase />
          </section>

          <section v-else-if="activeSection === 'table'" key="table" class="section-stack twin-hud-enter">
            <TablesShowcase />
          </section>

          <section v-else-if="activeSection === 'gis'" key="gis" class="section-stack twin-hud-enter">
            <GisShowcase />
          </section>

          <section v-else-if="activeSection === 'controls'" key="controls" class="section-stack twin-hud-enter">
            <TimelineShowcase />
          </section>

          <section v-else-if="activeSection === 'spatial'" key="spatial" class="section-stack twin-hud-enter">
            <SpatialShowcase />
          </section>

          <section v-else-if="activeSection === 'motion'" key="motion" class="section-stack twin-hud-enter">
            <MotionShowcase />
          </section>

          <section v-else key="tokens" data-testid="section-tokens" class="section-stack twin-hud-enter">
            <TwinPanel
              title="主题换肤与色彩工坊（Industrial HUD 与 Scientific Pro 双设计体系）"
              subtitle="三层色彩联动：设计家族 / 预设主题 / 对比度校验强调色 → CSS Tokens → 全站组件 + ECharts 6"
              variant="highlight"
              :frame-style="isScientificFamily ? 'SP-P01' : 'P04'"
              badge="LIVE THEME"
            >
              <template #icon><Palette :size="15" color="var(--twin-color-accent)" /></template>
              <TwinThemeCustomizer />
            </TwinPanel>

            <div class="two-col">
              <TwinPanel title="当前生效的 Design Tokens（实时跟随主题变化）" :frame-style="isScientificFamily ? 'SP-P01' : 'P01'">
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
                  <span>当前系列：{{ family }} · 模式：{{ tokens.mode.toUpperCase() }} · 动效偏好：{{ motionMode }}（reduced={{ isReducedMotion }}）</span>
                </template>
              </TwinPanel>

              <TwinPanel title="实时导出主题配置 JSON（可持久化或写入项目配置）" :frame-style="isScientificFamily ? 'SP-P01' : 'P08'" :title-style="isScientificFamily ? 'SP-T02' : 'T08'">
                <pre class="code-block code-block--tall"><code>{{ themeJsonPreview }}</code></pre>
              </TwinPanel>
            </div>
          </section>
        </Transition>

        <!-- Element Plus-grade Structured API Docs & Verified Copyable Vue Snippet -->
        <TwinPanel
          :title="`组件文档与 API 规范 · ${currentApiSpec.batch} ${currentApiSpec.component}`"
          :frame-style="isScientificFamily ? 'SP-P01' : 'P08'"
          :title-style="isScientificFamily ? 'SP-T02' : 'T08'"
          class="api-panel"
        >
          <template #icon><Terminal :size="14" color="var(--twin-color-highlight)" aria-hidden="true" /></template>
          <template #extra>
            <TwinStatusTag :status="currentStatusMeta.tone" :label="currentStatusMeta.label" compact />
            <ElButton size="small" type="primary" plain @click="copySnippet">
              <Check v-if="copied" :size="13" />
              <Copy v-else :size="13" />
              <span style="margin-left: 5px">{{ copied ? '已复制' : '复制 Vue 代码' }}</span>
            </ElButton>
          </template>

          <div class="api-grid">
            <div class="api-tables">
              <table v-if="currentApiSpec.propsTable.length" class="doc-table">
                <thead>
                  <tr>
                    <th style="width: 24%">Prop</th>
                    <th style="width: 30%">类型</th>
                    <th style="width: 14%">默认值</th>
                    <th>说明</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in currentApiSpec.propsTable" :key="p.name">
                    <td><code>{{ p.name }}</code></td>
                    <td><code>{{ p.type }}</code></td>
                    <td><code>{{ p.defaultVal }}</code></td>
                    <td>{{ p.desc }}</td>
                  </tr>
                </tbody>
              </table>

              <div class="api-meta-line">
                <span><strong>Events：</strong><code>{{ currentApiSpec.events }}</code></span>
                <span><strong>Slots：</strong><code>{{ currentApiSpec.slots }}</code></span>
              </div>

              <ul v-if="currentApiSpec.notes.length" class="doc-notes">
                <li v-for="(n, idx) in currentApiSpec.notes" :key="idx">
                  <Info :size="12" aria-hidden="true" />
                  <span>{{ n }}</span>
                </li>
              </ul>
            </div>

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
  background: linear-gradient(135deg, rgba(196, 214, 232, 0.34) 0%, rgba(122, 152, 180, 0.24) 100%);
}

.studio-shell--map-stage .studio-main {
  background:
    radial-gradient(circle at 60% 35%, rgba(16, 185, 129, 0.12), transparent 45%),
    radial-gradient(circle at 25% 70%, rgba(14, 165, 233, 0.14), transparent 52%),
    linear-gradient(rgba(var(--twin-color-accent-rgb), 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.08) 1px, transparent 1px),
    #0a1929;
  background-size: 100% 100%, 100% 100%, 28px 28px, 28px 28px, 100% 100%;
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
  grid-template-columns: 252px minmax(0, 1fr);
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
  gap: 4px;
  margin: 10px 0 auto;
}

.studio-nav__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 9px;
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
  font-size: 10px;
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
  padding: 7px 10px;
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-border-subtle);
  cursor: pointer;
}

.replay-btn:hover {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-accent);
}

.studio-main {
  padding: 16px 20px 24px;
  overflow-y: auto;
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
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.token-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 8px;
}

.token-swatch {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
}

.token-swatch__chip {
  width: 22px;
  height: 22px;
  border: 1px solid rgba(255, 255, 255, 0.25);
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
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.api-panel {
  margin-top: auto;
}

.api-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.api-tables {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.doc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 11.5px;
}

.doc-table th,
.doc-table td {
  padding: 5px 8px;
  text-align: left;
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.85);
}

.doc-table th {
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-panel-rgb), 0.72);
  font-weight: 600;
}

.doc-table td {
  color: var(--twin-color-muted);
}

.doc-table code {
  color: var(--twin-color-accent);
  font-family: var(--twin-font-mono);
  font-size: 11px;
}

.api-meta-line {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
}

.api-meta-line strong {
  color: var(--twin-color-text);
}

.api-meta-line code {
  color: var(--twin-color-highlight);
  font-family: var(--twin-font-mono);
  font-size: 11px;
}

.doc-notes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
}

.doc-notes li {
  display: flex;
  align-items: center;
  gap: 6px;
}

.doc-notes svg {
  color: var(--twin-color-accent);
  flex-shrink: 0;
}

.code-block {
  margin: 0;
  padding: 10px 12px;
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.85);
  border: 1px solid var(--twin-color-structure);
  overflow-x: auto;
}

.code-block--tall {
  max-height: 300px;
  overflow-y: auto;
}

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
    grid-template-columns: 204px minmax(0, 1fr);
  }

  .two-col,
  .api-grid {
    grid-template-columns: 1fr;
  }
}
</style>
