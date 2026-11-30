import { defineStore } from 'pinia'
import { ref } from 'vue'
import { DEMO_RESERVOIR_CATALOG, type ReservoirId } from '@/types/contracts'

export const useAppShellStore = defineStore('app-shell', () => {
  const leftCollapsed = ref(false)
  const rightCollapsed = ref(false)
  const selectedReservoirId = ref<ReservoirId>(DEMO_RESERVOIR_CATALOG[0].id)

  function selectReservoir(id: ReservoirId) {
    selectedReservoirId.value = id
  }

  function resetSidebars() {
    leftCollapsed.value = false
    rightCollapsed.value = false
  }

  return {
    leftCollapsed,
    rightCollapsed,
    selectedReservoirId,
    selectReservoir,
    resetSidebars,
  }
})
