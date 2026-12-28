<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import { RouterView } from 'vue-router'
import { useVisibilityPause } from '@reservoirtwin/twin-ui'

const { isPageHidden } = useVisibilityPause()
watch(isPageHidden, (hidden) => {
  document.documentElement.toggleAttribute('data-twin-page-hidden', hidden)
}, { immediate: true })
onBeforeUnmount(() => document.documentElement.removeAttribute('data-twin-page-hidden'))
</script>

<template>
  <RouterView />
</template>
