<script setup lang="ts">
import { ref } from 'vue'
import {
  TwinBasemapPicker,
  TwinLayerControl,
  TwinLegend,
  TwinMapToolbar,
  TwinPanel,
  TwinViewPresetBar,
  type TwinLayerLayout,
} from '@twin-ui'
import { DEMO_GIS_LAYERS, DEMO_LEGEND_ITEMS, DEMO_MAP_ACTIONS } from '../catalogMeta'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import ComponentDetailLayout from '../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../shared/DocsSegmented.vue'

defineProps<{
  entry: StudioComponentEntry
  backdrop?: StudioPreviewBackdrop
}>()

const emit = defineEmits<{
  'navigate-overview': []
}>()

const layerLayout = ref<TwinLayerLayout>('tree')
const checkedLayers = ref<string[]>(['terrain', 'waterway', 'stations'])
const activeMapTools = ref<string[]>(['layers'])
const activeBasemap = ref('dark-vector')
const activeViewPreset = ref('basin-overview')
const eventLog = ref<string[]>(['等待 GIS 引擎无关语义事件…'])

// Strictly Industrial HUD dark basemap options (zero light-glass / scientific basemap mixing)
const basemapOptions = [
  {
    id: 'dark-vector',
    label: '深空矢量底图',
    subtitle: 'Industrial HUD',
    previewBackground: 'linear-gradient(135deg, #0b1220 0%, #152b47 65%, #00d8ff33 100%)',
  },
  {
    id: 'satellite-demo',
    label: '遥感影像底图',
    subtitle: 'DEMO 色彩示意',
    previewBackground: 'linear-gradient(135deg, #1b342b 0%, #2d4c3e 55%, #163042 100%)',
  },
  {
    id: 'terrain-hillshade',
    label: '地形晕渲底图',
    subtitle: 'DEM 高程示意',
    previewBackground: 'linear-gradient(135deg, #273447 0%, #43556b 50%, #64748b 100%)',
  },
  {
    id: 'radar-blueprint',
    label: '工程雷达蓝图',
    subtitle: 'Tactical Grid',
    previewBackground: 'linear-gradient(135deg, #091526 0%, #102a46 60%, #1e4b73 100%)',
  },
]

const viewPresets = [
  { id: 'basin-overview', label: '流域全景', shortcut: '1' },
  { id: 'dam-front', label: '坝体正面', shortcut: '2' },
  { id: 'left-bank', label: '左岸高程', shortcut: '3' },
  { id: 'top-down', label: '垂直俯视', shortcut: '4' },
]

const colorbarDemo = {
  title: '示例场强连续色带（DEMO）',
  unit: 'm',
  minLabel: '0.0',
  midLabel: '4.0',
  maxLabel: '8.0+',
  stops: ['#0EA5E9', '#22C55E', '#FACC15', '#F97316', '#EF4444'],
}

function logEvent(msg: string) {
  eventLog.value = [msg, ...eventLog.value].slice(0, 7)
}

function onLayerToggle(payload: { key: string; checked: boolean }) {
  logEvent(`layer-toggle → ${payload.key} = ${payload.checked ? 'visible' : 'hidden'}`)
}

function onMapAction(id: string) {
  if (id === 'layers' || id === 'measure') {
    activeMapTools.value = activeMapTools.value.includes(id)
      ? activeMapTools.value.filter((k) => k !== id)
      : [...activeMapTools.value, id]
  }
  logEvent(`map-toolbar-command → ${id}`)
}

function onBasemapChange(id: string) {
  logEvent(`basemap-switch → ${id}`)
}

function onViewSelect(id: string) {
  activeViewPreset.value = id
  logEvent(`camera-preset → ${id}`)
}
</script>

<template>
  <div data-testid="section-gis">
    <ComponentDetailLayout
      :entry="entry"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
    >
      <!-- Pure White Website-Level Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-row docs-ctrl-row--between">
          <div class="docs-ctrl-field">
            <span>图层控制形态</span>
            <DocsSegmented
              :model-value="layerLayout"
              :options="[
                { value: 'tree', label: '树状目录' },
                { value: 'compact', label: '紧凑列表' },
                { value: 'pills', label: '胶囊切换' },
              ]"
              aria-label="选择图层控制形态"
              @update:model-value="(v) => (layerLayout = v as TwinLayerLayout)"
            />
          </div>
          <span class="docs-ctrl-tag">
            已勾选 {{ checkedLayers.length }} 层 · 底图 {{ activeBasemap }} · 视角 {{ activeViewPreset }}
          </span>
        </div>
      </template>

      <!-- Pure Industrial HUD GIS Controls Preview ONLY -->
      <div class="gis-showcase">
        <div class="three-col">
          <TwinPanel title="TwinLayerControl 图层控制" frame-style="P01" title-style="T01">
            <TwinLayerControl
              :layers="DEMO_GIS_LAYERS"
              :layout="layerLayout"
              v-model:checked-keys="checkedLayers"
              @toggle="onLayerToggle"
            />
          </TwinPanel>

          <TwinPanel title="TwinLegend 空间图例与色带" subtitle="连续渐变色带 + 离散分类符号" frame-style="P07" title-style="T04" badge="COLORBAR">
            <TwinLegend title="矢量与专题图例（DEMO）" :colorbar="colorbarDemo" :items="DEMO_LEGEND_ITEMS" :columns="1" />
          </TwinPanel>

          <TwinPanel title="TwinMapToolbar & 语义契约日志" subtitle="零 Cesium / Three.js 依赖，纯事件输出" frame-style="P05" title-style="T03" badge="ENGINE-FREE">
            <div class="toolbar-stack">
              <TwinMapToolbar :actions="DEMO_MAP_ACTIONS" :active-ids="activeMapTools" orientation="horizontal" @action="onMapAction" />
              <div class="event-log twin-tabular">
                <div class="event-log__title">语义交互事件流（供引擎适配器消费）</div>
                <div v-for="(line, i) in eventLog" :key="i" class="event-log__line">{{ line }}</div>
              </div>
            </div>
          </TwinPanel>
        </div>

        <div class="two-col">
          <TwinPanel title="TwinBasemapPicker 底图选择控件" frame-style="P06" title-style="T05" badge="BASEMAP">
            <TwinBasemapPicker v-model="activeBasemap" :options="basemapOptions" @change="onBasemapChange" />
          </TwinPanel>

          <TwinPanel title="TwinViewPresetBar 空间视角预设栏" frame-style="P09" title-style="T06" badge="CAMERA">
            <TwinViewPresetBar :presets="viewPresets" :active-id="activeViewPreset" @select="onViewSelect" />
            <template #footer>
              <span class="twin-tabular">当前激活视角预设：{{ activeViewPreset }}（仅输出语义 ID，相机飞行由引擎适配器响应）</span>
            </template>
          </TwinPanel>
        </div>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.gis-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.three-col {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}

.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.toolbar-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.event-log {
  padding: 8px 10px;
  font-size: 11.5px;
  background: rgba(var(--twin-color-canvas-rgb), 0.78);
  border: 1px solid var(--twin-color-structure);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.event-log__title {
  font-size: 11px;
  color: var(--twin-color-highlight);
  margin-bottom: 2px;
}

.event-log__line {
  color: var(--twin-color-muted);
}

@media (max-width: 1280px) {
  .three-col,
  .two-col {
    grid-template-columns: 1fr;
  }
}
</style>
