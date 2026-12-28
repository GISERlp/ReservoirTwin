<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Box, Crosshair, Map, Waves } from '@lucide/vue'
import { TwinButton, TwinHeader, TwinLayout, TwinMapToolbar, TwinPanel, TwinStyleScope, useVisibilityPause, type TwinMapAction } from '@reservoirtwin/twin-ui'
import { taoheFacilities } from '@/data/taoheFacilities'
import type { createTaoheMap } from '@/engines/cesium/taoheMap'

const container = ref<HTMLDivElement>()
const route = useRoute()
const router = useRouter()
const initialFacility = taoheFacilities[0].id
const activeId = computed(() => {
  if (route.query.model === 'jiudianxia') return 'jiudianxia'
  return taoheFacilities.find(({ id }) => id === route.query.facility)?.id ?? initialFacility
})
const view = computed(() => route.query.model === 'jiudianxia'
  ? 'model' : route.query.view === 'facility' ? 'facility' : 'basin')
const previewOpen = computed(() => view.value === 'model')
const JiudianxiaPreview = defineAsyncComponent(() => import('@/components/JiudianxiaPreview.vue'))
const activeFacility = computed(() => taoheFacilities.find(({ id }) => id === activeId.value) ?? taoheFacilities[0])
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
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
    map = await createTaoheMap(container.value, taoheFacilities, select, controller.signal)
    if (controller.signal.aborted) {
      map.dispose()
      map = undefined
      return
    }
    syncMap()
    phase.value = 'ready'
  } catch {
    if (!controller.signal.aborted) phase.value = 'error'
  }
}

function select(id: string) {
  void router.push(destination('facility', id))
}

function destination(next: 'basin' | 'facility' | 'model', id = activeId.value) {
  return { name: 'basin-overview', query: {
    map: 'taohe',
    facility: next === 'model' ? 'jiudianxia' : id,
    view: next === 'facility' ? 'facility' : undefined,
    model: next === 'model' ? 'jiudianxia' : undefined,
  } }
}

function syncMap() {
  map?.select(activeId.value)
  map?.setVisible(!isPageHidden.value && !previewOpen.value)
  if (view.value === 'facility') map?.focus(activeId.value)
  if (view.value === 'basin') map?.reset()
}

function act(id: string) {
  if (id === 'reset') {
    if (view.value === 'basin') map?.reset()
    else void router.push(destination('basin'))
  }
  else if (id === 'zoom-in' || id === 'zoom-out') map?.zoom(id === 'zoom-in' ? 'in' : 'out')
}

watch([activeId, view], syncMap, { flush: 'post' })
watch(isPageHidden, (hidden) => map?.setVisible(!hidden && !previewOpen.value))
onMounted(load)
onBeforeUnmount(() => {
  task?.abort()
  map?.dispose()
  map = undefined
})
</script>

