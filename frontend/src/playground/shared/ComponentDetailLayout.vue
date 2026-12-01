<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Check, Link2 } from '@lucide/vue'
import { REVIEW_STATUS_META, TwinStyleScope, useTwinTheme } from '@twin-ui'
import { STUDIO_CATEGORY_MAP, STUDIO_FAMILIES } from '../catalog/categories'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import CodeSnippetViewer from './CodeSnippetViewer.vue'
import ApiDocTable from './ApiDocTable.vue'

export interface ComponentDetailLayoutProps {
  entry: StudioComponentEntry
  snippet?: string
  fullSfc?: string
  extraCodeLabel?: string
  extraCode?: string
  backdrop?: StudioPreviewBackdrop
  hideStageWrap?: boolean
}

const props = withDefaults(defineProps<ComponentDetailLayoutProps>(), {
  snippet: undefined,
  fullSfc: undefined,
  extraCodeLabel: '',
  extraCode: '',
  backdrop: undefined,
  hideStageWrap: false,
})

const emit = defineEmits<{
  'select-variant': [code: string]
  'navigate-category': []
  'navigate-overview': []
}>()

// Strictly independent per-family theme stores: Industrial HUD & Scientific Pro never couple
const industrialTheme = useTwinTheme('industrial-hud')
const scientificTheme = useTwinTheme('scientific-pro')

const activeFamilyStore = computed(() =>
  props.entry.family === 'scientific-pro' ? scientificTheme : industrialTheme,
)

const previewTheme = computed(() => activeFamilyStore.value.themeName.value)
const previewDensity = computed(() => activeFamilyStore.value.density.value)
const previewOverrides = computed(() => activeFamilyStore.value.overrides.value)

const activeDocTab = ref<'code' | 'api'>('code')
const linkCopied = ref(false)
const localBackdrop = ref<StudioPreviewBackdrop | null>(null)

// Family-exclusive preview backdrops:
// Industrial HUD ONLY uses dark engineering stages (zero white/light stages)
// Scientific Pro ONLY uses scientific light/cartographic stages (+ dark map contrast check)
const HUD_BACKDROP_OPTIONS: { id: StudioPreviewBackdrop; label: string }[] = [
  { id: 'deep-console', label: '深空控制台' },
  { id: 'dark-contrast', label: '深色地图' },
  { id: 'grid-radar', label: '工程网格' },
]

const SP_BACKDROP_OPTIONS: { id: StudioPreviewBackdrop; label: string }[] = [
  { id: 'workspace-gray', label: '浅灰工作区' },
  { id: 'paper-white', label: '纯白纸面' },
  { id: 'light-vector', label: '浅色地图' },
  { id: 'dark-contrast', label: '深色底图' },
]

const backdropOptions = computed(() =>
  props.entry.family === 'scientific-pro' ? SP_BACKDROP_OPTIONS : HUD_BACKDROP_OPTIONS,
)

watch(
  () => props.entry.family,
  () => {
    localBackdrop.value = null
  },
)

const effectiveBackdrop = computed<StudioPreviewBackdrop>(() => {
  const allowedIds = new Set(backdropOptions.value.map((o) => o.id))
  if (localBackdrop.value && allowedIds.has(localBackdrop.value)) return localBackdrop.value
  if (props.backdrop && allowedIds.has(props.backdrop)) return props.backdrop
  return STUDIO_FAMILIES[props.entry.family].defaultBackdrop
})

const familyLabel = computed(() => STUDIO_FAMILIES[props.entry.family].name)
const categoryLabel = computed(() => STUDIO_CATEGORY_MAP[props.entry.category]?.label ?? props.entry.category)
const statusMeta = computed(() => REVIEW_STATUS_META[props.entry.reviewStatus])

async function copyShareUrl() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    linkCopied.value = true
    setTimeout(() => {
      linkCopied.value = false
    }, 1500)
  } catch {
    linkCopied.value = false
  }
}
</script>

