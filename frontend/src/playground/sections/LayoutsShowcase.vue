<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Maximize2, Minimize2, PlaySquare } from '@lucide/vue'
import {
  TWIN_HEADER_VARIANTS,
  TWIN_LAYOUT_PRESETS,
  TwinChart,
  TwinHeader,
  TwinLayerControl,
  TwinLayout,
  TwinMapToolbar,
  TwinMetric,
  TwinMetricGrid,
  TwinModuleSwitcher,
  TwinPanel,
  TwinStatusTag,
  TwinTimeController,
  type TwinGridPreset,
  type TwinHeaderFx,
  type TwinHeaderPulseMode,
  type TwinHeaderVariant,
  type TwinLayoutId,
} from '@twin-ui'
import { DEMO_GIS_LAYERS, DEMO_MAP_ACTIONS } from '../catalogMeta'

const props = defineProps<{
  lightBackdrop?: boolean
}>()

const activeLayout = ref<TwinLayoutId>('L01')
const activeHeaderVariant = ref<TwinHeaderVariant>('wing-armada')
const activeHeaderFx = ref<TwinHeaderFx>('full')
const activeHeaderPulse = ref<TwinHeaderPulseMode>('single')
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const showTimeline = ref(true)
const singleSide = ref<'left' | 'right'>('right')
const gridPreset = ref<TwinGridPreset>('2x2')
const telemetryColumns = ref(3)
const fullscreenOpen = ref(false)

const checkedLayers = ref(['terrain', 'waterway', 'stations'])
const activeTools = ref<string[]>(['layers'])
const sceneTab = ref('reservoir')
const timelineCursor = ref(900)
const timelinePlaying = ref(false)
const timelineSpeed = ref(1)

const currentMeta = computed(
  () => TWIN_LAYOUT_PRESETS.find((item) => item.id === activeLayout.value) ?? TWIN_LAYOUT_PRESETS[0],
)

const layoutSwitcherOptions = TWIN_LAYOUT_PRESETS.map((item) => ({
  value: item.id,
  label: `${item.id} ${item.name.replace('（候选）', '')}`,
  badge: item.status === 'primary' ? '主布局' : '候选',
}))

const gridPresetOptions = [
  { value: '1x1', label: '1×1 单画面' },
  { value: '2x2', label: '2×2 四宫格' },
  { value: '3x2', label: '3×2 六宫格' },
]

const gridTileCount = computed(() => {
  if (gridPreset.value === '1x1') return 1
  if (gridPreset.value === '2x2') return 4
  return 6
})

const sceneOptions = [
  { value: 'reservoir', label: '场景槽位 A（宏观）' },
  { value: 'engineering', label: '场景槽位 B（精细）' },
]

function handleToolbarAction(id: string) {
  if (id === 'layers' || id === 'measure') {
    if (activeTools.value.includes(id)) {
      activeTools.value = activeTools.value.filter((k) => k !== id)
    } else {
      activeTools.value = [...activeTools.value, id]
    }
  }
}

function handleEsc(event: KeyboardEvent) {
  if (event.key === 'Escape' && fullscreenOpen.value) {
    fullscreenOpen.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleEsc)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleEsc)
})
</script>

