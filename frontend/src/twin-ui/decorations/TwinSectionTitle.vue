<script setup lang="ts">
import type { TwinTitleStyleId } from './titleStyles'
import type { ScientificTitleVariant } from '../registry/scientificProVariants'
import type { TwinStatusKind } from '../themes/tokens'
import TwinStatusTag from '../components/TwinStatusTag.vue'

export interface TwinSectionTitleProps {
  title: string
  subtitle?: string
  badge?: string
  unit?: string
  updatedAt?: string
  titleStyle?: TwinTitleStyleId | ScientificTitleVariant
  align?: 'left' | 'center'
  status?: TwinStatusKind
  statusLabel?: string
  animated?: boolean
  compact?: boolean
}

withDefaults(defineProps<TwinSectionTitleProps>(), {
  subtitle: '',
  badge: '',
  unit: '',
  updatedAt: '',
  titleStyle: 'T01',
  align: 'left',
  status: undefined,
  statusLabel: '',
  animated: false,
  compact: false,
})
</script>

<template>
  <div
    class="twin-sec-title"
    :class="[
      `twin-sec-title--${titleStyle}`,
      `twin-sec-title--align-${align}`,
      {
        'twin-sec-title--animated': animated,
        'twin-sec-title--compact': compact,
      },
    ]"
    :data-title-style="titleStyle"
  >
    <!-- T02 Wing Bevel left wing ornament -->
    <span v-if="titleStyle === 'T02' && align === 'center'" class="twin-sec-title__wing twin-sec-title__wing--l" aria-hidden="true" />

    <div class="twin-sec-title__main">
      <!-- Prefix indicator by style -->
      <span v-if="titleStyle === 'T01' || titleStyle === 'T03'" class="twin-sec-title__slashes" aria-hidden="true">
        <i />
        <i />
      </span>
      <span v-else-if="titleStyle === 'T04'" class="twin-sec-title__energy-bar" aria-hidden="true" />
      <span v-else-if="titleStyle === 'T05'" class="twin-sec-title__step-chevron" aria-hidden="true" />
      <span v-else-if="titleStyle === 'T06'" class="twin-sec-title__node" aria-hidden="true" />
      <span v-else-if="titleStyle === 'T07'" class="twin-sec-title__slash-single" aria-hidden="true">/</span>
      <span v-else-if="titleStyle === 'T08'" class="twin-sec-title__monitor-dot" aria-hidden="true" />

      <span v-if="$slots.icon" class="twin-sec-title__icon">
        <slot name="icon" />
      </span>

      <div class="twin-sec-title__text">
        <slot>
          <span class="twin-sec-title__heading" :title="title">{{ title }}</span>
        </slot>
        <span v-if="subtitle" class="twin-sec-title__sub" :title="subtitle">{{ subtitle }}</span>
      </div>

      <span v-if="unit" class="twin-sec-title__meta-chip twin-tabular">{{ unit }}</span>
      <span v-if="updatedAt" class="twin-sec-title__meta-time twin-tabular">{{ updatedAt }}</span>
      <span v-if="badge" class="twin-sec-title__badge twin-tabular">{{ badge }}</span>
      <TwinStatusTag v-if="status" :status="status" :label="statusLabel" compact />
    </div>

    <!-- T02 Wing Bevel right wing ornament -->
    <span v-if="titleStyle === 'T02' && align === 'center'" class="twin-sec-title__wing twin-sec-title__wing--r" aria-hidden="true" />

    <div v-if="align === 'left'" class="twin-sec-title__right">
      <span
        v-if="titleStyle === 'T01' || titleStyle === 'T03' || titleStyle === 'T05'"
        class="twin-sec-title__hatch"
        aria-hidden="true"
      />
      <slot name="extra" />
    </div>

    <!-- SP-T02 subtle short blue accent rule -->
    <span v-if="titleStyle === 'SP-T02'" class="twin-sec-title__sp-accent-rule" aria-hidden="true" />

    <!-- Optional luminous bottom rail / scan shimmer -->
    <span v-if="titleStyle === 'T06' || titleStyle === 'T04'" class="twin-sec-title__rail" aria-hidden="true">
      <span v-if="animated" class="twin-sec-title__rail-scan" />
    </span>
  </div>
