<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { isRealFacilityId } from '@/data/basinCatalog'

const route = useRoute()
const VirtualDamWorkspace = defineAsyncComponent(() => import('./UpperYellowWorkspace.vue'))
const SingleReservoirWorkspace = defineAsyncComponent(() => import('./SingleReservoirWorkspace.vue'))
const LegacyDemoReservoir = defineAsyncComponent(() => import('./ReservoirTwinView.vue'))

const reservoirId = computed(() => String(route.params.reservoirId ?? ''))
const entryKind = computed<'virtual' | 'real' | 'demo'>(() => {
  if (route.query.scene === 'virtual') return 'virtual'
  if (isRealFacilityId(reservoirId.value)) return 'real'
  return 'demo'
})
</script>

<template>
  <VirtualDamWorkspace v-if="entryKind === 'virtual'" model />
  <SingleReservoirWorkspace v-else-if="entryKind === 'real'" />
  <LegacyDemoReservoir v-else />
</template>
