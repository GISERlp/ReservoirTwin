<script setup lang="ts">
import { computed, ref } from 'vue'
import { Cpu, Layers, Shield, Sparkles } from '@lucide/vue'
import {
  REVIEW_STATUS_META,
  TWIN_DIVIDER_STYLES,
  TWIN_PANEL_FRAMES,
  TWIN_TITLE_STYLES,
  TwinDivider,
  TwinPanel,
  TwinSectionTitle,
  TwinStatusTag,
  useTwinTheme,
  type TwinPanelFrameId,
  type TwinPanelVariant,
  type TwinTitleStyleId,
} from '@twin-ui'
import { generatePanelCode } from '../catalog/codegen'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import ComponentDetailLayout from '../shared/ComponentDetailLayout.vue'
import DocsSwitch from '../shared/DocsSwitch.vue'

defineProps<{
  entry: StudioComponentEntry
  backdrop?: StudioPreviewBackdrop
}>()

const emit = defineEmits<{
  'navigate-overview': []
}>()

const industrialTheme = useTwinTheme('industrial-hud')

const panelTitle = ref('流域态势核心监测面板')
const panelSubtitle = ref('边框 × 标题完全解耦组合')
const activeFrame = ref<TwinPanelFrameId>('P03')
const activeTitle = ref<TwinTitleStyleId>('T01')
const activeVariant = ref<TwinPanelVariant>('highlight')
const titleAlign = ref<'left' | 'center'>('left')
const cutCorner = ref(10)
const opacity = ref(0.92)
const collapsible = ref(true)
const collapsed = ref(false)
const loading = ref(false)
const empty = ref(false)
const animated = ref(true)

const selectedFrameMeta = computed(
  () => TWIN_PANEL_FRAMES.find((f) => f.id === activeFrame.value) ?? TWIN_PANEL_FRAMES[0],
)
const selectedTitleMeta = computed(
  () => TWIN_TITLE_STYLES.find((t) => t.id === activeTitle.value) ?? TWIN_TITLE_STYLES[0],
)

const liveCode = computed(() =>
  generatePanelCode({
    family: 'industrial-hud',
    theme: industrialTheme.themeName.value,
    title: panelTitle.value,
    frameStyle: activeFrame.value,
    titleStyle: activeTitle.value,
    widthPx: 360,
    opacity: opacity.value,
    collapsed: collapsed.value,
    loading: loading.value,
    empty: empty.value,
  }),
)

function onPickVariant(code: string) {
  if (TWIN_PANEL_FRAMES.some((f) => f.id === code)) {
    activeFrame.value = code as TwinPanelFrameId
  } else if (TWIN_TITLE_STYLES.some((t) => t.id === code)) {
    activeTitle.value = code as TwinTitleStyleId
  }
}
</script>

