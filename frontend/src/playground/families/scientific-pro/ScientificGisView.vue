<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  TwinBasemapPicker,
  TwinLayerControl,
  TwinLegend,
  TwinMapToolbar,
  TwinViewPresetBar,
} from '@twin-ui'
import { findComponentEntry, getCategoryComponents } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'
import {
  SP_DEMO_BASEMAPS,
  SP_DEMO_LAYERS,
  SP_DEMO_LEGEND_COLORBAR,
  SP_DEMO_LEGEND_ITEMS,
  SP_DEMO_MAP_ACTIONS,
  SP_DEMO_VIEW_PRESETS,
} from './scientificFixtures'

export interface ScientificGisViewProps {
  componentSlug?: string
}

const props = defineProps<ScientificGisViewProps>()

const emit = defineEmits<{
  'navigate-overview': []
  'select-component': [slug: string]
}>()

const categoryItems = computed(() => getCategoryComponents('scientific-pro', 'gis'))
const activeSlug = computed(() => {
  const valid = categoryItems.value.some((c) => c.slug === props.componentSlug)
  return valid && props.componentSlug ? props.componentSlug : 'twin-layer-control'
})
const entry = computed(() => findComponentEntry('scientific-pro', 'gis', activeSlug.value)!)

const layerLayout = ref<'tree' | 'compact' | 'pills'>('tree')
const checkedLayers = ref<string[]>(['basin-boundary', 'river-network', 'contours', 'stations', 'wetland'])
const selectedLayer = ref('stations')
const toolbarOrient = ref<'vertical' | 'horizontal'>('horizontal')
const activeToolbarIds = ref<string[]>(['layers'])
const lastAction = ref('点击任意工具按钮查看语义命令')
const basemap = ref('light-vector')
const viewPreset = ref('basin-full')
</script>

<template>
  <div class="sp-subcat-wrap">
    <div class="subcat-pills">
      <button
        v-for="item in categoryItems"
        :key="item.slug"
        type="button"
        class="subcat-pill"
        :class="{ 'subcat-pill--active': activeSlug === item.slug }"
        @click="emit('select-component', item.slug)"
      >
        {{ item.name }}
      </button>
    </div>

    <ComponentDetailLayout v-if="activeSlug === 'twin-layer-control'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <template #controls>
        <div class="ctrl-field">
          <span>目录形态</span>
          <DocsSegmented
            :model-value="layerLayout"
            :options="[
              { value: 'tree', label: '分组树' },
              { value: 'compact', label: '紧凑列表' },
              { value: 'pills', label: '胶囊条' },
            ]"
            @update:model-value="(v) => (layerLayout = v as 'tree' | 'compact' | 'pills')"
          />
        </div>
        <span class="gis-note">勾选：{{ checkedLayers.length }} 层 · 选中检视：<code>{{ selectedLayer }}</code></span>
      </template>

      <div class="gis-demo-box">
        <TwinLayerControl
          :layers="SP_DEMO_LAYERS"
          v-model:checked-keys="checkedLayers"
          v-model:selected-key="selectedLayer"
          :layout="layerLayout"
        />
      </div>
    </ComponentDetailLayout>

    <ComponentDetailLayout v-else-if="activeSlug === 'twin-legend'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="gis-demo-box">
        <TwinLegend :colorbar="SP_DEMO_LEGEND_COLORBAR" :items="SP_DEMO_LEGEND_ITEMS" :columns="2" />
      </div>
    </ComponentDetailLayout>

    <ComponentDetailLayout v-else-if="activeSlug === 'twin-map-toolbar'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <template #controls>
        <div class="ctrl-field">
          <span>排列方向</span>
          <DocsSegmented
            :model-value="toolbarOrient"
            :options="[
              { value: 'horizontal', label: '横向' },
              { value: 'vertical', label: '竖向' },
            ]"
            @update:model-value="(v) => (toolbarOrient = v as 'horizontal' | 'vertical')"
          />
        </div>
        <span class="gis-note">{{ lastAction }}</span>
      </template>

      <div class="gis-toolbar-stage">
        <TwinMapToolbar
          :actions="SP_DEMO_MAP_ACTIONS"
          :active-ids="activeToolbarIds"
          :orientation="toolbarOrient"
          @action="(id) => (lastAction = `触发语义命令：${id}`)"
        />
      </div>
    </ComponentDetailLayout>

    <ComponentDetailLayout v-else-if="activeSlug === 'twin-basemap-picker'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="gis-demo-box gis-demo-box--wide">
        <TwinBasemapPicker v-model="basemap" :options="SP_DEMO_BASEMAPS" />
        <p class="gis-note">当前底图：<code>{{ basemap }}</code></p>
      </div>
    </ComponentDetailLayout>

    <ComponentDetailLayout v-else :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="gis-demo-box gis-demo-box--wide">
        <TwinViewPresetBar
          :presets="SP_DEMO_VIEW_PRESETS"
          :active-id="viewPreset"
          @select="(id) => (viewPreset = id)"
        />
        <p class="gis-note">当前视角书签：<code>{{ viewPreset }}</code></p>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.sp-subcat-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.subcat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.subcat-pill {
  height: 30px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.subcat-pill--active {
  background: #e8f0fc;
  border-color: #245db5;
  color: #245db5;
  font-weight: 600;
}

.ctrl-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.gis-demo-box {
  max-width: 380px;
  padding: 14px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gis-demo-box--wide {
  max-width: 680px;
}

.gis-toolbar-stage {
  display: flex;
  align-items: flex-start;
  padding: 8px;
}

.gis-note {
  margin: 0;
  font-size: 12px;
  color: #5e6b7b;
}

.gis-note code {
  font-family: var(--twin-font-mono);
  color: #245db5;
}
</style>
