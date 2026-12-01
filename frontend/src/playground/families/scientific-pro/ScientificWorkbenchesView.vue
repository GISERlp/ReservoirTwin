<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Maximize2, Minimize2, RefreshCw } from '@lucide/vue'
import {
  ScientificHeader,
  TwinButton,
  TwinChart,
  TwinFloatingInfoCard,
  TwinLayerControl,
  TwinLayout,
  TwinLegend,
  TwinMapToolbar,
  TwinMetric,
  TwinPanel,
  TwinStyleScope,
  TwinTimeController,
  TwinViewPresetBar,
  useTwinTheme,
  type ScientificHeaderVariant,
  type TwinThemeName,
} from '@twin-ui'
import ScientificMapCanvas, {
  DEMO_SCIENTIFIC_STATIONS,
  type DemoStationFeature,
  type ScientificMapBackdrop,
} from '../../sections/ScientificMapCanvas.vue'
import { findComponentEntry } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'
import DocsSwitch from '../../shared/DocsSwitch.vue'
import {
  SP_DEMO_LAYERS,
  SP_DEMO_LEGEND_COLORBAR,
  SP_DEMO_LEGEND_ITEMS,
  SP_DEMO_MAP_ACTIONS,
  SP_DEMO_VIEW_PRESETS,
  makeSpC01Data,
  makeSpC10Data,
} from './scientificFixtures'

const emit = defineEmits<{
  'navigate-overview': []
}>()

const { themeName, density, overrides } = useTwinTheme('scientific-pro')

const previewTheme = computed<TwinThemeName>(() => themeName.value)

const entry = computed(() => findComponentEntry('scientific-pro', 'layouts', 'twin-layout')!)

const wbLayout = ref<'L01' | 'L03'>('L01')
const wbHeaderVariant = ref<ScientificHeaderVariant>('SP-H01')
const wbUtilityBand = ref(false)
const wbBackdrop = ref<ScientificMapBackdrop>('light-vector')
const wbShowTimeline = ref(true)
const wbLeftCollapsed = ref(false)
const wbRightCollapsed = ref(false)
const wbSingleSide = ref<'left' | 'right'>('left')
const wbCheckedLayers = ref<string[]>(['basin-boundary', 'river-network', 'contours', 'stations', 'wetland'])
const wbSelectedLayer = ref<string>('stations')
const wbActiveTool = ref<string[]>(['layers'])
const wbActiveViewPreset = ref<string>('basin-full')
const wbSelectedStation = ref<DemoStationFeature>(DEMO_SCIENTIFIC_STATIONS[0])
const wbShowPopover = ref(true)
const wbTimeCursor = ref(720)
const wbTimePlaying = ref(false)
const wbTimeSpeed = ref(1)
const wbFullscreen = ref(false)
const wbEventLog = ref('已就绪 · 拖拽地图、滚轮缩放或点击测点验证引擎无关交互')
const wbMapRef = ref<InstanceType<typeof ScientificMapCanvas> | null>(null)
const chartTick = ref(0)

const c01Data = computed(() => makeSpC01Data(chartTick.value))
const c10Data = computed(() => makeSpC10Data(chartTick.value))

function handleWbToolbarAction(id: string) {
  if (id === 'zoom-in') {
    wbMapRef.value?.zoomIn()
    wbEventLog.value = `地图放大 (${Math.round((wbMapRef.value?.zoom ?? 1) * 100)}%)`
  } else if (id === 'zoom-out') {
    wbMapRef.value?.zoomOut()
    wbEventLog.value = `地图缩小 (${Math.round((wbMapRef.value?.zoom ?? 1) * 100)}%)`
  } else if (id === 'reset-view') {
    wbMapRef.value?.resetView()
    wbActiveViewPreset.value = 'basin-full'
    wbEventLog.value = '已复位全图视角'
  } else if (id === 'layers') {
    wbLeftCollapsed.value = !wbLeftCollapsed.value
    wbActiveTool.value = wbLeftCollapsed.value ? [] : ['layers']
    wbEventLog.value = wbLeftCollapsed.value ? '已收起左侧图层栏' : '已展开左侧图层栏'
  } else {
    wbEventLog.value = `触发语义工具事件：${id}（由上层 GIS 引擎适配器响应）`
  }
}

function handleWbStationSelect(st: DemoStationFeature) {
  wbSelectedStation.value = st
  wbShowPopover.value = true
  wbEventLog.value = `选中空间对象：${st.name} (${st.code})`
}

