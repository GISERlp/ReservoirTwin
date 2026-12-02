<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { Box, ChevronRight, Database, Map as MapIcon } from '@lucide/vue'
import { TwinButton, TwinHeader, TwinLayout, TwinMapToolbar, TwinPanel, TwinSegmented, TwinSelect, TwinStyleScope, type TwinMapAction } from '@twin-ui'
import BasinWeather from '@/components/BasinWeather.vue'
import { taoheFacilities } from '@/data/taoheFacilities'
import type { BasinMarker, ImageryStatus, mountUpperYellowMap } from '@/engines/openlayers/upperYellowMap'
import { damParts } from '@/engines/three/virtualDamParts'

const props = withDefaults(defineProps<{ model?: boolean }>(), { model: false })
const VirtualDam = defineAsyncComponent(() => import('@/components/VirtualDamPreview.vue'))
const route = useRoute()
const router = useRouter()
type Site = BasinMarker & { kind?: string; river?: string; sourceUrl?: string; note?: string; region?: string }
type Catalog = {
  facilities?: Site[]
  basin?: { subbasinCount: number; displayReachCount: number; gdwBarrierCount: number; note: string }
  sources?: { id: string; name: string; url: string }[]
}
const sites = ref<Site[]>([])
const basinInfo = ref<Catalog['basin']>()
const sourceLinks = ref<NonNullable<Catalog['sources']>>([])
const host = ref<HTMLDivElement>()
const catalogState = ref<'loading' | 'ready' | 'error'>('loading')
const mapState = ref<'loading' | 'ready' | 'error'>('loading')
const imageryState = ref<ImageryStatus>('loading')
const mapRetry = ref(0)
const catalogRetry = ref(0)
const showNetwork = ref(false)
const showEnclosed = ref(false)
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const compact = ref(false)
const filter = ref('')
const section = ref<'facility' | 'data'>('facility')
const gateStates = ref([false, false, false, false])
const selectedPartId = ref<string | null>(null)
const selectedPart = computed(() => damParts.find((part) => part.id === selectedPartId.value))
const partOptions = damParts.map((part) => ({ value: part.id, label: part.name }))
function selectPart(id: string | number | null) {
  selectedPartId.value = typeof id === 'string' ? id : null
  if (selectedPartId.value) toggleRail('right', false)
}
const activeId = computed(() => String(props.model ? route.params.reservoirId ?? '' : route.query.facility ?? ''))
const active = computed(() => sites.value.find((s) => s.id === activeId.value) ?? (!activeId.value ? sites.value[0] : undefined))
const details = computed(() => taoheFacilities.find((f) => f.id === active.value?.id))
const filtered = computed(() => sites.value.filter((site) => [site.name, site.river, site.region].some((v) => v?.includes(filter.value.trim()))))
let map: Awaited<ReturnType<typeof mountUpperYellowMap>> | undefined
let narrowScreen: MediaQueryList | undefined
const actions: readonly TwinMapAction[] = [
  { id: 'in', label: '放大地图', icon: 'zoom-in' },
  { id: 'out', label: '缩小地图', icon: 'zoom-out' },
  { id: 'fit', label: '定位全流域', icon: 'reset-view' },
]
const tabs = [
  { value: 'facility', label: '工程资料' },
  { value: 'data', label: '数据来源', icon: Database },
]
function syncRails() {
  compact.value = narrowScreen?.matches ?? false
  leftCollapsed.value = compact.value
  rightCollapsed.value = compact.value
}
function toggleRail(side: 'left' | 'right', collapsed: boolean) {
  if (side === 'left') {
    leftCollapsed.value = collapsed
    if (compact.value && !collapsed) rightCollapsed.value = true
  } else {
    rightCollapsed.value = collapsed
    if (compact.value && !collapsed) leftCollapsed.value = true
  }
}
function mapAction(id: string) {
  if (id === 'in') map?.zoom(1)
  if (id === 'out') map?.zoom(-1)
  if (id === 'fit') {
    if (activeId.value) void router.push({ name: 'basin-overview' })
    else map?.fit()
  }
}

