<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Copy, Cpu, Layers, Shield, Sparkles } from '@lucide/vue'
import {
  REVIEW_STATUS_META,
  TWIN_DIVIDER_STYLES,
  TWIN_PANEL_FRAMES,
  TWIN_TITLE_STYLES,
  TwinButton,
  TwinDivider,
  TwinPanel,
  TwinSectionTitle,
  TwinSlider,
  TwinStatusTag,
  TwinSwitch,
  type TwinPanelFrameId,
  type TwinPanelVariant,
  type TwinTitleStyleId,
} from '@twin-ui'

const panelTitle = ref('流域态势核心监测面板')
const panelSubtitle = ref('UI-03 边框 × UI-04 标题独立解耦组合')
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
const copied = ref(false)

const selectedFrameMeta = computed(
  () => TWIN_PANEL_FRAMES.find((f) => f.id === activeFrame.value) ?? TWIN_PANEL_FRAMES[0],
)
const selectedTitleMeta = computed(
  () => TWIN_TITLE_STYLES.find((t) => t.id === activeTitle.value) ?? TWIN_TITLE_STYLES[0],
)

const liveCode = computed(() => `<TwinPanel
  title="${panelTitle.value}"
  subtitle="${panelSubtitle.value}"
  variant="${activeVariant.value}"
  frame-style="${activeFrame.value}"
  title-style="${activeTitle.value}"
  title-align="${titleAlign.value}"
  :cut-corner="${cutCorner.value}"
  :opacity="${opacity.value.toFixed(2)}"
  :collapsible="${collapsible.value}"
  v-model:collapsed="collapsed"
  :loading="${loading.value}"
  :empty="${empty.value}"
  :animated="${animated.value}"
  badge="${activeFrame.value} × ${activeTitle.value}"
>
  <!-- 任意业务或图表内容插槽 -->
</TwinPanel>`)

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
  <div class="panels-showcase" data-testid="section-panels">
    <!-- 1. Interactive Mix-and-Match Configurator (UI-03 Frame × UI-04 Title) -->
    <div class="workbench-grid">
      <TwinPanel
        title="UI-03 × UI-04 自由组合实验台"
        subtitle="任意面板边框（P01–P10）可自由搭配任意标题装饰（T01–T08），完全解耦"
        frame-style="P06"
        title-style="T03"
        badge="DECOUPLED"
      >
        <div class="ctrl-stack">
          <div class="ctrl-row-2">
            <label class="ctrl-field">
              <span>面板主标题</span>
              <input v-model="panelTitle" type="text" class="hud-input twin-focus-ring" />
            </label>
            <label class="ctrl-field">
              <span>可选副标题</span>
              <input v-model="panelSubtitle" type="text" class="hud-input twin-focus-ring" />
            </label>
          </div>

          <div class="ctrl-field">
            <span>选择 UI-03 面板边框（P01–P10）</span>
            <div class="chip-wrap">
              <button
                v-for="f in TWIN_PANEL_FRAMES"
                :key="f.id"
                type="button"
                class="pick-chip twin-focus-ring"
                :class="{ 'pick-chip--on': activeFrame === f.id }"
                :data-testid="`panel-frame-pick-${f.id}`"
                @click="activeFrame = f.id"
              >
                <b class="twin-tabular">{{ f.code }}</b>
                <span>{{ f.name }}</span>
              </button>
            </div>
          </div>

          <div class="ctrl-field">
            <span>选择 UI-04 标题装饰（T01–T08）</span>
            <div class="chip-wrap">
              <button
                v-for="t in TWIN_TITLE_STYLES"
                :key="t.id"
                type="button"
                class="pick-chip twin-focus-ring"
                :class="{ 'pick-chip--on': activeTitle === t.id }"
                :data-testid="`title-style-pick-${t.id}`"
                @click="activeTitle = t.id"
              >
                <b class="twin-tabular">{{ t.code }}</b>
                <span>{{ t.name }}</span>
              </button>
            </div>
          </div>

          <div class="ctrl-row-2">
            <TwinSlider v-model="cutCorner" label="斜切角尺寸" unit="px" :min="0" :max="16" :step="1" />
            <TwinSlider v-model="opacity" label="面板不透明度" :min="0.55" :max="1" :step="0.05" />
          </div>

          <div class="switch-bar">
            <TwinSwitch v-model="collapsible" label="可折叠" size="sm" />
            <TwinSwitch v-model="collapsed" label="折叠态" size="sm" :disabled="!collapsible" />
            <TwinSwitch v-model="loading" label="加载态" size="sm" />
            <TwinSwitch v-model="empty" label="空状态" size="sm" />
            <TwinSwitch v-model="animated" label="边缘流光" size="sm" />
            <TwinButton
              variant="wireframe"
              size="sm"
              @click="titleAlign = titleAlign === 'left' ? 'center' : 'left'"
            >
              对齐：{{ titleAlign === 'left' ? '左对齐' : '居中' }}
            </TwinButton>
          </div>
        </div>
      </TwinPanel>

      <div class="preview-col">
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
            <span>5 主题实时联动</span>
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

        <TwinPanel title="当前组合 Vue 调用代码" frame-style="P08" title-style="T08">
          <template #extra>
            <TwinButton variant="wireframe" size="sm" @click="copyCode">
              <template #icon>
                <Check v-if="copied" :size="12" />
                <Copy v-else :size="12" />
              </template>
              {{ copied ? '已复制' : '复制代码' }}
            </TwinButton>
          </template>
          <pre class="code-box"><code>{{ liveCode }}</code></pre>
        </TwinPanel>
      </div>
    </div>

    <!-- 2. Full UI-03 Ten Panel Frames Matrix (P01–P10) -->
    <TwinDivider divider-style="D01" label="UI-03 · 工业边框与面板容器全集（P01–P10）" spacing="md" />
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

    <!-- 3. Full UI-04 Eight Decoupled Title Decorations (T01–T08) + Four Dividers (D01–D04) -->
    <TwinDivider divider-style="D03" label="UI-04 · 解耦面板标题装饰（T01–T08）与科技分割线（D01–D04）" spacing="md" />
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
</template>

<style scoped>
.panels-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.workbench-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.ctrl-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ctrl-row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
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
  font-size: 12.5px;
  background: rgba(var(--twin-color-canvas-rgb), 0.85);
  border: 1px solid var(--twin-color-structure);
  color: var(--twin-color-text);
}

.chip-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.pick-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  font-size: 11.5px;
  color: var(--twin-color-muted);
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px solid var(--twin-color-structure);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.pick-chip:hover {
  color: var(--twin-color-text);
  border-color: var(--twin-color-border-strong);
}

.pick-chip--on {
  color: var(--twin-color-accent);
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.switch-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding-top: 4px;
}

.preview-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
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

.code-box {
  margin: 0;
  padding: 10px 12px;
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  color: var(--twin-color-highlight);
  background: rgba(var(--twin-color-canvas-rgb), 0.85);
  border: 1px solid var(--twin-color-structure);
  overflow-x: auto;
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
  .workbench-grid,
  .frames-gallery,
  .titles-and-dividers {
    grid-template-columns: 1fr;
  }
}
</style>
