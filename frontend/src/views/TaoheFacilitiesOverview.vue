<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { TwinButton, TwinHeader, TwinLayout, TwinMapToolbar, TwinPanel, TwinStyleScope, useVisibilityPause, type TwinMapAction } from '@twin-ui'
import { taoheFacilities } from '@/data/taoheFacilities'
import type { createTaoheMap } from '@/engines/cesium/taoheMap'

const container = ref<HTMLDivElement>()
const activeId = ref(taoheFacilities[0].id)
const activeFacility = computed(() => taoheFacilities.find(({ id }) => id === activeId.value) ?? taoheFacilities[0])
const phase = ref<'loading' | 'ready' | 'error'>('loading')
const { isPageHidden } = useVisibilityPause()
let map: Awaited<ReturnType<typeof createTaoheMap>> | undefined
let task: AbortController | undefined

const actions: readonly TwinMapAction[] = [
  { id: 'zoom-in', label: '放大视图', icon: 'zoom-in' },
  { id: 'zoom-out', label: '缩小视图', icon: 'zoom-out' },
  { id: 'reset', label: '显示全部设施', icon: 'reset-view' },
]

async function load() {
  if (!container.value || phase.value === 'ready') return
  task?.abort()
  const controller = new AbortController()
  task = controller
  phase.value = 'loading'
  try {
    const { createTaoheMap } = await import('@/engines/cesium/taoheMap')
    controller.signal.throwIfAborted()
    map = await createTaoheMap(container.value, taoheFacilities, (id) => { activeId.value = id }, controller.signal)
    if (controller.signal.aborted) {
      map.dispose()
      map = undefined
      return
    }
    map.select(activeId.value)
    map.setVisible(!isPageHidden.value)
    phase.value = 'ready'
  } catch {
    if (!controller.signal.aborted) phase.value = 'error'
  }
}

function select(id: string) {
  activeId.value = id
  map?.focus(id)
}

function act(id: string) {
  if (id === 'reset') map?.reset()
  else if (id === 'zoom-in' || id === 'zoom-out') map?.zoom(id === 'zoom-in' ? 'in' : 'out')
}

watch(activeId, (id) => map?.select(id))
watch(isPageHidden, (hidden) => map?.setVisible(!hidden))
onMounted(load)
onBeforeUnmount(() => {
  task?.abort()
  map?.dispose()
  map = undefined
})
</script>

<template>
  <TwinStyleScope theme="industrial-hud" family="industrial-hud" class="taohe-root">
    <TwinLayout template="L01">
      <template #header>
        <TwinHeader
          title="洮河水库设施分布"
          subtitle="九甸峡 · 海甸峡"
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          status="unknown"
          status-label="资料待核"
        >
          <template #left>
            <RouterLink class="taohe-nav twin-focus-ring" :to="{ name: 'basin-overview' }">返回流域演示</RouterLink>
          </template>
        </TwinHeader>
      </template>

      <template #scene>
        <div
          ref="container"
          class="taohe-map"
          data-testid="taohe-map"
          :data-map-state="phase"
          aria-label="洮河设施 Cesium 地图"
        />
        <div v-if="phase !== 'ready'" class="taohe-message">
          <p v-if="phase === 'loading'" role="status">正在加载 Cesium 底图</p>
          <template v-else>
            <p role="alert">Cesium 底图未能加载，请检查 WebGL2 和本地底图资源。</p>
            <TwinButton size="sm" @click="load">重试</TwinButton>
          </template>
        </div>
      </template>

      <template #left>
        <TwinPanel title="设施名录">
          <div class="taohe-list">
            <button
              v-for="facility in taoheFacilities"
              :key="facility.id"
              type="button"
              class="taohe-item twin-focus-ring"
              :data-testid="`taohe-select-${facility.id}`"
              :aria-pressed="facility.id === activeId"
              @click="select(facility.id)"
            >
              <span>{{ facility.name }}</span>
              <small :class="facility.geometry.kind">{{ facility.geometry.kind === 'point' ? '给定坐标点' : '资料坐标范围' }}</small>
            </button>
          </div>
        </TwinPanel>
        <TwinPanel title="地图图例">
          <div class="taohe-legend">
            <p><i class="point" /> 给定坐标点</p>
            <p><i class="extent" /> 资料坐标范围</p>
          </div>
        </TwinPanel>
      </template>

      <template #right>
        <TwinPanel :title="activeFacility.name" subtitle="用户提供的工程资料" data-testid="taohe-details">
          <p>{{ activeFacility.location }}</p>
          <p class="taohe-coordinates">{{ activeFacility.coordinateLabel }}</p>
          <p class="taohe-muted">水平坐标系与高程基准待核。</p>
          <dl class="taohe-specs">
            <div v-for="item in activeFacility.specifications" :key="item.label">
              <dt>{{ item.label }}</dt>
              <dd class="twin-tabular">{{ item.value }}</dd>
            </div>
          </dl>
        </TwinPanel>
        <TwinPanel title="资料所述相邻设施">
          <ul class="taohe-relations">
            <li v-for="relation in activeFacility.relations" :key="relation">{{ relation }}</li>
          </ul>
        </TwinPanel>
      </template>

      <template v-if="phase === 'ready'" #toolbar>
        <TwinMapToolbar :actions="actions" @action="act" />
      </template>
    </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.taohe-root { min-height: 100vh; }
.taohe-map { position: absolute; inset: 0; background: var(--twin-color-canvas); }
.taohe-message { position: absolute; z-index: 2; top: 48%; left: 50%; width: min(270px, 80%); transform: translateX(-50%); padding: 12px; background: var(--twin-color-bg); text-align: center; }
.taohe-message p { margin: 0 0 8px; }
.taohe-nav { display: inline-flex; padding: 5px 9px; border: 1px solid var(--twin-color-border-subtle); color: var(--twin-color-text); text-decoration: none; }
.taohe-list { display: grid; gap: 8px; }
.taohe-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px; border: 1px solid var(--twin-color-border-subtle); color: var(--twin-color-text); background: var(--twin-color-bg); text-align: left; cursor: pointer; }
.taohe-item[aria-pressed='true'] { border-color: var(--twin-color-accent); background: rgba(var(--twin-color-accent-rgb), 0.1); }
.taohe-item small { flex: none; }
.point { color: #54e2ff; }
.extent { color: #ffc46b; }
.taohe-legend p { display: flex; align-items: center; gap: 9px; }
.taohe-legend i { width: 10px; height: 10px; border: 1px solid currentColor; background: currentColor; }
.taohe-legend .point { border-radius: 50%; }
.taohe-coordinates { color: var(--twin-color-accent); }
.taohe-muted, .taohe-specs dt { color: var(--twin-color-muted); }
.taohe-specs { margin: 8px 0 0; }
.taohe-specs div { display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid var(--twin-color-border-subtle); padding: 7px 0; }
.taohe-specs dd { margin: 0; text-align: right; }
.taohe-relations { display: grid; gap: 7px; padding-left: 16px; }
.taohe-map :deep(.cesium-viewer-bottom) { bottom: 5px; }
</style>
