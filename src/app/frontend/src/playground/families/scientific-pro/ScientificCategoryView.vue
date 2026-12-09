<script setup lang="ts">
import type { StudioComponentCategoryId } from '../../catalog/types'
import ChartGalleryView from '../../shared/ChartGalleryView.vue'
import ThemeWorkshopView from '../../shared/ThemeWorkshopView.vue'
import ScientificWorkbenchesView from './ScientificWorkbenchesView.vue'
import ScientificHeadersView from './ScientificHeadersView.vue'
import ScientificPanelsView from './ScientificPanelsView.vue'
import ScientificDecorationsView from './ScientificDecorationsView.vue'
import ScientificControlsView from './ScientificControlsView.vue'
import ScientificMetricsView from './ScientificMetricsView.vue'
import ScientificTablesView from './ScientificTablesView.vue'
import ScientificGisView from './ScientificGisView.vue'
import ScientificTimelineView from './ScientificTimelineView.vue'
import ScientificSpatialView from './ScientificSpatialView.vue'
import ScientificMotionView from './ScientificMotionView.vue'

export interface ScientificCategoryViewProps {
  category: StudioComponentCategoryId
  componentSlug?: string
}

defineProps<ScientificCategoryViewProps>()

const emit = defineEmits<{
  'navigate-overview': []
  'select-component': [slug: string | undefined]
}>()
</script>

<template>
  <div data-testid="section-scientific">
    <ScientificWorkbenchesView
      v-if="category === 'layouts'"
      @navigate-overview="emit('navigate-overview')"
    />
    <ScientificHeadersView
      v-else-if="category === 'headers'"
      @navigate-overview="emit('navigate-overview')"
    />
    <ScientificPanelsView
      v-else-if="category === 'panels'"
      @navigate-overview="emit('navigate-overview')"
    />
    <ScientificDecorationsView
      v-else-if="category === 'decorations'"
      :component-slug="componentSlug"
      @navigate-overview="emit('navigate-overview')"
      @select-component="(s) => emit('select-component', s)"
    />
    <ScientificControlsView
      v-else-if="category === 'controls'"
      :component-slug="componentSlug"
      @navigate-overview="emit('navigate-overview')"
      @select-component="(s) => emit('select-component', s)"
    />
    <ScientificMetricsView
      v-else-if="category === 'metrics'"
      :component-slug="componentSlug"
      @navigate-overview="emit('navigate-overview')"
      @select-component="(s) => emit('select-component', s)"
    />
    <ChartGalleryView
      v-else-if="category === 'charts'"
      family="scientific-pro"
      :selected-preset-slug="componentSlug"
      @select-preset="(id) => emit('select-component', id)"
    />
    <ScientificTablesView
      v-else-if="category === 'tables'"
      @navigate-overview="emit('navigate-overview')"
    />
    <ScientificGisView
      v-else-if="category === 'gis'"
      :component-slug="componentSlug"
      @navigate-overview="emit('navigate-overview')"
      @select-component="(s) => emit('select-component', s)"
    />
    <ScientificTimelineView
      v-else-if="category === 'timeline'"
      @navigate-overview="emit('navigate-overview')"
    />
    <ScientificSpatialView
      v-else-if="category === 'spatial'"
      :component-slug="componentSlug"
      @navigate-overview="emit('navigate-overview')"
      @select-component="(s) => emit('select-component', s)"
    />
    <ScientificMotionView
      v-else-if="category === 'motion'"
      @navigate-overview="emit('navigate-overview')"
    />
    <ThemeWorkshopView
      v-else
      family="scientific-pro"
    />
  </div>
</template>
