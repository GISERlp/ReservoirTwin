<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Info, X } from '@lucide/vue'
import {
  TwinThemeCustomizer,
  enterIsolatedThemeSession,
  exitIsolatedThemeSession,
  setGlobalMotionMode,
  useReducedMotion,
  useTwinTheme,
} from '@twin-ui'
import './shared/docsControls.css'
import {
  STUDIO_CATEGORY_MAP,
  STUDIO_FAMILIES,
  buildStudioRoute,
  isValidStudioCategory,
  isValidStudioFamily,
} from './catalog/categories'
import { resolveFamilySwitchTarget } from './catalog/registry'
import type {
  StudioCategoryId,
  StudioComponentCategoryId,
  StudioFamilyId,
  StudioPreviewBackdrop,
  StudioSearchHit,
} from './catalog/types'
import StudioTopNav from './shell/StudioTopNav.vue'
import StudioSidebar from './shell/StudioSidebar.vue'
import StudioSearchModal from './shell/StudioSearchModal.vue'
import SeriesOverviewView from './shared/SeriesOverviewView.vue'
import GuidesView from './shared/GuidesView.vue'
import IndustrialCategoryView from './families/industrial-hud/IndustrialCategoryView.vue'
import ScientificCategoryView from './families/scientific-pro/ScientificCategoryView.vue'

const route = useRoute()
const router = useRouter()

// Strictly decoupled per-family theme stores: Industrial HUD and Scientific Pro never couple
const globalTheme = useTwinTheme()
const industrialTheme = useTwinTheme('industrial-hud')
const scientificTheme = useTwinTheme('scientific-pro')
const { isReducedMotion } = useReducedMotion()

// Enter isolated Studio theme session synchronously BEFORE route watchers fire,
// guaranteeing direct visits to /dev/twin-ui/scientific-pro/* never overwrite formal business storage.
enterIsolatedThemeSession()

const themeDrawerOpen = ref(false)
const searchOpen = ref(false)
const backdropIndex = ref(0)
const fallbackNotice = ref<string | null>(null)
const mainScrollEl = ref<HTMLElement | null>(null)

// Derive route state directly from URL (/dev/twin-ui/:family/:category/:component?)
const activeFamily = computed<StudioFamilyId>(() => {
  const raw = route.params.family
  return isValidStudioFamily(raw) ? raw : 'industrial-hud'
})

const activeCategory = computed<StudioCategoryId>(() => {
  const raw = route.params.category
  return isValidStudioCategory(raw) ? raw : 'overview'
})

const activeComponentSlug = computed<string | undefined>(() => {
  const raw = route.params.component
  return typeof raw === 'string' && raw.length > 0 ? decodeURIComponent(raw) : undefined
})

const activeFamilyTokens = computed(() =>
  activeFamily.value === 'scientific-pro'
    ? scientificTheme.tokens.value
    : industrialTheme.tokens.value,
)

// Family-exclusive backdrop cycles: Industrial HUD ONLY uses dark engineering stages;
// Scientific Pro ONLY uses scientific light/cartographic stages.
const HUD_BACKDROPS: readonly { id: StudioPreviewBackdrop; label: string }[] = [
  { id: 'deep-console', label: '深空控制台' },
  { id: 'dark-contrast', label: '深色地图' },
  { id: 'grid-radar', label: '工程网格' },
]

const SP_BACKDROPS: readonly { id: StudioPreviewBackdrop; label: string }[] = [
  { id: 'workspace-gray', label: '浅灰工作区' },
  { id: 'paper-white', label: '纯白纸面' },
  { id: 'light-vector', label: '浅色地图' },
]

const activeBackdrops = computed(() =>
  activeFamily.value === 'scientific-pro' ? SP_BACKDROPS : HUD_BACKDROPS,
)

const globalStageBackdrop = computed<StudioPreviewBackdrop>(
  () => activeBackdrops.value[backdropIndex.value % activeBackdrops.value.length].id,
)

