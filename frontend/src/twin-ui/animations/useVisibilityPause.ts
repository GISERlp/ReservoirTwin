import { onBeforeUnmount, onMounted, ref } from 'vue'

const isPageHidden = ref(typeof document !== 'undefined' && document.hidden)
let subscribers = 0

function syncVisibility() {
  isPageHidden.value = document.hidden
}

/**
 * UI-12 Resource Guard: tracks whether the browser tab is hidden so
 * decorative animations and timers pause automatically in background tabs.
 */
export function useVisibilityPause() {
  let subscribed = false

  onMounted(() => {
    if (typeof document === 'undefined') return
    subscribed = true
    if (++subscribers !== 1) return
    syncVisibility()
    document.addEventListener('visibilitychange', syncVisibility)
  })

  onBeforeUnmount(() => {
    if (subscribed && --subscribers === 0) document.removeEventListener('visibilitychange', syncVisibility)
  })

  return { isPageHidden }
}
