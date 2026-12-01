<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, Filter, SlidersHorizontal } from '@lucide/vue'
import {
  TwinButton,
  TwinCheckbox,
  TwinSegmented,
  TwinSelect,
  TwinSlider,
  TwinSwitch,
  useTwinTheme,
  type TwinButtonSize,
  type TwinButtonTone,
  type TwinThemeName,
} from '@twin-ui'
import { generateButtonCode } from '../../catalog/codegen'
import { findComponentEntry, getCategoryComponents } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'
import DocsSwitch from '../../shared/DocsSwitch.vue'

export interface ScientificControlsViewProps {
  componentSlug?: string
}

const props = defineProps<ScientificControlsViewProps>()

const emit = defineEmits<{
  'navigate-overview': []
  'select-component': [slug: string]
}>()

const { themeName } = useTwinTheme('scientific-pro')
const previewTheme = computed<TwinThemeName>(() => themeName.value)

const categoryItems = computed(() => getCategoryComponents('scientific-pro', 'controls'))
const activeSlug = computed(() => {
  const valid = categoryItems.value.some((c) => c.slug === props.componentSlug)
  return valid && props.componentSlug ? props.componentSlug : 'twin-button'
})
const entry = computed(() => findComponentEntry('scientific-pro', 'controls', activeSlug.value)!)

// Interactive Button configurator state
const btnVariant = ref<'sp-solid' | 'sp-outline' | 'sp-ghost'>('sp-solid')
const btnTone = ref<TwinButtonTone>('accent')
const btnSize = ref<TwinButtonSize>('md')
const btnLabel = ref('SP-B01 主操作')
const btnSelected = ref(false)
const btnDisabled = ref(false)
const btnLoading = ref(false)
const btnClicks = ref(0)

const btnLiveCode = computed(() =>
  generateButtonCode({
    family: 'scientific-pro',
    theme: previewTheme.value,
    variant: btnVariant.value,
    tone: btnTone.value,
    size: btnSize.value,
    selected: btnSelected.value,
    disabled: btnDisabled.value,
    loading: btnLoading.value,
    label: btnLabel.value,
  }),
)

function triggerBtnLoading() {
  btnClicks.value += 1
  btnLoading.value = true
  setTimeout(() => {
    btnLoading.value = false
  }, 600)
}

// Form controls state
const selectVal = ref<string | number | null>('basin-a')
const selectOptions = [
  { value: 'basin-a', label: '示例流域子区 A（DEMO）', badge: '活跃' },
  { value: 'basin-b', label: '示例湿地观测区 B（DEMO）', badge: '关注' },
  { value: 'basin-c', label: '示例高寒冰川区 C（禁用）', disabled: true },
]
const segVal = ref('hour')
const cbA = ref(true)
const cbB = ref(false)
const swVal = ref(true)
const sliderVal = ref(64)
const outlineSelected = ref(true)
</script>

