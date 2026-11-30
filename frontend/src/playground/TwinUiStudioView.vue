<script setup lang="ts">
import { computed, ref } from 'vue'
import { use as echartsUse } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import VChart from 'vue-echarts'
import { ElButton, ElSlider, ElSwitch } from 'element-plus'
import { Check, Copy, ExternalLink, Layers, Palette, Terminal } from '@lucide/vue'
import {
  INDUSTRIAL_HUD_TOKENS,
  TwinHeader,
  TwinPanel,
  TwinStatusTag,
  type TwinPanelVariant,
  type TwinStatusKind,
} from '@twin-ui'

echartsUse([CanvasRenderer, LineChart, GridComponent, TooltipComponent])

const panelTitle = ref('核心监测面板（工业 HUD 验证）')
const panelSubtitle = ref('H01 切角边框与变体实测')
const panelVariant = ref<TwinPanelVariant>('highlight')
const panelCutCorner = ref(10)
const panelOpacity = ref(0.92)
const panelCollapsible = ref(true)
const panelCollapsed = ref(false)
const headerStatus = ref<TwinStatusKind>('demo')
const copied = ref(false)

const variants: { id: TwinPanelVariant; label: string; desc: string }[] = [
  { id: 'highlight', label: 'A. 主信息高亮', desc: '核心指标与重点面板' },
  { id: 'standard', label: 'B. 标准面板', desc: '常规通用信息与图表' },
  { id: 'structural', label: 'C. 结构分区', desc: '多模块结构化聚合' },
  { id: 'overlay', label: 'D. 透明叠加', desc: '空间场景轻量化浮窗' },
]

const statuses: TwinStatusKind[] = ['normal', 'warning', 'danger', 'offline', 'unknown', 'demo']

const colorEntries = Object.entries(INDUSTRIAL_HUD_TOKENS.colors).map(([key, value]) => ({
  key,
  value,
}))

/**
 * Minimal ECharts 6 + vue-echarts 8 compatibility smoke chart (DEMO synthetic curve with null gap)
 * Verifies missing value break (connectNulls: false) per docs/05.
 */
const demoChartOption = computed(() => ({
  backgroundColor: 'transparent',
  animation: false,
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(15, 26, 43, 0.94)',
    borderColor: '#00D8FF',
    borderWidth: 1,
    textStyle: { color: '#E7F2FA', fontSize: 12 },
  },
  grid: { left: 42, right: 14, top: 18, bottom: 26 },
  xAxis: {
    type: 'category',
    data: ['T0', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
    axisLine: { lineStyle: { color: '#2A3A4F' } },
    axisLabel: { color: '#AABBC9', fontSize: 11 },
  },
  yAxis: {
    type: 'value',
    name: 'DEMO',
    nameTextStyle: { color: '#AABBC9', fontSize: 10 },
    splitLine: { lineStyle: { color: 'rgba(110, 200, 255, 0.12)' } },
    axisLabel: { color: '#AABBC9', fontSize: 11 },
  },
  series: [
    {
      name: 'DEMO 序列（含缺测断线）',
      type: 'line',
      connectNulls: false,
      symbol: 'rect',
      symbolSize: 5,
      lineStyle: { color: '#00D8FF', width: 2 },
      itemStyle: { color: '#00D8FF' },
      data: [12, 18, 15, null, 22, 20, 25],
    },
  ],
}))

const liveCodeSnippet = computed(() => {
  return `<TwinPanel
  title="${panelTitle.value}"
  subtitle="${panelSubtitle.value}"
  variant="${panelVariant.value}"
  :cut-corner="${panelCutCorner.value}"
  :opacity="${panelOpacity.value}"
  :collapsible="${panelCollapsible.value}"
  v-model:collapsed="collapsed"
>
  <!-- 通用业务或演示插槽 -->
</TwinPanel>`
})