</template>

<style scoped>
.twin-sec-title {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  width: 100%;
  padding: 8px 12px 7px 14px;
  color: var(--twin-color-text);
  border-bottom: 1px solid var(--twin-color-border-subtle);
}

.twin-sec-title--compact {
  padding: 5px 10px 5px 11px;
}

.twin-sec-title--align-center {
  justify-content: center;
}

.twin-sec-title__main {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 auto;
}

.twin-sec-title--align-center .twin-sec-title__main {
  flex: 0 1 auto;
  justify-content: center;
}

.twin-sec-title__icon {
  display: inline-flex;
  align-items: center;
  color: var(--twin-color-accent);
  flex-shrink: 0;
}

.twin-sec-title__text {
  display: flex;
  align-items: baseline;
  gap: 7px;
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
}

.twin-sec-title__heading {
  font-size: var(--twin-font-size-panel-title, 16px);
  font-weight: 600;
  letter-spacing: 0.03em;
  color: var(--twin-color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 0 1 auto;
  min-width: 0;
}

.twin-sec-title--compact .twin-sec-title__heading {
  font-size: 13.5px;
}

.twin-sec-title__sub {
  font-size: 11px;
  color: var(--twin-color-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1 10 0;
  min-width: 0;
}

.twin-sec-title__badge {
  padding: 1px 6px;
  font-size: 10.5px;
  color: var(--twin-color-accent);
  border: 1px solid var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
  flex-shrink: 0;
}

.twin-sec-title__right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

/* T01: Mechanical Nameplate */
.twin-sec-title--T01 {
  background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.13) 0%, rgba(var(--twin-color-panel-rgb), 0) 70%);
}

.twin-sec-title--T01::after {
  content: '';
  position: absolute;
  left: 14px;
  bottom: -1px;
  width: 72px;
  height: 2px;
  background: linear-gradient(90deg, var(--twin-color-accent), rgba(var(--twin-color-accent-rgb), 0.28) 70%, transparent);
  pointer-events: none;
}

.twin-sec-title__slashes {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.twin-sec-title__slashes i {
  display: block;
  width: 3px;
  height: 14px;
  background: var(--twin-color-accent);
  transform: skewX(-18deg);
}

.twin-sec-title__slashes i:last-child {
  width: 2px;
  height: 11px;
  background: var(--twin-color-primary);
  opacity: 0.78;
}

.twin-sec-title__hatch {
  width: 26px;
  height: 9px;
  background: repeating-linear-gradient(
    -58deg,
    rgba(var(--twin-color-highlight-rgb), 0.44) 0px,
    rgba(var(--twin-color-highlight-rgb), 0.44) 2px,
    transparent 2px,
    transparent 5px
  );
  opacity: 0.75;
  flex-shrink: 0;
}

/* T02: Wing Bevel Trapezoid Header */
.twin-sec-title--T02 {
  background: linear-gradient(
    90deg,
    rgba(var(--twin-color-accent-rgb), 0.18) 0%,
    rgba(var(--twin-color-panel-rgb), 0.6) 45%,
    transparent 100%
  );
  border-bottom: 1px solid var(--twin-color-border-strong);
}

.twin-sec-title--T02.twin-sec-title--align-center {
  background: linear-gradient(
    90deg,
    transparent 4%,
    rgba(var(--twin-color-accent-rgb), 0.16) 26%,
    rgba(var(--twin-color-accent-rgb), 0.22) 50%,
    rgba(var(--twin-color-accent-rgb), 0.16) 74%,
    transparent 96%
  );
}

.twin-sec-title__wing {
  width: 32px;
  height: 8px;
  flex-shrink: 0;
  border-top: 2px solid var(--twin-color-accent);
  opacity: 0.8;
}

.twin-sec-title__wing--l {
  transform: skewX(-32deg);
  border-left: 2px solid var(--twin-color-accent);
}

.twin-sec-title__wing--r {
  transform: skewX(32deg);
  border-right: 2px solid var(--twin-color-accent);
}

/* T03: Double-Layer Brushed Metal Header */
.twin-sec-title--T03 {
  background: linear-gradient(
    180deg,
    rgba(var(--twin-color-panel-rgb), 0.96) 0%,
    rgba(var(--twin-color-structure-rgb), 0.65) 55%,
    rgba(var(--twin-color-bg-rgb), 0.92) 100%
  );
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    inset 0 -1px 0 rgba(0, 0, 0, 0.32);
  border-bottom: 1px solid var(--twin-color-border-strong);
}

/* T04: Vertical Energy Pillar */
.twin-sec-title--T04 {
  background: linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.08) 0%, transparent 55%);
  border-bottom-color: transparent;
}

