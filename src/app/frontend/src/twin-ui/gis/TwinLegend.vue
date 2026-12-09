<script setup lang="ts">
export type TwinLegendSymbol = 'point' | 'line' | 'dashed' | 'fill' | 'ring' | 'gradient'

export interface TwinLegendItem {
  id?: string
  label: string
  color: string
  secondaryColor?: string
  symbol?: TwinLegendSymbol
  unit?: string
  range?: string
}

export interface TwinLegendColorbar {
  title?: string
  unit?: string
  minLabel: string
  midLabel?: string
  maxLabel: string
  stops: readonly string[]
}

export interface TwinLegendProps {
  items: readonly TwinLegendItem[]
  columns?: 1 | 2
  title?: string
  compact?: boolean
  /** Optional continuous colorbar ramp displayed cleanly above or alongside discrete legend items */
  colorbar?: TwinLegendColorbar | null
}

withDefaults(defineProps<TwinLegendProps>(), {
  columns: 2,
  title: '',
  compact: false,
  colorbar: null,
})
</script>

<template>
  <div class="twin-legend" :class="{ 'twin-legend--compact': compact }">
    <div v-if="title" class="twin-legend__title">{{ title }}</div>

    <!-- Continuous Colorbar Ramp (for depth / elevation / intensity fields) -->
    <div v-if="colorbar && colorbar.stops.length >= 2" class="twin-legend__ramp">
      <div v-if="colorbar.title || colorbar.unit" class="twin-legend__ramp-head">
        <span>{{ colorbar.title }}</span>
        <span v-if="colorbar.unit" class="twin-tabular">{{ colorbar.unit }}</span>
      </div>
      <div
        class="twin-legend__ramp-bar"
        :style="{ background: `linear-gradient(90deg, ${colorbar.stops.join(', ')})` }"
      />
      <div class="twin-legend__ramp-ticks twin-tabular">
        <span>{{ colorbar.minLabel }}</span>
        <span v-if="colorbar.midLabel">{{ colorbar.midLabel }}</span>
        <span>{{ colorbar.maxLabel }}</span>
      </div>
    </div>

    <slot>
      <ul
        class="twin-legend__grid"
        :style="{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }"
      >
        <li v-for="(item, idx) in items" :key="item.id ?? item.label + idx" class="twin-legend__item">
          <span class="twin-legend__symbol" aria-hidden="true">
            <span v-if="item.symbol === 'line'" class="sym-line" :style="{ background: item.color }" />
            <span v-else-if="item.symbol === 'dashed'" class="sym-dashed" :style="{ borderTopColor: item.color }" />
            <span
              v-else-if="item.symbol === 'fill'"
              class="sym-fill"
              :style="{ background: item.color, borderColor: item.secondaryColor ?? item.color }"
            />
            <span v-else-if="item.symbol === 'ring'" class="sym-ring" :style="{ borderColor: item.color }" />
            <span
              v-else-if="item.symbol === 'gradient'"
              class="sym-gradient"
              :style="{
                background: `linear-gradient(90deg, ${item.color}, ${item.secondaryColor ?? 'var(--twin-color-accent)'})`,
              }"
            />
            <span v-else class="sym-point" :style="{ background: item.color }" />
          </span>

          <div class="twin-legend__text">
            <span class="twin-legend__label" :title="item.label">{{ item.label }}</span>
            <span v-if="item.range || item.unit" class="twin-legend__meta twin-tabular">
              {{ item.range }}<template v-if="item.range && item.unit"> </template>{{ item.unit }}
            </span>
          </div>
        </li>
      </ul>
    </slot>
  </div>
</template>

<style scoped>
.twin-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.twin-legend__title {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--twin-color-highlight);
  letter-spacing: 0.04em;
}

.twin-legend__ramp {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  background: rgba(var(--twin-color-canvas-rgb), 0.52);
  border: 1px solid var(--twin-color-border-subtle);
}

.twin-legend__ramp-head {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--twin-color-muted);
}

.twin-legend__ramp-bar {
  height: 9px;
  border: 1px solid rgba(255, 255, 255, 0.16);
}

.twin-legend__ramp-ticks {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: var(--twin-color-muted);
}

.twin-legend__grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 7px 10px;
}

.twin-legend__item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.twin-legend__symbol {
  width: 22px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.sym-point {
  width: 8px;
  height: 8px;
  box-shadow: 0 0 6px currentColor;
}

.sym-line {
  width: 20px;
  height: 2.5px;
}

.sym-dashed {
  width: 20px;
  border-top: 2px dashed;
}

.sym-fill {
  width: 18px;
  height: 11px;
  opacity: 0.72;
  border: 1px solid;
}

.sym-ring {
  width: 11px;
  height: 11px;
  border: 2px solid;
}

.sym-gradient {
  width: 22px;
  height: 8px;
}

.twin-legend__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.twin-legend__label {
  font-size: 12px;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-legend--compact .twin-legend__label {
  font-size: 11.5px;
}

.twin-legend__meta {
  font-size: 10.5px;
  color: var(--twin-color-muted);
}
</style>
