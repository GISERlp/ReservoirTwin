<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { mountJiudianxia } from '@/engines/three/jiudianxiaScene'

const host = ref<HTMLDivElement>()
const phase = ref<'loading' | 'ready' | 'error'>('loading')
let current: ReturnType<typeof mountJiudianxia> | undefined
async function load() {
  if (!host.value) return
  current?.dispose()
  current = undefined
  phase.value = 'loading'
  let instance: ReturnType<typeof mountJiudianxia> | undefined
  try {
    instance = mountJiudianxia(host.value, () => { phase.value = 'error' })
    current = instance
    await instance.ready
    if (current === instance && phase.value === 'loading') phase.value = 'ready'
  } catch {
    if (current === instance || !instance) phase.value = 'error'
  }
}
onMounted(load)
onBeforeUnmount(() => { current?.dispose(); current = undefined })
</script>

<template>
  <section class="jiudianxia-preview" :data-model-state="phase" aria-label="九甸峡枢纽预览">
    <div ref="host" class="jiudianxia-canvas" />
    <div class="jiudianxia-controls">
      <strong>九甸峡 · 纹理模型</strong>
      <small>本地示意 · 地理配准待核</small>
      <span v-if="phase === 'loading'" role="status">正在加载模型</span>
      <template v-else-if="phase === 'error'">
        <span role="alert">模型未能加载，请检查 WebGL2 和本地模型文件。</span>
        <button type="button" @click="load">重试</button>
      </template>
      <template v-else>
        <button type="button" @click="current?.preset('dam')">下游朝坝</button>
        <button type="button" @click="current?.preset('overview')">库区全景</button>
      </template>
    </div>
  </section>
</template>

<style scoped>
.jiudianxia-preview, .jiudianxia-canvas { position: absolute; inset: 0; }
.jiudianxia-preview { z-index: 3; background: #17232a; }
.jiudianxia-canvas :deep(canvas) { display: block; touch-action: none; }
.jiudianxia-controls { position: absolute; left: 50%; top: 104px; transform: translateX(-50%); width: max-content; max-width: min(90%, 420px); display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px; padding: 8px; color: #edf4f4; background: #10202bea; }
.jiudianxia-controls button { color: inherit; background: #223b4a; border: 1px solid #637c88; padding: 4px 8px; cursor: pointer; }
</style>
