<script setup lang="ts">
import { computed } from 'vue'
import { STUDIO_CATEGORIES, STUDIO_FAMILIES } from '../catalog/categories'
import { getCategoryComponents, getCategoryCountBadge, getFamilyComponents } from '../catalog/registry'
import type { StudioCategoryId, StudioComponentCategoryId, StudioFamilyId } from '../catalog/types'

export interface StudioSidebarProps {
  family: StudioFamilyId
  activeCategory: StudioCategoryId
  activeComponentSlug?: string
}

const props = defineProps<StudioSidebarProps>()

const emit = defineEmits<{
  'select-category': [category: StudioCategoryId]
  'select-component': [category: StudioComponentCategoryId, slug: string]
}>()

const familyMeta = computed(() => STUDIO_FAMILIES[props.family])
const totalFamilyComponents = computed(() => getFamilyComponents(props.family).length)

const groupedCategories = computed(() => {
  const order: Array<'start' | 'structure' | 'data' | 'spatial' | 'system'> = [
    'start',
    'structure',
    'data',
    'spatial',
    'system',
  ]
  return order.map((g) => {
    const items = STUDIO_CATEGORIES.filter((c) => c.group === g)
    return {
      id: g,
      label: items[0]?.groupLabel ?? g,
      items: items.map((cat) => {
        const comps =
          cat.id === 'overview' || cat.id === 'guides'
            ? []
            : getCategoryComponents(props.family, cat.id)
        return {
          ...cat,
          badge: getCategoryCountBadge(props.family, cat.id),
          components: comps,
        }
      }),
    }
  })
})
</script>

<template>
  <aside class="docs-sidebar" aria-label="TwinUI 组件目录" data-testid="studio-sidebar">
    <div class="docs-sidebar__family-banner" :class="`docs-sidebar__family-banner--${family}`">
      <div class="docs-sidebar__family-head">
        <strong>{{ familyMeta.name }}</strong>
        <span class="docs-sidebar__count">{{ totalFamilyComponents }} 组件</span>
      </div>
      <p>{{ familyMeta.cnLabel }} · {{ familyMeta.tagline }}</p>
    </div>

    <nav class="docs-sidebar__nav">
      <div v-for="group in groupedCategories" :key="group.id" class="docs-nav-group">
        <div class="docs-nav-group__title">{{ group.label }}</div>

        <div v-for="item in group.items" :key="item.id" class="docs-nav-entry">
          <button
            type="button"
            class="docs-nav-item"
            :class="{ 'docs-nav-item--active': activeCategory === item.id }"
            :data-testid="`studio-nav-${item.id}`"
            :data-legacy-nav="item.legacyTestId"
            @click="emit('select-category', item.id)"
          >
            <span class="docs-nav-item__label">{{ item.label }}</span>
            <span v-if="item.badge" class="docs-nav-item__badge">{{ item.badge }}</span>
          </button>

          <!-- Indented individual component links when category has 2+ distinct components -->
          <div
            v-if="item.components.length > 1 && activeCategory === item.id"
            class="docs-sub-list"
            :data-testid="`studio-sublist-${item.id}`"
          >
            <button
              v-for="comp in item.components"
              :key="comp.slug"
              type="button"
              class="docs-sub-item"
              :class="{ 'docs-sub-item--active': activeComponentSlug === comp.slug }"
              :data-testid="`studio-subnav-${comp.slug}`"
              @click="emit('select-component', comp.category, comp.slug)"
            >
              <span>{{ comp.name }}</span>
            </button>
          </div>
        </div>
      </div>
    </nav>
  </aside>
</template>

<style scoped>
.docs-sidebar {
  width: 248px;
  min-width: 248px;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #f8fafc;
  border-right: 1px solid #e2e8f0;
  color: #0f172a;
  font-family: var(--twin-font-sans);
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}

.docs-sidebar__family-banner {
  margin: 12px 12px 6px;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
}

.docs-sidebar__family-banner--industrial-hud {
  background: #ffffff;
  border-color: #cbd5e1;
  border-left: 3px solid #0284c7;
  color: #0f172a;
}

.docs-sidebar__family-banner--industrial-hud p {
  color: #64748b;
}

.docs-sidebar__family-banner--industrial-hud .docs-sidebar__count {
  background: #e0f2fe;
  color: #0369a1;
  border-color: #bae6fd;
}

.docs-sidebar__family-banner--scientific-pro {
  background: #ffffff;
  border-color: #dbeafe;
  border-left: 3px solid #245db5;
  color: #0f172a;
}

.docs-sidebar__family-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.docs-sidebar__family-head strong {
  font-size: 13px;
  font-weight: 700;
}

.docs-sidebar__count {
  padding: 1px 6px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 999px;
  background: #e8f0fc;
  color: #245db5;
  border: 1px solid #bfdbfe;
}

.docs-sidebar__family-banner p {
  margin: 4px 0 0;
  font-size: 11.5px;
  line-height: 16px;
  color: #64748b;
}

.docs-sidebar__nav {
  padding: 8px 10px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.docs-nav-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.docs-nav-group__title {
  padding: 2px 10px 4px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #64748b;
  text-transform: uppercase;
}

.docs-nav-entry {
  display: flex;
  flex-direction: column;
}

.docs-nav-item {
  width: 100%;
  height: 34px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #334155;
  font-size: 13px;
  font-weight: 500;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
  text-align: left;
  transition: background-color 120ms ease, color 120ms ease;
}

.docs-nav-item:hover {
  background: #eef2f6;
  color: #0f172a;
}

.docs-nav-item--active {
  background: #e8f0fc;
  color: #245db5;
  font-weight: 600;
}

.docs-nav-item__label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.docs-nav-item__badge {
  padding: 0 6px;
  height: 18px;
  line-height: 18px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 999px;
  background: #e2e8f0;
  color: #475569;
  flex-shrink: 0;
}

.docs-nav-item--active .docs-nav-item__badge {
  background: #dbeafe;
  color: #1d4ed8;
}

.docs-sub-list {
  margin: 2px 0 4px 12px;
  padding-left: 8px;
  border-left: 1px solid #cbd5e1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.docs-sub-item {
  width: 100%;
  padding: 5px 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: #475569;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.docs-sub-item:hover {
  background: #eef2f6;
  color: #0f172a;
}

.docs-sub-item--active {
  background: #eff6ff;
  color: #245db5;
  font-weight: 600;
}

@media (max-width: 1280px) {
  .docs-sidebar {
    width: 212px;
    min-width: 212px;
  }
}
</style>
