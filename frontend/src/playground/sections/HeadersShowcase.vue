<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowLeft, Layers, Sparkles } from '@lucide/vue'
import {
  TWIN_HEADER_VARIANTS,
  TwinHeader,
  TwinStatusTag,
  useTwinTheme,
  type TwinHeaderFx,
  type TwinHeaderPulseMode,
  type TwinHeaderVariant,
} from '@twin-ui'
import { buildFullSfc } from '../catalog/codegen'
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

const title = ref('黄河上游智慧水库数字孪生平台')
const showBrandMark = ref(true)
const animated = ref(true)
const compact = ref(false)
const showLeftSlot = ref(true)
const fxMode = ref<TwinHeaderFx>('full')
const pulseMode = ref<TwinHeaderPulseMode>('single')
const categoryFilter = ref<'all' | 'wing-tech' | 'centered' | 'left-split'>('all')
const selectedVariant = ref<TwinHeaderVariant>('wing-armada')

const clockSec = ref(0)
let clockTimer: ReturnType<typeof setInterval> | null = null

const liveTimestamp = computed(() => {
  const baseMin = Math.floor(clockSec.value / 60) % 60
  const sec = clockSec.value % 60
  return `2026.12.01 11:${String(baseMin).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
})

onMounted(() => {
  clockTimer = setInterval(() => {
    if (fxMode.value === 'full' && animated.value) {
      clockSec.value += 1
    }
  }, 1000)
})

onBeforeUnmount(() => {
  if (clockTimer) clearInterval(clockTimer)
})

const fxOptions: { value: TwinHeaderFx; label: string }[] = [
  { value: 'none', label: '素雅 none' },
  { value: 'subtle', label: '立体 subtle' },
  { value: 'full', label: '满配 full' },
]

const pulseOptions: { value: TwinHeaderPulseMode; label: string }[] = [
  { value: 'single', label: '单向' },
  { value: 'symmetric', label: '对称' },
  { value: 'off', label: '关' },
]

function categoryTagStatus(category: 'wing-tech' | 'centered' | 'left-split') {
  if (category === 'wing-tech') return 'normal' as const
  if (category === 'centered') return 'demo' as const
  return 'unknown' as const
}

function categoryTagLabel(category: 'wing-tech' | 'centered' | 'left-split') {
  if (category === 'wing-tech') return '全幅科技翼'
  if (category === 'centered') return '简约居中'
  return '左锚定分栏'
}

const filteredVariants = computed(() => {
  if (categoryFilter.value === 'all') return TWIN_HEADER_VARIANTS
  return TWIN_HEADER_VARIANTS.filter((v) => v.category === categoryFilter.value)
})

const selectedMeta = computed(
  () => TWIN_HEADER_VARIANTS.find((v) => v.id === selectedVariant.value) ?? TWIN_HEADER_VARIANTS[0],
)

const liveSnippet = computed(() => {
  const centerSlotSnippet = selectedMeta.value.supportsCenterBay
    ? `\n  <template #center>\n    <!-- 可选居中业务/态势槽位 -->\n  </template>`
    : ''
  return `<TwinHeader
  title="${title.value}"
  variant="${selectedVariant.value}"
  fx="${fxMode.value}"
  pulse-mode="${pulseMode.value}"
  timestamp="2026.12.01 11:00:00"
  status="normal"
  status-label="系统运行正常"
  :show-brand-mark="${showBrandMark.value}"
  :animated="${animated.value}"
  :compact="${compact.value}"
>${centerSlotSnippet}
</TwinHeader>`
})

const liveFullSfc = computed(() =>
  buildFullSfc({
    imports: ['TwinStyleScope', 'TwinHeader'],
    template: `<TwinStyleScope theme="${industrialTheme.themeName.value}" family="industrial-hud">
  ${liveSnippet.value.split('\n').join('\n  ')}
</TwinStyleScope>`,
  }),
)

function handleVariantSelect(code: string) {
  const match = TWIN_HEADER_VARIANTS.find((v) => v.code === code || v.id === code)
  if (match) selectedVariant.value = match.id
}
</script>

