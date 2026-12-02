<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { TwinButton, TwinChart, TwinLayout, TwinMetric, TwinPanel, TwinSpatialMarker, TwinTimeController } from '@twin-ui'

const props = defineProps<{ motionCase: string; disabled: boolean }>()

const replay = ref(0)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const compactChart = ref(false)
const mode = ref<'监测' | '视频' | '仿真'>('监测')
const level = ref<number | null>(1250)
const selected = ref(false)
const cursor = ref(0)
const playing = ref(false)
const activeScene = ref<'库区' | '枢纽'>('库区')
const requestedScene = ref(activeScene.value)
const phase = ref<'ready' | 'loading' | 'error'>('ready')
let loadTimer: ReturnType<typeof setTimeout> | undefined

const chartData = {
  categories: ['08:00', '09:00', '10:00', '11:00'],
  series: [{ name: 'DEMO', data: [24, 28, null, 31] }],
}

function cancelLoad() {
  clearTimeout(loadTimer)
  loadTimer = undefined
}

function loadScene(target: typeof activeScene.value, fail = false) {
  cancelLoad()
  requestedScene.value = target
  phase.value = 'loading'
  // The delay is a Studio fixture for an asynchronous UI handoff.
  loadTimer = setTimeout(() => {
    loadTimer = undefined
    if (!fail) activeScene.value = target
    phase.value = fail ? 'error' : 'ready'
  }, 650)
}

function keepCurrentScene() {
  cancelLoad()
  requestedScene.value = activeScene.value
  phase.value = 'ready'
}

async function burstSceneSwitch() {
  const demo = props.motionCase
  const start = activeScene.value
  const target = start === '库区' ? '枢纽' : '库区'
  for (const scene of [target, start, target] as const) {
    if (props.motionCase !== demo) return
    loadScene(scene)
    await nextTick()
  }
}

watch(() => props.motionCase, () => {
  keepCurrentScene()
  playing.value = false
})
onBeforeUnmount(cancelLoad)
</script>

