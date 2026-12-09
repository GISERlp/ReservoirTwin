<script setup lang="ts">
import { computed, ref } from 'vue'
import { TwinDivider, TwinSectionTitle } from '@twin-ui'
import { findComponentEntry } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'

export interface ScientificDecorationsViewProps {
  componentSlug?: string
}

const props = defineProps<ScientificDecorationsViewProps>()

const emit = defineEmits<{
  'navigate-overview': []
  'select-component': [slug: string]
}>()

const activeSlug = computed(() =>
  props.componentSlug === 'twin-divider' ? 'twin-divider' : 'twin-section-title',
)
const entry = computed(() => findComponentEntry('scientific-pro', 'decorations', activeSlug.value)!)

const narrowWidth = ref(280)
const dividerLabel = ref('基础观测分节')
</script>

<template>
  <div class="sp-subcat-wrap">
    <div class="subcat-pills">
      <button
        type="button"
        class="subcat-pill"
        :class="{ 'subcat-pill--active': activeSlug === 'twin-section-title' }"
        @click="emit('select-component', 'twin-section-title')"
      >
        SectionTitle 科研标题（SP-T01–T03）
      </button>
      <button
        type="button"
        class="subcat-pill"
        :class="{ 'subcat-pill--active': activeSlug === 'twin-divider' }"
        @click="emit('select-component', 'twin-divider')"
      >
        Divider 中性分隔线（SP-D01）
      </button>
    </div>

    <ComponentDetailLayout
      v-if="activeSlug === 'twin-section-title'"
      :entry="entry"
      @navigate-overview="emit('navigate-overview')"
    >
      <template #controls>
        <div class="ctrl-field">
          <span>窄容器宽度校验</span>
          <div class="docs-ctrl-chips">
            <button
              v-for="w in [240, 280, 320, 360]"
              :key="w"
              type="button"
              class="docs-ctrl-btn"
              :class="{ 'docs-ctrl-btn--active': narrowWidth === w }"
              :data-narrow-width="w"
              @click="narrowWidth = w"
            >
              {{ w }}px
            </button>
          </div>
        </div>
      </template>

      <div class="narrow-box" :style="{ width: `${narrowWidth}px` }" data-testid="sp-narrow-container">
        <TwinSectionTitle title="SP-T01 简洁半粗文本标题" title-style="SP-T01" />
        <TwinSectionTitle title="SP-T02 细线与短蓝强调标题" title-style="SP-T02" />
        <TwinSectionTitle
          title="SP-T03 带单位与时间元信息标题"
          title-style="SP-T03"
          unit="m³/s"
          updated-at="10:40"
          status="demo"
          status-label="DEMO"
        />
      </div>
    </ComponentDetailLayout>

    <ComponentDetailLayout
      v-else
      :entry="entry"
      @navigate-overview="emit('navigate-overview')"
    >
      <template #controls>
        <label class="ctrl-field">
          <span>分节标签</span>
          <input v-model="dividerLabel" type="text" class="ctrl-input" />
        </label>
      </template>

      <div class="divider-demo-card">
        <p class="demo-p">上方基础监测数据组</p>
        <TwinDivider divider-style="SP-D01" :label="dividerLabel" />
        <p class="demo-p">下方水文统计过程区（1px 中性实线，零发光扫描）</p>
        <TwinDivider divider-style="SP-D01" />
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
  width: 180px;
  padding: 0 10px;
  border: 1px solid #cbd5e1;
  border-radius: 5px;
  font-size: 12.5px;
}

.narrow-box {
  max-width: 100%;
  border: 1px dashed #7b8798;
  border-radius: 4px;
  background: #ffffff;
  transition: width 180ms cubic-bezier(0.2, 0, 0, 1);
}

.divider-demo-card {
  padding: 16px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.demo-p {
  margin: 0;
  font-size: 13px;
  color: #465469;
}
</style>