const backdropLabel = computed(
  () => activeBackdrops.value[backdropIndex.value % activeBackdrops.value.length].label,
)

function cycleBackdrop() {
  backdropIndex.value = (backdropIndex.value + 1) % activeBackdrops.value.length
}

function toggleMotionMode() {
  setGlobalMotionMode(isReducedMotion.value ? 'full' : 'reduced')
}

function navigateTo(family: StudioFamilyId, category: StudioCategoryId, componentSlug?: string) {
  fallbackNotice.value = null
  const target = buildStudioRoute(family, category, componentSlug)
  if (route.fullPath !== target) {
    router.push(target)
  }
  mainScrollEl.value?.scrollTo({ top: 0 })
}

function handleSwitchFamily(targetFamily: StudioFamilyId) {
  if (targetFamily === activeFamily.value) return
  backdropIndex.value = 0
  const resolution = resolveFamilySwitchTarget(targetFamily, activeCategory.value, activeComponentSlug.value)
  fallbackNotice.value = resolution.fallbackNotice
  globalTheme.setTwinFamily(targetFamily)
  router.push(resolution.routePath)
  mainScrollEl.value?.scrollTo({ top: 0 })
}

function handleSelectCategory(category: StudioCategoryId) {
  navigateTo(activeFamily.value, category)
}

function handleSelectComponent(category: StudioComponentCategoryId, slug: string | undefined) {
  navigateTo(activeFamily.value, category, slug)
}

function handleSearchSelect(hit: StudioSearchHit) {
  fallbackNotice.value = null
  if (hit.family !== activeFamily.value) {
    backdropIndex.value = 0
    globalTheme.setTwinFamily(hit.family)
  }
  router.push(hit.routePath)
  mainScrollEl.value?.scrollTo({ top: 0 })
}

// Keep URL canonical & active family synced whenever URL changes (direct visit, reload, Back/Forward)
watch(
  [() => route.params.family, () => route.params.category],
  ([rawFam, rawCat]) => {
    const validFam = isValidStudioFamily(rawFam)
    const validCat = isValidStudioCategory(rawCat)
    if (!validFam || !validCat) {
      const fam: StudioFamilyId = validFam ? rawFam : 'industrial-hud'
      const cat: StudioCategoryId = validCat ? rawCat : 'overview'
      router.replace(buildStudioRoute(fam, cat))
      return
    }
    if (globalTheme.family.value !== rawFam) {
      backdropIndex.value = 0
      globalTheme.setTwinFamily(rawFam)
    }
    if (typeof document !== 'undefined') {
      const famName = STUDIO_FAMILIES[rawFam].name
      const catName = STUDIO_CATEGORY_MAP[rawCat].label
      document.title = `${catName} · ${famName} | TwinUI Studio`
    }
  },
  { immediate: true },
)

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchOpen.value = !searchOpen.value
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  exitIsolatedThemeSession()
})
</script>