<template>
  <div data-testid="section-panels">
    <ComponentDetailLayout
      :entry="entry"
      :snippet="liveCode.snippet"
      :full-sfc="liveCode.fullSfc"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
      @select-variant="onPickVariant"
    >
      <!-- Pure White Website-Level Configurator (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-stack">
          <div class="docs-ctrl-row">
            <label class="docs-ctrl-field">
              <span>面板主标题</span>
              <input v-model="panelTitle" type="text" class="docs-ctrl-input" />
            </label>
            <label class="docs-ctrl-field">
              <span>可选副标题</span>
              <input v-model="panelSubtitle" type="text" class="docs-ctrl-input" />
            </label>
            <label class="docs-ctrl-field">
              <span>斜切角 {{ cutCorner }}px</span>
              <input v-model.number="cutCorner" type="range" min="0" max="16" step="1" class="docs-ctrl-range" />
            </label>
            <label class="docs-ctrl-field">
              <span>不透明度 {{ Math.round(opacity * 100) }}%</span>
              <input v-model.number="opacity" type="range" min="0.55" max="1" step="0.05" class="docs-ctrl-range" />
            </label>
          </div>

          <div class="docs-ctrl-field docs-ctrl-field--col">
            <span>选择面板边框（P01–P10）</span>
            <div class="docs-ctrl-chips">
              <button
                v-for="f in TWIN_PANEL_FRAMES"
                :key="f.id"
                type="button"
                class="docs-ctrl-btn"
                :class="{ 'docs-ctrl-btn--active': activeFrame === f.id }"
                :data-testid="`panel-frame-pick-${f.id}`"
                @click="activeFrame = f.id"
              >
                <b>{{ f.code }}</b>
                <span>{{ f.name }}</span>
              </button>
            </div>
          </div>

          <div class="docs-ctrl-field docs-ctrl-field--col">
            <span>选择标题装饰（T01–T08）</span>
            <div class="docs-ctrl-chips">
              <button
                v-for="t in TWIN_TITLE_STYLES"
                :key="t.id"
                type="button"
                class="docs-ctrl-btn"
                :class="{ 'docs-ctrl-btn--active': activeTitle === t.id }"
                :data-testid="`title-style-pick-${t.id}`"
                @click="activeTitle = t.id"
              >
                <b>{{ t.code }}</b>
                <span>{{ t.name }}</span>
              </button>
            </div>
          </div>

          <div class="docs-ctrl-row">
            <DocsSwitch v-model="collapsible" label="可折叠" />
            <DocsSwitch v-model="collapsed" label="折叠态" :disabled="!collapsible" />
            <DocsSwitch v-model="loading" label="加载态" />
            <DocsSwitch v-model="empty" label="空状态" />
            <DocsSwitch v-model="animated" label="边缘流光" />
            <button
              type="button"
              class="docs-ctrl-btn"
              @click="titleAlign = titleAlign === 'left' ? 'center' : 'left'"
            >
              对齐：{{ titleAlign === 'left' ? '左对齐' : '居中' }}
            </button>
          </div>
        </div>
      </template>

      <!-- Pure Live Industrial HUD Panel Preview ONLY -->
      <div class="panels-preview-stage">
        <div class="hero-panel-wrap">
          <TwinPanel
            :title="panelTitle"
            :subtitle="panelSubtitle"
            :variant="activeVariant"
            :frame-style="activeFrame"
            :title-style="activeTitle"
            :title-align="titleAlign"
            :cut-corner="cutCorner"
            :opacity="opacity"
            :collapsible="collapsible"
            v-model:collapsed="collapsed"
            :loading="loading"
            :empty="empty"
            :animated="animated"
            :badge="`${activeFrame} × ${activeTitle}`"
            interactive
            data-testid="panel-live-preview"
          >
            <template #icon><Shield :size="15" aria-hidden="true" /></template>
            <p class="preview-desc">
              当前组合：<strong>{{ selectedFrameMeta.code }} {{ selectedFrameMeta.name }}</strong>（{{ selectedFrameMeta.description }}）
              + <strong>{{ selectedTitleMeta.code }} {{ selectedTitleMeta.name }}</strong>。
            </p>
            <TwinDivider divider-style="D02" label="PRECISION SCALE · DEMO" spacing="sm" />
            <div class="preview-kv-row twin-tabular">
              <span>1:1 非拉伸 SVG 边框</span>
              <span>pointer-events: none</span>
              <span>4 套工业主题实时联动</span>
            </div>
            <template #footer>
              <div class="preview-foot">
                <span>支持折叠、加载骨架、空状态与任意业务插槽。</span>
                <TwinStatusTag
                  :status="REVIEW_STATUS_META[selectedFrameMeta.status].tone"
                  :label="REVIEW_STATUS_META[selectedFrameMeta.status].label"
                  compact
                />
              </div>
            </template>
          </TwinPanel>
        </div>

        <!-- Ten Panel Frames Matrix (P01–P10) -->
        <TwinDivider divider-style="D01" label="工业边框与面板容器全集（P01–P10）" spacing="md" />
        <div class="frames-gallery" data-testid="panel-frames-gallery">
          <div
            v-for="item in TWIN_PANEL_FRAMES"
            :key="item.id"
            class="frame-card-wrap"
            :data-testid="`panel-frame-card-${item.id}`"
            @click="activeFrame = item.id"
          >
            <TwinPanel
              :title="`${item.code} · ${item.name}`"
              :subtitle="item.category"
              :frame-style="item.id"
              :title-style="item.id === 'P08' ? 'T08' : item.id === 'P10' ? 'T07' : 'T01'"
              :cut-corner="item.recommendedCut"
              :opacity="item.defaultAlpha"
              :animated="animated && item.supportsPulse"
              :badge="item.code"
              collapsible
              interactive
            >
              <template #icon><Layers :size="14" aria-hidden="true" /></template>
              <p class="gallery-desc">{{ item.description }}</p>
              <template #footer>
                <div class="gallery-foot">
                  <span class="twin-tabular">{{ item.slug }}</span>
                  <TwinStatusTag :status="REVIEW_STATUS_META[item.status].tone" :label="item.status" compact />
                </div>
              </template>
            </TwinPanel>
          </div>
        </div>

        <!-- Eight Decoupled Title Decorations (T01–T08) + Four Dividers (D01–D04) -->
        <TwinDivider divider-style="D03" label="解耦面板标题装饰（T01–T08）与科技分割线（D01–D04）" spacing="md" />
        <div class="titles-and-dividers">
          <TwinPanel title="TwinSectionTitle 八款标题装饰" frame-style="P01" title-style="T04" badge="T01–T08">
            <div class="title-gallery" data-testid="title-styles-gallery">
              <div
                v-for="t in TWIN_TITLE_STYLES"
                :key="t.id"
                class="title-demo-item"
                :class="{ 'title-demo-item--active': activeTitle === t.id }"
                :data-testid="`title-card-${t.id}`"
                @click="activeTitle = t.id"
              >
                <TwinSectionTitle
                  :title="`${t.code} ${t.name}`"
                  :subtitle="t.description"
                  :title-style="t.id"
                  :align="t.id === 'T02' ? 'center' : 'left'"
                  :badge="t.category"
                  :animated="animated"
                  status="normal"
                  status-label="ONLINE"
                >
                  <template #icon><Cpu :size="14" aria-hidden="true" /></template>
                </TwinSectionTitle>
              </div>
            </div>
          </TwinPanel>

          <TwinPanel title="TwinDivider 四款工业分割线" frame-style="P01" title-style="T06" badge="D01–D04">
            <div class="divider-gallery" data-testid="divider-styles-gallery">
              <div v-for="d in TWIN_DIVIDER_STYLES" :key="d.id" class="divider-demo-item">
                <div class="divider-demo-meta">
                  <strong class="twin-tabular">{{ d.code }} · {{ d.name }}</strong>
                  <span>{{ d.description }}</span>
                </div>
                <TwinDivider :divider-style="d.id" :label="`${d.code} · ${d.name}`" spacing="sm" />
                <TwinDivider :divider-style="d.id" spacing="sm" />
              </div>
            </div>
            <template #footer>
              <span class="foot-tip">
                <Sparkles :size="12" aria-hidden="true" />
                所有标题与分割线均独立可复用，不与任意面板边框绑定。
              </span>
            </template>
          </TwinPanel>
        </div>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.panels-preview-stage {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hero-panel-wrap {
  max-width: 720px;
}

.preview-desc,
.gallery-desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--twin-color-muted);
}

.preview-kv-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11.5px;
  color: var(--twin-color-highlight);
}

.preview-kv-row span {
  padding: 2px 8px;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
}

.preview-foot,
.gallery-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}

.frames-gallery {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.frame-card-wrap {
  cursor: pointer;
}

.titles-and-dividers {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.9fr);
  gap: 14px;
  align-items: start;
}

.title-gallery {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.title-demo-item {
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
  background: rgba(var(--twin-color-canvas-rgb), 0.52);
  cursor: pointer;
  transition: border-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.title-demo-item--active {
  border-color: var(--twin-color-accent);
}

.divider-gallery {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.divider-demo-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.divider-demo-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 6px;
  font-size: 12px;
}

.divider-demo-meta strong {
  color: var(--twin-color-text);
}

.divider-demo-meta span {
  color: var(--twin-color-muted);
  font-size: 11.5px;
}

.foot-tip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

@media (max-width: 1280px) {
  .frames-gallery,
  .titles-and-dividers {
    grid-template-columns: 1fr;
  }
}
</style>
