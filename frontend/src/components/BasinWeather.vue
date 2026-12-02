<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ longitude: number; latitude: number; locationName: string }>()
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
  <div class="weather-card" :data-weather-state="phase">
    <p class="weather-location">{{ locationName }}附近 · 模型天气</p>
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
button { border: 1px solid #4b899b; background: #153e51; color: #e0f8ff; border-radius: 4px; cursor: pointer; }
button:disabled { opacity: .65; cursor: default; }
.weather-source { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.weather-card .weather-stale { color: #f9d19d; font-size: .78rem; }
</style>