function handleWbPresetSelect(id: string) {
  wbActiveViewPreset.value = id
  wbMapRef.value?.flyToPreset(id)
  wbEventLog.value = `视角预设命令：${id}`
}

function handleWbViewChange(v: { zoom: number }) {
  wbEventLog.value = `地图视图变换：缩放 ${Math.round(v.zoom * 100)}%`
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && wbFullscreen.value) {
    wbFullscreen.value = false
  }
}

onMounted(() => window.addEventListener('keydown', onKeyDown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeyDown))
</script>

<template>
  <ComponentDetailLayout
    :entry="entry"
    hide-stage-wrap
    @navigate-overview="emit('navigate-overview')"
    @select-variant="(code) => (wbLayout = code === 'SP-L03' ? 'L03' : 'L01')"
  >
    <template #controls>
      <div class="wb-ctrl-row" data-testid="sp-tab-workbenches">
        <div class="wb-ctrl-group">
          <span class="wb-ctrl-label">布局样板</span>
          <DocsSegmented
            :model-value="wbLayout"
            :options="[
              { value: 'L01', label: 'SP-L01 双侧悬浮 GIS' },
              { value: 'L03', label: 'SP-L03 单侧分析工作台' },
            ]"
            data-testid="sp-wb-layout-switch"
            @update:model-value="(v) => (wbLayout = v as 'L01' | 'L03')"
          />

          <span class="wb-ctrl-label">顶栏候选</span>
          <DocsSegmented
            :model-value="wbHeaderVariant"
            :options="[
              { value: 'SP-H01', label: 'SP-H01 左品牌' },
              { value: 'SP-H02', label: 'SP-H02 居中' },
              { value: 'SP-H03', label: 'SP-H03 上下文' },
            ]"
            data-testid="sp-wb-header-switch"
            @update:model-value="(v) => (wbHeaderVariant = v as ScientificHeaderVariant)"
          />

          <DocsSwitch
            v-if="wbHeaderVariant === 'SP-H03'"
            v-model="wbUtilityBand"
            label="上下文工具带"
            data-testid="sp-wb-utility-toggle"
          />
        </div>

        <div class="wb-ctrl-group">
          <span class="wb-ctrl-label">底图背景</span>
          <DocsSegmented
            :model-value="wbBackdrop"
            :options="[
              { value: 'light-vector', label: '浅色矢量' },
              { value: 'dark-contrast', label: '深色地图' },
              { value: 'workspace-gray', label: '浅灰工作区' },
              { value: 'satellite-not-run', label: '卫星(NOT_RUN)' },
            ]"
            data-testid="sp-wb-backdrop-switch"
            @update:model-value="(v) => (wbBackdrop = v as ScientificMapBackdrop)"
          />

          <DocsSwitch v-model="wbShowTimeline" label="底部时间轴" />

          <button
            v-if="wbLayout === 'L03'"
            type="button"
            class="docs-ctrl-btn"
            @click="wbSingleSide = wbSingleSide === 'left' ? 'right' : 'left'"
          >
            侧栏位置：{{ wbSingleSide === 'left' ? '左' : '右' }}
          </button>

          <button
            type="button"
            class="docs-ctrl-btn docs-ctrl-btn--primary"
            data-testid="sp-wb-fullscreen-btn"
            @click="wbFullscreen = !wbFullscreen"
          >
            <Minimize2 v-if="wbFullscreen" :size="13" />
            <Maximize2 v-else :size="13" />
            <span>{{ wbFullscreen ? '退出全屏 (Esc)' : '全屏预览' }}</span>
          </button>
        </div>
      </div>
    </template>

    <div class="wb-wrap">
      <div class="wb-event-bar" data-testid="sp-wb-event-log">
        <span>交互事件回显：{{ wbEventLog }}</span>
        <span class="twin-tabular">当前选中图层：{{ wbSelectedLayer || '无' }} · 启用图层 {{ wbCheckedLayers.length }}/{{ SP_DEMO_LAYERS.length }}</span>
      </div>

      <Teleport to="body" :disabled="!wbFullscreen">
        <TwinStyleScope
          :theme="previewTheme"
          family="scientific-pro"
          :density="density"
          :overrides="overrides"
          class="wb-viewport"
          :class="{ 'wb-viewport--fullscreen': wbFullscreen }"
          data-testid="sp-workbench-container"
        >
          <TwinLayout
            :template="wbLayout"
            :contained="!wbFullscreen"
            v-model:left-collapsed="wbLeftCollapsed"
            v-model:right-collapsed="wbRightCollapsed"
            :show-timeline="wbShowTimeline"
            :single-side="wbSingleSide"
            :style="{ '--twin-header-height': wbHeaderVariant === 'SP-H03' && wbUtilityBand ? '102px' : '60px' }"
          >
            <template #header>
              <ScientificHeader
                title="流域水文与生态数字孪生工作台"
                :subtitle="wbHeaderVariant === 'SP-H02' ? 'Scientific Pro · 独立浅色科研设计语言' : ''"
                :variant="wbHeaderVariant"
                :context-label="wbHeaderVariant === 'SP-H03' ? '示例流域 / 断面 HYD-01' : ''"
                :show-utility-band="wbHeaderVariant === 'SP-H03' && wbUtilityBand"
                timestamp="2026-12-01 10:40"
                status="demo"
                status-label="DEMO"
              >
                <template #actions>
                  <TwinButton
                    v-if="wbFullscreen"
                    variant="sp-outline"
                    size="sm"
                    @click="wbFullscreen = false"
                  >
                    <template #icon><Minimize2 :size="13" /></template>
                    退出全屏
                  </TwinButton>
                  <TwinButton variant="sp-outline" size="sm" @click="chartTick += 1">
                    <template #icon><RefreshCw :size="13" /></template>
                    刷新采样
                  </TwinButton>
                </template>
                <template #utility>
                  <div class="wb-utility-row">
                    <TwinViewPresetBar
                      :presets="SP_DEMO_VIEW_PRESETS"
                      :active-id="wbActiveViewPreset"
                      @select="handleWbPresetSelect"
                    />
                    <span class="wb-utility-note">SP-H03 上下文工具带（仅渲染传入插槽，默认可收起）</span>
                  </div>
                </template>
              </ScientificHeader>
            </template>

            <template #scene>
              <ScientificMapCanvas
                ref="wbMapRef"
                :backdrop="wbBackdrop"
                :visible-layers="wbCheckedLayers"
                :selected-station-id="wbSelectedStation.id"
                @select-station="handleWbStationSelect"
                @view-change="handleWbViewChange"
              />
            </template>

            <template #left>
              <TwinPanel title="空间图层树" frame-style="SP-P03" title-style="SP-T01" collapsible>
                <TwinLayerControl
                  :layers="SP_DEMO_LAYERS"
                  v-model:checked-keys="wbCheckedLayers"
                  v-model:selected-key="wbSelectedLayer"
                  layout="tree"
                  @select="(item) => (wbEventLog = `高亮检视图层：${item.label}（独立于勾选）`)"
                />
              </TwinPanel>

              <TwinPanel
                title="核心态势指标（DEMO）"
                frame-style="SP-P03"
                title-style="SP-T03"
                unit="m / %"
                updated-at="10:40"
                collapsible
              >
                <div class="wb-compact-metrics">
                  <TwinMetric
                    label="上游控制水位"
                    :value="2594.62 + chartTick * 0.14"
                    unit="m"
                    :trend="0.34"
                    display-style="compact"
                    demo
                  />
                  <TwinMetric
                    label="湿地含水指数"
                    :value="68.4"
                    unit="%"
                    status="warning"
                    status-label="关注"
                    display-style="compact"
                  />
                  <TwinMetric
                    label="支流实时入流"
                    :value="null"
                    unit="m³/s"
                    quality="missing"
                    display-style="compact"
                  />
                </div>
              </TwinPanel>

              <TwinPanel title="图例与连续色带" frame-style="SP-P03" title-style="SP-T01" collapsible>
                <TwinLegend :colorbar="SP_DEMO_LEGEND_COLORBAR" :items="SP_DEMO_LEGEND_ITEMS" :columns="1" />
              </TwinPanel>
            </template>

            <template #right>
              <TwinPanel
                :title="wbSelectedStation.name"
                frame-style="SP-P04"
                title-style="SP-T03"
                :unit="wbSelectedStation.code"
                :status="wbSelectedStation.status"
                :status-label="wbSelectedStation.statusLabel"
                collapsible
              >
                <div class="wb-kv-list">
                  <div class="wb-kv">
                    <span>观测值</span>
                    <strong class="twin-tabular">
                      {{ wbSelectedStation.value === null ? '—' : `${wbSelectedStation.value} ${wbSelectedStation.unit}` }}
                    </strong>
                  </div>
                  <div class="wb-kv">
                    <span>测站高程</span>
                    <strong class="twin-tabular">{{ wbSelectedStation.elevation }}</strong>
                  </div>
                  <div class="wb-kv">
                    <span>更新时间</span>
                    <strong class="twin-tabular">{{ wbSelectedStation.updatedAt }}</strong>
                  </div>
                </div>
                <p class="wb-note">{{ wbSelectedStation.note }}</p>
              </TwinPanel>

              <TwinPanel
                title="断面水位过程线（C01）"
                frame-style="SP-P03"
                title-style="SP-T02"
                unit="m"
                collapsible
              >
                <TwinChart kind="C01" height="170px" :data="c01Data" demo />
              </TwinPanel>

              <TwinPanel
                title="降雨-径流响应（C10）"
                frame-style="SP-P03"
                title-style="SP-T02"
                unit="mm / m³/s"
                collapsible
              >
                <TwinChart kind="C10" height="175px" :data="c10Data" demo />
              </TwinPanel>
            </template>

            <template #toolbar>
              <TwinMapToolbar
                :actions="SP_DEMO_MAP_ACTIONS"
                :active-ids="wbActiveTool"
                @action="handleWbToolbarAction"
              />
            </template>

            <template #popover>
              <TwinFloatingInfoCard
                v-if="wbShowPopover"
                :title="wbSelectedStation.name"
                :subtitle="`${wbSelectedStation.code} · 空间检视 (SP-S01)`"
                :status="wbSelectedStation.status"
                :status-label="wbSelectedStation.statusLabel"
                :rows="[
                  { label: '最新观测', value: wbSelectedStation.value, unit: wbSelectedStation.unit },
                  { label: '测站高程', value: wbSelectedStation.elevation },
                  { label: '数据时间', value: wbSelectedStation.updatedAt },
                ]"
                width="304px"
                @close="wbShowPopover = false"
              />
            </template>

            <template #timeline>
              <TwinTimeController
                v-if="wbShowTimeline"
                v-model="wbTimeCursor"
                v-model:playing="wbTimePlaying"
                v-model:speed="wbTimeSpeed"
                mode="history"
                layout="compact"
                :min="0"
                :max="3600"
                :step="60"
                range-label="2026-12-01 历史回溯（DEMO）"
              />
            </template>

            <template #bottom>
              <div v-if="!wbShowTimeline" class="wb-bottom-presets">
                <TwinViewPresetBar
                  :presets="SP_DEMO_VIEW_PRESETS"
                  :active-id="wbActiveViewPreset"
                  @select="handleWbPresetSelect"
                />
              </div>
            </template>
          </TwinLayout>
        </TwinStyleScope>
      </Teleport>
    </div>
  </ComponentDetailLayout>
