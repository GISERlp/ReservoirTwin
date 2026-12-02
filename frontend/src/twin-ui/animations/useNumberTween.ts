import { computed, onBeforeUnmount, ref, unref, watch, type Ref } from 'vue'
import { useReducedMotion } from './useReducedMotion'
import { useVisibilityPause } from './useVisibilityPause'
import { useTwinScope } from '../themes/useTwinTheme'

export interface NumberTweenOptions {
  durationMs?: number
  animate?: Ref<boolean> | boolean
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

/**
 * M04 — Smooth rAF numeric tweening with cancellation on rapid updates,
 * instant snap for null/non-finite/reduced-motion states, and guaranteed unmount cleanup.
 */
export function useNumberTween(
  source: Ref<number | null | undefined>,
  options: NumberTweenOptions = {},
) {
  const { isReducedMotion } = useReducedMotion()
  const { isPageHidden } = useVisibilityPause()
  const { tokens } = useTwinScope()
  const animateEnabled = computed(() =>
    !isReducedMotion.value && !isPageHidden.value && (unref(options.animate) ?? true),
  )

  const initial = typeof source.value === 'number' && Number.isFinite(source.value) ? source.value : null
  const displayValue = ref<number | null>(initial)
  const isAnimating = ref(false)

  let rafId: number | null = null

  function cancel() {
    if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId)
    }
    rafId = null
    isAnimating.value = false
  }

  watch(
    [source, animateEnabled],
    ([nextVal, enabled]) => {
      cancel()
      const durationMs = options.durationMs ?? tokens.value.motionMs.number

      if (typeof nextVal !== 'number' || !Number.isFinite(nextVal)) {
        displayValue.value = null
        return
      }

      const startVal = displayValue.value
      if (
        startVal === null ||
        !enabled ||
        durationMs <= 0 ||
        typeof requestAnimationFrame === 'undefined' ||
        typeof performance === 'undefined'
      ) {
        displayValue.value = nextVal
        return
      }

      if (Math.abs(nextVal - startVal) < 1e-9) {
        displayValue.value = nextVal
        return
      }

      const startTime = performance.now()
      isAnimating.value = true

      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs)
        const eased = easeOutCubic(progress)
        displayValue.value = startVal + (nextVal - startVal) * eased
        if (progress < 1) {
          rafId = requestAnimationFrame(step)
        } else {
          displayValue.value = nextVal
          rafId = null
          isAnimating.value = false
        }
      }

      rafId = requestAnimationFrame(step)
    },
    { flush: 'post' },
  )

  onBeforeUnmount(() => {
    cancel()
  })

  return {
    displayValue,
    isAnimating,
    cancel,
  }
}