<template>
  <div data-testid="section-headers">
    <ComponentDetailLayout
      :entry="entry"
      :snippet="liveSnippet"
      :full-sfc="liveFullSfc"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
      @select-variant="handleVariantSelect"
    >
      <!-- Pure White Website-Level Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-stack">
          <div class="docs-ctrl-row">
            <label class="docs-ctrl-field">
              <span>平台主标题</span>
              <input v-model="title" type="text" class="docs-ctrl-input" style="min-width: 240px" />
            </label>

            <div class="docs-ctrl-field">
              <span>风格分类</span>
              <div class="docs-ctrl-chips">
                <button
                  type="button"
                  class="docs-ctrl-btn"
                  :class="{ 'docs-ctrl-btn--active': categoryFilter === 'all' }"
                  data-testid="header-filter-all"
                  @click="categoryFilter = 'all'"
                >
                  全部 (13)
                </button>
                <button
                  type="button"
                  class="docs-ctrl-btn"
                  :class="{ 'docs-ctrl-btn--active': categoryFilter === 'wing-tech' }"
                  data-testid="header-filter-wing-tech"
                  @click="categoryFilter = 'wing-tech'"
                >
                  全幅科技翼 (4)
                </button>
                <button
                  type="button"
                  class="docs-ctrl-btn"
                  :class="{ 'docs-ctrl-btn--active': categoryFilter === 'centered' }"
                  data-testid="header-filter-centered"
                  @click="categoryFilter = 'centered'"
                >
                  简约居中 (6)
                </button>
                <button
                  type="button"
                  class="docs-ctrl-btn"
                  :class="{ 'docs-ctrl-btn--active': categoryFilter === 'left-split' }"
                  data-testid="header-filter-left"
                  @click="categoryFilter = 'left-split'"
                >
                  左锚定/分栏 (3)
                </button>
              </div>
            </div>
          </div>

          <div class="docs-ctrl-row">
            <div class="docs-ctrl-field" role="group" aria-label="光效强度">
              <span>光效档位</span>
              <div class="docs-ctrl-chips">
                <button
                  v-for="opt in fxOptions"
                  :key="opt.value"
                  type="button"
                  class="docs-ctrl-btn"
                  :class="{ 'docs-ctrl-btn--active': fxMode === opt.value }"
                  :data-testid="`header-fx-${opt.value}`"
                  @click="fxMode = opt.value"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <div class="docs-ctrl-field" role="group" aria-label="能量脉冲方向">
              <span>脉冲方向</span>
              <div class="docs-ctrl-chips">
                <button
                  v-for="opt in pulseOptions"
                  :key="opt.value"
                  type="button"
                  class="docs-ctrl-btn"
                  :class="{ 'docs-ctrl-btn--active': pulseMode === opt.value }"
                  :data-testid="`header-pulse-${opt.value}`"
                  @click="pulseMode = opt.value"
                >
                  {{ opt.label }}
                </button>
              </div>
            </div>

            <DocsSwitch v-model="showBrandMark" label="品牌图标" />
            <DocsSwitch v-model="animated" label="微扫光" />
            <DocsSwitch v-model="showLeftSlot" label="左翼操作槽" />
            <DocsSwitch v-model="compact" label="紧凑高度" />
          </div>

          <div class="docs-ctrl-meta">
            <span>当前选中生成代码：</span>
            <strong>{{ selectedMeta.code }} {{ selectedMeta.name }}</strong>
            <code>{{ selectedMeta.id }}</code>
            <span>（点击下方任意顶栏卡片可切换下方代码面板中的生成结果）</span>
          </div>
        </div>
      </template>

      <!-- Pure Live Header Gallery Preview ONLY -->
      <div class="header-gallery" data-testid="header-variants-gallery">
        <article
          v-for="(item, idx) in filteredVariants"
          :key="item.id"
          class="header-card twin-hud-enter"
          :class="{ 'header-card--selected': selectedVariant === item.id }"
          :style="{ '--twin-stagger-index': Math.min(idx, 6) }"
          :data-testid="`header-card-${item.id}`"
          @click="selectedVariant = item.id"
        >
          <div class="header-card__meta">
            <div class="header-card__title-line">
              <span class="header-card__code twin-tabular">{{ item.code }}</span>
              <span class="header-card__id twin-tabular">{{ item.id }}</span>
              <strong>{{ item.name }}</strong>
              <TwinStatusTag
                :status="categoryTagStatus(item.category)"
                :label="categoryTagLabel(item.category)"
                compact
              />
              <span v-if="item.recommended" class="header-card__rec">
                <Sparkles :size="11" aria-hidden="true" />
                <span>主推方案</span>
              </span>
            </div>
            <span class="header-card__desc">{{ item.description }}</span>
          </div>

          <div class="header-card__stage">
            <TwinHeader
              :title="title"
              :variant="item.id"
              :fx="fxMode"
              :pulse-mode="pulseMode"
              :timestamp="liveTimestamp"
              status="normal"
              status-label="系统运行正常"
              :show-brand-mark="showBrandMark"
              :animated="animated"
              :compact="compact"
            >
              <template v-if="showLeftSlot && item.align === 'center'" #left>
                <button
                  type="button"
                  class="demo-back-btn"
                  :class="{ 'demo-back-btn--armored': item.category === 'wing-tech' && fxMode !== 'none' }"
                  tabindex="-1"
                >
                  <span class="demo-back-btn__inner">
                    <ArrowLeft :size="13" aria-hidden="true" />
                    <span>返回流域</span>
                  </span>
                </button>
              </template>

              <template v-if="item.id === 'chassis-bridge'" #center>
                <div class="demo-bridge-bay">
                  <span class="demo-bridge-pill demo-bridge-pill--active">
                    <Layers :size="12" aria-hidden="true" />
                    <span>槽位 A（主视图）</span>
                  </span>
                  <span class="demo-bridge-pill">槽位 B（扩展）</span>
                  <span class="demo-bridge-pill">槽位 C（扩展）</span>
                </div>
              </template>

              <template v-else-if="item.id === 'beacon-deck'" #center>
                <div class="demo-beacon-strip twin-tabular">
                  <span class="demo-beacon-kpi">
                    <small>DEMO 指标 A</small>
                    <b>128.40</b>
                  </span>
                  <span class="demo-beacon-sep" aria-hidden="true" />
                  <span class="demo-beacon-kpi">
                    <small>DEMO 指标 B</small>
                    <b>96.8%</b>
                  </span>
                  <span class="demo-beacon-sep" aria-hidden="true" />
                  <span class="demo-beacon-kpi">
                    <small>通道状态</small>
                    <b class="ok">稳定</b>
                  </span>
                </div>
              </template>
            </TwinHeader>
          </div>
        </article>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.header-gallery {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.header-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
  background: rgba(var(--twin-color-bg-rgb), 0.82);
  border: 1px solid var(--twin-color-border-subtle);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    box-shadow var(--twin-motion-hover) var(--twin-ease-hud);
}