watch(catalogRetry, async (_, __, cleanup) => {
  const task = new AbortController()
  cleanup(() => task.abort())
  catalogState.value = 'loading'
  try {
    const response = await fetch(import.meta.env.BASE_URL + 'basin-data/catalog.json', { signal: task.signal })
    if (!response.ok) throw new Error('Catalog unavailable')
    const data = await response.json() as Catalog
    if (!data.facilities?.length) throw new Error('Empty catalog')
    const available = data.facilities.filter((s) => typeof s.id === 'string' && typeof s.name === 'string'
      && Number.isFinite(s.longitude) && Number.isFinite(s.latitude))
    if (!available.length) throw new Error('No mapped facilities')
    if (task.signal.aborted) return
    sites.value = available
    basinInfo.value = data.basin
    sourceLinks.value = data.sources?.filter((s) => typeof s.url === 'string' && s.url.startsWith('https://')) ?? []
    catalogState.value = 'ready'
  } catch {
    if (!task.signal.aborted) catalogState.value = 'error'
  }
}, { immediate: true })

function select(id: string) {
  section.value = 'facility'
  if (compact.value) leftCollapsed.value = true
  void router.push({ name: 'basin-overview', query: { facility: id } })
}
function sync() {
  map?.select(active.value?.id ?? '')
  if (active.value && activeId.value) map?.focus(active.value)
  else map?.fit()
}
watch([host, catalogState, mapRetry], async ([container, status], _, cleanup) => {
  if (!container || status !== 'ready') return
  const task = new AbortController()
  cleanup(() => task.abort())
  map?.dispose()
  map = undefined
  mapState.value = 'loading'
  imageryState.value = 'loading'
  try {
    const { mountUpperYellowMap: mount } = await import('@/engines/openlayers/upperYellowMap')
    const mounted = await mount(container, sites.value, select, task.signal, (status) => { imageryState.value = status })
    if (task.signal.aborted) { mounted.dispose(); return }
    map = mounted
    map.showNetwork(showNetwork.value)
    map.showEnclosed(showEnclosed.value)
    sync()
    mapState.value = 'ready'
  } catch {
    if (!task.signal.aborted) mapState.value = 'error'
  }
}, { flush: 'post' })
watch(activeId, () => {
  selectedPartId.value = null
  gateStates.value = [false, false, false, false]
  sync()
})
watch(showNetwork, (show) => map?.showNetwork(show))
watch(showEnclosed, (show) => map?.showEnclosed(show))
onMounted(() => {
  narrowScreen = matchMedia('(max-width: 1050px)')
  narrowScreen.addEventListener('change', syncRails)
  syncRails()
})
onBeforeUnmount(() => {
  narrowScreen?.removeEventListener('change', syncRails)
  map?.dispose()
})

</script>

