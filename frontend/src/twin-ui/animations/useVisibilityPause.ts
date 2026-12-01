import { onBeforeUnmount, onMounted, ref } from 'vue'

/**
 * UI-12 Resource Guard: tracks whether the browser tab is hidden so
 * decorative animations and timers pause automatically in background tabs.
 */
export function useVisibilityPause() {
  const isPageHidden = ref(typeof document !== 'undefined' ? document.hidden : false)

  function handleVisibilityChange() {
    isPageHidden.value = typeof document !== 'undefined' ? document.hidden : false
  }

  onMounted(() => {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange)
    }
  })

  onBeforeUnmount(() => {
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  })

  return { isPageHidden }
}