<template>
  <div class="layouts-showcase">
    <!-- Top layout preset switcher bar -->
    <div class="layouts-bar">
      <TwinModuleSwitcher
        :options="layoutSwitcherOptions"
        v-model="activeLayout"
        variant="tabs"
        size="sm"
        aria-label="UI-01 六种布局模板选择"
      />

      <button
        type="button"
        class="fs-toggle-btn twin-focus-ring"
        data-testid="layout-fullscreen-btn"
        @click="fullscreenOpen = !fullscreenOpen"
      >
        <Minimize2 v-if="fullscreenOpen" :size="14" aria-hidden="true" />
        <Maximize2 v-else :size="14" aria-hidden="true" />
        <span>{{ fullscreenOpen ? '退出全屏预览 (Esc)' : '全屏预览当前模板' }}</span>
      </button>
    </div>

    <!-- Preset status banner & interactive parameters -->
    <div class="preset-meta-strip">
      <div class="preset-meta-strip__info">
        <strong>{{ currentMeta.id }} · {{ currentMeta.name }}</strong>
        <TwinStatusTag
          :status="currentMeta.status === 'primary' ? 'normal' : 'demo'"
          :label="currentMeta.status === 'primary' ? '主布局 · 高保真' : '候选模板 · 待筛选确认'"
          compact
        />
        <span class="preset-meta-strip__ref">参考：{{ currentMeta.references.join(' / ') }}</span>
        <span class="preset-meta-strip__desc">{{ currentMeta.summary }}</span>
      </div>

      <div class="preset-meta-strip__controls">
        <label class="header-style-picker">
          <span>头部风格</span>
          <select v-model="activeHeaderVariant" class="mini-select twin-focus-ring" aria-label="切换布局头部栏风格">
            <option v-for="hv in TWIN_HEADER_VARIANTS" :key="hv.id" :value="hv.id">
              {{ hv.code }} {{ hv.name }}
            </option>
          </select>
        </label>
        <label class="header-style-picker">
          <span>光效</span>
          <select v-model="activeHeaderFx" class="mini-select twin-focus-ring" aria-label="切换顶栏光效强度">
            <option value="full">满配 full</option>
            <option value="subtle">立体 subtle</option>
            <option value="none">素雅 none</option>
          </select>
        </label>
        <label class="header-style-picker">
          <span>脉冲</span>
          <select v-model="activeHeaderPulse" class="mini-select twin-focus-ring" aria-label="切换顶栏脉冲方向">
            <option value="single">单向 single</option>
            <option value="symmetric">对称 symmetric</option>
            <option value="off">关闭 off</option>
          </select>
        </label>
        <button
          v-if="activeLayout !== 'L06'"
          type="button"
          class="mini-ctrl-btn twin-focus-ring"
          @click="leftCollapsed = !leftCollapsed"
        >
          左栏：{{ leftCollapsed ? '已收起' : '展开' }}
        </button>
        <button
          v-if="activeLayout !== 'L06'"
          type="button"
          class="mini-ctrl-btn twin-focus-ring"
          @click="rightCollapsed = !rightCollapsed"
        >
          右栏：{{ rightCollapsed ? '已收起' : '展开' }}
        </button>
        <button
          v-if="activeLayout === 'L02' || activeLayout === 'L05'"
          type="button"
          class="mini-ctrl-btn twin-focus-ring"
          @click="showTimeline = !showTimeline"
        >
          时间轴：{{ showTimeline ? '显示' : '隐藏' }}
        </button>
        <button
          v-if="activeLayout === 'L03'"
          type="button"
          class="mini-ctrl-btn twin-focus-ring"
          @click="singleSide = singleSide === 'right' ? 'left' : 'right'"
        >
          单侧停靠：{{ singleSide === 'right' ? '右侧' : '左侧' }}
        </button>
        <TwinModuleSwitcher
          v-if="activeLayout === 'L05'"
          :options="gridPresetOptions"
          v-model="gridPreset"
          variant="tabs"
          size="sm"
        />
        <button
          v-if="activeLayout === 'L06'"
          type="button"
          class="mini-ctrl-btn twin-focus-ring"
          @click="telemetryColumns = telemetryColumns === 3 ? 2 : 3"
        >
          网格列数：{{ telemetryColumns }} 列
        </button>
      </div>
    </div>

    <!-- Real interactive TwinLayout stage (Teleport to body when fullscreen to escape transform containing blocks) -->
    <Teleport to="body" :disabled="!fullscreenOpen">
      <div
        class="layout-stage"
        :class="{
          'layout-stage--fullscreen': fullscreenOpen,
          'layout-stage--light': props.lightBackdrop,
        }"
        data-testid="layout-preview-stage"
      >
        <button
          v-if="fullscreenOpen"
          type="button"
          class="fs-exit-fab twin-focus-ring"
          @click="fullscreenOpen = false"
        >
          <Minimize2 :size="14" />
          <span>退出全屏 (Esc)</span>
        </button>

        <TwinLayout
          :template="activeLayout"
          v-model:left-collapsed="leftCollapsed"
          v-model:right-collapsed="rightCollapsed"
          :show-timeline="(activeLayout === 'L02' || activeLayout === 'L05') && showTimeline"
          :single-side="singleSide"
          :grid-preset="gridPreset"
          :telemetry-columns="telemetryColumns"
          :contained="!fullscreenOpen"
        >
        <template #header>
          <TwinHeader
            title="黄河上游智慧水库数字孪生平台"
            :variant="activeHeaderVariant"
            :fx="activeHeaderFx"
            :pulse-mode="activeHeaderPulse"
            timestamp="2026.12.01 DEMO"
            :status="currentMeta.status === 'primary' ? 'normal' : 'demo'"
            :status-label="currentMeta.status === 'primary' ? '主模板' : '候选模板'"
            compact
          />
        </template>

        <template #scene>
          <div class="mock-scene-bg" :class="{ 'mock-scene-bg--light': props.lightBackdrop }">
            <div class="mock-scene-bg__badge">
              <span>{{ currentMeta.id }} 通用空间场景插槽（DEMO 网格底板 · 指针交互畅通）</span>
            </div>
          </div>
        </template>

        <template #toolbar>
          <TwinMapToolbar
            :actions="DEMO_MAP_ACTIONS"
            :active-ids="activeTools"
            @action="handleToolbarAction"
          />
        </template>

        <template #popover>
          <TwinPanel title="点位悬浮信息窗（L03 槽位）" variant="overlay" badge="DEMO">
            <TwinMetric label="示例要素读数" :value="74.6" unit="%" quality="valid" variant="compact" demo />
          </TwinPanel>
        </template>

        <template #video-float>
          <TwinPanel title="悬浮媒体窗（L04 画中画槽位）" variant="highlight" badge="READ-ONLY">
            <div class="media-tile-placeholder">
              <PlaySquare :size="22" color="#00D8FF" aria-hidden="true" />
              <span>DEMO 媒体占位（默认不自动播放）</span>
            </div>
          </TwinPanel>
        </template>

        <template #left>
          <TwinPanel title="左侧核心信息槽" variant="highlight" collapsible>
            <TwinMetricGrid :columns="1" :gap="8">
              <TwinMetric label="DEMO 指标 A" :value="128.4" unit="m" :trend="0.4" variant="compact" demo />
              <TwinMetric label="待接入指标" :value="null" unit="m³/s" quality="missing" variant="compact" />
            </TwinMetricGrid>
          </TwinPanel>

          <TwinPanel title="图层控制槽" variant="standard" collapsible>
            <TwinLayerControl :layers="DEMO_GIS_LAYERS.slice(0, 4)" v-model:checked-keys="checkedLayers" />
          </TwinPanel>
        </template>

        <template #right>
          <TwinPanel title="右侧状态与图表槽" variant="standard" collapsible>
            <TwinChart
              kind="C01"
              height="140px"
              :data="{
                categories: ['T1', 'T2', 'T3', 'T4', 'T5'],
                unit: 'DEMO',
                series: [{ name: '示例曲线', data: [22, 28, null, 34, 31] }],
              }"
              demo
            />
          </TwinPanel>

          <TwinPanel title="右侧扩展区" variant="structural" collapsible>
            <p class="slot-desc">通用侧栏插槽，支持独立滚动、折叠与跨模板复用。</p>
          </TwinPanel>
        </template>

        <template #scene-switcher>
          <TwinModuleSwitcher
            v-if="activeLayout === 'L02'"
            :options="sceneOptions"
            v-model="sceneTab"
            variant="dock"
            size="sm"
          />
        </template>

        <template #timeline>
          <TwinTimeController
            v-model="timelineCursor"
            v-model:playing="timelinePlaying"
            v-model:speed="timelineSpeed"
            :min="0"
            :max="3600"
            :step="60"
            mode="simulation"
          />
        </template>

        <template #bottom>
          <TwinModuleSwitcher
            v-if="activeLayout === 'L01' || activeLayout === 'L04'"
            :options="[
              { value: 'terrain', label: '图层 A' },
              { value: 'water', label: '图层 B' },
              { value: 'nodes', label: '图层 C' },
            ]"
            model-value="terrain"
            variant="dock"
            size="sm"
          />
        </template>

        <template #grid>
          <TwinPanel
            v-for="idx in gridTileCount"
            :key="idx"
            :title="`画面通道 #0${idx}`"
            variant="standard"
            badge="DEMO"
            class="grid-cell-panel"
          >
            <div class="media-tile-placeholder">
              <PlaySquare :size="20" color="#6EC8FF" aria-hidden="true" />
              <span>{{ gridPreset }} 宫格占位 · 仅只读框架</span>
            </div>
          </TwinPanel>
        </template>

        <template #telemetry>
          <TwinPanel title="监测序列 C01（DEMO）" variant="highlight">
            <TwinChart
              kind="C01"
              height="160px"
              :data="{
                categories: ['00:00', '04:00', '08:00', '12:00', '16:00'],
                unit: 'DEMO',
                series: [{ name: '序列 A', data: [42, 47, 45, null, 53] }],
                threshold: { value: 50, label: '阈值' },
              }"
              demo
            />
          </TwinPanel>

          <TwinPanel title="对比柱图 C04（DEMO）" variant="standard">
            <TwinChart
              kind="C04"
              height="160px"
              :data="{
                categories: ['D1', 'D2', 'D3', 'D4', 'D5'],
                unit: 'mm',
                series: [{ name: '示例柱', data: [12, 24, 18, 31, 15] }],
              }"
              demo
            />
          </TwinPanel>

          <TwinPanel title="工业仪表 C06（DEMO）" variant="structural">
            <TwinChart
              kind="C06"
              height="160px"
              :data="{ gaugeValue: 68, gaugeMin: 0, gaugeMax: 100, unit: '%', gaugeLabel: '示例比例' }"
              demo
            />
          </TwinPanel>

          <TwinPanel title="环形占比 C05（DEMO）" variant="standard">
            <TwinChart
              kind="C05"
              height="160px"
              :data="{
                centerValue: '96%',
                centerLabel: '在线率',
                slices: [
                  { name: '正常', value: 48, color: '#22C55E' },
                  { name: '关注', value: 2, color: '#F59E0B' },
                  { name: '离线', value: 1, color: '#8492A6' },
                ],
              }"
              demo
            />
          </TwinPanel>

          <TwinPanel title="多系列对比 C03（DEMO）" variant="standard">
            <TwinChart
              kind="C03"
              height="160px"
              :data="{
                categories: ['00:00', '06:00', '12:00', '18:00'],
                unit: 'DEMO',
                series: [
                  { name: '输入', data: [310, 340, 325, 360] },
                  { name: '输出', data: [295, 310, 318, 342] },
                ],
              }"
              demo
            />
          </TwinPanel>

          <TwinPanel title="关键状态指标卡" variant="overlay">
            <TwinMetricGrid :columns="2" :gap="8">
              <TwinMetric label="示例均值" :value="52.8" unit="unit" variant="compact" demo />
              <TwinMetric label="异常缺测" :value="null" quality="missing" variant="compact" />
            </TwinMetricGrid>
          </TwinPanel>
        </template>
      </TwinLayout>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.layouts-showcase {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.layouts-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.fs-toggle-btn,
.mini-ctrl-btn,
.fs-exit-fab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.8);
  border: 1px solid var(--twin-color-border-subtle);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.fs-toggle-btn:hover,
