<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'

const route = useRoute()
const Workspace = defineAsyncComponent(() => import('./UpperYellowWorkspace.vue'))
const LegacyReservoir = defineAsyncComponent(() => import('./ReservoirTwinView.vue'))
</script>

<template>
  <Workspace v-if="route.query.scene === 'virtual'" model />
  <LegacyReservoir v-else />
</template>