.twin-sec-title__energy-bar {
  width: 4px;
  height: 16px;
  background: linear-gradient(180deg, var(--twin-color-highlight), var(--twin-color-accent));
  box-shadow: 0 0 8px rgba(var(--twin-color-accent-rgb), 0.65);
  flex-shrink: 0;
}

/* T05: Stepped Tech Callout Header */
.twin-sec-title--T05 {
  background:
    linear-gradient(135deg, rgba(var(--twin-color-accent-rgb), 0.22) 0%, rgba(var(--twin-color-accent-rgb), 0.06) 38%, transparent 58%);
  border-bottom: 1px solid rgba(var(--twin-color-accent-rgb), 0.42);
}

.twin-sec-title--T05::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--twin-color-accent);
}

.twin-sec-title--T05::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: -1px;
  width: 42%;
  height: 3px;
  background: var(--twin-color-accent);
  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 100%, 0 100%);
  pointer-events: none;
}

.twin-sec-title__step-chevron {
  width: 9px;
  height: 9px;
  border-top: 2px solid var(--twin-color-accent);
  border-right: 2px solid var(--twin-color-accent);
  transform: rotate(45deg);
  margin-right: 2px;
  flex-shrink: 0;
}

/* T06: Luminous Bottom Rail */
.twin-sec-title--T06 {
  background: transparent;
  border-bottom-color: transparent;
}

.twin-sec-title__node {
  width: 8px;
  height: 8px;
  background: var(--twin-color-accent);
  box-shadow: 0 0 8px rgba(var(--twin-color-accent-rgb), 0.72);
  transform: rotate(45deg);
  flex-shrink: 0;
}

.twin-sec-title__rail {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 0;
  height: 2px;
  overflow: hidden;
  background: linear-gradient(
    90deg,
    var(--twin-color-accent) 0%,
    rgba(var(--twin-color-highlight-rgb), 0.55) 45%,
    rgba(var(--twin-color-structure-rgb), 0.25) 100%
  );
  pointer-events: none;
}

.twin-sec-title--align-center .twin-sec-title__rail {
  background: linear-gradient(
    90deg,
    transparent 0%,
    var(--twin-color-accent) 50%,
    transparent 100%
  );
}