.mini-ctrl-btn:hover,
.fs-exit-fab:hover {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
  color: var(--twin-color-text);
}

.preset-meta-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: rgba(var(--twin-color-bg-rgb), 0.88);
  border: 1px solid var(--twin-color-border-subtle);
}

.preset-meta-strip__info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
}

.preset-meta-strip__ref {
  font-size: 11.5px;
  color: var(--twin-color-highlight);
}

.preset-meta-strip__desc {
  color: var(--twin-color-muted);
}

.preset-meta-strip__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.header-style-picker {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.mini-select {
  padding: 5px 8px;
  font-size: 12px;
  color: var(--twin-color-accent);
  background: rgba(var(--twin-color-canvas-rgb), 0.88);
  border: 1px solid var(--twin-color-border-strong);
}

.layout-stage {
  position: relative;
  width: 100%;
  height: 580px;
  border: 1px solid var(--twin-color-border-strong);
  overflow: hidden;
}

.layout-stage--fullscreen {
  position: fixed;
  inset: 0;
  z-index: 900;
  height: 100vh;
  border: 0;
}

.fs-exit-fab {
  position: fixed;
  top: 74px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 950;
  background: rgba(11, 18, 32, 0.94);
  border-color: var(--twin-color-accent);
}

.mock-scene-bg {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background:
    linear-gradient(rgba(0, 216, 255, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 216, 255, 0.06) 1px, transparent 1px),
    radial-gradient(circle at center, #142b47 0%, #0a1220 82%);
  background-size: 36px 36px, 36px 36px, 100% 100%;
}

.mock-scene-bg--light {
  background:
    linear-gradient(rgba(15, 26, 43, 0.09) 1px, transparent 1px),
    linear-gradient(90deg, rgba(15, 26, 43, 0.09) 1px, transparent 1px),
    linear-gradient(135deg, #c9d9e8 0%, #9ab4cc 52%, #7694b0 100%);
  background-size: 36px 36px, 36px 36px, 100% 100%;
}

.mock-scene-bg__badge {
  padding: 8px 14px;
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(11, 18, 32, 0.78);
  border: 1px solid rgba(0, 216, 255, 0.36);
}

.media-tile-placeholder {
  height: 100%;
  min-height: 110px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(8, 14, 24, 0.72);
  border: 1px dashed rgba(110, 200, 255, 0.24);
}

.slot-desc {
  margin: 0;
  font-size: 12px;
  color: var(--twin-color-muted);
  line-height: 1.55;
}
</style>