<template>
  <TwinStyleScope theme="industrial-hud" family="industrial-hud" class="taohe-root">
    <TwinLayout template="L01" v-model:left-collapsed="leftCollapsed" v-model:right-collapsed="rightCollapsed">
      <template #header>
        <TwinHeader
          title="洮河水库数字孪生"
          :subtitle="view === 'basin' ? '流域总览 · 洮河中游' : activeFacility.name + (previewOpen ? ' · 枢纽三维' : ' · 设施定位')"
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          status="unknown"
          status-label="资料待核"
        >
          <template #left>
            <RouterLink v-if="previewOpen" class="taohe-nav twin-focus-ring" :to="destination('facility')">返回设施地图</RouterLink>
            <RouterLink v-else class="taohe-nav twin-focus-ring" :to="{ name: 'basin-overview', query: { demo: '1' } }">演示工作台</RouterLink>
          </template>
        </TwinHeader>
      </template>

      <template #scene>
        <div
          ref="container"
          v-show="!previewOpen"
          class="taohe-map"
          data-testid="taohe-map"
          :data-map-state="phase"
          aria-label="洮河设施 Cesium 地图"
        />
        <JiudianxiaPreview v-if="previewOpen" />
        <div v-else-if="phase !== 'ready'" class="taohe-message">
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
        <TwinPanel title="洮河梯级关系" subtitle="工程资料 · 关系示意">
          <div class="taohe-cascade">
            <button type="button" class="taohe-item twin-focus-ring" :aria-pressed="activeId === 'jiudianxia'" @click="select('jiudianxia')">九甸峡</button>
            <p><span aria-hidden="true">↓</span> 相距约 26 km</p>
            <button type="button" class="taohe-item twin-focus-ring" :aria-pressed="activeId === 'haidianxia'" @click="select('haidianxia')">海甸峡</button>
          </div>
        </TwinPanel>
        <TwinPanel v-if="!previewOpen" title="地图图例">
          <div class="taohe-legend">
            <p><i class="point" /> 给定坐标点</p>
            <p><i class="extent" /> 资料坐标范围</p>
            <p><i class="taohe-dash" /> 梯级关系示意</p>
          </div>
        </TwinPanel>
      </template>

      <template #right>
        <TwinPanel :title="activeFacility.name" subtitle="用户提供的工程资料" data-testid="taohe-details">
          <p>{{ activeFacility.location }}</p>
          <p class="taohe-coordinates">{{ activeFacility.coordinateLabel }}</p>
          <p class="taohe-muted">水平坐标系与高程基准待核。</p>
          <RouterLink v-if="activeFacility.id === 'jiudianxia' && !previewOpen" class="taohe-nav taohe-primary twin-focus-ring" :to="destination('model')">查看九甸峡三维模型</RouterLink>
          <p v-else-if="activeFacility.id !== 'jiudianxia'" class="taohe-muted">三维模型待建</p>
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

      <template v-if="phase === 'ready' && !previewOpen" #toolbar>
        <TwinMapToolbar :actions="actions" @action="act" />
      </template>
      <template #bottom>
        <nav class="taohe-dock" aria-label="场景导航">
          <RouterLink :to="destination('basin')" :aria-current="view === 'basin' ? 'page' : undefined"><Map :size="17" /> 流域总览</RouterLink>
          <RouterLink :to="destination('facility')" :aria-current="view === 'facility' ? 'page' : undefined"><Crosshair :size="17" /> 设施地图</RouterLink>
          <RouterLink v-if="activeId === 'jiudianxia'" :to="destination('model')" :aria-current="previewOpen ? 'page' : undefined"><Box :size="17" /> 枢纽三维</RouterLink>
          <span v-else class="dock-unavailable"><Box :size="17" /> 三维待建</span>
          <span class="dock-location"><Waves :size="16" /> {{ activeFacility.name }}</span>
        </nav>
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
.taohe-primary { color: #9ff1ff; border-color: #4cbccc; background: #12394b; }
.taohe-cascade { display: grid; gap: 6px; }
.taohe-cascade p { margin: 0; padding-left: 10px; color: var(--twin-color-muted); font-size: .82rem; }
.taohe-cascade span { color: #5fe0ef; padding-right: 6px; }
.taohe-dock { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; width: max-content; max-width: 100%; margin-inline: auto; padding: 6px; border: 1px solid #367183; background: #0b2536f2; border-radius: 10px; }
.taohe-dock a, .taohe-dock span { display: inline-flex; align-items: center; gap: 6px; padding: 7px 10px; color: #c5e2eb; font-size: .85rem; text-decoration: none; border-radius: 5px; }
.taohe-dock a:hover, .taohe-dock a[aria-current] { background: #1b5267; color: #c1faff; }
.taohe-dock .dock-unavailable { color: #9ab0bd; }
.taohe-dock .dock-location { border-left: 1px solid #367183; }
@media (max-width: 620px) { .taohe-dock .dock-location { display: none; } }
.taohe-list { display: grid; gap: 8px; }
.taohe-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px; border: 1px solid var(--twin-color-border-subtle); color: var(--twin-color-text); background: var(--twin-color-bg); text-align: left; cursor: pointer; }
.taohe-item[aria-pressed='true'] { border-color: var(--twin-color-accent); background: rgba(var(--twin-color-accent-rgb), 0.1); }
.taohe-item small { flex: none; }
.point { color: #54e2ff; }
.extent { color: #ffc46b; }
.taohe-legend p { display: flex; align-items: center; gap: 9px; }
.taohe-legend i { width: 10px; height: 10px; border: 1px solid currentColor; background: currentColor; }
.taohe-legend .point { border-radius: 50%; }
.taohe-legend .taohe-dash { height: 0; color: #54e2ff; border: 0; border-top: 2px dashed currentColor; }
.taohe-coordinates { color: var(--twin-color-accent); }
.taohe-muted, .taohe-specs dt { color: var(--twin-color-muted); }
.taohe-specs { margin: 8px 0 0; }
.taohe-specs div { display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid var(--twin-color-border-subtle); padding: 7px 0; }
.taohe-specs dd { margin: 0; text-align: right; }
.taohe-relations { display: grid; gap: 7px; padding-left: 16px; }
.taohe-map :deep(.cesium-viewer-bottom) { bottom: 5px; }
</style>
