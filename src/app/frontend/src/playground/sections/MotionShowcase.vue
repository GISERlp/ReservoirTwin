<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle, Play, RefreshCw } from '@lucide/vue'
import {
  TWIN_MOTION_PRESETS,
  TwinMetric,
  TwinMotion,
  TwinPanel,
  useReducedMotion,
  useVisibilityPause,
  type TwinMotionPresetId,
} from '@twin-ui'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import ComponentDetailLayout from '../shared/ComponentDetailLayout.vue'
import DocsSwitch from '../shared/DocsSwitch.vue'
import P3MotionLab from './P3MotionLab.vue'

defineProps<{
  entry: StudioComponentEntry
  backdrop?: StudioPreviewBackdrop
}>()

const emit = defineEmits<{
  'navigate-overview': []
}>()

const { isReducedMotion } = useReducedMotion()
const { isPageHidden } = useVisibilityPause()

const activePreset = ref<TwinMotionPresetId>('panel-fade')
const replayTick = ref(0)
const slowMotion = ref(false)
const panelCollapsed = ref(false)
const borderFlow = ref(true)
const tweenNum = ref(1248.6)
const rapidCount = ref(0)
const statePhase = ref<'ready' | 'loading' | 'error'>('ready')
const p3Case = ref('M01')
const p3Open = ref(false)
const p3Disabled = ref(false)
const p3Cases = [
  ['M01', '错峰入场'], ['M02', '左右栏'], ['M03', '模式切换'], ['M04', '数值更新'],
  ['M05', '点位与流光'], ['M06', '加载与回退'], ['M07', '场景切换'], ['M08', '时间轴'],
] as const

interface PresetOption {
  id: TwinMotionPresetId
  code: string
  label: string
  trajectory: string
}

const motionPreviewPresets: PresetOption[] = [
  { id: 'panel-fade', code: 'FX01', label: 'FX01 面板渐入', trajectory: '垂直上浮 +18px → 0px + 透明度平滑淡入（320ms）' },
  { id: 'mechanical-unfold', code: 'FX02', label: 'FX02 机械展开', trajectory: '顶缘轴心舱门展开：scale(0.88, 0.56) + clip-path 自上而下解锁（420ms）' },
  { id: 'sidebar-slide-left', code: 'FX03-L', label: 'FX03 左栏滑入', trajectory: '从左视口外 X -64px 水平推入（300ms）' },
  { id: 'sidebar-slide-right', code: 'FX03-R', label: 'FX03 右栏滑入', trajectory: '从右视口外 X +64px 水平推入（300ms）' },
  { id: 'module-switch', code: 'FX08', label: 'FX08 模块切换', trajectory: '接力式横移：旧态左出 -30px → 新态右入 +30px + 微缩放（240ms）' },
  { id: 'state-fade', code: 'FX09', label: 'FX09 状态交接', trajectory: '严格原地零位移：仅透明度 + 2px 轻柔焦交接（260ms）' },
]

const activeMeta = computed(
  () => motionPreviewPresets.find((p) => p.id === activePreset.value) ?? motionPreviewPresets[0],
)

function selectPreset(id: TwinMotionPresetId) {
  activePreset.value = id
  replayTick.value += 1
}

function replayTransition() {
  replayTick.value += 1
}

function burstNumberUpdate() {
  rapidCount.value += 1
  tweenNum.value = Number((1000 + Math.random() * 600).toFixed(2))
}

function cycleState() {
  statePhase.value =
    statePhase.value === 'ready' ? 'loading' : statePhase.value === 'loading' ? 'error' : 'ready'
}
</script>

