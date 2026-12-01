<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  TwinButton,
  TwinDivider,
  TwinMetric,
  TwinPanel,
  useTwinTheme,
  type ScientificPanelVariant,
  type ScientificTitleVariant,
  type TwinThemeName,
} from '@twin-ui'
import { generatePanelCode } from '../../catalog/codegen'
import { findComponentEntry } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'
import DocsSwitch from '../../shared/DocsSwitch.vue'

const emit = defineEmits<{
  'navigate-overview': []
}>()

const { themeName } = useTwinTheme('scientific-pro')
const previewTheme = computed<TwinThemeName>(() => themeName.value)

const entry = computed(() => findComponentEntry('scientific-pro', 'panels', 'twin-panel')!)

const frameStyle = ref<ScientificPanelVariant>('SP-P03')
const titleStyle = ref<ScientificTitleVariant>('SP-T03')
const panelTitle = ref('水文监测信息')
const panelWidth = ref(320)
const panelOpacity = ref(0.98)
const collapsed = ref(false)
const loading = ref(false)
const empty = ref(false)

const liveCode = computed(() =>
  generatePanelCode({
    family: 'scientific-pro',
    theme: previewTheme.value,
    title: panelTitle.value,
    frameStyle: frameStyle.value,
    titleStyle: titleStyle.value,
    widthPx: panelWidth.value,
    opacity: panelOpacity.value,
    collapsed: collapsed.value,
    loading: loading.value,
    empty: empty.value,
    unit: titleStyle.value === 'SP-T03' ? 'm' : '',
    updatedAt: titleStyle.value === 'SP-T03' ? '10:40' : '',
  }),
)
</script>

