<script setup lang="ts">
import { ref } from 'vue'
import { Play, RefreshCw } from '@lucide/vue'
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
const stageVisible = ref(true)
const panelCollapsed = ref(false)
const borderFlow = ref(true)
const tweenNum = ref(1248.6)
const rapidCount = ref(0)
const statePhase = ref<'ready' | 'loading' | 'error'>('ready')

const motionPreviewPresets: { id: TwinMotionPresetId; label: string }[] = [
  { id: 'panel-fade', label: 'FX01 面板渐入' },
  { id: 'mechanical-unfold', label: 'FX02 机械展开' },
  { id: 'sidebar-slide-left', label: 'FX03 侧栏滑入' },
  { id: 'module-switch', label: 'FX08 模块切换' },
  { id: 'state-fade', label: 'FX09 状态交接' },
]

function replayTransition() {
  replayTick.value += 1
  stageVisible.value = false
  setTimeout(() => {
    stageVisible.value = true
  }, 40)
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
      title="UI-12 · TwinUI 公共动效预设实验室（纯 CSS/SVG/Vue Transition/rAF · 零 GSAP 依赖）"
      subtitle="统一 duration/easing tokens，全面支持 prefers-reduced-motion、快速重复触发中断与后台标签自动暂停"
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
            <TwinButton
              v-for="p in motionPreviewPresets"
              :key="p.id"
              variant="wireframe"
              size="sm"
              :selected="activePreset === p.id"
              @click="activePreset = p.id; replayTransition()"
            >
              {{ p.label }}
            </TwinButton>
            <TwinButton variant="chamfer" size="sm" data-testid="motion-replay-btn" @click="replayTransition">
              <template #icon><Play :size="12" /></template>
              重放动效
            </TwinButton>
          </div>

          <div class="stage-area">
            <TwinMotion :preset="activePreset">
              <TwinPanel
                v-if="stageVisible"
                :key="`${activePreset}-${replayTick}`"
                :title="`当前演示：${activePreset}`"
                frame-style="P03"
                title-style="T04"
                :animated="borderFlow"
                collapsible
                v-model:collapsed="panelCollapsed"
                :loading="statePhase === 'loading'"
              >
                <p class="lab-note">
                  可快速连点上方“重放动效”或折叠按钮，观察 Vue Transition 中断前序过渡并无缝衔接。
                </p>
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
  gap: 6px;
}

.lab-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--twin-color-highlight);
}

.stage-area {
  min-height: 165px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.lab-note {
  margin: 0;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  line-height: 1.55;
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
