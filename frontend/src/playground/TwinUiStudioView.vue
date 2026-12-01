<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Info, X } from '@lucide/vue'
import {
  TwinStyleScope,
  TwinThemeCustomizer,
  enterIsolatedThemeSession,
  exitIsolatedThemeSession,
  setGlobalMotionMode,
  useReducedMotion,
  useTwinTheme,
  type TwinThemeName,
} from '@twin-ui'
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

type GlobalBackdropCycle = 'dark' | 'light' | 'map'

const route = useRoute()
const router = useRouter()

const {
  family: themeFamily,
  themeName,
  density,
  overrides,
  tokens,
  setTwinFamily,
} = useTwinTheme()
const { isReducedMotion } = useReducedMotion()

// Enter isolated Studio theme session synchronously BEFORE route watchers fire,
// guaranteeing direct visits to /dev/twin-ui/scientific-pro/* never overwrite formal business storage.
enterIsolatedThemeSession()

const themeDrawerOpen = ref(false)
const searchOpen = ref(false)
const backdropCycle = ref<GlobalBackdropCycle>('dark')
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

const lightBackdrop = computed(() => backdropCycle.value === 'light')

const globalStageBackdrop = computed<StudioPreviewBackdrop>(() => {
  if (backdropCycle.value === 'light') return 'light-vector'
  if (backdropCycle.value === 'map') return 'dark-contrast'
  return STUDIO_FAMILIES[activeFamily.value].defaultBackdrop
})

const backdropLabel = computed(() => {
  if (backdropCycle.value === 'light') return '亮色底板'
  if (backdropCycle.value === 'map') return '地图底板'
  return '默认底板'
})

const drawerScopeTheme = computed<TwinThemeName>(() => {
  if (activeFamily.value === 'scientific-pro') {
    return themeName.value === 'scientific-pro-blue' ? themeName.value : 'scientific-pro-blue'
  }
  return themeName.value === 'scientific-pro-blue' ? 'industrial-hud' : themeName.value
})

function cycleBackdrop() {
  backdropCycle.value =
    backdropCycle.value === 'dark' ? 'light' : backdropCycle.value === 'light' ? 'map' : 'dark'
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
  const resolution = resolveFamilySwitchTarget(targetFamily, activeCategory.value, activeComponentSlug.value)
  fallbackNotice.value = resolution.fallbackNotice
  setTwinFamily(targetFamily)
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
  if (hit.family !== themeFamily.value) {
    setTwinFamily(hit.family)
  }
  router.push(hit.routePath)
  mainScrollEl.value?.scrollTo({ top: 0 })
}

// Keep URL canonical & theme family synced whenever URL changes (direct visit, reload, Back/Forward)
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
    if (themeFamily.value !== rawFam) {
      setTwinFamily(rawFam)
    }
    if (typeof document !== 'undefined') {
      const famName = STUDIO_FAMILIES[rawFam].name
      const catName = STUDIO_CATEGORY_MAP[rawCat].label
      document.title = `${catName} · ${famName} | TwinUI Studio`
    }
  },
  { immediate: true },
)

// When user changes family inside TwinThemeCustomizer drawer, keep Studio URL & sidebar synced!
watch(themeFamily, (newFam) => {
  if (newFam !== activeFamily.value) {
    const res = resolveFamilySwitchTarget(newFam, activeCategory.value, activeComponentSlug.value)
    fallbackNotice.value = res.fallbackNotice
    router.push(res.routePath)
  }
})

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
    <!-- Clean Element-Plus-style Documentation Top Bar (decoupled from preview theme!) -->
    <StudioTopNav
      :family="activeFamily"
      :active-category="activeCategory"
      :theme-drawer-open="themeDrawerOpen"
      :is-reduced-motion="isReducedMotion"
      :backdrop-label="backdropLabel"
      :theme-label="tokens.label"
      @switch-family="handleSwitchFamily"
      @navigate="handleSelectCategory"
      @open-search="searchOpen = true"
      @toggle-theme-drawer="themeDrawerOpen = !themeDrawerOpen"
      @toggle-motion="toggleMotionMode"
      @cycle-backdrop="cycleBackdrop"
    />

    <!-- Collapsible Studio Preview Theme Drawer -->
    <div v-if="themeDrawerOpen" class="docs-theme-drawer" data-testid="studio-theme-drawer">
      <TwinStyleScope
        :theme="drawerScopeTheme"
        :family="activeFamily"
        :density="density"
        :overrides="overrides"
        class="docs-theme-drawer__scope"
        :class="activeFamily === 'scientific-pro' ? 'docs-theme-drawer__scope--light' : 'docs-theme-drawer__scope--dark'"
      >
        <TwinThemeCustomizer compact />
      </TwinStyleScope>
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
            :light-backdrop="lightBackdrop"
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
  border-bottom: 1px solid #cbd5e1;
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14);
  z-index: 35;
}

.docs-theme-drawer__scope {
  padding: 14px 20px;
}

.docs-theme-drawer__scope--dark {
  background: #0b1220;
}

.docs-theme-drawer__scope--light {
  background: #ffffff;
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
  color: #3b82f6;
  cursor: pointer;
  display: inline-flex;
  padding: 2px;
}

.docs-container {
  max-width: 1480px;
  margin: 0 auto;
  width: 100%;
}

@media (max-width: 1366px) {
  .docs-main {
    padding: 18px 18px 32px;
  }
}
</style>