async function copyCode() {
  try {
    await navigator.clipboard.writeText(liveCodeSnippet.value)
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
  <div class="studio-page" data-testid="twin-ui-studio">
    <TwinHeader
      title="TwinUI Studio · 工业 HUD 组件验证中心"
      subtitle="DEV ONLY · P0 底座预览（生产构建自动排除）"
      timestamp="2026.11.30 STUDIO"
      :status="headerStatus"
      status-label="开发预览模式"
    >
      <template #actions>
        <RouterLink to="/overview" class="studio-route-link twin-focus-ring">
          <ExternalLink :size="14" aria-hidden="true" />
          <span>流域总览 /overview</span>
        </RouterLink>
        <RouterLink
          to="/reservoir/demo-longyangxia?mode=monitor"
          class="studio-route-link twin-focus-ring"
        >
          <ExternalLink :size="14" aria-hidden="true" />
          <span>单库壳层 /reservoir/demo-longyangxia</span>
        </RouterLink>
      </template>
    </TwinHeader>

    <main class="studio-content twin-scroll">
      <!-- Section 1: Interactive TwinPanel Workbench -->
      <section class="studio-grid-two">
        <TwinPanel title="组件参数控制台" subtitle="实时调节 Props 并同步代码" variant="structural">
          <template #icon>
            <Layers :size="15" color="#00D8FF" aria-hidden="true" />
          </template>

          <div class="control-stack">
            <label class="control-row">
              <span>面板标题</span>
              <input v-model="panelTitle" type="text" class="hud-input twin-focus-ring" />
            </label>

            <label class="control-row">
              <span>副标题</span>
              <input v-model="panelSubtitle" type="text" class="hud-input twin-focus-ring" />
            </label>

            <div class="control-row">
              <span>面板变体（H01 四类）</span>
              <div class="variant-pills">
                <button
                  v-for="v in variants"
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

            <div class="control-row">
              <span>斜切角大小：<strong class="twin-tabular">{{ panelCutCorner }}px</strong></span>
              <ElSlider v-model="panelCutCorner" :min="0" :max="16" :step="1" />
            </div>

            <div class="control-row">
              <span>面板背景不透明度：<strong class="twin-tabular">{{ panelOpacity.toFixed(2) }}</strong></span>
              <ElSlider v-model="panelOpacity" :min="0.55" :max="1" :step="0.02" />
            </div>

            <div class="control-switches">
              <div class="switch-item">
                <span>允许折叠</span>
                <ElSwitch v-model="panelCollapsible" />
              </div>
              <div class="switch-item">
                <span>当前已折叠</span>
                <ElSwitch v-model="panelCollapsed" :disabled="!panelCollapsible" />
              </div>
            </div>

            <div class="control-row">
              <span>Header 状态标签测试</span>
              <div class="variant-pills">
                <button
                  v-for="st in statuses"
                  :key="st"
                  type="button"
                  class="pill-btn twin-focus-ring"
                  :class="{ 'pill-btn--active': headerStatus === st }"
                  @click="headerStatus = st"
                >
                  {{ st }}
                </button>
              </div>
            </div>
          </div>
        </TwinPanel>

        <div class="preview-column">
          <TwinPanel
            :title="panelTitle"
            :subtitle="panelSubtitle"
            :variant="panelVariant"
            :cut-corner="panelCutCorner"
            :opacity="panelOpacity"
            :collapsible="panelCollapsible"
            v-model:collapsed="panelCollapsed"
            badge="LIVE"
            interactive
          >
            <p class="preview-desc">
              此卡片由真实 HTML + CSS <code>clip-path</code> + 自适应 SVG <code>non-scaling-stroke</code> 渲染，无任何整页或局部截图底图。
            </p>
            <div class="status-showcase">
              <TwinStatusTag status="normal" label="正常" />
              <TwinStatusTag status="warning" label="关注" />
              <TwinStatusTag status="danger" label="异常" />
              <TwinStatusTag status="offline" label="离线" />
              <TwinStatusTag status="unknown" label="未知" />
              <TwinStatusTag status="demo" label="DEMO 占位" />
            </div>
            <template #footer>
              <span>状态语义均同时配颜色 + 图标 + 文字，且缺测/未知不与正常混用。</span>
            </template>
          </TwinPanel>

          <TwinPanel title="实时 Vue 使用代码" variant="standard">
            <template #icon>
              <Terminal :size="15" color="#6EC8FF" aria-hidden="true" />
            </template>
            <template #extra>
              <ElButton size="small" type="primary" plain @click="copyCode">
                <Check v-if="copied" :size="13" />
                <Copy v-else :size="13" />
                <span style="margin-left: 5px">{{ copied ? '已复制' : '复制代码' }}</span>
              </ElButton>
            </template>
            <pre class="code-block"><code>{{ liveCodeSnippet }}</code></pre>
          </TwinPanel>
        </div>
      </section>

      <!-- Section 2: All Four H01 Panel Variants Side-by-Side -->
      <section class="studio-section">
        <h2 class="section-heading">H01 四类工业 HUD 面板变体对比（含长标题截断压力验证）</h2>
        <div class="studio-grid-four">
          <TwinPanel
            v-for="v in variants"
            :key="v.id"
            :title="v.label"
            :subtitle="v.desc"
            :variant="v.id"
            :cut-corner="panelCutCorner"
            collapsible
          >
            <p class="preview-desc">{{ v.desc }} — 变体 <code>{{ v.id }}</code></p>
          </TwinPanel>
        </div>

        <TwinPanel
          title="超长中文面板标题边界验证：黄河上游梯级枢纽群多维感知与数字孪生公共组件容器标题截断与焦点可用性测试"
          subtitle="Long-title ellipsis check"
          variant="standard"
          collapsible
          class="stress-panel"
        >
          <p class="preview-desc">
            验证超长标题不会撑破 320–360px 侧栏或造成横向滚动条，且折叠按钮始终可见、可键盘聚焦。
          </p>
        </TwinPanel>
      </section>

      <!-- Section 3: Design Tokens + ECharts 6 / Element Plus P0 Smoke Check -->
      <section class="studio-grid-two">
        <TwinPanel title="Industrial HUD Design Tokens" subtitle="schemas/design-tokens.example.json 对齐" variant="standard">
          <template #icon>
            <Palette :size="15" color="#00D8FF" aria-hidden="true" />
          </template>
          <div class="token-grid">
            <div v-for="entry in colorEntries" :key="entry.key" class="token-swatch">
              <span class="token-swatch__chip" :style="{ background: entry.value }" />
              <div class="token-swatch__meta">
                <strong>{{ entry.key }}</strong>
                <span class="twin-tabular">{{ entry.value }}</span>
              </div>
            </div>
          </div>
        </TwinPanel>

        <TwinPanel
          title="ECharts 6 + vue-echarts 8 + Element Plus 兼容验证"
          subtitle="DEMO 合成序列（含 null 断线验证）"
          variant="standard"
          badge="P0 SMOKE"
        >
          <div class="chart-box" data-testid="studio-demo-chart">
            <VChart :option="demoChartOption" autoresize style="width: 100%; height: 210px" />
          </div>
          <template #footer>
            <span>仅验证 ECharts 6.1 + vue-echarts 8.3 渲染与缺测断线（connectNulls: false），非真实监测曲线。</span>
          </template>
        </TwinPanel>
      </section>
    </main>
  </div>
</template>

<style scoped>
.studio-page {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background:
    radial-gradient(circle at 20% 0%, rgba(0, 216, 255, 0.08), transparent 45%),
    var(--twin-color-canvas);
  overflow: hidden;
}

.studio-route-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  font-size: 12.5px;
  color: var(--twin-color-highlight);
  text-decoration: none;
  background: rgba(15, 26, 43, 0.85);
  border: 1px solid rgba(110, 200, 255, 0.35);
}

.studio-route-link:hover {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-text);
}