<template>
  <div class="docs-shell" data-testid="twin-ui-studio" :data-studio-family="activeFamily">
    <!-- Pure White Documentation Top Bar (decoupled from preview theme!) -->
    <StudioTopNav
      :family="activeFamily"
      :active-category="activeCategory"
      :theme-drawer-open="themeDrawerOpen"
      :is-reduced-motion="isReducedMotion"
      :backdrop-label="backdropLabel"
      :theme-label="activeFamilyTokens.label"
      @switch-family="handleSwitchFamily"
      @navigate="handleSelectCategory"
      @open-search="searchOpen = true"
      @toggle-theme-drawer="themeDrawerOpen = !themeDrawerOpen"
      @toggle-motion="toggleMotionMode"
      @cycle-backdrop="cycleBackdrop"
    />

    <!-- Pure White Family-Isolated Preview Theme Drawer (NEVER switches with preview theme!) -->
    <div v-if="themeDrawerOpen" class="docs-theme-drawer" data-testid="studio-theme-drawer">
      <div class="docs-theme-drawer__inner">
        <TwinThemeCustomizer
          :family="activeFamily"
          appearance="docs-light"
          compact
        />
      </div>
    </div>

    <!-- Main Documentation Body: Semantic Sidebar + Content Stage -->
    <div class="docs-workspace">
      <StudioSidebar
        :family="activeFamily"
        :active-category="activeCategory"
        :active-component-slug="activeComponentSlug"
        @select-category="handleSelectCategory"
        @select-component="handleSelectComponent"
      />

      <main ref="mainScrollEl" class="docs-main studio-main" data-testid="studio-main-content">
        <!-- Cross-family graceful fallback notice -->
        <div v-if="fallbackNotice" class="docs-notice" role="status" data-testid="studio-fallback-notice">
          <Info :size="15" aria-hidden="true" />
          <span>{{ fallbackNotice }}</span>
          <button type="button" class="docs-notice__close" aria-label="关闭提示" @click="fallbackNotice = null">
            <X :size="14" />
          </button>
        </div>

        <div class="docs-container">
          <SeriesOverviewView
            v-if="activeCategory === 'overview'"
            :family="activeFamily"
            @navigate="(cat, slug) => navigateTo(activeFamily, cat, slug)"
            @switch-family="handleSwitchFamily"
          />

          <GuidesView
            v-else-if="activeCategory === 'guides'"
            :family="activeFamily"
          />

          <ScientificCategoryView
            v-else-if="activeFamily === 'scientific-pro'"
            :category="activeCategory"
            :component-slug="activeComponentSlug"
            @navigate-overview="handleSelectCategory('overview')"
            @select-component="(slug) => handleSelectComponent(activeCategory as StudioComponentCategoryId, slug)"
          />

          <IndustrialCategoryView
            v-else
            :category="activeCategory"
            :component-slug="activeComponentSlug"
            :backdrop="globalStageBackdrop"
            @navigate-overview="handleSelectCategory('overview')"
            @select-component="(slug) => handleSelectComponent(activeCategory as StudioComponentCategoryId, slug)"
          />
        </div>
      </main>
    </div>

    <!-- Instant Global Search Modal (Ctrl+K) -->
    <StudioSearchModal
      :open="searchOpen"
      :family="activeFamily"
      @close="searchOpen = false"
      @select="handleSearchSelect"
    />
  </div>
</template>

<style scoped>
.docs-shell {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #ffffff;
  color: #0f172a;
  font-family: var(--twin-font-sans);
  overflow: hidden;
}

.docs-theme-drawer {
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08);
  z-index: 35;
}

.docs-theme-drawer__inner {
  max-width: 1560px;
  margin: 0 auto;
  padding: 16px 24px;
}

.docs-workspace {
  flex: 1 1 auto;
  display: flex;
  min-height: 0;
  overflow: hidden;
}

.docs-main {
  flex: 1 1 auto;
  min-width: 0;
  overflow-y: auto;
  background: #ffffff;
  padding: 24px 28px 40px;
  scrollbar-width: thin;
  scrollbar-color: #cbd5e1 transparent;
}

.docs-notice {
  margin-bottom: 16px;
  padding: 10px 14px;
  border-radius: 8px;
  background: #eff6ff;
  border: 1px solid #bfdbfe;
  color: #1e3a8a;
  font-size: 13px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.docs-notice span {
  flex: 1 1 auto;
}

.docs-notice__close {
  border: 0;
  background: transparent;
  color: #1e3a8a;
  cursor: pointer;
  display: inline-flex;
  padding: 2px;
}

.docs-container {
  max-width: 1560px;
  margin: 0 auto;
}

@media (max-width: 1366px) {
  .docs-main {
    padding: 18px 20px 32px;
  }
}
</style>
