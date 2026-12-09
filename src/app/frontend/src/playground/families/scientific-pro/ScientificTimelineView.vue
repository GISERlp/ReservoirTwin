<script setup lang="ts">
import { computed, ref } from 'vue'
import { TwinTimeController, type TwinTimeLayout, type TwinTimeMode } from '@twin-ui'
import { findComponentEntry } from '../../catalog/registry'
import ComponentDetailLayout from '../../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../../shared/DocsSegmented.vue'

const emit = defineEmits<{
  'navigate-overview': []
}>()

const entry = computed(() => findComponentEntry('scientific-pro', 'timeline', 'twin-time-controller')!)

const cursor = ref(720)
const playing = ref(false)
const speed = ref(1)
const mode = ref<TwinTimeMode>('history')
const layout = ref<TwinTimeLayout>('bottom-bar')
</script>

<template>
  <ComponentDetailLayout :entry="entry" @navigate-overview="emit('navigate-overview')">
    <template #controls>
      <div class="ctrl-field">
        <span>时间语义</span>
        <DocsSegmented
          :model-value="mode"
          :options="[
            { value: 'history', label: '历史回溯' },
            { value: 'simulation', label: '相对仿真' },
            { value: 'realtime', label: '实时监测' },
          ]"
          @update:model-value="(v) => (mode = v as TwinTimeMode)"
        />
      </div>
      <div class="ctrl-field">
        <span>形态</span>
        <DocsSegmented
          :model-value="layout"
          :options="[
            { value: 'bottom-bar', label: '标准底栏' },
            { value: 'compact', label: '紧凑条' },
          ]"
          @update:model-value="(v) => (layout = v as TwinTimeLayout)"
        />
      </div>
    </template>

    <div data-testid="sp-timeline-preview">
      <TwinTimeController
        v-model="cursor"
        v-model:playing="playing"
        v-model:speed="speed"
        :mode="mode"
        :layout="layout"
        :min="0"
        :max="3600"
        :step="60"
        range-label="2026-12-01 历史回溯（DEMO）"
      />
    </div>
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
</style>
