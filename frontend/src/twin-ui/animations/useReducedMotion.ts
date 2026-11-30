import { computed, onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

export type MotionPreferenceMode = 'auto' | 'reduced' | 'full'

const globalMotionMode = ref<MotionPreferenceMode>('auto')

export function setGlobalMotionMode(mode: MotionPreferenceMode) {
  globalMotionMode.value = mode
  if (typeof document !== 'undefined') {
    if (mode === 'reduced') {
      document.documentElement.setAttribute('data-twin-motion', 'reduced')
    } else {
      document.documentElement.removeAttribute('data-twin-motion')
    }
  }
}

export function getGlobalMotionMode(): Readonly<Ref<MotionPreferenceMode>> {
  return globalMotionMode
}

export function useReducedMotion() {
  const systemReduced = ref(false)
  let mql: MediaQueryList | null = null

  function handleChange(event: MediaQueryListEvent) {
    systemReduced.value = event.matches
  }

  onMounted(() => {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      mql = window.matchMedia('(prefers-reduced-motion: reduce)')
      systemReduced.value = mql.matches
      mql.addEventListener?.('change', handleChange)
    }
  })

  onBeforeUnmount(() => {
    mql?.removeEventListener?.('change', handleChange)
    mql = null
  })

  const isReducedMotion = computed(() => {
    if (globalMotionMode.value === 'reduced') return true
    if (globalMotionMode.value === 'full') return false
    return systemReduced.value
  })

  return {
    systemReduced,
    motionMode: globalMotionMode,
    isReducedMotion,
    setGlobalMotionMode,
  }
}