.twin-sec-title__rail-scan {
  position: absolute;
  inset: 0;
  width: 34%;
  background: linear-gradient(90deg, transparent, #ffffff, transparent);
  opacity: 0.78;
  animation: twinScanSweep 5.2s linear infinite;
}

/* T07: Clean Industrial */
.twin-sec-title--T07 {
  background: transparent;
  border-bottom: 1px solid var(--twin-color-border-subtle);
}

.twin-sec-title__slash-single {
  font-family: var(--twin-font-mono);
  font-weight: 700;
  color: var(--twin-color-accent);
  flex-shrink: 0;
}

/* T08: Monitor Compact (Grafana-inspired dense telemetry bar) */
.twin-sec-title--T08 {
  padding: 6px 10px;
  background: rgba(var(--twin-color-panel-rgb), 0.72);
  border-bottom: 1px solid var(--twin-color-structure);
}

.twin-sec-title--T08 .twin-sec-title__heading {
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.twin-sec-title__monitor-dot {
  width: 6px;
  height: 6px;
  background: var(--twin-color-accent);
  flex-shrink: 0;
}

@media (max-width: 1440px) {
  .twin-sec-title__hatch,
  .twin-sec-title__sub {
    display: none;
  }

  .twin-sec-title__heading {
    font-size: 15px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .twin-sec-title__rail-scan {
    animation: none;
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-sec-title__rail-scan {
  animation: none;
  display: none;
}

/* ==========================================================================
   Scientific Pro Titles (SP-T01 Text / SP-T02 Underline / SP-T03 Labeled)
   Calm typography-first hierarchy, zero diagonal slashes or glow rails.
   ========================================================================== */
.twin-sec-title--SP-T01,
.twin-sec-title--SP-T02,
.twin-sec-title--SP-T03 {
  padding: 12px 16px 10px;
  color: var(--twin-sp-text, #182230);
  background: transparent;
  border-bottom: 1px solid var(--twin-sp-border, #dde2e8);
  font-family: var(--twin-font-sans);
}

.twin-sec-title--SP-T01 {
  border-bottom-color: transparent;
  padding-bottom: 6px;
}

.twin-sec-title--SP-T01 .twin-sec-title__heading,
.twin-sec-title--SP-T02 .twin-sec-title__heading,
.twin-sec-title--SP-T03 .twin-sec-title__heading {
  font-size: 15px;
  line-height: 22px;
  font-weight: 600;
  color: var(--twin-sp-text, #182230);
  letter-spacing: 0;
}

.twin-sec-title--SP-T01 .twin-sec-title__sub,
.twin-sec-title--SP-T02 .twin-sec-title__sub,
.twin-sec-title--SP-T03 .twin-sec-title__sub {
  font-size: 12px;
  line-height: 18px;
  color: var(--twin-sp-text-muted, #5e6b7b);
}

.twin-sec-title--SP-T03 {
  flex-wrap: nowrap;
  align-items: flex-start;
}

.twin-sec-title--SP-T03 .twin-sec-title__main {
  flex-wrap: wrap;
  row-gap: 4px;
  column-gap: 6px;
}

.twin-sec-title--SP-T03 .twin-sec-title__right {
  align-self: flex-start;
  margin-top: 1px;
}

.twin-sec-title__sp-accent-rule {
  position: absolute;
  left: 16px;
  bottom: -1px;
  width: 24px;
  height: 2px;
  background: var(--twin-sp-accent, #245db5);
  border-radius: 1px;
}

.twin-sec-title__meta-chip {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  font-size: 11.5px;
  line-height: 17px;
  color: var(--twin-sp-text-secondary, #465469);
  background: var(--twin-sp-surface-subtle, #f8f9fb);
  border: 1px solid var(--twin-sp-border, #dde2e8);
  border-radius: 3px;
  flex-shrink: 0;
}

.twin-sec-title__meta-time {
  font-size: 11.5px;
  line-height: 17px;
  color: var(--twin-sp-text-muted, #5e6b7b);
  flex-shrink: 0;
}

.twin-sec-title--SP-T01 .twin-sec-title__badge,
.twin-sec-title--SP-T02 .twin-sec-title__badge,
.twin-sec-title--SP-T03 .twin-sec-title__badge {
  background: var(--twin-sp-surface-subtle, #f8f9fb);
  border: 1px solid var(--twin-sp-border, #dde2e8);
  color: var(--twin-sp-text-secondary, #465469);
  border-radius: 3px;
}
</style>