<template>
  <TwinStyleScope class="upper-workspace" family="industrial-hud" theme="industrial-hud" density="comfortable">
    <TwinLayout template="L01" :left-collapsed="leftCollapsed" :right-collapsed="rightCollapsed"
      @update:left-collapsed="toggleRail('left', $event)" @update:right-collapsed="toggleRail('right', $event)">
      <template #header>
        <TwinHeader :title="compact ? '黄河上游' : '黄河上游数字孪生'" subtitle="河源至河口镇 · 流域与水库" variant="telemetry-circuit" fx="full"
          pulse-mode="symmetric" :compact="compact" :status="model ? 'demo' : 'unknown'"
          :status-label="model ? '虚拟调度' : '公开数据'">
          <template #left>
            <nav v-if="!compact" class="upper-nav" aria-label="工作台导航">
              <RouterLink :to="{ name: 'basin-overview' }">流域总览</RouterLink>
              <RouterLink v-if="model" :to="{ name: 'basin-overview', query: { facility: activeId } }">返回所选水库</RouterLink>
              <RouterLink v-else :to="{ name: 'basin-overview', query: { facility: 'jiudianxia' } }">洮河 · 九甸峡</RouterLink>
            </nav>
          </template>
        </TwinHeader>
      </template>
      <template #left>
        <TwinPanel title="流域工程" subtitle="工程名录" frame-style="P04">
          <label class="upper-search">
            <span class="sr-only">搜索水库或河流</span>
            <input v-model="filter" placeholder="搜索水库或河流" />
          </label>
          <p v-if="catalogState === 'loading'" role="status">正在读取工程名录</p>
          <div v-else-if="catalogState === 'error'"><p role="alert">工程名录暂不可用</p><TwinButton size="sm" @click="catalogRetry++">重试</TwinButton></div>
          <div v-else class="upper-sites">
            <button v-for="site in filtered" :key="site.id" type="button" :aria-pressed="active?.id === site.id" @click="select(site.id)">
              <span><strong>{{ site.name }}</strong><small>{{ site.river || '黄河上游' }}</small></span><ChevronRight :size="16" />
            </button>
            <p v-if="!filtered.length">暂无匹配工程</p>
          </div>
        </TwinPanel>
        <TwinPanel v-if="!model" title="地图图层" class="upper-layers" frame-style="P04">
          <p v-if="mapState === 'ready'" role="status" aria-live="polite" class="imagery-state">
            <span>{{ imageryState === 'ready' ? '卫星底图 · Sentinel-2 2025' : imageryState === 'loading' ? '卫星影像加载中' : imageryState === 'partial' ? '部分卫星影像未加载' : '卫星影像暂不可用，已显示矢量图层' }}</span>
            <TwinButton v-if="imageryState === 'unavailable' || imageryState === 'partial'" size="sm" @click="map?.retryImagery()">重试影像</TwinButton>
          </p>
          <p><i class="legend-basin" /> 上游汇水区</p>
          <label><input v-model="showNetwork" type="checkbox" /> 河网</label>
          <label><input v-model="showEnclosed" type="checkbox" /> 归并内流区</label>
          <p><i class="legend-site" /> 公开资料收录工程</p>
          <p><i class="legend-extent" /> 工程资料范围</p>
        </TwinPanel>
        <TwinPanel v-else title="演示说明" frame-style="P04">
          <p>用三维场景里的闸门按钮逐孔控制，观察闸叶和下游水流动画。</p>
          <p class="muted">模型和放水效果均为虚拟演示。现场遥测与设备控制待接入。</p>
        </TwinPanel>
      </template>

      <template #scene>
        <div class="upper-stage" aria-label="流域与枢纽场景">
        <template v-if="model">
          <VirtualDam v-if="active" :key="active.id" :title="active.name + ' · 虚拟枢纽'" :selected-part-id="selectedPartId"
            @gate-state="gateStates = $event" @part-select="selectPart($event?.id ?? null)" />
          <p v-else class="upper-stage-message" role="status">{{ catalogState === 'loading' ? '正在读取设施信息' : '当前目录没有该设施' }}</p>
        </template>
        <template v-else>
          <div ref="host" class="upper-map" data-testid="upper-yellow-map" :data-map-state="mapState" :data-imagery-state="imageryState" tabindex="0" aria-label="黄河上游 OpenLayers 二维地图" />
          <div class="upper-scene-heading">
            <span class="scene-chip">二维流域</span>
            <strong>{{ activeId && active ? active.name : '黄河上游' }}</strong>
            <small>{{ activeId && active ? active.river || '工程定位' : '河源 → 河口镇' }}</small>
            <small v-if="!activeId && basinInfo">{{ basinInfo.subbasinCount }} 个子流域 · {{ sites.length }} 处工程</small>
          </div>
          <div v-if="mapState !== 'ready'" class="upper-stage-message">
            <p v-if="mapState === 'loading' && catalogState !== 'error'" role="status">正在加载流域与河网</p>
            <template v-else><p role="alert">地图资料暂不可用</p><TwinButton size="sm" @click="catalogState === 'error' ? catalogRetry++ : mapRetry++">重试</TwinButton></template>
          </div>
          <div class="upper-map-credit">
            <span v-if="mapState === 'ready'"><a href="https://cloudless.eox.at/" target="_blank" rel="noreferrer">EOxCloudless</a> by <a href="https://eox.at/" target="_blank" rel="noreferrer">EOX IT Services GmbH</a> (Contains modified <a href="https://www.copernicus.eu/" target="_blank" rel="noreferrer">Copernicus Sentinel</a> data 2025)</span>
            <span><a href="https://data.hydrosheds.org/file/technical-documentation/HydroSHEDS_TechDoc_v1_4.pdf#page=29" target="_blank" rel="noreferrer">HydroSHEDS v1 © WWF 2006–2022</a> · <a href="https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GDW/GDW_v1_delta_shp/copyright.txt" target="_blank" rel="noreferrer">GDW © EU 1995–2026</a></span>
          </div>
        </template>
        </div>
      </template>
      <template v-if="!model && mapState === 'ready'" #toolbar>
        <TwinMapToolbar :actions="actions" @action="mapAction" />
      </template>

      <template #right>
        <TwinPanel v-if="model && active" title="构件档案" subtitle="虚拟模型" frame-style="P04" data-testid="virtual-part-detail">
          <TwinSelect :options="partOptions" :model-value="selectedPartId" placeholder="从模型或列表选择构件"
            filterable clearable size="small" @update:model-value="selectPart" />
          <div v-if="selectedPart" class="upper-part-description" aria-live="polite" :data-part-id="selectedPart.id">
            <h3>{{ selectedPart.name }}</h3>
            <dl class="upper-facts">
              <div><dt>类别</dt><dd>{{ selectedPart.category }}</dd></div>
              <div v-if="selectedPart.gateIndex !== undefined"><dt>演示状态</dt><dd>{{ gateStates[selectedPart.gateIndex] ? '开启 · 放水动画' : '关闭' }}</dd></div>
            </dl>
            <p>{{ selectedPart.description }}</p>
          </div>
          <p v-else class="upper-part-description muted">点击坝顶管理房、坝段、泄洪闸或泄槽查看用途。</p>
        </TwinPanel>
        <TwinPanel title="工程档案" frame-style="P04" data-testid="upper-site-detail">
          <div class="upper-tab" aria-label="资料视图">
            <TwinSegmented :options="tabs" :model-value="section" size="sm" aria-label="资料视图"
              @update:model-value="section = $event === 'data' ? 'data' : 'facility'" />
          </div>
          <template v-if="section === 'facility' && active">
            <h2>{{ active.name }}</h2>
            <p class="muted">{{ [active.region, active.river || '黄河上游', active.kind || '水利工程'].filter(Boolean).join(' · ') }}</p>
            <p v-if="active.note">{{ active.note }}</p>
            <dl v-if="details" class="upper-facts">
              <div v-for="item in details.specifications" :key="item.label"><dt>{{ item.label }}</dt><dd>{{ item.value }}</dd></div>
            </dl>
            <p class="muted">{{ active.bounds ? '资料范围中心 · ' : '' }}{{ active.longitude.toFixed(3) }}°E · {{ active.latitude.toFixed(3) }}°N</p>
            <RouterLink v-if="!model" class="upper-action" data-testid="upper-enter-dam" :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { scene: 'virtual' } }">
              <Box :size="16" />进入三维演示<ChevronRight :size="15" />
            </RouterLink>
          </template>
          <p v-else-if="section === 'facility'">请从地图或目录选择一座水库。</p>
          <template v-else>
            <h2>公开资料</h2>
            <ul class="upper-sources">
              <li><a href="https://cloudless.eox.at/documentation/license" target="_blank" rel="noreferrer">EOxCloudless 卫星影像 · 非商业使用许可</a></li>
              <li v-if="active?.sourceUrl?.startsWith('https://')"><a :href="active.sourceUrl" target="_blank" rel="noreferrer">所选工程来源</a></li>
              <li v-for="source in sourceLinks" :key="source.url"><a :href="source.url" target="_blank" rel="noreferrer">{{ source.name }}</a></li>
            </ul>
            <p v-if="basinInfo" class="muted">地图显示 {{ basinInfo.displayReachCount.toLocaleString() }} 段河网。{{ basinInfo.note }}</p>
          </template>
        </TwinPanel>
        <TwinPanel v-if="active" title="库区天气" frame-style="P04">
          <BasinWeather :longitude="active.longitude" :latitude="active.latitude" :location-name="active.name" />
        </TwinPanel>
        <TwinPanel v-if="model && active" title="虚拟闸门" status="demo" frame-style="P04" role="region" aria-label="演示闸门状态">
          <dl class="upper-facts">
            <div v-for="(open, i) in gateStates" :key="i"><dt>{{ i + 1 }} 号闸</dt><dd :class="{ 'gate-open': open }">{{ open ? '开启 · 放水动画' : '关闭' }}</dd></div>
          </dl>
        </TwinPanel>
        <TwinPanel title="数据接入" frame-style="P04">
          <dl class="upper-facts">
            <div><dt>实时水位与入出流量</dt><dd>待接入</dd></div>
            <div><dt>设备遥测与巡检</dt><dd>待接入</dd></div>
          </dl>
        </TwinPanel>
      </template>
      <template #bottom>
        <nav class="upper-footer" aria-label="场景导航">
      <RouterLink :to="{ name: 'basin-overview', query: active ? { facility: active.id } : {} }" :aria-current="!model ? 'page' : undefined"><MapIcon :size="16" />流域与设施</RouterLink>
      <RouterLink v-if="active" :to="{ name: 'reservoir-twin', params: { reservoirId: active.id }, query: { scene: 'virtual' } }" :aria-current="model ? 'page' : undefined"><Box :size="16" />三维调度演示</RouterLink>
        </nav>
      </template>
    </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.upper-nav, .upper-nav a, .upper-footer a { display: flex; align-items: center; gap: 7px; }
