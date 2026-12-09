<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, ChevronDown, Eye, EyeOff, Layers } from '@lucide/vue'

export interface TwinLayerItem {
  key: string
  label: string
  group?: string
  color?: string
  badge?: string
  disabled?: boolean
}

export type TwinLayerLayout = 'tree' | 'compact' | 'pills'

export interface TwinLayerControlProps {
  layers: readonly TwinLayerItem[]
  checkedKeys: readonly string[]
  /** Optional independently selected layer key (decoupled from checkbox visibility) */
  selectedKey?: string | null
  showSelectAll?: boolean
  layout?: TwinLayerLayout
}

const props = withDefaults(defineProps<TwinLayerControlProps>(), {
  selectedKey: null,
  showSelectAll: true,
  layout: 'tree',
})

const emit = defineEmits<{
  'update:checkedKeys': [keys: string[]]
  'update:selectedKey': [key: string]
  toggle: [payload: { key: string; checked: boolean }]
  select: [item: TwinLayerItem]
}>()

const collapsedGroups = ref<Set<string>>(new Set())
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

function toggleGroupCollapse(name: string) {
  const next = new Set(collapsedGroups.value)
  if (next.has(name)) next.delete(name)
  else next.add(name)
  collapsedGroups.value = next
}

function toggleLayer(item: TwinLayerItem) {
  if (item.disabled) return
  const next = new Set(props.checkedKeys)
  const willCheck = !next.has(item.key)
  if (willCheck) next.add(item.key)
  else next.delete(item.key)
  emit('update:checkedKeys', [...next])
  emit('toggle', { key: item.key, checked: willCheck })
}

