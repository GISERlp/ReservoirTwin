<script setup lang="ts">
import { computed } from 'vue'
import {
  TWIN_THEME_PRESETS,
  tokensToCssVars,
  type TwinDensity,
  type TwinStyleFamily,
  type TwinThemeName,
} from './tokens'
import {
  provideTwinStyleScope,
  resolveThemeTokens,
  type TwinThemeOverrides,
} from './useTwinTheme'

export interface TwinStyleScopeProps {
  theme: TwinThemeName
  family?: TwinStyleFamily
  density?: TwinDensity
  overrides?: TwinThemeOverrides
  tag?: string
}

const props = withDefaults(defineProps<TwinStyleScopeProps>(), {
  family: undefined,
  density: 'comfortable',
  overrides: () => ({}),
  tag: 'div',
})

const resolvedThemeName = computed<TwinThemeName>(() =>
  props.theme in TWIN_THEME_PRESETS ? props.theme : 'industrial-hud',
)

const resolvedTokens = computed(() =>
  resolveThemeTokens(resolvedThemeName.value, props.overrides),
)

const resolvedFamily = computed<TwinStyleFamily>(
  () => props.family ?? resolvedTokens.value.family,
)

const resolvedDensity = computed<TwinDensity>(() => props.density)

const cssVars = computed(() => tokensToCssVars(resolvedTokens.value))

provideTwinStyleScope({
  family: resolvedFamily,
  themeName: resolvedThemeName,
  density: resolvedDensity,
  tokens: resolvedTokens,
  isScoped: true,
})
</script>

<template>
  <component
    :is="tag"
    class="twin-style-scope"
    :class="{ dark: resolvedTokens.mode === 'dark' }"
    :data-twin-family="resolvedFamily"
    :data-twin-theme="resolvedThemeName"
    :data-twin-mode="resolvedTokens.mode"
    :data-twin-density="resolvedDensity"
    :style="cssVars"
  >
    <slot />
  </component>
</template>

<style scoped>
.twin-style-scope {
  color: var(--twin-color-text);
  font-family: var(--twin-font-sans);
  font-size: var(--twin-font-size-body);
}
</style>