<template>
  <div class="sp-subcat-wrap" data-testid="sp-tab-data">
    <div class="subcat-pills">
      <button
        v-for="item in categoryItems"
        :key="item.slug"
        type="button"
        class="subcat-pill"
        :class="{ 'subcat-pill--active': activeSlug === item.slug }"
        @click="emit('select-component', item.slug)"
      >
        {{ item.name }}
      </button>
    </div>

    <!-- TwinButton Interactive Configurator -->
    <ComponentDetailLayout
      v-if="activeSlug === 'twin-button'"
      :entry="entry"
      :snippet="btnLiveCode.snippet"
      :full-sfc="btnLiveCode.fullSfc"
      @navigate-overview="emit('navigate-overview')"
      @select-variant="(code) => {
        if (code === 'SP-B01') btnVariant = 'sp-solid'
        else if (code === 'SP-B02') btnVariant = 'sp-outline'
        else if (code === 'SP-B03') btnVariant = 'sp-ghost'
      }"
    >
      <template #controls>
        <div class="ctrl-field">
          <span>样式</span>
          <DocsSegmented
            :model-value="btnVariant"
            :options="[
              { value: 'sp-solid', label: 'SP-B01 实心' },
              { value: 'sp-outline', label: 'SP-B02 描边' },
              { value: 'sp-ghost', label: 'SP-B03 文本' },
            ]"
            @update:model-value="(v) => (btnVariant = v as 'sp-solid' | 'sp-outline' | 'sp-ghost')"
          />
        </div>
        <div class="ctrl-field">
          <span>尺寸</span>
          <DocsSegmented
            :model-value="btnSize"
            :options="[
              { value: 'sm', label: '小 28px' },
              { value: 'md', label: '中 32px' },
              { value: 'lg', label: '大 36px' },
            ]"
            @update:model-value="(v) => (btnSize = v as TwinButtonSize)"
          />
        </div>
        <div class="ctrl-field">
          <span>语义色</span>
          <DocsSegmented
            :model-value="btnTone"
            :options="[
              { value: 'accent', label: '科研蓝' },
              { value: 'danger', label: '危险红' },
              { value: 'success', label: '正常绿' },
            ]"
            @update:model-value="(v) => (btnTone = v as TwinButtonTone)"
          />
        </div>
        <label class="ctrl-field">
          <span>文案</span>
          <input v-model="btnLabel" type="text" class="docs-ctrl-input" />
        </label>
        <DocsSwitch v-model="btnSelected" label="选中态" />
        <DocsSwitch v-model="btnDisabled" label="禁用态" />
      </template>

      <div class="btn-live-area">
        <TwinButton
          :variant="btnVariant"
          :tone="btnTone"
          :size="btnSize"
          :selected="btnSelected"
          :disabled="btnDisabled"
          :loading="btnLoading"
          data-testid="sp-btn-primary"
          @click="triggerBtnLoading"
        >
          <template #icon><Download :size="14" /></template>
          {{ btnLabel }} ({{ btnClicks }})
        </TwinButton>

        <TwinButton
          variant="sp-outline"
          :selected="outlineSelected"
          data-testid="sp-btn-outline"
          @click="outlineSelected = !outlineSelected"
        >
          <template #icon><Filter :size="14" /></template>
          SP-B02 描边（{{ outlineSelected ? '已选' : '默认' }}）
        </TwinButton>

        <TwinButton variant="sp-ghost">SP-B03 文本按钮</TwinButton>
        <TwinButton variant="sp-ghost" size="sm" aria-label="参数设置">
          <template #icon><SlidersHorizontal :size="14" /></template>
        </TwinButton>
        <TwinButton variant="sp-solid" tone="danger" size="sm">危险操作</TwinButton>
        <TwinButton variant="sp-outline" size="sm" disabled>禁用态</TwinButton>
      </div>
    </ComponentDetailLayout>

    <!-- TwinSelect -->
    <ComponentDetailLayout v-else-if="activeSlug === 'twin-select'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="ctrl-demo-card">
        <TwinSelect v-model="selectVal" :options="selectOptions" placeholder="选择流域子区" />
        <p class="demo-note">当前选中值：<code>{{ selectVal }}</code>（下拉弹层使用 .twin-sp-popper 隔离）</p>
      </div>
    </ComponentDetailLayout>

    <!-- TwinSegmented -->
    <ComponentDetailLayout v-else-if="activeSlug === 'twin-segmented'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="ctrl-demo-card">
        <TwinSegmented
          v-model="segVal"
          :options="[
            { value: 'hour', label: '小时' },
            { value: 'day', label: '逐日' },
            { value: 'month', label: '月均' },
          ]"
          size="sm"
        />
        <p class="demo-note">当前粒度：<code>{{ segVal }}</code></p>
      </div>
    </ComponentDetailLayout>

    <!-- TwinSwitch -->
    <ComponentDetailLayout v-else-if="activeSlug === 'twin-switch'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="ctrl-demo-card ctrl-row-inline">
        <TwinSwitch v-model="swVal" label="缺测断线" />
        <TwinSwitch :model-value="false" label="关闭示例" />
        <TwinSwitch :model-value="true" disabled label="禁用态" />
      </div>
    </ComponentDetailLayout>

    <!-- TwinCheckbox -->
    <ComponentDetailLayout v-else-if="activeSlug === 'twin-checkbox'" :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="ctrl-demo-card ctrl-row-inline">
        <TwinCheckbox v-model="cbA" label="显示高程等值线" />
        <TwinCheckbox v-model="cbB" :indeterminate="!cbB" label="半选态示例" />
        <TwinCheckbox :model-value="true" disabled label="禁用已选" />
      </div>
    </ComponentDetailLayout>

    <!-- TwinSlider -->
    <ComponentDetailLayout v-else :entry="entry" @navigate-overview="emit('navigate-overview')">
      <div class="ctrl-demo-card">
        <TwinSlider v-model="sliderVal" label="断面采样阈值" unit="%" :min="0" :max="100" :step="1" show-ticks />
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.sp-subcat-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.subcat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.subcat-pill {
  height: 30px;
  padding: 0 12px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
}

.subcat-pill--active {
  background: #e8f0fc;
  border-color: #245db5;
  color: #245db5;
  font-weight: 600;
}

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
  width: 150px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  font-size: 12.5px;
}

.btn-live-area {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ctrl-demo-card {
  max-width: 480px;
  padding: 16px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ctrl-row-inline {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.demo-note {
  margin: 0;
  font-size: 12px;
  color: #5e6b7b;
}
</style>