<template>
  <div data-testid="section-motion">
    <ComponentDetailLayout
      :entry="entry"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
    >
      <!-- Pure White Website-Level Motion Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-row">
          <button type="button" class="docs-ctrl-btn docs-ctrl-btn--primary" :aria-pressed="p3Open" data-testid="p3-open" @click="p3Open = !p3Open">
            {{ p3Open ? '返回 FX 预设' : '打开 M01–M08 动效实验室' }}
          </button>
          <DocsSwitch v-if="p3Open" v-model="p3Disabled" label="停用预览动效" />
        </div>
        <div v-if="p3Open" class="docs-ctrl-row">
          <button
            v-for="[id, label] in p3Cases"
            :key="id"
            type="button"
            class="docs-ctrl-btn"
            :class="{ 'docs-ctrl-btn--active': p3Case === id }"
            :aria-pressed="p3Case === id"
            :data-testid="`p3-case-${id}`"
            @click="p3Case = id"
          >{{ id }} {{ label }}</button>
        </div>
        <div v-else class="docs-ctrl-stack">
          <div class="docs-ctrl-row docs-ctrl-row--between">
            <div class="docs-ctrl-chips">
              <button
                v-for="p in motionPreviewPresets"
                :key="p.id"
                type="button"
                class="docs-ctrl-btn"
                :class="{ 'docs-ctrl-btn--active': activePreset === p.id }"
                :data-motion-btn="p.id"
                @click="selectPreset(p.id)"
              >
                {{ p.label }}
              </button>
            </div>

            <div class="docs-ctrl-row" style="width: auto">
              <span class="docs-ctrl-tag" :class="isReducedMotion ? 'docs-ctrl-tag--warn' : 'docs-ctrl-tag--ok'">
                {{ isReducedMotion ? '降级动效已开启' : '完整动效' }}
              </span>
              <span class="docs-ctrl-tag">{{ isPageHidden ? '页面隐藏暂停' : '前台活跃' }}</span>
            </div>
          </div>

          <div class="docs-ctrl-row">
            <button
              type="button"
              class="docs-ctrl-btn docs-ctrl-btn--primary"
              data-testid="motion-replay-btn"
              @click="replayTransition"
            >
              <Play :size="12" aria-hidden="true" />
              <span>重放动效</span>
            </button>

            <DocsSwitch v-model="slowMotion" label="0.35× 慢放对照" />
            <DocsSwitch v-model="panelCollapsed" label="FX04 折叠/展开" />
            <DocsSwitch v-model="borderFlow" label="FX06/07 流光" />

            <button type="button" class="docs-ctrl-btn" @click="cycleState">
              FX09 状态：{{ statePhase }}
            </button>

            <button
              type="button"
              class="docs-ctrl-btn"
              data-testid="motion-burst-btn"
              @click="burstNumberUpdate"
            >
              <RefreshCw :size="12" aria-hidden="true" />
              <span>FX05 rAF 数字快速跳变 ({{ rapidCount }})</span>
            </button>
          </div>

          <div class="docs-ctrl-meta">
            <span class="docs-ctrl-tag">{{ activeMeta.code }}</span>
            <span>{{ activeMeta.trajectory }}</span>
            <span style="margin-left: auto">{{ slowMotion ? '慢放 0.35×' : '实时 1.0×' }}</span>
          </div>
        </div>
      </template>

      <!-- Pure Industrial HUD Motion Preview Stage ONLY -->
      <P3MotionLab v-if="p3Open" :motion-case="p3Case" :disabled="p3Disabled || isReducedMotion" />
      <div v-else class="lab-grid">
        <div
          class="stage-area"
          :style="{ '--twin-motion-scale': slowMotion ? '2.8' : '1' }"
          data-testid="motion-stage"
        >
          <TwinMotion :preset="activePreset" mode="out-in">
            <TwinPanel
              :key="`${activePreset}-${replayTick}`"
              :title="`当前演示：${activeMeta.label} (${activePreset})`"
              frame-style="P03"
              title-style="T04"
              :badge="`#${replayTick + 1}`"
              :animated="borderFlow"
              collapsible
              v-model:collapsed="panelCollapsed"
              :loading="statePhase === 'loading'"
            >
              <TwinMotion preset="state-fade" mode="out-in">
                <div v-if="statePhase === 'error'" key="err" class="state-alert">
                  <AlertTriangle :size="15" aria-hidden="true" />
                  <span>FX09 模拟可恢复异常态：数据源心跳超时，支持原地无位移淡入恢复。</span>
                </div>
                <p v-else key="ok" class="lab-note">
                  点击上方不同动效预设或“重放动效”即可直接对比离场与入场轨迹；开启“0.35× 慢放对照”可逐帧观察展开、滑入与交接差异。
                </p>
              </TwinMotion>
            </TwinPanel>
          </TwinMotion>
        </div>

        <div class="lab-box">
          <TwinMetric
            label="FX05 受控补间数值（DEMO）"
            :value="tweenNum"
            unit="m³/s"
            :progress="Math.min(100, Math.round((tweenNum / 1600) * 100))"
            display-style="progress"
            demo
          />
          <div class="preset-table">
            <div v-for="item in TWIN_MOTION_PRESETS" :key="item.code" class="preset-row">
              <strong class="twin-tabular">{{ item.code }}</strong>
              <span class="preset-name">{{ item.name }}</span>
              <span class="preset-mech twin-tabular">{{ item.durationMs }}ms · {{ item.mechanism }}</span>
            </div>
          </div>
        </div>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.lab-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.lab-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
}

.stage-area {
  min-height: 210px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  overflow: hidden;
  border: 1px dashed rgba(var(--twin-color-structure-rgb), 0.85);
  background: radial-gradient(circle at 50% 50%, rgba(var(--twin-color-accent-rgb), 0.05), transparent 72%);
}

.lab-note {
  margin: 0;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  line-height: 1.55;
}

.state-alert {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  font-size: 12px;
  color: var(--twin-color-danger);
  border: 1px solid rgba(239, 68, 68, 0.45);
  background: rgba(239, 68, 68, 0.1);
}

.preset-table {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.preset-row {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 4px 7px;
  font-size: 11.5px;
  background: rgba(var(--twin-color-panel-rgb), 0.52);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.7);
}

.preset-row strong {
  color: var(--twin-color-accent);
}

.preset-name {
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.preset-mech {
  font-size: 10.5px;
  color: var(--twin-color-muted);
}

@media (max-width: 1280px) {
  .lab-grid {
    grid-template-columns: 1fr;
  }
}
</style>
