<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ArrowLeft, Check, Copy, Layers, Sparkles } from '@lucide/vue'
import {
  TWIN_HEADER_VARIANTS,
  TwinHeader,
  TwinPanel,
  TwinStatusTag,
  type TwinHeaderFx,
  type TwinHeaderPulseMode,
  type TwinHeaderVariant,
} from '@twin-ui'

const title = ref('黄河上游智慧水库数字孪生平台')
const showBrandMark = ref(true)
const animated = ref(true)
const compact = ref(false)
const showLeftSlot = ref(true)
const fxMode = ref<TwinHeaderFx>('full')
const pulseMode = ref<TwinHeaderPulseMode>('single')
const categoryFilter = ref<'all' | 'wing-tech' | 'centered' | 'left-split'>('all')
const selectedVariant = ref<TwinHeaderVariant>('wing-armada')
const copied = ref(false)

// Live ticking cockpit clock (HH:MM:SS updates smoothly every second when fx === 'full')
const clockSec = ref(0)
let clockTimer: ReturnType<typeof setInterval> | null = null

const liveTimestamp = computed(() => {
  const baseMin = Math.floor(clockSec.value / 60) % 60
  const sec = clockSec.value % 60
  const mm = String(baseMin).padStart(2, '0')
  const ss = String(sec).padStart(2, '0')
  return `2026.12.01 11:${mm}:${ss}`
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

const liveCode = computed(() => {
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

async function copyCode() {
  try {
    await navigator.clipboard.writeText(liveCode.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <div class="headers-showcase" data-testid="section-headers">
    <TwinPanel
      title="UI-02 顶部标题栏十三款风格库（4 全幅对称双翼 + 6 简约居中 + 3 左锚定/分栏）"
      subtitle="严格还原 UI-02 / H-C03 设计稿：4 款全幅科技双翼 100% 左右镜像对称（不受左右内容宽窄破坏），完整保留 6 款简约系与 3 款分栏系，实时跟随换肤"
      variant="structural"
      badge="13 STYLES"
    >
      <div class="controls-grid">
        <label class="ctrl-field">
          <span>平台主标题（可直接修改中文内容）</span>
          <input v-model="title" type="text" class="hud-input twin-focus-ring" />
        </label>
        <div class="ctrl-toggles">
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': categoryFilter === 'all' }"
            data-testid="header-filter-all"
            @click="categoryFilter = 'all'"
          >
            全部 (13)
          </button>
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': categoryFilter === 'wing-tech' }"
            data-testid="header-filter-wing-tech"
            @click="categoryFilter = 'wing-tech'"
          >
            全幅科技翼 (4)
          </button>
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': categoryFilter === 'centered' }"
            data-testid="header-filter-centered"
            @click="categoryFilter = 'centered'"
          >
            简约居中 (6)
          </button>
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': categoryFilter === 'left-split' }"
            data-testid="header-filter-left"
            @click="categoryFilter = 'left-split'"
          >
            左锚定/分栏 (3)
          </button>
          <span class="fx-group" role="group" aria-label="光效强度">
            <span class="fx-group__label">光效档位</span>
            <button
              v-for="opt in fxOptions"
              :key="opt.value"
              type="button"
              class="toggle-chip twin-focus-ring"
              :class="{ 'toggle-chip--on': fxMode === opt.value }"
              :data-testid="`header-fx-${opt.value}`"
              @click="fxMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </span>
          <span class="fx-group" role="group" aria-label="能量脉冲方向">
            <span class="fx-group__label">脉冲方向</span>
            <button
              v-for="opt in pulseOptions"
              :key="opt.value"
              type="button"
              class="toggle-chip twin-focus-ring"
              :class="{ 'toggle-chip--on': pulseMode === opt.value }"
              :data-testid="`header-pulse-${opt.value}`"
              @click="pulseMode = opt.value"
            >
              {{ opt.label }}
            </button>
          </span>
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': showBrandMark }"
            @click="showBrandMark = !showBrandMark"
          >
            品牌图标：{{ showBrandMark ? '开' : '关' }}
          </button>
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': animated }"
            @click="animated = !animated"
          >
            微扫光：{{ animated ? '开' : '关' }}
          </button>
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': showLeftSlot }"
            @click="showLeftSlot = !showLeftSlot"
          >
            左翼操作槽：{{ showLeftSlot ? '开' : '关' }}
          </button>
          <button
            type="button"
            class="toggle-chip twin-focus-ring"
            :class="{ 'toggle-chip--on': compact }"
            @click="compact = !compact"
          >
            紧凑高度：{{ compact ? '开' : '关' }}
          </button>
        </div>
      </div>
    </TwinPanel>

    <!-- All 13 Monolithic 1:1 Header Variants Rendered Full-Width Live -->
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

    <!-- Live selected variant snippet -->
    <TwinPanel
      :title="`已选中风格代码 · ${selectedMeta.code} ${selectedMeta.name} (${selectedMeta.id})`"
      variant="standard"
    >
      <template #extra>
        <button type="button" class="toggle-chip toggle-chip--on twin-focus-ring" @click="copyCode">
          <Check v-if="copied" :size="13" />
          <Copy v-else :size="13" />
          <span>{{ copied ? '已复制' : '复制 Vue 代码' }}</span>
        </button>
      </template>
      <pre class="code-box"><code>{{ liveCode }}</code></pre>
    </TwinPanel>
  </div>
</template>

<style scoped>
.headers-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.controls-grid {
  display: grid;
  grid-template-columns: minmax(240px, 340px) minmax(0, 1fr);
  gap: 12px;
  align-items: end;
}

.ctrl-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.hud-input {
  width: 100%;
  padding: 6px 9px;
  background: rgba(var(--twin-color-canvas-rgb), 0.82);
  border: 1px solid var(--twin-color-structure);
  color: var(--twin-color-text);
}

.ctrl-toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.toggle-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.toggle-chip--on {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
}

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

.fx-group {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 4px 2px 8px;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
}

.fx-group__label {
  font-size: 11px;
  color: var(--twin-color-highlight);
  margin-right: 2px;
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

/* Armored slanted parallelogram control matching the wing bevel angle */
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

.code-box {
  margin: 0;
  padding: 10px 12px;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.85);
  border: 1px solid var(--twin-color-structure);
  overflow-x: auto;
}

@media (max-width: 1280px) {
  .controls-grid {
    grid-template-columns: 1fr;
  }
}
</style>
