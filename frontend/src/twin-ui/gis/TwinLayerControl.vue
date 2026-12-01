<script setup lang="ts">
import { computed } from 'vue'
import { Check, Layers } from '@lucide/vue'

export interface TwinLayerItem {
  key: string
  label: string
  group?: string
  color?: string
  badge?: string
  disabled?: boolean
}

export interface TwinLayerControlProps {
  layers: readonly TwinLayerItem[]
  checkedKeys: readonly string[]
  showSelectAll?: boolean
}

const props = withDefaults(defineProps<TwinLayerControlProps>(), {
  showSelectAll: true,
})

const emit = defineEmits<{
  'update:checkedKeys': [keys: string[]]
  toggle: [payload: { key: string; checked: boolean }]
}>()

const checkedSet = computed(() => new Set(props.checkedKeys))

const groupedLayers = computed(() => {
  const groups = new Map<string, TwinLayerItem[]>()
  for (const item of props.layers) {
    const g = item.group ?? ''
    const arr = groups.get(g) ?? []
    arr.push(item)
    groups.set(g, arr)
  }
  return [...groups.entries()].map(([name, items]) => ({ name, items }))
})

const enabledKeys = computed(() => props.layers.filter((l) => !l.disabled).map((l) => l.key))
const allChecked = computed(
  () => enabledKeys.value.length > 0 && enabledKeys.value.every((k) => checkedSet.value.has(k)),
)

function toggleLayer(item: TwinLayerItem) {
  if (item.disabled) return
  const next = new Set(props.checkedKeys)
  const willCheck = !next.has(item.key)
  if (willCheck) next.add(item.key)
  else next.delete(item.key)
  emit('update:checkedKeys', [...next])
  emit('toggle', { key: item.key, checked: willCheck })
}

function toggleAll() {
  if (allChecked.value) {
    const disabledChecked = props.checkedKeys.filter((k) => !enabledKeys.value.includes(k))
    emit('update:checkedKeys', disabledChecked)
  } else {
    const merged = new Set([...props.checkedKeys, ...enabledKeys.value])
    emit('update:checkedKeys', [...merged])
  }
}
</script>

<template>
  <div class="twin-layers" role="group" aria-label="空间图层控制">
    <div v-if="showSelectAll && layers.length > 0" class="twin-layers__bar">
      <span class="twin-layers__count twin-tabular">
        <Layers :size="13" aria-hidden="true" />
        <span>已启用 {{ checkedKeys.length }} / {{ layers.length }}</span>
      </span>
      <button type="button" class="twin-layers__all-btn twin-focus-ring" @click="toggleAll">
        {{ allChecked ? '全部隐藏' : '全部显示' }}
      </button>
    </div>

    <div v-for="group in groupedLayers" :key="group.name || '__default'" class="twin-layers__group">
      <div v-if="group.name" class="twin-layers__group-title">{{ group.name }}</div>
      <ul class="twin-layers__list">
        <li v-for="item in group.items" :key="item.key">
          <button
            type="button"
            role="checkbox"
            class="twin-layers__item twin-focus-ring"
            :class="{
              'twin-layers__item--checked': checkedSet.has(item.key),
              'twin-layers__item--disabled': item.disabled,
            }"
            :aria-checked="checkedSet.has(item.key)"
            :disabled="item.disabled"
            @click="toggleLayer(item)"
          >
            <span class="twin-layers__box" aria-hidden="true">
              <Check v-if="checkedSet.has(item.key)" :size="12" class="twin-layers__check" />
            </span>
            <span
              v-if="item.color"
              class="twin-layers__swatch"
              :style="{ background: item.color }"
              aria-hidden="true"
            />
            <span class="twin-layers__label" :title="item.label">{{ item.label }}</span>
            <span v-if="item.badge" class="twin-layers__badge twin-tabular">{{ item.badge }}</span>
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.twin-layers {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.twin-layers__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(var(--twin-color-structure-rgb), 0.85);
  font-size: 12px;
  color: var(--twin-color-muted);
}

.twin-layers__count {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.twin-layers__all-btn {
  padding: 2px 8px;
  font-size: 11.5px;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.68);
  border: 1px solid var(--twin-color-border-subtle);
  cursor: pointer;
  transition: border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-layers__all-btn:hover {
  border-color: var(--twin-color-accent);
  color: var(--twin-color-accent);
}

.twin-layers__group {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.twin-layers__group-title {
  font-size: 11px;
  letter-spacing: 0.05em;
  color: var(--twin-color-highlight);
  text-transform: uppercase;
}

.twin-layers__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.twin-layers__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.52);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  cursor: pointer;
  text-align: left;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-layers__item:hover:not(:disabled) {
  border-color: rgba(var(--twin-color-accent-rgb), 0.48);
  color: var(--twin-color-text);
}

.twin-layers__item--checked {
  color: var(--twin-color-text);
  border-color: var(--twin-color-border-strong);
  background: linear-gradient(
    90deg,
    rgba(var(--twin-color-accent-rgb), 0.16) 0%,
    rgba(var(--twin-color-accent-rgb), 0.04) 80%,
    transparent 100%
  );
  box-shadow: inset 2px 0 0 var(--twin-color-accent);
}

.twin-layers__item--disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.twin-layers__box {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--twin-color-structure);
  background: rgba(var(--twin-color-canvas-rgb), 0.85);
  flex-shrink: 0;
  transition:
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-layers__item--checked .twin-layers__box {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent);
  color: var(--twin-color-on-accent);
}

.twin-layers__check {
  animation: twinHudEnter 140ms var(--twin-ease-hud);
}

.twin-layers__swatch {
  width: 8px;
  height: 8px;
  flex-shrink: 0;
}

.twin-layers__label {
  flex: 1 1 auto;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.twin-layers__badge {
  padding: 0 5px;
  font-size: 10.5px;
  color: var(--twin-color-highlight);
  border: 1px solid var(--twin-color-border-subtle);
  flex-shrink: 0;
}
</style>
