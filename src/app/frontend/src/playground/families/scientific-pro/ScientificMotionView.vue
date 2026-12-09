<script setup lang="ts">
import { computed, ref } from 'vue'
import { SCIENTIFIC_PRO_VARIANTS, TwinMotion, TwinStatusTag } from '@twin-ui'
import { findComponentEntry } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'

const emit = defineEmits<{
  'navigate-overview': []
}>()

const entry = computed(() => findComponentEntry('scientific-pro', 'motion', 'twin-motion')!)

const fxPreset = ref<'sp-fade' | 'sp-slide'>('sp-fade')
const fxTick = ref(0)
</script>

<template>
  <ComponentDetailLayout
    :entry="entry"
    @navigate-overview="emit('navigate-overview')"
    @select-variant="(code) => { fxPreset = code === 'SP-FX02' ? 'sp-slide' : 'sp-fade'; fxTick += 1 }"
  >
    <template #controls>
      <DocsSegmented
        :model-value="fxPreset"
        :options="[
          { value: 'sp-fade', label: 'SP-FX01 淡入 (180ms)' },
          { value: 'sp-slide', label: 'SP-FX02 短距滑动 (200ms)' },
        ]"
        @update:model-value="(v) => (fxPreset = v as 'sp-fade' | 'sp-slide')"
      />
      <button type="button" class="docs-ctrl-btn docs-ctrl-btn--primary" @click="fxTick += 1">
        重放实用过渡
      </button>
    </template>

    <div class="sp-fx-stage">
      <TwinMotion :preset="fxPreset" mode="out-in">
        <div :key="`${fxPreset}-${fxTick}`" class="sp-fx-card">
          <strong>{{ fxPreset === 'sp-fade' ? 'SP-FX01 实用淡入（180ms）' : 'SP-FX02 短距折叠/滑动（200ms）' }}</strong>
          <span>缓动 cubic-bezier(0.2, 0, 0, 1) · 零常驻扫光与循环呼吸 · 完整遵守 prefers-reduced-motion</span>
        </div>
      </TwinMotion>
    </div>

    <template #gallery>
      <div class="sp-reg-card">
        <h4>Scientific Pro 全量候选样式登记表（保持 Candidate 状态）</h4>
        <div class="sp-reg-table">
          <div v-for="item in SCIENTIFIC_PRO_VARIANTS" :key="item.code" class="sp-reg-row">
            <code class="sp-reg-code">{{ item.code }}</code>
            <span class="sp-reg-name">{{ item.name }}</span>
            <span class="sp-reg-comp">{{ item.component }}</span>
            <TwinStatusTag status="demo" :label="item.status" compact />
          </div>
        </div>
      </div>
    </template>
  </ComponentDetailLayout>
</template>

<style scoped>
.sp-fx-stage {
  min-height: 92px;
  padding: 14px;
  background: #f8f9fb;
  border: 1px dashed #cbd5e1;
  border-radius: 6px;
}

.sp-fx-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 14px;
  background: #ffffff;
  border: 1px solid #dde2e8;
  border-radius: 6px;
}

.sp-fx-card strong {
  font-size: 13.5px;
  color: #182230;
}

.sp-fx-card span {
  font-size: 12px;
  color: #5e6b7b;
}

.sp-reg-card h4 {
  margin: 0 0 10px;
  font-size: 13.5px;
  color: #0f172a;
}

.sp-reg-table {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 14px;
}

.sp-reg-row {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-bottom: 1px solid #e2e8f0;
  font-size: 12px;
}

.sp-reg-code {
  font-family: var(--twin-font-mono);
  font-weight: 600;
  color: #245db5;
}

.sp-reg-name {
  color: #182230;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sp-reg-comp {
  font-size: 11px;
  color: #5e6b7b;
}

@media (max-width: 1280px) {
  .sp-reg-table {
    grid-template-columns: 1fr;
  }
}
</style>
