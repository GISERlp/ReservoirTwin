<script setup lang="ts">
import { computed, ref } from 'vue'
import { AlertTriangle, Play, RefreshCw } from '@lucide/vue'
import {
  TWIN_MOTION_PRESETS,
  TwinButton,
  TwinMetric,
  TwinMotion,
  TwinPanel,
  TwinStatusTag,
  TwinSwitch,
  useReducedMotion,
  useVisibilityPause,
  type TwinMotionPresetId,
} from '@twin-ui'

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

interface PresetOption {
  id: TwinMotionPresetId
  code: string
  label: string
  trajectory: string
}

const motionPreviewPresets: PresetOption[] = [
  {
    id: 'panel-fade',
    code: 'FX01',
    label: 'FX01 面板渐入',
    trajectory: '垂直上浮 +18px → 0px + 透明度平滑淡入（320ms）',
  },
  {
    id: 'mechanical-unfold',
    code: 'FX02',
    label: 'FX02 机械展开',
    trajectory: '顶缘轴心舱门展开：scale(0.88, 0.56) + clip-path 自上而下解锁（420ms）',
  },
  {
    id: 'sidebar-slide-left',
    code: 'FX03-L',
    label: 'FX03 左栏滑入',
    trajectory: '从左视口外 X -64px 水平推入（300ms）',
  },
  {
    id: 'sidebar-slide-right',
    code: 'FX03-R',
    label: 'FX03 右栏滑入',
    trajectory: '从右视口外 X +64px 水平推入（300ms）',
  },
  {
    id: 'module-switch',
    code: 'FX08',
    label: 'FX08 模块切换',
    trajectory: '接力式横移：旧态左出 -30px → 新态右入 +30px + 微缩放（240ms）',
  },
  {
    id: 'state-fade',
    code: 'FX09',
    label: 'FX09 状态交接',
    trajectory: '严格原地零位移：仅透明度 + 2px 轻柔焦交接（260ms）',
  },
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
  // Rapid repeated triggers verify cancellation of prior rAF animations
  rapidCount.value += 1
  tweenNum.value = Number((1000 + Math.random() * 600).toFixed(2))
}

function cycleState() {
  statePhase.value =
    statePhase.value === 'ready' ? 'loading' : statePhase.value === 'loading' ? 'error' : 'ready'
}
</script>

<template>
  <div class="motion-showcase" data-testid="section-motion">
    <TwinPanel
      title="UI-12 · TwinUI 公共动效预设实验室（零 GSAP 依赖）"
      subtitle="纯 CSS/SVG/Vue Transition/rAF · 支持降级动效与快速触发中断"
      frame-style="P04"
      title-style="T06"
      :animated="borderFlow"
      badge="FX01–FX09"
    >
      <template #extra>
        <div class="status-meta">
          <TwinStatusTag
            :status="isReducedMotion ? 'warning' : 'normal'"
            :label="isReducedMotion ? '降级动效已开启' : '完整动效'"
            compact
          />
          <TwinStatusTag
            :status="isPageHidden ? 'offline' : 'demo'"
            :label="isPageHidden ? '页面隐藏暂停' : '前台活跃'"
            compact
          />
        </div>
      </template>

      <div class="lab-grid">
        <!-- Left: Interactive Transition Sandbox -->
        <div class="lab-box">
          <div class="lab-bar">
            <div class="preset-pills">
              <TwinButton
                v-for="p in motionPreviewPresets"
                :key="p.id"
                variant="wireframe"
                size="sm"
                :selected="activePreset === p.id"
                :data-motion-btn="p.id"
                @click="selectPreset(p.id)"
              >
                {{ p.label }}
              </TwinButton>
            </div>
            <div class="lab-bar-actions">
              <TwinSwitch v-model="slowMotion" label="0.35× 慢放对照" size="sm" />
              <TwinButton variant="chamfer" size="sm" data-testid="motion-replay-btn" @click="replayTransition">
                <template #icon><Play :size="12" /></template>
                重放动效
              </TwinButton>
            </div>
          </div>

          <div class="trajectory-strip twin-tabular">
            <span class="trajectory-code">{{ activeMeta.code }}</span>
            <span>{{ activeMeta.trajectory }}</span>
            <span class="trajectory-speed">{{ slowMotion ? '慢放 0.35×' : '实时 1.0×' }}</span>
          </div>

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
                    点击上方不同动效按钮或“重放动效”即可直接对比离场与入场轨迹；开启“0.35× 慢放对照”可逐帧观察展开、滑入与交接差异。
                  </p>
                </TwinMotion>

                <template #footer>
                  <div class="foot-actions">
                    <TwinButton variant="wireframe" size="sm" @click="panelCollapsed = !panelCollapsed">
                      FX04 折叠/展开
                    </TwinButton>
                    <TwinButton variant="wireframe" size="sm" @click="cycleState">
                      FX09 状态：{{ statePhase }}
                    </TwinButton>
                    <TwinSwitch v-model="borderFlow" label="FX06/07 流光" size="sm" />
                  </div>
                </template>
              </TwinPanel>
            </TwinMotion>
          </div>
        </div>

        <!-- Right: Interruptible rAF Tween Test -->
        <div class="lab-box">
          <div class="lab-bar">
            <span class="lab-title">FX05 · rAF 数字快速连续触发中断测试</span>
            <TwinButton variant="armor" size="sm" data-testid="motion-burst-btn" @click="burstNumberUpdate">
              <template #icon><RefreshCw :size="12" /></template>
              快速跳变 ({{ rapidCount }})
            </TwinButton>
          </div>
          <TwinMetric
            label="受控补间数值（DEMO）"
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
    </TwinPanel>
  </div>
</template>

<style scoped>
.motion-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.status-meta {
  display: inline-flex;
  gap: 6px;
}

.lab-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.lab-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  border: 1px solid var(--twin-color-border-subtle);
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
}

.lab-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.preset-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lab-bar-actions {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.lab-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--twin-color-highlight);
}

.trajectory-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  font-size: 11.5px;
  color: var(--twin-color-text);
  background: rgba(var(--twin-color-accent-rgb), 0.08);
  border-left: 2px solid var(--twin-color-accent);
}

.trajectory-code {
  padding: 1px 6px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--twin-color-on-accent);
  background: var(--twin-color-accent);
}

.trajectory-speed {
  margin-left: auto;
  font-size: 10.5px;
  color: var(--twin-color-highlight);
  white-space: nowrap;
}

.stage-area {
  min-height: 190px;
  padding: 12px 14px;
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

.foot-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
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