.studio-content {
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 18px 24px 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.studio-grid-two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;
}

.studio-grid-four {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.studio-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-heading {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  color: var(--twin-color-highlight);
  letter-spacing: 0.04em;
}

.preview-column {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.control-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.control-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
}

.hud-input {
  width: 100%;
  padding: 7px 10px;
  background: rgba(11, 18, 32, 0.75);
  border: 1px solid var(--twin-color-structure);
  color: var(--twin-color-text);
}

.hud-input:focus {
  border-color: var(--twin-color-accent);
}

.variant-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.pill-btn {
  padding: 5px 10px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(11, 18, 32, 0.65);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
}

.pill-btn--active {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.14);
}

.control-switches {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
}

.switch-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
}

.preview-desc {
  margin: 0 0 10px;
  font-size: 13px;
  color: var(--twin-color-muted);
  line-height: 1.6;
}

.status-showcase {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.code-block {
  margin: 0;
  padding: 10px 12px;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  line-height: 1.55;
  color: var(--twin-color-highlight);
  background: rgba(11, 18, 32, 0.85);
  border: 1px solid rgba(42, 58, 79, 0.9);
  overflow-x: auto;
}

.stress-panel {
  max-width: 360px;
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
  padding: 6px 8px;
  background: rgba(11, 18, 32, 0.65);
  border: 1px solid rgba(42, 58, 79, 0.85);
  min-width: 0;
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
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.token-swatch__meta span {
  color: var(--twin-color-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.chart-box {
  width: 100%;
  min-height: 210px;
}

@media (max-width: 1280px) {
  .studio-grid-two,
  .studio-grid-four {
    grid-template-columns: 1fr;
  }

  .token-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
