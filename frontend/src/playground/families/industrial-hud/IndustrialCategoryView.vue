<script setup lang="ts">
import { computed } from 'vue'
import { findComponentEntry, getCategoryComponents } from '../../catalog/registry'
import type { StudioComponentCategoryId, StudioPreviewBackdrop } from '../../catalog/types'
import ChartGalleryView from '../../shared/ChartGalleryView.vue'
import ThemeWorkshopView from '../../shared/ThemeWorkshopView.vue'
import LayoutsShowcase from '../../sections/LayoutsShowcase.vue'
import HeadersShowcase from '../../sections/HeadersShowcase.vue'
import PanelsShowcase from '../../sections/PanelsShowcase.vue'
import ControlsShowcase from '../../sections/ControlsShowcase.vue'
import MetricsShowcase from '../../sections/MetricsShowcase.vue'
import TablesShowcase from '../../sections/TablesShowcase.vue'
import GisShowcase from '../../sections/GisShowcase.vue'
import TimelineShowcase from '../../sections/TimelineShowcase.vue'
import SpatialShowcase from '../../sections/SpatialShowcase.vue'
import MotionShowcase from '../../sections/MotionShowcase.vue'

export interface IndustrialCategoryViewProps {
  category: StudioComponentCategoryId
  componentSlug?: string
  backdrop?: StudioPreviewBackdrop
}

const props = defineProps<IndustrialCategoryViewProps>()

const emit = defineEmits<{
  'navigate-overview': []
  'select-component': [slug: string | undefined]
}>()

const categoryItems = computed(() => getCategoryComponents('industrial-hud', props.category))

const activeEntry = computed(() => {
  const found = findComponentEntry('industrial-hud', props.category, props.componentSlug)
  return found ?? categoryItems.value[0] ?? null
})
</script>

<template>
  <!-- Dedicated Chart Gallery & Theme Workshop -->
  <ChartGalleryView
    v-if="category === 'charts'"
    family="industrial-hud"
    :selected-preset-slug="componentSlug"
    @select-preset="(id) => emit('select-component', id)"
  />

  <ThemeWorkshopView
    v-else-if="category === 'themes'"
    family="industrial-hud"
  />

  <!-- Each showcase renders its own white website controls ABOVE the themed preview stage -->
  <div v-else-if="activeEntry" class="hud-cat-wrap">
    <div v-if="categoryItems.length > 1" class="subcat-pills">
      <button
        v-for="item in categoryItems"
        :key="item.slug"
        type="button"
        class="subcat-pill"
        :class="{ 'subcat-pill--active': activeEntry.slug === item.slug }"
        @click="emit('select-component', item.slug)"
      >
        {{ item.name }}
      </button>
    </div>

    <LayoutsShowcase
      v-if="category === 'layouts'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <HeadersShowcase
      v-else-if="category === 'headers'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <PanelsShowcase
      v-else-if="category === 'panels' || category === 'decorations'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <ControlsShowcase
      v-else-if="category === 'controls'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <MetricsShowcase
      v-else-if="category === 'metrics'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <TablesShowcase
      v-else-if="category === 'tables'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <GisShowcase
      v-else-if="category === 'gis'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <TimelineShowcase
      v-else-if="category === 'timeline'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <SpatialShowcase
      v-else-if="category === 'spatial'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
    <MotionShowcase
      v-else-if="category === 'motion'"
      :entry="activeEntry"
      :backdrop="backdrop"
      @navigate-overview="emit('navigate-overview')"
    />
  </div>
</template>

<style scoped>
.hud-cat-wrap {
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

.subcat-pill:hover {
  border-color: #94a3b8;
  color: #0f172a;
}

.subcat-pill--active {
  background: #eff6ff;
  border-color: #245db5;
  color: #245db5;
  font-weight: 600;
}
</style>