<template>
  <ComponentDetailLayout
    :entry="entry"
    :snippet="liveCode.snippet"
    :full-sfc="liveCode.fullSfc"
    backdrop="light-vector"
    @navigate-overview="emit('navigate-overview')"
    @select-variant="(code) => { if (code === 'SP-P01' || code === 'SP-P02' || code === 'SP-P03' || code === 'SP-P04') frameStyle = code }"
  >
    <template #controls>
      <div class="ctrl-field">
        <span>面板样式</span>
        <DocsSegmented
          :model-value="frameStyle"
          :options="[
            { value: 'SP-P01', label: 'SP-P01 白卡' },
            { value: 'SP-P02', label: 'SP-P02 分节' },
            { value: 'SP-P03', label: 'SP-P03 地图浮层' },
            { value: 'SP-P04', label: 'SP-P04 检视' },
          ]"
          data-testid="sp-panel-variant-switch"
          @update:model-value="(v) => (frameStyle = v as ScientificPanelVariant)"
        />
      </div>

      <div class="ctrl-field">
        <span>标题风格</span>
        <DocsSegmented
          :model-value="titleStyle"
          :options="[
            { value: 'SP-T01', label: 'SP-T01 文本' },
            { value: 'SP-T02', label: 'SP-T02 细线' },
            { value: 'SP-T03', label: 'SP-T03 元信息' },
          ]"
          @update:model-value="(v) => (titleStyle = v as ScientificTitleVariant)"
        />
      </div>

      <label class="ctrl-field">
        <span>面板标题</span>
        <input v-model="panelTitle" type="text" class="docs-ctrl-input" data-testid="sp-panel-title-input" />
      </label>

      <label class="ctrl-field">
        <span>宽度 {{ panelWidth }}px</span>
        <input v-model.number="panelWidth" type="range" min="240" max="480" step="10" class="docs-ctrl-range" data-testid="sp-panel-width-range" />
      </label>

      <label class="ctrl-field">
        <span>不透明度 {{ Math.round(panelOpacity * 100) }}%</span>
        <input v-model.number="panelOpacity" type="range" min="0.92" max="1" step="0.02" class="docs-ctrl-range" />
      </label>

      <DocsSwitch v-model="collapsed" label="折叠" data-testid="sp-panel-collapse-switch" />
      <DocsSwitch v-model="loading" label="加载态" />
      <DocsSwitch v-model="empty" label="空态" />
    </template>

    <!-- Interactive Configurable Panel Preview -->
    <div class="panel-stage-center" data-testid="sp-panel-live-preview">
      <TwinPanel
        :title="panelTitle"
        :frame-style="frameStyle"
        :title-style="titleStyle"
        :unit="titleStyle === 'SP-T03' ? 'm' : ''"
        :updated-at="titleStyle === 'SP-T03' ? '10:40' : ''"
        :opacity="panelOpacity"
        collapsible
        v-model:collapsed="collapsed"
        :loading="loading"
        :empty="empty"
        :style="{ width: `${panelWidth}px`, maxWidth: '100%' }"
      >
        <TwinMetric label="示例断面水位" :value="2594.62" unit="m" :trend="0.34" observed-at="10:40" demo />
        <template v-if="frameStyle === 'SP-P04'" #footer>
          <div class="sp-inline-tools">
            <TwinButton variant="sp-outline" size="sm">查看元数据</TwinButton>
            <TwinButton variant="sp-solid" size="sm">加入对比队列</TwinButton>
          </div>
        </template>
      </TwinPanel>
    </div>

    <!-- All 4 Panel Surface Variants Comparison -->
    <template #gallery>
      <div class="panel-gallery-grid">
        <TwinPanel title="SP-P01 · Surface（标准纯白卡片）" frame-style="SP-P01" title-style="SP-T01">
          <p class="sp-body-text">纯白表面 #FFFFFF + 1px 中性边线 #DDE2E8 + 4px 轻圆角，适合侧栏与非地图工作区主模块。</p>
          <TwinDivider divider-style="SP-D01" label="SP-D01 中性分隔线" />
          <p class="sp-body-text">零机械斜切角与发光动画，确保长时间数据阅读不疲劳。</p>
        </TwinPanel>

        <div class="sp-surface-host">
          <TwinPanel title="SP-P02 · Section（分节无框数据区）" frame-style="SP-P02" title-style="SP-T02">
            <p class="sp-body-text">去除冗余外框与阴影，仅以 1px 横向分隔线组织数据分节，避免“卡片套卡片”。</p>
          </TwinPanel>
          <TwinPanel title="SP-P02 · 下属第二分节" frame-style="SP-P02" title-style="SP-T01">
            <TwinMetric label="示例蒸发量" :value="4.18" unit="mm/d" display-style="compact" demo />
            <TwinMetric label="示例悬移质" :value="null" unit="kg/m³" quality="missing" display-style="compact" />
          </TwinPanel>
        </div>

        <div class="sp-map-float-test">
          <div class="sp-map-float-test__bg sp-map-float-test__bg--light">
            <TwinPanel title="SP-P03 · Map Float（浅底图）" frame-style="SP-P03" title-style="SP-T01">
              <p class="sp-body-text">98% 不透明白底 + 6px 圆角 + 轻投影，在浅色矢量图上清晰可辨。</p>
            </TwinPanel>
          </div>
          <div class="sp-map-float-test__bg sp-map-float-test__bg--dark">
            <TwinPanel title="SP-P03 · Map Float（深底图）" frame-style="SP-P03" title-style="SP-T01">
              <p class="sp-body-text">相同高不透明纯白浮层置于深色地图上保持 16:1 正文对比度。</p>
            </TwinPanel>
          </div>
        </div>

        <TwinPanel
          title="SP-P04 · Inspector（对象属性检视面板）"
          frame-style="SP-P04"
          title-style="SP-T03"
          unit="HYD-01"
          updated-at="10:40"
          status="normal"
          status-label="正常"
          collapsible
        >
          <div class="kv-list">
            <div class="kv-row"><span>断面位置</span><strong class="twin-tabular">36.12°N, 100.89°E</strong></div>
            <div class="kv-row"><span>采样频率</span><strong class="twin-tabular">5 min / 次</strong></div>
            <div class="kv-row"><span>质控标识</span><strong>QC-PASS (DEMO)</strong></div>
          </div>
          <template #footer>
            <div class="sp-inline-tools">
              <TwinButton variant="sp-outline" size="sm">查看元数据</TwinButton>
              <TwinButton variant="sp-solid" size="sm">加入对比队列</TwinButton>
            </div>
          </template>
        </TwinPanel>
      </div>
    </template>
  </ComponentDetailLayout>
</template>

<style scoped>
.ctrl-field {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: #475569;
}

.ctrl-input {
  height: 30px;
  width: 170px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  font-size: 12.5px;
  color: #0f172a;
  background: #ffffff;
}

.panel-stage-center {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}

.panel-gallery-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: 14px;
}

.sp-surface-host {
  padding: 10px 14px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 6px;
}

.sp-map-float-test {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.sp-map-float-test__bg {
  padding: 12px;
  border-radius: 6px;
  border: 1px solid #dde2e8;
}

.sp-map-float-test__bg--light {
  background: linear-gradient(135deg, #e7edf5 0%, #dbe5f0 100%);
}

.sp-map-float-test__bg--dark {
  background: linear-gradient(135deg, #16202e 0%, #24364e 100%);
}

.sp-body-text {
  margin: 0;
  font-size: 13px;
  line-height: 20px;
  color: #465469;
}

.sp-inline-tools {
  display: flex;
  gap: 8px;
}

.kv-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kv-row {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  padding-bottom: 5px;
  border-bottom: 1px solid #f0f3f7;
}

.kv-row span {
  color: #5e6b7b;
}

@media (max-width: 1180px) {
  .panel-gallery-grid,
  .sp-map-float-test {
    grid-template-columns: 1fr;
  }
}
</style>
