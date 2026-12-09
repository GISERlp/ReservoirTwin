<script setup lang="ts">
import { computed } from 'vue'
import TwinMetric, { type TwinMetricProps } from './TwinMetric.vue'

export interface TwinMetricGridItem extends TwinMetricProps {
  id: string
}

export interface TwinMetricGridProps {
  columns?: number | 'auto'
  minItemWidth?: number
  gap?: number
  items?: readonly TwinMetricGridItem[]
}

const props = withDefaults(defineProps<TwinMetricGridProps>(), {
  columns: 'auto',
  minItemWidth: 150,
  gap: 10,
  items: undefined,
})

const gridStyle = computed(() => {
  const template =
    props.columns === 'auto'
      ? `repeat(auto-fit, minmax(${props.minItemWidth}px, 1fr))`
      : `repeat(${Math.max(1, props.columns)}, minmax(0, 1fr))`

  return {
    gridTemplateColumns: template,
    gap: `${props.gap}px`,
  }
})
</script>

<template>
  <div class="twin-metric-grid" :style="gridStyle">
    <slot>
      <TwinMetric
        v-for="(item, idx) in items ?? []"
        :key="item.id"
        v-bind="item"
        class="twin-hud-enter"
        :style="{ '--twin-stagger-index': idx }"
      />
    </slot>
  </div>
</template>

<style scoped>
.twin-metric-grid {
  display: grid;
  width: 100%;
  min-width: 0;
}
</style>