.upper-nav a, .upper-footer a { padding: 6px 9px; color: var(--twin-color-text); text-decoration: none; font-size: .82rem; }
.upper-nav a:hover, .upper-footer a:hover, a[aria-current=page] { background: var(--twin-color-accent-soft); color: var(--twin-color-accent); }
.upper-stage { position: absolute; inset: 0; background: radial-gradient(ellipse at 52% 45%, #143759, #081624 78%); overflow: hidden; }
.upper-map { position: absolute; inset: 0; }
.upper-workspace :deep(.twin-panel p) { margin: 0 0 8px; line-height: 1.5; }
.upper-sites button { cursor: pointer; background: var(--twin-color-surface); color: var(--twin-color-text); border: 1px solid var(--twin-color-border-subtle); }
.upper-search input { width: 100%; padding: 8px; border: 1px solid #416b86; color: #def4ff; background: #0a2032; border-radius: 4px; }
.upper-sites { display: grid; gap: 5px; margin-top: 9px; max-height: 35dvh; overflow: auto; }
.upper-sites button { text-align: left; display: flex; justify-content: space-between; align-items: center; padding: 7px 9px; }
.upper-sites button:hover, .upper-sites button[aria-pressed=true] { background: var(--twin-color-accent-soft); border-color: var(--twin-color-accent); }
.upper-sites strong { display: block; font-size: .87rem; }
.upper-sites small, .muted { color: #a5cada; }
.upper-layers label, .upper-layers p { display: flex; align-items: center; gap: 8px; font-size: .82rem; }
.upper-layers i { display: inline-block; width: 11px; height: 11px; }
.legend-basin { background: #23b4e519; border: 1px solid #95ebff; } .legend-site { border-radius: 50%; background: #9ceeff; }
.imagery-state { flex-wrap: wrap; color: #b1dff1; }
.legend-extent { background: #eec56c61; border: 1px solid #efce88; }
.upper-tab { display: flex; gap: 5px; margin-bottom: 12px; }
.upper-facts { margin: 0 0 8px; }
.upper-facts div { display: flex; justify-content: space-between; gap: 6px; padding: 7px 0; border-bottom: 1px solid #264f68; font-size: .8rem; }
.upper-facts dt { color: #a6c8d9; } .upper-facts dd { margin: 0; text-align: right; }
.upper-facts .gate-open { color: #8afaed; }
.upper-part-description { margin-top: 9px; }
.upper-part-description h3 { margin: 0; }
.upper-action { display: flex; align-items: center; gap: 7px; padding: 8px; border: 1px solid #4e9eae; border-radius: 5px; background: #15506a; color: #d7fbff; text-decoration: none; font-weight: 650; font-size: .86rem; }
.upper-action svg:last-child { margin-left: auto; }
.upper-sources { padding-left: 18px; font-size: .83rem; line-height: 1.8; } .upper-sources a { color: #a3e6ff; }
.upper-scene-heading { position: absolute; top: calc(var(--twin-header-height) + 20px); left: 50%; transform: translateX(-50%); display: grid; gap: 4px; justify-items: center; padding: 6px 14px; border-radius: 6px; background: #071829ba; letter-spacing: .12em; pointer-events: none; text-align: center; }
.upper-scene-heading strong { font-size: 1.65rem; } .upper-scene-heading small { color: #acd9ef; }
.scene-chip { border: 1px solid #3f83a9; border-radius: 4px; padding: 3px 9px; color: #a8eafd; font-size: .73rem; }
.upper-map-credit { position: absolute; display: grid; gap: 2px; bottom: 53px; left: 50%; transform: translateX(-50%); width: max-content; max-width: calc(100% - 30px); padding: 4px 8px; text-align: center; color: #d9eff9; background: #0b2336e8; border-radius: 4px; font-size: .72rem; }
.upper-map-credit a { color: inherit; }
.upper-stage-message { position: absolute; top: 48%; left: 50%; transform: translate(-50%, -50%); text-align: center; padding: 12px; background: #0d2c41; border-radius: 6px; }
.upper-footer { display: flex; white-space: nowrap; gap: 5px; padding: 4px; border: 1px solid var(--twin-color-border-strong); background: var(--twin-color-bg); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.upper-map :deep(.ol-scale-line) { bottom: 108px; left: max(16px, calc(50% - 215px)); background: #0e3048e0; }
.upper-map :deep(.ol-scale-line-inner) { color: #d8edf8; border-color: #92c7df; }
@media (max-width: 560px) {
  .upper-workspace :deep(.twin-header__wing--right) { display: none; }
  .upper-scene-heading { top: calc(var(--twin-header-height) + 13px); }
  .upper-scene-heading strong { font-size: 1.3rem; }
  .upper-map-credit { font-size: .62rem; }
  .upper-map :deep(.ol-scale-line) { bottom: 121px; }
}
</style>
