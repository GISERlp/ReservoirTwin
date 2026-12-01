import { defineStore } from 'pinia'
import { reactive, ref } from 'vue'
import {
  DEMO_RESERVOIR_CATALOG,
  type ReservoirId,
  type SceneViewportState,
  type SimulationState,
} from '@/types/contracts'

export type OverviewFilterKind = 'all' | '上游段' | '中游段' | '空态样例'
export type VideoPresentationKind = 'float' | 'grid-2x2' | 'grid-3x2'

export const useAppShellStore = defineStore('app-shell', () => {
  // Basin overview (/overview) recoverable state (preserved across enter/return)
  const leftCollapsed = ref(false)
  const rightCollapsed = ref(false)
  const selectedReservoirId = ref<ReservoirId>(DEMO_RESERVOIR_CATALOG[0].id)
  const overviewSearch = ref('')
  const overviewFilter = ref<OverviewFilterKind>('all')
  const overviewVisibleLayers = ref<string[]>(['terrain', 'river', 'reservoir', 'station'])
  const overviewViewport = ref<SceneViewportState>({ zoom: 1, panX: 0, panY: 0 })
  const overviewLastPick = ref<{ x: number; y: number } | null>(null)
  const overviewPopoverOpen = ref(true)

  // Single reservoir (/reservoir/:reservoirId) independent layout & sub-states
  const reservoirLeftCollapsed = ref(false)
  const reservoirRightCollapsed = ref(false)
  const selectedFeatureId = ref<string | null>(null)
  const reservoirVisibleLayers = ref<string[]>(['terrain', 'river', 'reservoir', 'station', 'facilities'])
  const reservoirViewport = ref<SceneViewportState>({ zoom: 1, panX: 0, panY: 0 })

  // Monitor mode optional history playback timeline state
  const monitorShowHistoryTimeline = ref(false)
  const monitorHistoryCursor = ref(720)
  const monitorHistoryPlaying = ref(false)

  // Video mode read-only presentation state
  const selectedCameraId = ref<string | null>(null)
  const videoSearch = ref('')
  const videoGroupFilter = ref<string>('all')
  const videoPresentation = ref<VideoPresentationKind>('float')
  const videoPlaying = ref(false)

  // Simulation mode strictly isolated virtual snapshot & parameters
  const simulation = reactive<SimulationState>({
    source: 'simulated',
    reservoirId: DEMO_RESERVOIR_CATALOG[0].id,
    initialSnapshotId: 'DEMO-SNAP-00',
    snapshotCreatedAt: 'DEMO 快照基线（隔离真实监测）',
    virtualLevelM: 2595.0,
    virtualGateOpeningsPct: { gate1: 25, gate2: 20 },
    elapsedSeconds: 0,
    playing: false,
    speed: 1,
  })

  function selectReservoir(id: ReservoirId) {
    selectedReservoirId.value = id
    overviewPopoverOpen.value = true
  }

  function resetSidebars() {
    leftCollapsed.value = false
    rightCollapsed.value = false
  }

  /**
   * Cancels prior reservoir subscriptions/media/simulation timers & clears stale feature selection
   * when navigating between different single reservoirs.
   */
  function resetReservoirContext(nextReservoirId: ReservoirId) {
    selectedReservoirId.value = nextReservoirId
    selectedFeatureId.value = null
    reservoirViewport.value = { zoom: 1, panX: 0, panY: 0 }

    monitorHistoryPlaying.value = false
    monitorHistoryCursor.value = 720

    const desc = DEMO_RESERVOIR_CATALOG.find((r) => r.id === nextReservoirId)
    selectedCameraId.value = desc?.demoCameras[0]?.id ?? null
    videoSearch.value = ''
    videoGroupFilter.value = 'all'
    videoPresentation.value = 'float'
    videoPlaying.value = false

    simulation.reservoirId = nextReservoirId
    simulation.initialSnapshotId = `DEMO-SNAP-${nextReservoirId}`
    simulation.snapshotCreatedAt = 'DEMO 快照基线（隔离真实监测）'
    simulation.virtualLevelM = 2595.0
    simulation.virtualGateOpeningsPct = { gate1: 25, gate2: 20 }
    simulation.elapsedSeconds = 0
    simulation.playing = false
    simulation.speed = 1
  }

  function createSimulationSnapshot(reservoirId: ReservoirId) {
    const stamp = new Date().toTimeString().slice(0, 8)
    simulation.reservoirId = reservoirId
    simulation.initialSnapshotId = `DEMO-SNAP-${stamp.replace(/:/g, '')}`
    simulation.snapshotCreatedAt = `已建立演示快照 ${stamp}（DEMO 隔离态）`
    simulation.elapsedSeconds = 0
    simulation.playing = false
  }

  function stopSimulationAndResetVisual() {
    simulation.playing = false
  }

  function resetSimulationParams() {
    simulation.virtualLevelM = 2595.0
    simulation.virtualGateOpeningsPct = { gate1: 25, gate2: 20 }
    simulation.elapsedSeconds = 0
    simulation.playing = false
  }

  return {
    leftCollapsed,
    rightCollapsed,
    selectedReservoirId,
    overviewSearch,
    overviewFilter,
    overviewVisibleLayers,
    overviewViewport,
    overviewLastPick,
    overviewPopoverOpen,
    reservoirLeftCollapsed,
    reservoirRightCollapsed,
    selectedFeatureId,
    reservoirVisibleLayers,
    reservoirViewport,
    monitorShowHistoryTimeline,
    monitorHistoryCursor,
    monitorHistoryPlaying,
    selectedCameraId,
    videoSearch,
    videoGroupFilter,
    videoPresentation,
    videoPlaying,
    simulation,
    selectReservoir,
    resetSidebars,
    resetReservoirContext,
    createSimulationSnapshot,
    stopSimulationAndResetVisual,
    resetSimulationParams,
  }
})
