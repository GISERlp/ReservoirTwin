<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ScientificHeader,
  TwinButton,
  TwinViewPresetBar,
  useTwinTheme,
  type ScientificHeaderVariant,
  type TwinThemeName,
} from '@twin-ui'
import { generateScientificHeaderCode } from '../../catalog/codegen'
import { findComponentEntry } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'
import DocsSwitch from '../../shared/DocsSwitch.vue'
import { SP_DEMO_VIEW_PRESETS } from './scientificFixtures'

const emit = defineEmits<{
  'navigate-overview': []
}>()

const { themeName } = useTwinTheme('scientific-pro')
const previewTheme = computed<TwinThemeName>(() => themeName.value)

const entry = computed(() => findComponentEntry('scientific-pro', 'headers', 'scientific-header')!)

const variant = ref<ScientificHeaderVariant>('SP-H01')
const titleText = ref('流域水文与生态数字孪生工作台')
const longTitleTest = ref(false)
const showUtilityBand = ref(true)
const statusKind = ref<'normal' | 'warning' | 'danger' | 'demo'>('normal')

const effectiveTitle = computed(() =>
  longTitleTest.value
    ? `${titleText.value} — 黄河上游高寒湿地与水库群联合调度科研监测分析（超长截断校验）`
    : titleText.value,
)

const statusLabelMap = {
  normal: '连接正常',
  warning: '关注水位',
  danger: '超限告警',
  demo: 'DEMO',
} as const

const liveCode = computed(() =>
  generateScientificHeaderCode({
    theme: previewTheme.value,
    variant: variant.value,
    title: effectiveTitle.value,
    subtitle: 'Scientific Pro · 中性浅色科研专题',
    contextLabel: '示例断面 HYD-01 · 汛期工况',
    showUtilityBand: showUtilityBand.value,
    status: statusKind.value,
    statusLabel: statusLabelMap[statusKind.value],
  }),
)
</script>