.header-card:hover {
  border-color: var(--twin-color-border-strong);
}

.header-card--selected {
  border-color: var(--twin-color-accent);
  box-shadow: 0 0 16px rgba(var(--twin-color-accent-rgb), 0.18);
}

.header-card__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.header-card__title-line {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--twin-color-text);
}

.header-card__code {
  padding: 1px 6px;
  font-size: 11px;
  font-weight: 700;
  color: var(--twin-color-on-accent);
  background: var(--twin-color-accent);
}

.header-card__id {
  padding: 1px 6px;
  font-size: 11px;
  color: var(--twin-color-accent);
  border: 1px solid var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
}

.header-card__rec {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 7px;
  font-size: 11px;
  color: var(--twin-color-warning);
  border: 1px solid rgba(245, 158, 11, 0.5);
  background: rgba(245, 158, 11, 0.12);
}

.header-card__desc {
  font-size: 12px;
  color: var(--twin-color-muted);
}

.header-card__stage {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--twin-color-structure);
  background:
    linear-gradient(rgba(var(--twin-color-accent-rgb), 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.06) 1px, transparent 1px),
    var(--twin-color-canvas);
  background-size: 26px 26px;
  padding-bottom: 40px;
}

.demo-back-btn {
  display: inline-flex;
  align-items: center;
  padding: 5px 12px;
  font-size: 12px;
  color: var(--twin-color-accent);
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-accent-rgb), 0.16) 0%,
    rgba(var(--twin-color-canvas-rgb), 0.68) 100%
  );
  border: 1px solid var(--twin-color-border-strong);
  border-radius: 2px;
  box-shadow: inset 2px 0 0 var(--twin-color-accent);
}

.demo-back-btn__inner {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.demo-back-btn--armored {
  padding: 4px 14px;
  transform: skewX(-18deg);
  border-radius: 1px;
  border-color: rgba(var(--twin-color-accent-rgb), 0.58);
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-accent-rgb), 0.22) 0%,
    rgba(var(--twin-color-panel-rgb), 0.72) 52%,
    rgba(var(--twin-color-canvas-rgb), 0.85) 100%
  );
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.24),
    inset 3px 0 0 var(--twin-color-accent),
    0 0 12px rgba(var(--twin-color-accent-rgb), 0.16);
}

.demo-back-btn--armored .demo-back-btn__inner {
  transform: skewX(18deg);
}

.demo-bridge-bay {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.demo-bridge-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 10px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.65);
  border: 1px solid var(--twin-color-border-subtle);
  white-space: nowrap;
}

.demo-bridge-pill--active {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.demo-beacon-strip {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 3px 12px;
}

.demo-beacon-kpi {
  display: inline-flex;
  flex-direction: column;
  line-height: 1.2;
}

.demo-beacon-kpi small {
  font-size: 10px;
  color: var(--twin-color-muted);
}

.demo-beacon-kpi b {
  font-size: 13px;
  color: var(--twin-color-text);
}

.demo-beacon-kpi b.ok {
  color: var(--twin-color-success);
}

.demo-beacon-sep {
  width: 1px;
  height: 22px;
  background: var(--twin-color-structure);
}
</style>
