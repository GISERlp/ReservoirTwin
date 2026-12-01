<script setup lang="ts">
import { ref } from 'vue'
import {
  TwinDivider,
  TwinTimeController,
  type TwinTimeLayout,
  type TwinTimeMode,
} from '@twin-ui'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import ComponentDetailLayout from '../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../shared/DocsSegmented.vue'

defineProps<{
  entry: StudioComponentEntry
  backdrop?: StudioPreviewBackdrop
}>()

const emit = defineEmits<{
  'navigate-overview': []
}>()

const mode = ref<TwinTimeMode>('simulation')
const layout = ref<TwinTimeLayout>('scale-ruler')
const cursor = ref(720)
const playing = ref(false)
const speed = ref(1)

const modeOpts = [
  { value: 'realtime', label: '实时态' },
  { value: 'history', label: '历史回溯' },
  { value: 'simulation', label: '相对仿真时间' },
]

const layoutOpts = [
  { value: 'bottom-bar', label: '底部横向时间轴' },
  { value: 'compact', label: '紧凑播放条' },
  { value: 'scale-ruler', label: '工业刻度时间轴' },
  { value: 'floating', label: '浮动式斜切时间轴' },
]
</script>

<template>
  <div data-testid="section-timeline">
    <ComponentDetailLayout
      :entry="entry"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
    >
      <!-- Pure White Website-Level Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-row">
          <div class="docs-ctrl-field">
            <span>外观形态</span>
            <DocsSegmented
              :model-value="layout"
              :options="layoutOpts"
              aria-label="时间轴布局形态"
              @update:model-value="(v) => (layout = v as TwinTimeLayout)"
            />
          </div>
          <div class="docs-ctrl-field">
            <span>时间语义</span>
            <DocsSegmented
              :model-value="mode"
              :options="modeOpts"
              aria-label="时间语义模式"
              @update:model-value="(v) => (mode = v as TwinTimeMode)"
            />
          </div>
        </div>
      </template>

      <!-- Pure Industrial HUD Timeline Preview ONLY -->
      <div class="timeline-showcase">
        <TwinTimeController
          v-model="cursor"
          v-model:playing="playing"
          v-model:speed="speed"
          :min="0"
          :max="3600"
          :step="30"
          :mode="mode"
          :layout="layout"
          range-label="DEMO 窗口"
        />

        <TwinDivider divider-style="D02" label="多形态同屏对比预览（均受同一时间状态驱动）" spacing="md" />

        <div class="variant-stack">
          <div>
            <div class="v-label">1. 历史数据回溯（bottom-bar + history）</div>
            <TwinTimeController
              :model-value="cursor"
              :min="0"
              :max="3600"
              :step="30"
              mode="history"
              layout="bottom-bar"
              range-label="2026.12.01 00:00–01:00"
              @update:model-value="(v) => (cursor = v)"
            />
          </div>
          <div>
            <div class="v-label">2. 工业刻度模型回放（scale-ruler + simulation）</div>
            <TwinTimeController
              :model-value="cursor"
              :min="0"
              :max="3600"
              :step="30"
              mode="simulation"
              layout="scale-ruler"
              @update:model-value="(v) => (cursor = v)"
            />
          </div>
          <div class="two-mini">
            <div>
              <div class="v-label">3. 紧凑控制条（compact + realtime）</div>
              <TwinTimeController
                :model-value="cursor"
                :min="0"
                :max="3600"
                :step="30"
                mode="realtime"
                layout="compact"
                @update:model-value="(v) => (cursor = v)"
              />
            </div>
            <div>
              <div class="v-label">4. 悬浮斜切控制条（floating + simulation）</div>
              <TwinTimeController
                :model-value="cursor"
                :min="0"
                :max="3600"
                :step="30"
                mode="simulation"
                layout="floating"
                @update:model-value="(v) => (cursor = v)"
              />
            </div>
          </div>
        </div>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.timeline-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.variant-stack {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.v-label {
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.two-mini {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1180px) {
  .two-mini {
    grid-template-columns: 1fr;
  }
}
</style>