function selectLayer(item: TwinLayerItem) {
  if (item.disabled) return
  emit('update:selectedKey', item.key)
  emit('select', item)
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
  <div
    class="twin-layers"
    :class="`twin-layers--${layout}`"
    :data-layer-layout="layout"
    role="group"
    aria-label="空间图层控制"
  >
    <div v-if="showSelectAll && layers.length > 0" class="twin-layers__bar">
      <span class="twin-layers__count twin-tabular">
        <Layers :size="13" aria-hidden="true" />
        <span>已启用 {{ checkedKeys.length }} / {{ layers.length }}</span>
      </span>
      <button type="button" class="twin-layers__all-btn twin-focus-ring" @click="toggleAll">
        {{ allChecked ? '全部隐藏' : '全部显示' }}
      </button>
    </div>

    <!-- Quick visibility pill buttons mode -->
    <div v-if="layout === 'pills'" class="twin-layers__pills">
      <button
        v-for="item in layers"
        :key="item.key"
        type="button"
        role="checkbox"
        class="twin-layers__item twin-layers__pill twin-focus-ring"
        :class="{
          'twin-layers__item--checked': checkedSet.has(item.key),
          'twin-layers__item--disabled': item.disabled,
        }"
        :aria-checked="checkedSet.has(item.key)"
        :disabled="item.disabled"
        @click="toggleLayer(item)"
      >
        <span v-if="item.color" class="twin-layers__swatch" :style="{ background: item.color }" aria-hidden="true" />
        <Eye v-if="checkedSet.has(item.key)" :size="12" aria-hidden="true" />
        <EyeOff v-else :size="12" aria-hidden="true" />
        <span class="twin-layers__label">{{ item.label }}</span>
      </button>
    </div>

    <!-- Tree or Compact list mode -->
    <template v-else>
      <div v-for="group in groupedLayers" :key="group.name || '__default'" class="twin-layers__group">
        <button
          v-if="group.name && layout === 'tree'"
          type="button"
          class="twin-layers__group-btn twin-focus-ring"
          :aria-expanded="!collapsedGroups.has(group.name)"
          @click="toggleGroupCollapse(group.name)"
        >
          <ChevronDown
            :size="12"
            class="twin-layers__group-caret"
            :class="{ 'twin-layers__group-caret--closed': collapsedGroups.has(group.name) }"
            aria-hidden="true"
          />
          <span>{{ group.name }}</span>
          <span class="twin-layers__group-count twin-tabular">
            {{ group.items.filter((i) => checkedSet.has(i.key)).length }}/{{ group.items.length }}
          </span>
        </button>
        <div v-else-if="group.name" class="twin-layers__group-title">{{ group.name }}</div>

        <ul v-show="layout !== 'tree' || !collapsedGroups.has(group.name)" class="twin-layers__list">
          <li v-for="item in group.items" :key="item.key">
            <!-- Split checkbox + independent row selection when selectedKey is bound -->
            <div
              v-if="selectedKey !== null"
              class="twin-layers__item"
              :class="{
                'twin-layers__item--checked': checkedSet.has(item.key),
                'twin-layers__item--selected': selectedKey === item.key,
                'twin-layers__item--disabled': item.disabled,
              }"
              :data-layer-key="item.key"
            >
              <button
                type="button"
                role="checkbox"
                class="twin-layers__check-btn twin-focus-ring"
                :aria-checked="checkedSet.has(item.key)"
                :aria-label="`切换图层可见性：${item.label}`"
                :disabled="item.disabled"
                @click="toggleLayer(item)"
              >
                <span class="twin-layers__box" aria-hidden="true">
                  <Check v-if="checkedSet.has(item.key)" :size="12" class="twin-layers__check" />
                </span>
              </button>
              <button
                type="button"
                class="twin-layers__row-btn twin-focus-ring"
                :aria-current="selectedKey === item.key ? 'true' : undefined"
                :disabled="item.disabled"
                @click="selectLayer(item)"
              >
                <span
                  v-if="item.color"
                  class="twin-layers__swatch"
                  :style="{ background: item.color }"
                  aria-hidden="true"
                />
                <span class="twin-layers__label" :title="item.label">{{ item.label }}</span>
                <span v-if="item.badge" class="twin-layers__badge twin-tabular">{{ item.badge }}</span>
              </button>
            </div>

            <!-- Backward-compatible single button mode when selectedKey is not used -->
            <button
              v-else
              type="button"
              role="checkbox"
              class="twin-layers__item twin-focus-ring"
              :class="{
                'twin-layers__item--checked': checkedSet.has(item.key),
                'twin-layers__item--disabled': item.disabled,
              }"
              :aria-checked="checkedSet.has(item.key)"
              :disabled="item.disabled"
              :data-layer-key="item.key"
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
    </template>
  </div>
</template>

<style scoped>
.twin-layers {
  display: flex;
  flex-direction: column;
  gap: 8px;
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
  gap: 4px;
}

.twin-layers__group-btn {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 3px 4px;
  border: 0;
  background: transparent;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: var(--twin-color-highlight);
  cursor: pointer;
}

.twin-layers__group-caret {
  transition: transform var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-layers__group-caret--closed {
  transform: rotate(-90deg);
}

.twin-layers__group-count {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--twin-color-muted);
}

.twin-layers__group-title {
  font-size: 11px;
  letter-spacing: 0.05em;
  color: var(--twin-color-highlight);
}

.twin-layers__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.twin-layers__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.twin-layers__item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.52);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  text-align: left;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-layers__check-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
}

.twin-layers__row-btn {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.twin-layers__check-btn:disabled,
.twin-layers__row-btn:disabled {
  cursor: not-allowed;
}

.twin-layers--compact .twin-layers__item {
  padding: 4px 7px;
  font-size: 12px;
  gap: 6px;
}

.twin-layers__pill {
  width: auto;
  padding: 4px 10px;
  font-size: 12px;
  gap: 6px;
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
  width: 15px;
  height: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--twin-color-structure);
  background: rgba(var(--twin-color-canvas-rgb), 0.85);
  flex-shrink: 0;
}

.twin-layers__item--checked .twin-layers__box {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent);
  color: var(--twin-color-on-accent);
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
