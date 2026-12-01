<script setup lang="ts">
import { ref } from 'vue'
import {
  TwinDivider,
  TwinModuleSwitcher,
  TwinPanel,
  TwinTimeController,
  type TwinTimeLayout,
  type TwinTimeMode,
} from '@twin-ui'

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
  <div class="timeline-showcase" data-testid="section-timeline">
    <TwinPanel
      title="UI-10 · TwinTimeController 多形态时间轴与播放控制器（共享单一 rAF 引擎）"
      subtitle="支持实时/历史/仿真三态语义隔离 + 四种外观形态；隐藏页面时自动暂停推进，组件卸载自动销毁 rAF"
      frame-style="P04"
      title-style="T01"
      badge="M08 · SHARED ENGINE"
    >
      <div class="tl-controls">
        <TwinModuleSwitcher v-model="layout" :options="layoutOpts" variant="tabs" size="sm" aria-label="时间轴布局形态" />
        <TwinModuleSwitcher v-model="mode" :options="modeOpts" variant="tabs" size="sm" aria-label="时间语义模式" />
      </div>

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
    </TwinPanel>
  </div>
</template>

<style scoped>
.timeline-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.tl-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.variant-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.two-mini {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.v-label {
  font-size: 11.5px;
  color: var(--twin-color-muted);
  margin-bottom: 5px;
}

@media (max-width: 1200px) {
  .two-mini {
    grid-template-columns: 1fr;
  }
}
</style>