</template>

<style scoped>
.wb-ctrl-row {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
}

.wb-ctrl-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.wb-ctrl-label {
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.wb-wrap {
  padding: 14px;
  background: #f5f6f8;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wb-event-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 12px;
  font-size: 12px;
  color: #465469;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 5px;
}

.wb-viewport {
  position: relative;
  height: 680px;
  border: 1px solid #dde2e8;
  border-radius: 6px;
  overflow: hidden;
  background: #edf1f5;
}

.wb-viewport--fullscreen {
  position: fixed;
  inset: 0;
  height: 100vh;
  width: 100vw;
  z-index: 200;
  border: 0;
  border-radius: 0;
}

.wb-utility-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
}

.wb-utility-note {
  font-size: 11.5px;
  color: #5e6b7b;
}

.wb-compact-metrics {
  display: flex;
  flex-direction: column;
}

.wb-kv-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.wb-kv {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
  padding-bottom: 5px;
  border-bottom: 1px solid #f0f3f7;
}

.wb-kv span {
  color: #5e6b7b;
}

.wb-kv strong {
  color: #182230;
  font-weight: 600;
}

.wb-note {
  margin: 8px 0 0;
  font-size: 12px;
  line-height: 18px;
  color: #5e6b7b;
}

.wb-bottom-presets {
  padding: 6px 10px;
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #dde2e8;
  border-radius: 6px;
  box-shadow: 0 2px 8px rgba(24, 34, 48, 0.12);
}
</style>
