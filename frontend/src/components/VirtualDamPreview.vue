<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Box, Mountain, Waves } from '@lucide/vue'
import { gateCount, mountVirtualDam, type DamCamera } from '@/engines/three/virtualDam'
import type { DamPart } from '@/engines/three/virtualDamParts'

const props = withDefaults(defineProps<{ title?: string; selectedPartId?: string | null }>(), {
  title: '峡谷水库 · 虚拟调度',
  selectedPartId: null,
})
const emit = defineEmits<{
  'gate-state': [gates: boolean[]]
  'part-select': [part: DamPart | null]
}>()

const host = ref<HTMLDivElement>()
const phase = ref<'loading' | 'ready' | 'error'>('loading')
const gates = ref(Array.from({ length: gateCount }, () => false))
const activeCamera = ref<DamCamera>('dam')
const views = [
  { id: 'dam', label: '枢纽', icon: Box },
  { id: 'reservoir', label: '库区', icon: Mountain },
  { id: 'river', label: '下游', icon: Waves },
] as const
let instance: ReturnType<typeof mountVirtualDam> | undefined

function load() {
  if (!host.value) return
  instance?.dispose()
  instance = undefined
  phase.value = 'loading'
  try {
    instance = mountVirtualDam(host.value, () => { phase.value = 'error' }, (part) => emit('part-select', part))
    instance.preset(activeCamera.value)
    gates.value.forEach((isOpen, index) => instance?.setGate(index, isOpen))
    instance.selectPart(props.selectedPartId)
    phase.value = 'ready'
  } catch {
    phase.value = 'error'
  }
}

function camera(view: DamCamera) {
  activeCamera.value = view
  instance?.preset(view)
}

function setGate(index: number, open: boolean) {
  gates.value[index] = open
  instance?.setGate(index, open)
  emit('gate-state', [...gates.value])
}

function closeAll() {
  gates.value.forEach((_, index) => setGate(index, false))
}
onMounted(load)
watch(() => props.selectedPartId, (id) => instance?.selectPart(id))
onBeforeUnmount(() => { instance?.dispose(); instance = undefined })
</script>

<template>
  <section class="virtual-dam" data-testid="virtual-dam-view" :data-state="phase" :aria-label="title">
    <div ref="host" class="virtual-dam__canvas" />
    <div class="virtual-dam__hud">
      <div class="virtual-dam__heading">
        <strong>{{ title }}</strong>
        <span>演示模型 · 放水动画</span>
      </div>
      <div v-if="phase === 'loading'" role="status">正在加载三维</div>
      <div v-else-if="phase === 'error'" class="virtual-dam__error">
        <span role="alert">三维场景需要 WebGL2。</span>
        <button type="button" @click="load">重试</button>
      </div>
      <template v-else>
        <div class="virtual-dam__row" role="group" aria-label="观察视角">
          <button
            v-for="view in views" :key="view.id" type="button"
            :data-testid="`virtual-camera-${view.id}`"
            :aria-pressed="activeCamera === view.id"
            @click="camera(view.id)"
          >
            <component :is="view.icon" :size="13" aria-hidden="true" /> {{ view.label }}
          </button>
        </div>
        <div class="virtual-dam__row" role="group" aria-label="虚拟闸门开关">
          <button
            v-for="(open, index) in gates" :key="index"
            :data-testid="`virtual-gate-${index + 1}`"
            :aria-label="`${index + 1} 号闸门`"
            :aria-pressed="open" type="button"
            @click="setGate(index, !open)"
          >
            <i aria-hidden="true" />{{ index + 1 }} 号闸
          </button>
          <button type="button" :disabled="!gates.some(Boolean)" @click="closeAll">全关</button>
        </div>
        <small class="virtual-dam__note">虚拟演示 · 点选坝体、闸门或房屋查看构件档案</small>
      </template>
    </div>
  </section>
</template>

<style scoped>
.virtual-dam, .virtual-dam__canvas { position: absolute; inset: 0; }
.virtual-dam { isolation: isolate; background: #102f40; color: #deedf3; }
.virtual-dam__canvas :deep(canvas) { display: block; touch-action: none; }
.virtual-dam__hud {
  position: absolute;
  z-index: 2;
  top: clamp(86px, 11vh, 118px);
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: min(90%, 390px);
  display: grid;
  justify-items: center;
  gap: 7px;
  padding: 9px 13px 7px;
  border: 1px solid #58aec388;
  border-radius: 7px;
  background: #0b263ae8;
  box-shadow: 0 6px 18px #03121f44;
}
.virtual-dam__heading, .virtual-dam__row, .virtual-dam__error { display: flex; align-items: center; justify-content: center; gap: 6px; flex-wrap: wrap; }
.virtual-dam__heading strong { font-size: .91rem; }
.virtual-dam__heading span, .virtual-dam__note { color: #acd5e0; font-size: .71rem; }
.virtual-dam button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 7px;
  border-radius: 4px;
  border: 1px solid #447383;
  background: #183d50;
  color: #d1e9f1;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.virtual-dam button:focus-visible { outline: 2px solid #a1f7ec; outline-offset: 2px; }
.virtual-dam button:hover, .virtual-dam button[aria-pressed='true'] { background: #126078; border-color: #67dfea; color: #edffff; }
.virtual-dam button:disabled { opacity: .45; cursor: default; }
.virtual-dam button i { display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #7c9fae; }
.virtual-dam button[aria-pressed='true'] i { background: #88f6c5; box-shadow: 0 0 8px #88f6c5a8; }
</style>
