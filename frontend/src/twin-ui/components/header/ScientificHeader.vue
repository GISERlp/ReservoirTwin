<script setup lang="ts">
import { computed } from 'vue'
import TwinStatusTag from '../TwinStatusTag.vue'
import type { TwinStatusKind } from '../../themes/tokens'
import type { ScientificHeaderVariant } from '../../registry/scientificProVariants'

export interface ScientificHeaderProps {
  title: string
  subtitle?: string
  variant?: ScientificHeaderVariant
  /** Optional breadcrumb/entity context label used in SP-H03 Context Bar */
  contextLabel?: string
  timestamp?: string
  status?: TwinStatusKind
  statusLabel?: string
  showBrandMark?: boolean
  /** SP-H03 optional secondary utility band (off by default; renders only passed #utility slot) */
  showUtilityBand?: boolean
  compact?: boolean
}

const props = withDefaults(defineProps<ScientificHeaderProps>(), {
  subtitle: '',
  variant: 'SP-H01',
  contextLabel: '',
  timestamp: '',
  status: undefined,
  statusLabel: '',
  showBrandMark: true,
  showUtilityBand: false,
  compact: false,
})

const isCentered = computed(() => props.variant === 'SP-H02')
const isContext = computed(() => props.variant === 'SP-H03')
</script>

<template>
  <header
    class="sp-header"
    :class="[
      `sp-header--${variant.toLowerCase()}`,
      { 'sp-header--compact': compact },
    ]"
    :data-sp-header="variant"
    role="banner"
  >
    <div class="sp-header__bar">
      <!-- SP-H02 Centered Research: 3-column grid for exact geometric centering -->
      <template v-if="isCentered">
        <div class="sp-header__wing sp-header__wing--left">
          <slot name="left" />
        </div>

        <div class="sp-header__center-block">
          <div class="sp-header__title-row">
            <span v-if="showBrandMark" class="sp-header__mark" aria-hidden="true">
              <slot name="brand">
                <span class="sp-header__mark-glyph" />
              </slot>
            </span>
            <h1 class="sp-header__title" :title="title">{{ title }}</h1>
          </div>
          <p v-if="subtitle" class="sp-header__subtitle" :title="subtitle">{{ subtitle }}</p>
        </div>

        <div class="sp-header__wing sp-header__wing--right">
          <slot name="actions" />
          <span v-if="timestamp" class="sp-header__time twin-tabular">{{ timestamp }}</span>
          <TwinStatusTag v-if="status" :status="status" :label="statusLabel" compact />
          <slot name="right" />
        </div>
      </template>

      <!-- SP-H01 Research Bar & SP-H03 Context Bar -->
      <template v-else>
        <div class="sp-header__brand-group">
          <slot name="left" />

          <span v-if="showBrandMark" class="sp-header__mark" aria-hidden="true">
            <slot name="brand">
              <span class="sp-header__mark-glyph" />
            </slot>
          </span>

          <div class="sp-header__identity">
            <div class="sp-header__title-row">
              <h1 class="sp-header__title" :title="title">{{ title }}</h1>
              <template v-if="isContext && contextLabel">
                <span class="sp-header__sep" aria-hidden="true">/</span>
                <span class="sp-header__context" :title="contextLabel">{{ contextLabel }}</span>
              </template>
            </div>
            <p v-if="subtitle" class="sp-header__subtitle" :title="subtitle">{{ subtitle }}</p>
          </div>
        </div>

        <div v-if="$slots.center" class="sp-header__mid-slot">
          <slot name="center" />
        </div>

        <div class="sp-header__right-group">
          <slot name="actions" />
          <span v-if="timestamp" class="sp-header__time twin-tabular">{{ timestamp }}</span>
          <TwinStatusTag v-if="status" :status="status" :label="statusLabel" compact />
          <slot name="right" />
        </div>
      </template>
    </div>

    <!-- SP-H03 Optional Context Utility Band (renders strictly when enabled & #utility slot provided) -->
    <div v-if="isContext && showUtilityBand && $slots.utility" class="sp-header__utility" data-testid="sp-header-utility">
      <slot name="utility" />
    </div>
  </header>
</template>

<style scoped>
.sp-header {
  position: relative;
  width: 100%;
  background: var(--twin-sp-surface, #ffffff);
  color: var(--twin-sp-text, #182230);
  border-bottom: 1px solid var(--twin-sp-border, #dde2e8);
  font-family: var(--twin-font-sans);
  flex-shrink: 0;
  z-index: var(--twin-z-header, 30);
}

.sp-header__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 56px;
  padding: 0 16px;
}

.sp-header--sp-h02 .sp-header__bar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  min-height: 60px;
}

.sp-header--sp-h03 .sp-header__bar {
  min-height: 60px;
}

.sp-header--compact .sp-header__bar {
  min-height: 52px;
  padding: 0 12px;
}

.sp-header__brand-group {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1 1 auto;
}

.sp-header__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 4px;
  background: var(--twin-sp-selected, #e8f0fc);
  border: 1px solid rgba(36, 93, 181, 0.22);
  flex-shrink: 0;
}

.sp-header__mark-glyph {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  background: var(--twin-sp-accent, #245db5);
  box-shadow: 3px 3px 0 rgba(36, 93, 181, 0.22);
}

.sp-header__identity {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  gap: 1px;
}

.sp-header__title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.sp-header__title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  line-height: 26px;
  color: var(--twin-sp-text, #182230);
  letter-spacing: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sp-header--sp-h02 .sp-header__title {
  font-size: 21px;
  line-height: 28px;
}

.sp-header__subtitle {
  margin: 0;
  font-size: 12px;
  font-weight: 400;
  line-height: 16px;
  color: var(--twin-sp-text-muted, #5e6b7b);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sp-header__sep {
  color: var(--twin-sp-border-interactive, #7b8798);
  font-size: 15px;
  flex-shrink: 0;
}

.sp-header__context {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  font-size: 13px;
  font-weight: 500;
  line-height: 20px;
  color: var(--twin-sp-text-secondary, #465469);
  background: var(--twin-sp-surface-subtle, #f8f9fb);
  border: 1px solid var(--twin-sp-border, #dde2e8);
  border-radius: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 240px;
}

.sp-header__center-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  min-width: 0;
  max-width: 100%;
}

.sp-header__wing {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.sp-header__wing--left {
  justify-content: flex-start;
}

.sp-header__wing--right {
  justify-content: flex-end;
}

.sp-header__mid-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-shrink: 0;
}

.sp-header__right-group {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-shrink: 0;
}

.sp-header__time {
  font-size: 12px;
  line-height: 18px;
  color: var(--twin-sp-text-muted, #5e6b7b);
  white-space: nowrap;
  padding: 0 4px;
}

.sp-header__utility {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  min-height: 38px;
  padding: 5px 16px;
  background: var(--twin-sp-surface-subtle, #f8f9fb);
  border-top: 1px solid var(--twin-sp-border, #dde2e8);
}

@media (max-width: 1400px) {
  .sp-header__bar {
    gap: 10px;
    padding: 0 12px;
  }

  .sp-header__title {
    font-size: 18px;
    line-height: 24px;
  }

  .sp-header__time {
    display: none;
  }
}
</style>
