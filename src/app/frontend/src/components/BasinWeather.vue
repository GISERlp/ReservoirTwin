<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Cloud, CloudRain, ExternalLink, RefreshCw } from '@lucide/vue'
import { TwinButton } from '@reservoirtwin/twin-ui'

const props = defineProps<{ longitude: number; latitude: number; locationName: string; compact?: boolean }>()
type Conditions = { time: string; temperature_2m: number; precipitation: number; wind_speed_10m: number }
const phase = ref<'loading' | 'ready' | 'stale' | 'error'>('loading')
const current = ref<Conditions>()
const attempt = ref(0)
let lastLocation = ''
let timer: number | undefined

function refresh() {
  if (phase.value !== 'loading') attempt.value++
}

onMounted(() => {
  timer = window.setInterval(() => {
    if (!document.hidden) refresh()
  }, 15 * 60 * 1000)
})
onBeforeUnmount(() => window.clearInterval(timer))

watch(() => [props.longitude, props.latitude, attempt.value] as const, async ([longitude, latitude], _, cleanup) => {
  const controller = new AbortController()
  let active = true
  cleanup(() => { active = false; controller.abort() })
  const location = longitude.toFixed(4) + ',' + latitude.toFixed(4)
  if (location !== lastLocation) current.value = undefined
  lastLocation = location
  phase.value = 'loading'
  const timeout = window.setTimeout(() => controller.abort('timeout'), 9000)
  try {
    const request = new URL('https://api.open-meteo.com/v1/forecast')
    request.search = new URLSearchParams({
      longitude: longitude.toFixed(4), latitude: latitude.toFixed(4),
      current: 'temperature_2m,precipitation,wind_speed_10m',
      timezone: 'Asia/Shanghai',
    }).toString()
    const response = await fetch(request, { signal: controller.signal })
    if (!response.ok) throw new Error('Weather request failed')
    const { current: conditions } = await response.json() as { current?: Conditions }
    if (!conditions?.time || ![conditions.temperature_2m, conditions.precipitation, conditions.wind_speed_10m].every(Number.isFinite)) {
      throw new Error('Incomplete weather data')
    }
    if (!active || controller.signal.aborted) return
    current.value = conditions
    phase.value = 'ready'
  } catch {
    if (active && (!controller.signal.aborted || controller.signal.reason === 'timeout')) {
      phase.value = current.value ? 'stale' : 'error'
    }
  } finally {
    window.clearTimeout(timeout)
  }
}, { immediate: true })
</script>

<template>
  <div v-if="compact" class="weather-header" :data-weather-state="phase" aria-label="库区天气">
    <component :is="current?.precipitation ? CloudRain : Cloud" :size="19" class="weather-header__icon" aria-hidden="true" />
    <span class="weather-header__name">库区天气</span>
    <div v-if="current" class="weather-header__values" :title="`${locationName}附近 · ${current.time.replace('T', ' ')} 北京时间`">
      <span aria-label="气温">{{ current.temperature_2m }} °C</span>
      <span aria-label="降水">{{ current.precipitation }} mm</span>
      <span aria-label="风速">{{ current.wind_speed_10m }} km/h</span>
    </div>
    <span v-else-if="phase === 'loading'" role="status">加载中…</span>
    <span v-else>天气暂不可用</span>
    <span v-if="phase === 'stale'" class="weather-header__stale" role="status" title="更新失败，显示上次获取的天气。">未更新</span>
    <a v-if="current" href="https://open-meteo.com/" target="_blank" rel="noreferrer" aria-label="天气来源 Open-Meteo" title="天气来源 Open-Meteo"><ExternalLink :size="13" aria-hidden="true" /></a>
    <TwinButton v-if="phase !== 'loading'" size="sm" variant="wireframe" class="weather-header__update"
      :aria-label="current ? '更新天气' : '重试'" @click="refresh"><template #icon><RefreshCw :size="14" aria-hidden="true" /></template></TwinButton>
  </div>
  <div v-else class="weather-card" :data-weather-state="phase">
    <p class="weather-location">{{ locationName }}附近 · 实况气象</p>
    <dl v-if="current">
      <div><dt>气温</dt><dd>{{ current.temperature_2m }} °C</dd></div>
      <div><dt>降水</dt><dd>{{ current.precipitation }} mm</dd></div>
      <div><dt>风速</dt><dd>{{ current.wind_speed_10m }} km/h</dd></div>
    </dl>
    <p v-else-if="phase === 'loading'" role="status">正在获取天气</p>
    <p v-else>天气暂不可用 <button type="button" @click="refresh">重试</button></p>
    <p v-if="phase === 'stale'" class="weather-stale" role="status">更新失败，显示上次获取的天气。</p>
    <div class="weather-source">
      <span>
        <small v-if="current">{{ current.time.replace('T', ' ') }} 北京时间 · </small>
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a>
      </span>
      <button v-if="current" type="button" :disabled="phase === 'loading'" @click="refresh">
        {{ phase === 'loading' ? '更新中' : '更新' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.weather-card p { margin: 0 0 8px; }
.weather-location, small, a { color: #a3cada; font-size: .78rem; }
dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; margin: 0 0 8px; }
dt { color: #aac9d9; font-size: .78rem; }
dd { margin: 3px 0 0; font-weight: 650; }
.weather-card button { border: 1px solid #4b899b; background: #153e51; color: #e0f8ff; border-radius: 4px; cursor: pointer; }
.weather-card button:disabled { opacity: .65; cursor: default; }
.weather-source { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.weather-card .weather-stale { color: #f9d19d; font-size: .78rem; }
.weather-header { display: flex; align-items: center; gap: 6px; padding: 3px 9px; min-height: 29px; white-space: nowrap;
  color: var(--twin-color-text); font-size: .75rem; }
.weather-header__icon, .weather-header a { color: var(--twin-color-accent); display: inline-flex; }
.weather-header__name { font-weight: 650; }
.weather-header__values { display: flex; align-items: center; }
.weather-header__values span { padding-inline: 6px; border-inline-start: 1px solid var(--twin-color-border-subtle); }
.weather-header__stale { color: #f9d19d; }
.weather-header__update { height: 22px; padding-inline: 3px; }
</style>