<template>
  <section
    class="p3-lab"
    data-testid="p3-motion-lab"
    :data-motion-case="motionCase"
    :data-twin-motion="disabled ? 'reduced' : undefined"
  >
    <template v-if="motionCase === 'M01' || motionCase === 'M02'">
      <div class="p3-actions">
        <TwinButton v-if="motionCase === 'M01'" size="sm" data-testid="p3-replay" @click="replay++">重放入场</TwinButton>
        <template v-else>
          <TwinButton size="sm" data-testid="p3-chart-resize" @click="compactChart = !compactChart">
            {{ compactChart ? '恢复图表宽度' : '缩窄图表' }}
          </TwinButton>
        </template>
      </div>
      <TwinLayout
        :key="`${motionCase}-${replay}`"
        v-model:left-collapsed="leftCollapsed"
        v-model:right-collapsed="rightCollapsed"
        class="p3-layout"
        contained
        :entrance="motionCase === 'M01'"
      >
        <template #header><h2 class="p3-heading">水库场景 · DEMO</h2></template>
        <template #scene><div class="p3-scene p3-scene--reservoir" /></template>
        <template #left>
          <TwinPanel title="示例过程线" demo>
            <div :style="{ width: compactChart && motionCase === 'M02' ? '68%' : '100%' }">
              <TwinChart kind="C01" :data="chartData" :animate="!disabled" height="126px" demo />
            </div>
          </TwinPanel>
        </template>
        <template #right>
          <TwinPanel title="场景图层">
            <p>库面与地形测试几何</p>
          </TwinPanel>
        </template>
      </TwinLayout>
    </template>

    <template v-else-if="motionCase === 'M03'">
      <div class="p3-actions">
        <TwinButton
          v-for="item in (['监测', '视频', '仿真'] as const)"
          :key="item"
          size="sm"
          :aria-pressed="mode === item"
          @click="mode = item"
        >{{ item }}</TwinButton>
      </div>
      <TwinPanel :key="mode" class="twin-mode-enter" :title="`${mode} · DEMO`" data-testid="p3-mode-panel">
        <p>{{ { 监测: '待接入观测', 视频: '待接入视频源', 仿真: '仿真参数演示' }[mode] }}</p>
      </TwinPanel>
    </template>

    <template v-else-if="motionCase === 'M04'">
      <div class="p3-actions">
        <TwinButton size="sm" data-testid="p3-number-update" @click="level = level === 1250 ? 1460 : 1250">更新数值</TwinButton>
        <TwinButton size="sm" data-testid="p3-number-missing" @click="level = null">标记缺测</TwinButton>
      </div>
      <TwinMetric label="示例流量" :value="level" :quality="level === null ? 'missing' : 'valid'" :animate="!disabled" unit="m³/s" demo />
    </template>

    <template v-else-if="motionCase === 'M05'">
      <TwinPanel title="点位选择" frame-style="P03" :animated="selected && !disabled">
        <TwinSpatialMarker label="示例测点" status="demo" :selected="selected" :pulse="selected && !disabled" @select="selected = !selected" />
      </TwinPanel>
    </template>

    <template v-else-if="motionCase === 'M06' || motionCase === 'M07'">
      <div class="p3-actions">
        <TwinButton size="sm" data-testid="p3-scene-load" @click="loadScene(motionCase === 'M06' ? activeScene : (activeScene === '库区' ? '枢纽' : '库区'))">
          {{ motionCase === 'M06' ? '重新加载' : '切换场景' }}
        </TwinButton>
        <TwinButton v-if="motionCase === 'M07'" size="sm" data-testid="p3-scene-burst" @click="burstSceneSwitch">快速切换三次</TwinButton>
        <TwinButton size="sm" data-testid="p3-scene-fail" @click="loadScene(activeScene === '库区' ? '枢纽' : '库区', true)">模拟加载失败</TwinButton>
      </div>
      <div class="p3-scene-stage" data-testid="p3-scene-stage" :data-phase="phase" :data-scene="activeScene">
        <div
          :key="activeScene"
          class="p3-scene twin-scene-enter"
          :class="activeScene === '库区' ? 'p3-scene--reservoir' : 'p3-scene--engineering'"
        />
        <span class="p3-scene-label">{{ activeScene }} · DEMO</span>
        <div v-if="phase === 'loading'" class="p3-scene-feedback">
          <div role="status">
            <div class="twin-skeleton-bar p3-progress" />
            正在加载{{ requestedScene }}示例场景…
          </div>
          <TwinButton size="sm" @click="keepCurrentScene">取消加载</TwinButton>
        </div>
        <div v-else-if="phase === 'error'" class="p3-scene-feedback">
          <span role="alert">{{ requestedScene }}示例场景加载失败</span>
          <div class="p3-actions">
            <TwinButton size="sm" @click="loadScene(requestedScene)">重试</TwinButton>
            <TwinButton size="sm" @click="keepCurrentScene">保留当前场景</TwinButton>
          </div>
        </div>
      </div>
    </template>

    <TwinTimeController v-else v-model="cursor" v-model:playing="playing" :max="600" :step="10" mode="simulation" layout="compact" />
  </section>
</template>

<style scoped>
.p3-lab { display: grid; gap: 12px; }
.p3-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.p3-layout { min-height: 295px; --twin-sidebar-width: clamp(116px, 32%, 240px); }
.p3-heading { margin: 0; padding: 12px; border-bottom: 1px solid var(--twin-color-border-strong); }
.p3-scene-stage { position: relative; min-height: 220px; overflow: hidden; background: var(--twin-color-canvas); }
.p3-scene {
  position: absolute;
  inset: 0;
  background:
    repeating-linear-gradient(0deg, transparent 0 27px, rgb(0 216 255 / 10%) 28px 29px),
    repeating-linear-gradient(90deg, transparent 0 27px, rgb(0 216 255 / 10%) 28px 29px);
}
.p3-scene::before {
  content: '';
  position: absolute;
  inset: 32% 28%;
  border: 1px solid var(--twin-color-accent);
  background: rgb(0 216 255 / 18%);
}
.p3-scene--reservoir::before { border-radius: 64% 35% 60% 40%; transform: rotate(-12deg); }
.p3-scene--engineering::before { inset: 30% 43%; transform: skewY(-14deg); }
.p3-scene-label { position: absolute; top: 10px; left: 12px; }
.p3-scene-feedback {
  position: absolute;
  inset: 0;
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 10px;
  text-align: center;
  background: rgb(var(--twin-color-canvas-rgb) / 72%);
}
.p3-progress { width: 110px; height: 5px; margin: 0 auto 8px; }
</style>
