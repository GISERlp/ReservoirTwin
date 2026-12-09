<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ArrowRight, Search, X } from '@lucide/vue'
import { searchStudioCatalog } from '../catalog/registry'
import type { StudioFamilyId, StudioSearchHit } from '../catalog/types'

export interface StudioSearchModalProps {
  open: boolean
  family: StudioFamilyId
}

const props = defineProps<StudioSearchModalProps>()

const emit = defineEmits<{
  close: []
  select: [hit: StudioSearchHit]
}>()

const query = ref('')
const activeIndex = ref(0)
const inputEl = ref<HTMLInputElement | null>(null)

const hits = computed(() => searchStudioCatalog(query.value, props.family))

watch(
  () => props.open,
  async (isOpen) => {
    if (isOpen) {
      query.value = ''
      activeIndex.value = 0
      await nextTick()
      inputEl.value?.focus()
    }
  },
)

watch(hits, () => {
  activeIndex.value = 0
})

function onSelect(hit: StudioSearchHit) {
  emit('select', hit)
  emit('close')
}

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (props.open) emit('close')
    return
  }
  if (!props.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('close')
  } else if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (hits.value.length) activeIndex.value = (activeIndex.value + 1) % hits.value.length
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (hits.value.length) activeIndex.value = (activeIndex.value - 1 + hits.value.length) % hits.value.length
  } else if (e.key === 'Enter' && hits.value[activeIndex.value]) {
    e.preventDefault()
    onSelect(hits.value[activeIndex.value])
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="search-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全局搜索 TwinUI 组件与样式"
      data-testid="studio-search-modal"
      @click.self="emit('close')"
    >
      <div class="search-dialog">
        <div class="search-head">
          <Search :size="16" class="search-head__icon" aria-hidden="true" />
          <input
            ref="inputEl"
            v-model="query"
            type="text"
            class="search-input"
            placeholder="输入中文名、组件名、样式名或编号（如：面板、TwinPanel、SP-P03、C10、wing-armada）"
            data-testid="studio-search-input"
          />
          <button type="button" class="search-close" aria-label="关闭搜索" @click="emit('close')">
            <X :size="16" />
          </button>
        </div>

        <div class="search-body">
          <div v-if="!hits.length" class="search-empty" data-testid="studio-search-empty">
            未找到匹配 “{{ query }}” 的组件、图表或样式编号。
          </div>

          <button
            v-for="(hit, idx) in hits"
            :key="hit.id"
            type="button"
            class="search-item"
            :class="{ 'search-item--active': idx === activeIndex }"
            :data-testid="`search-hit-${idx}`"
            @mouseenter="activeIndex = idx"
            @click="onSelect(hit)"
          >
            <div class="search-item__main">
              <div class="search-item__top">
                <strong>{{ hit.title }}</strong>
                <span
                  class="search-item__badge"
                  :class="hit.family === 'scientific-pro' ? 'search-item__badge--sp' : 'search-item__badge--hud'"
                >
                  {{ hit.badge }}
                </span>
              </div>
              <p>{{ hit.subtitle }}</p>
            </div>
            <ArrowRight :size="14" class="search-item__arrow" aria-hidden="true" />
          </button>
        </div>

        <div class="search-foot">
          <span>↑ ↓ 选择</span>
          <span>Enter 打开</span>
          <span>Esc 关闭</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.search-backdrop {
  position: fixed;
  inset: 0;
  z-index: 900;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 10vh;
}

.search-dialog {
  width: min(640px, 92vw);
  max-height: 74vh;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
  overflow: hidden;
  color: #0f172a;
  font-family: var(--twin-font-sans);
}

.search-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-bottom: 1px solid #e2e8f0;
}

.search-head__icon {
  color: #64748b;
  flex-shrink: 0;
}

.search-input {
  flex: 1 1 auto;
  border: 0;
  outline: none;
  font-size: 14px;
  color: #0f172a;
  background: transparent;
}

.search-close {
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #64748b;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.search-close:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.search-body {
  padding: 8px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.search-empty {
  padding: 28px 16px;
  text-align: center;
  font-size: 13px;
  color: #64748b;
}

.search-item {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  text-align: left;
  cursor: pointer;
}

.search-item--active {
  background: #f0f6ff;
  border-color: #bfdbfe;
}

.search-item__main {
  min-width: 0;
  flex: 1 1 auto;
}

.search-item__top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search-item__top strong {
  font-size: 13.5px;
  color: #0f172a;
}

.search-item__badge {
  padding: 1px 6px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 4px;
}

.search-item__badge--hud {
  background: #0f172a;
  color: #38bdf8;
}

.search-item__badge--sp {
  background: #e8f0fc;
  color: #245db5;
}

.search-item__main p {
  margin: 3px 0 0;
  font-size: 12px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.search-item__arrow {
  color: #94a3b8;
  flex-shrink: 0;
}

.search-item--active .search-item__arrow {
  color: #245db5;
}

.search-foot {
  padding: 8px 14px;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
  display: flex;
  gap: 16px;
  font-size: 11.5px;
  color: #64748b;
}
</style>