<template>
  <article class="comp-detail" :data-testid="`component-detail-${entry.slug}`">
    <!-- Website Page Header: Breadcrumb, Title, Status & Use Cases (ALWAYS pure white website style) -->
    <header class="comp-detail__head">
      <div class="comp-detail__crumbs">
        <button type="button" class="crumb-btn" @click="emit('navigate-overview')">{{ familyLabel }}</button>
        <span>/</span>
        <button type="button" class="crumb-btn" @click="emit('navigate-category')">{{ categoryLabel }}</button>
        <span>/</span>
        <strong>{{ entry.component }}</strong>
      </div>

      <div class="comp-detail__title-row">
        <div class="comp-detail__titles">
          <h1>{{ entry.name }}</h1>
          <code class="comp-symbol">{{ entry.component }}</code>
          <span class="comp-status" :class="`comp-status--${entry.reviewStatus.toLowerCase()}`">
            {{ statusMeta.label }}
          </span>
        </div>

        <button
          type="button"
          class="share-btn"
          data-testid="component-copy-link-btn"
          @click="copyShareUrl"
        >
          <Check v-if="linkCopied" :size="13" />
          <Link2 v-else :size="13" />
          <span>{{ linkCopied ? '链接已复制' : '复制组件链接' }}</span>
        </button>
      </div>

      <p class="comp-detail__summary">{{ entry.summary }}</p>

      <div class="comp-detail__usecases">
        <span class="usecase-label">适用场景：</span>
        <span v-for="uc in entry.useCases" :key="uc" class="usecase-chip">{{ uc }}</span>
      </div>
    </header>

    <!-- Website-Level Interactive Controls Card (OUTSIDE live preview, ALWAYS pure white docs style!) -->
    <section
      v-if="$slots.controls"
      class="comp-detail__controls"
      data-testid="component-configurator"
    >
      <div class="controls-bar">
        <span class="controls-bar__title">交互配置与样板选择</span>
        <span class="controls-bar__hint">网站控件固定白色风格，修改仅作用于下方实时预览</span>
      </div>
      <div class="controls-body">
        <slot name="controls" />
      </div>
    </section>

    <!-- Live Interactive Preview Box (ONLY this inner TwinStyleScope switches with family theme!) -->
    <section class="comp-detail__playground">
      <div class="playground-bar">
        <div class="playground-bar__left">
          <span class="playground-title">实时交互预览</span>
          <span class="playground-theme-tag">
            作用域：{{ entry.family }} / {{ previewTheme }}
          </span>
        </div>
        <div class="playground-bar__right" role="group" aria-label="预览测试底板">
          <button
            v-for="bp in backdropOptions"
            :key="bp.id"
            type="button"
            class="bp-btn"
            :class="{ 'bp-btn--active': effectiveBackdrop === bp.id }"
            @click="localBackdrop = bp.id"
          >
            {{ bp.label }}
          </button>
        </div>
      </div>

      <div
        v-if="!hideStageWrap"
        class="playground-stage"
        :class="`playground-stage--${effectiveBackdrop}`"
        data-testid="component-preview-stage"
      >
        <TwinStyleScope
          :theme="previewTheme"
          :family="entry.family"
          :density="previewDensity"
          :overrides="previewOverrides"
          class="playground-scope"
        >
          <slot />
        </TwinStyleScope>
      </div>
      <div v-else data-testid="component-preview-stage">
        <TwinStyleScope
          :theme="previewTheme"
          :family="entry.family"
          :density="previewDensity"
          :overrides="previewOverrides"
        >
          <slot />
        </TwinStyleScope>
      </div>

      <!-- Optional secondary gallery slot (all variants showcase) -->
      <div
        v-if="$slots.gallery"
        class="playground-gallery"
        :class="`playground-gallery--${entry.family}`"
      >
        <TwinStyleScope
          :theme="previewTheme"
          :family="entry.family"
          :density="previewDensity"
          :overrides="previewOverrides"
        >
          <slot name="gallery" />
        </TwinStyleScope>
      </div>
    </section>

    <!-- Supported Variants Quick Reference -->
    <section v-if="entry.variants.length > 1" class="comp-detail__variants">
      <h3>已支持样式变体（{{ entry.variants.length }}）</h3>
      <div class="variant-grid">
        <button
          v-for="v in entry.variants"
          :key="v.code"
          type="button"
          class="variant-pill"
          @click="emit('select-variant', v.code)"
        >
          <div class="variant-pill__head">
            <code>{{ v.code }}</code>
            <span v-if="v.experimental" class="variant-exp">实验性</span>
          </div>
          <strong>{{ v.name }}</strong>
          <span v-if="v.description" class="variant-pill__desc">{{ v.description }}</span>
        </button>
      </div>
    </section>

    <!-- Code & Granular API Documentation Tabs -->
    <section class="comp-detail__docs">
      <div class="doc-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="doc-tab"
          :class="{ 'doc-tab--active': activeDocTab === 'code' }"
          :aria-selected="activeDocTab === 'code'"
          data-testid="detail-tab-code"
          @click="activeDocTab = 'code'"
        >
          代码示例与完整 SFC
        </button>
        <button
          type="button"
          role="tab"
          class="doc-tab"
          :class="{ 'doc-tab--active': activeDocTab === 'api' }"
          :aria-selected="activeDocTab === 'api'"
          data-testid="detail-tab-api"
          @click="activeDocTab = 'api'"
        >
          Props / Events / Slots / API 文档
        </button>
      </div>

      <div class="doc-pane">
        <CodeSnippetViewer
          v-if="activeDocTab === 'code'"
          :snippet="snippet ?? entry.api.snippet"
          :full-sfc="fullSfc ?? entry.api.fullSfc"
          :extra-tab-label="extraCodeLabel"
          :extra-tab-code="extraCode"
        />
        <ApiDocTable v-else :entry="entry" />
      </div>
    </section>
  </article>
</template>

<style scoped>
.comp-detail {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: #0f172a;
}

.comp-detail__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid #e2e8f0;
}

.comp-detail__crumbs {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #64748b;
}

.crumb-btn {
  border: 0;
  padding: 0;
  background: transparent;
  color: #475569;
  font-size: 12px;
  cursor: pointer;
}

.crumb-btn:hover {
  color: #245db5;
  text-decoration: underline;
}

