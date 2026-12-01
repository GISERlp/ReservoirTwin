<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeft, Check, Copy } from '@lucide/vue'
import {
  TWIN_HEADER_VARIANTS,
  TwinHeader,
  TwinPanel,
  TwinStatusTag,
  type TwinHeaderVariant,
} from '@twin-ui'

const title = ref('黄河上游智慧水库数字孪生平台')
const subtitle = ref('RESERVOIR TWIN · UPPER YELLOW RIVER')
const showBrandMark = ref(true)
const animated = ref(true)
const compact = ref(false)
const showLeftSlot = ref(true)
const selectedVariant = ref<TwinHeaderVariant>('center-crown')
const copied = ref(false)

const selectedMeta = computed(
  () => TWIN_HEADER_VARIANTS.find((v) => v.id === selectedVariant.value) ?? TWIN_HEADER_VARIANTS[0],
)

const liveCode = computed(() => {
  return `<TwinHeader
  title="${title.value}"
  subtitle="${subtitle.value}"
  variant="${selectedVariant.value}"
  timestamp="2026.12.01 11:00:00"
  status="normal"
  status-label="系统运行正常"
  :show-brand-mark="${showBrandMark.value}"
  :animated="${animated.value}"
  :compact="${compact.value}"
/>`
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
      title="UI-02 顶部标题栏六风格对比（居中对称 × 左侧铭牌）"
      subtitle="点击任意样式卡片即可切换选中项并生成对应 Vue 代码"
      variant="structural"
      badge="6 STYLES"
    >
      <div class="controls-grid">
        <label class="ctrl-field">
          <span>平台主标题</span>
          <input v-model="title" type="text" class="hud-input twin-focus-ring" />
        </label>
        <label class="ctrl-field">
          <span>副标题 / 英文标识</span>
          <input v-model="subtitle" type="text" class="hud-input twin-focus-ring" />
        </label>
        <div class="ctrl-toggles">
          <button type="button" class="toggle-chip twin-focus-ring" :class="{ 'toggle-chip--on': showBrandMark }" @click="showBrandMark = !showBrandMark">
            品牌图标：{{ showBrandMark ? '开' : '关' }}
          </button>
          <button type="button" class="toggle-chip twin-focus-ring" :class="{ 'toggle-chip--on': animated }" @click="animated = !animated">
            微扫光动效：{{ animated ? '开' : '关' }}
          </button>
          <button type="button" class="toggle-chip twin-focus-ring" :class="{ 'toggle-chip--on': showLeftSlot }" @click="showLeftSlot = !showLeftSlot">
            左侧返回槽：{{ showLeftSlot ? '显示' : '隐藏' }}
          </button>
          <button type="button" class="toggle-chip twin-focus-ring" :class="{ 'toggle-chip--on': compact }" @click="compact = !compact">
            紧凑模式：{{ compact ? '开' : '关' }}
          </button>
        </div>
      </div>
    </TwinPanel>

    <!-- All 6 Header Variants Rendered Full-Width Live -->
    <div class="header-gallery" data-testid="header-variants-gallery">
      <article
        v-for="(item, idx) in TWIN_HEADER_VARIANTS"
        :key="item.id"
        class="header-card twin-hud-enter"
        :class="{ 'header-card--selected': selectedVariant === item.id }"
        :style="{ '--twin-stagger-index': idx }"
        :data-testid="`header-card-${item.id}`"
        @click="selectedVariant = item.id"
      >
        <div class="header-card__meta">
          <div class="header-card__title-line">
            <span class="header-card__id twin-tabular">{{ item.id }}</span>
            <strong>{{ item.name }}</strong>
            <TwinStatusTag
              :status="item.align === 'center' ? 'demo' : 'unknown'"
              :label="item.align === 'center' ? '居中对称' : '左侧对齐'"
              compact
            />
            <span class="header-card__ref">参考：{{ item.references.join(' / ') }}</span>
          </div>
          <span class="header-card__desc">{{ item.description }}</span>
        </div>

        <div class="header-card__stage">
          <TwinHeader
            :title="title"
            :subtitle="subtitle"
            :variant="item.id"
            timestamp="2026.12.01 11:00:00"
            status="normal"
            status-label="系统运行正常"
            :show-brand-mark="showBrandMark"
            :animated="animated"
            :compact="compact"
          >
            <template v-if="showLeftSlot" #left>
              <button type="button" class="demo-back-btn" tabindex="-1">
                <ArrowLeft :size="13" aria-hidden="true" />
                <span>返回流域</span>
              </button>
            </template>
            <template v-if="item.id === 'left-chassis'" #center>
              <span class="demo-center-pill">单库上下文扩展槽（可选）</span>
            </template>
          </TwinHeader>
        </div>
      </article>
    </div>

    <!-- Live selected variant snippet -->
    <TwinPanel
      :title="`已选中风格代码 · ${selectedMeta.name} (${selectedMeta.id})`"
      variant="standard"
    >
      <template #extra>
        <button type="button" class="toggle-chip toggle-chip--on twin-focus-ring" @click="copyCode">
          <Check v-if="copied" :size="13" />
          <Copy v-else :size="13" />
          <span>{{ copied ? '已复制' : '复制代码' }}</span>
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
  grid-template-columns: minmax(220px, 1fr) minmax(220px, 1fr) auto;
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
  background: rgba(11, 18, 32, 0.82);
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
  padding: 6px 10px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(11, 18, 32, 0.72);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.toggle-chip--on {
  color: var(--twin-color-accent);
  border-color: rgba(0, 216, 255, 0.56);
  background: rgba(0, 216, 255, 0.12);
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
  background: rgba(15, 26, 43, 0.74);
  border: 1px solid rgba(110, 200, 255, 0.24);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    box-shadow var(--twin-motion-hover) var(--twin-ease-hud);
}

.header-card:hover {
  border-color: rgba(0, 216, 255, 0.58);
}

.header-card--selected {
  border-color: var(--twin-color-accent);
  box-shadow: 0 0 14px rgba(0, 216, 255, 0.16);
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
}

.header-card__id {
  padding: 1px 6px;
  font-size: 11px;
  color: var(--twin-color-accent);
  border: 1px solid rgba(0, 216, 255, 0.45);
  background: rgba(0, 216, 255, 0.1);
}

.header-card__ref {
  font-size: 11.5px;
  color: var(--twin-color-highlight);
}

.header-card__desc {
  font-size: 12px;
  color: var(--twin-color-muted);
}

.header-card__stage {
  border: 1px solid rgba(42, 58, 79, 0.9);
  background:
    linear-gradient(rgba(0, 216, 255, 0.05) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 216, 255, 0.05) 1px, transparent 1px),
    #08101c;
  background-size: 28px 28px;
  padding-bottom: 18px;
}

.demo-back-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  font-size: 12px;
  color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.1);
  border: 1px solid rgba(0, 216, 255, 0.45);
}

.demo-center-pill {
  padding: 4px 12px;
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(15, 26, 43, 0.72);
  border: 1px dashed rgba(110, 200, 255, 0.35);
}

.code-box {
  margin: 0;
  padding: 10px 12px;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(11, 18, 32, 0.85);
  border: 1px solid rgba(42, 58, 79, 0.9);
  overflow-x: auto;
}

@media (max-width: 1280px) {
  .controls-grid {
    grid-template-columns: 1fr;
  }
}
</style>