<template>
  <ComponentDetailLayout
    :entry="entry"
    :snippet="liveCode.snippet"
    :full-sfc="liveCode.fullSfc"
    @navigate-overview="emit('navigate-overview')"
    @select-variant="(code) => { if (code === 'SP-H01' || code === 'SP-H02' || code === 'SP-H03') variant = code }"
  >
    <template #controls>
      <div class="ctrl-field">
        <span>样式</span>
        <DocsSegmented
          :model-value="variant"
          :options="[
            { value: 'SP-H01', label: 'SP-H01 左品牌' },
            { value: 'SP-H02', label: 'SP-H02 居中' },
            { value: 'SP-H03', label: 'SP-H03 上下文' },
          ]"
          data-testid="sp-header-variant-switch"
          @update:model-value="(v) => (variant = v as ScientificHeaderVariant)"
        />
      </div>

      <label class="ctrl-field">
        <span>标题</span>
        <input v-model="titleText" type="text" class="docs-ctrl-input" data-testid="sp-header-title-input" />
      </label>

      <div class="ctrl-field">
        <span>状态</span>
        <DocsSegmented
          :model-value="statusKind"
          :options="[
            { value: 'normal', label: '正常' },
            { value: 'warning', label: '关注' },
            { value: 'demo', label: 'DEMO' },
          ]"
          @update:model-value="(v) => (statusKind = v as 'normal' | 'warning' | 'danger' | 'demo')"
        />
      </div>

      <DocsSwitch v-model="longTitleTest" label="超长标题省略校验" />
      <DocsSwitch v-if="variant === 'SP-H03'" v-model="showUtilityBand" label="展开工具带" />
    </template>

    <!-- Primary Live Interactive Preview -->
    <div class="sp-demo-frame" data-testid="sp-header-live-preview">
      <ScientificHeader
        :title="effectiveTitle"
        :subtitle="variant === 'SP-H02' ? 'Scientific Pro · 中性浅色科研专题' : ''"
        :variant="variant"
        :context-label="variant === 'SP-H03' ? '示例断面 HYD-01 · 汛期工况' : ''"
        :show-utility-band="variant === 'SP-H03' && showUtilityBand"
        timestamp="2026-12-01 10:40"
        :status="statusKind"
        :status-label="statusLabelMap[statusKind]"
      >
        <template v-if="variant === 'SP-H02'" #left>
          <TwinButton variant="sp-outline" size="sm">图层目录</TwinButton>
        </template>
        <template #actions>
          <TwinButton variant="sp-outline" size="sm">数据导出</TwinButton>
          <TwinButton variant="sp-solid" size="sm">新建对比</TwinButton>
        </template>
        <template #utility>
          <div class="utility-row">
            <TwinViewPresetBar :presets="SP_DEMO_VIEW_PRESETS" active-id="upper-reach" />
            <span class="utility-note">独立工具带默认可关闭，不虚构假菜单</span>
          </div>
        </template>
      </ScientificHeader>
    </div>

    <!-- All 3 Variants Side-by-Side Stack -->
    <template #gallery>
      <div class="gallery-stack" data-testid="sp-tab-surfaces">
        <div class="sp-demo-frame">
          <div class="sp-demo-cap">SP-H01 · Research Bar（56px 左品牌 + 中文标题 + 1px 底线）</div>
          <ScientificHeader
            title="流域水文与生态数字孪生工作台"
            variant="SP-H01"
            timestamp="2026-12-01 10:40"
            status="normal"
            status-label="连接正常"
          >
            <template #actions>
              <TwinButton variant="sp-outline" size="sm">数据导出</TwinButton>
              <TwinButton variant="sp-solid" size="sm">新建对比</TwinButton>
            </template>
          </ScientificHeader>
        </div>

        <div class="sp-demo-frame">
          <div class="sp-demo-cap">SP-H02 · Centered Research（60px 几何居中标题 + 左右平衡工具槽）</div>
          <ScientificHeader
            title="高寒流域水文监测与分析平台"
            subtitle="Scientific Pro · 中性浅色科研专题"
            variant="SP-H02"
            timestamp="2026-12-01"
            status="demo"
            status-label="DEMO"
          >
            <template #left>
              <TwinButton variant="sp-outline" size="sm">图层目录</TwinButton>
            </template>
            <template #actions>
              <TwinButton variant="sp-ghost" size="sm">帮助</TwinButton>
            </template>
          </ScientificHeader>
        </div>

        <div class="sp-demo-frame">
          <div class="sp-demo-cap">SP-H03 · Context Bar（60px 对象上下文 + 可开关独立工具带）</div>
          <ScientificHeader
            title="单体水库数字孪生"
            variant="SP-H03"
            context-label="示例断面 HYD-01 · 汛期工况"
            :show-utility-band="true"
            status="warning"
            status-label="关注水位"
          >
            <template #actions>
              <TwinButton variant="sp-outline" size="sm">返回流域</TwinButton>
            </template>
            <template #utility>
              <div class="utility-row">
                <TwinViewPresetBar :presets="SP_DEMO_VIEW_PRESETS" active-id="upper-reach" />
                <span class="utility-note">独立工具带默认可关闭</span>
              </div>
            </template>
          </ScientificHeader>
        </div>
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
  width: 220px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  font-size: 12.5px;
  color: #0f172a;
  background: #ffffff;
}

.sp-demo-frame {
  border: 1px solid #dde2e8;
  border-radius: 6px;
  overflow: hidden;
  background: #f5f6f8;
}

.sp-demo-cap {
  padding: 6px 12px;
  font-size: 11.5px;
  font-weight: 500;
  color: #5e6b7b;
  background: #f8f9fb;
  border-bottom: 1px solid #dde2e8;
}

.utility-row {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.utility-note {
  font-size: 11.5px;
  color: #5e6b7b;
}

.gallery-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