.comp-detail__crumbs strong {
  color: #0f172a;
  font-weight: 600;
}

.comp-detail__title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.comp-detail__titles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.comp-detail__titles h1 {
  margin: 0;
  font-size: 22px;
  line-height: 30px;
  font-weight: 700;
  color: #0f172a;
}

.comp-symbol {
  padding: 2px 8px;
  border-radius: 5px;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  font-weight: 600;
  color: #245db5;
}

.comp-status {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 11.5px;
  font-weight: 600;
}

.comp-status--approved {
  background: #e8f5ed;
  color: #16734a;
}

.comp-status--reviewing {
  background: #fff4db;
  color: #955b12;
}

.comp-status--candidate {
  background: #e8f0fc;
  color: #245db5;
}

.share-btn {
  height: 30px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.share-btn:hover {
  border-color: #245db5;
  color: #245db5;
}

.comp-detail__summary {
  margin: 0;
  font-size: 14px;
  line-height: 22px;
  color: #475569;
}

.comp-detail__usecases {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

.usecase-label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
}

.usecase-chip {
  padding: 2px 8px;
  border-radius: 4px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 12px;
  color: #334155;
}

/* Website-level pure white interactive controls card */
.comp-detail__controls {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  overflow: hidden;
}

.controls-bar {
  padding: 8px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.controls-bar__title {
  font-size: 12.5px;
  font-weight: 700;
  color: #0f172a;
}

.controls-bar__hint {
  font-size: 11.5px;
  color: #64748b;
}

.controls-body {
  padding: 12px 14px;
  background: #ffffff;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 16px;
}

.comp-detail__playground {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  background: #ffffff;
}

.playground-bar {
  padding: 8px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.playground-bar__left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.playground-title {
  font-size: 12.5px;
  font-weight: 700;
  color: #0f172a;
}

.playground-theme-tag {
  font-family: var(--twin-font-mono);
  font-size: 11px;
  color: #64748b;
}

.playground-bar__right {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}

.bp-btn {
  height: 24px;
  padding: 0 8px;
  border: 1px solid #e2e8f0;
  border-radius: 4px;
  background: #ffffff;
  color: #475569;
  font-size: 11.5px;
  cursor: pointer;
}

.bp-btn:hover {
  border-color: #94a3b8;
  color: #0f172a;
}

.bp-btn--active {
  border-color: #245db5;
  background: #e8f0fc;
  color: #245db5;
  font-weight: 600;
}

.playground-stage {
  padding: 20px;
  min-height: 140px;
}

.playground-stage--workspace-gray {
  background: #f5f6f8;
}

.playground-stage--paper-white {
  background: #ffffff;
}

.playground-stage--light-vector {
  background:
    linear-gradient(rgba(36, 93, 181, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(36, 93, 181, 0.06) 1px, transparent 1px),
    linear-gradient(135deg, #e7edf5 0%, #dbe5f0 100%);
  background-size: 28px 28px, 28px 28px, 100% 100%;
}

.playground-stage--dark-contrast {
  background:
    linear-gradient(rgba(148, 163, 184, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148, 163, 184, 0.08) 1px, transparent 1px),
    linear-gradient(135deg, #16202e 0%, #24364e 100%);
  background-size: 28px 28px, 28px 28px, 100% 100%;
}

.playground-stage--deep-console {
  background:
    radial-gradient(circle at 20% 0%, rgba(0, 216, 255, 0.08), transparent 48%),
    #0b1220;
}

.playground-stage--grid-radar {
  background:
    linear-gradient(rgba(0, 216, 255, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 216, 255, 0.06) 1px, transparent 1px),
    #09111d;
  background-size: 24px 24px;
}

.playground-scope {
  width: 100%;
}

.playground-gallery {
  padding: 16px 20px;
  border-top: 1px solid #e2e8f0;
  background: #f8fafc;
}

.playground-gallery--industrial-hud {
  border-top-color: #1e293b;
  background: #0d1626;
}

.comp-detail__variants h3 {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.variant-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 8px;
}

.variant-pill {
  padding: 9px 11px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #ffffff;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 3px;
  cursor: pointer;
}

.variant-pill:hover {
  border-color: #245db5;
  background: #f8fbff;
}

.variant-pill__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.variant-pill code {
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  font-weight: 700;
  color: #245db5;
}

.variant-exp {
  padding: 0 5px;
  font-size: 10px;
  border-radius: 3px;
  background: #fff4db;
  color: #955b12;
  font-weight: 600;
}

.variant-pill strong {
  font-size: 12.5px;
  color: #0f172a;
}

.variant-pill__desc {
  font-size: 11.5px;
  line-height: 16px;
  color: #64748b;
}

.comp-detail__docs {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  overflow: hidden;
}

.doc-tabs {
  display: flex;
  gap: 4px;
  padding: 8px 12px 0;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.doc-tab {
  padding: 8px 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: #64748b;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.doc-tab:hover {
  color: #0f172a;
}

.doc-tab--active {
  color: #245db5;
  border-bottom-color: #245db5;
  background: #ffffff;
  border-radius: 6px 6px 0 0;
}

.doc-pane {
  padding: 16px;
}
</style>
