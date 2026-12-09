<script setup lang="ts">
import { computed } from 'vue'
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  FlaskConical,
  HelpCircle,
  WifiOff,
} from '@lucide/vue'
import type { TwinStatusKind } from '../themes/tokens'

export interface TwinStatusTagProps {
  status?: TwinStatusKind
  label?: string
  variant?: 'default' | 'solid' | 'outline' | 'bevel'
  compact?: boolean
  pulse?: boolean
}

const props = withDefaults(defineProps<TwinStatusTagProps>(), {
  status: 'unknown',
  label: '',
  variant: 'default',
  compact: false,
  pulse: false,
})

const DEFAULT_LABELS: Record<TwinStatusKind, string> = {
  normal: '正常',
  warning: '关注',
  danger: '异常',
  offline: '离线',
  unknown: '未知',
  demo: 'DEMO 占位',
}

const resolvedLabel = computed(() => props.label || DEFAULT_LABELS[props.status])

const iconComponent = computed(() => {
  switch (props.status) {
    case 'normal':
      return Activity
    case 'warning':
      return AlertTriangle
    case 'danger':
      return AlertOctagon
    case 'offline':
      return WifiOff
    case 'demo':
      return FlaskConical
    default:
      return HelpCircle
  }
})
</script>

<template>
  <span
    class="twin-status-tag"
    :class="[
      `twin-status-tag--${status}`,
      `twin-status-tag--v-${variant}`,
      {
        'twin-status-tag--compact': compact,
        'twin-status-tag--pulse': pulse && (status === 'normal' || status === 'danger' || status === 'warning'),
      },
    ]"
    :data-status="status"
    role="status"
  >
    <span class="twin-status-tag__dot-wrap" aria-hidden="true">
      <span class="twin-status-tag__dot" />
    </span>
    <slot name="icon">
      <component :is="iconComponent" class="twin-status-tag__icon" :size="compact ? 12 : 13" aria-hidden="true" />
    </slot>
    <span class="twin-status-tag__label">{{ resolvedLabel }}</span>
  </span>
</template>

<style scoped>
.twin-status-tag {
  --tag-color: var(--twin-color-offline);
  --tag-bg: rgba(132, 146, 166, 0.14);
  --tag-border: rgba(132, 146, 166, 0.45);

  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px 2px 7px;
  font-size: 12px;
  line-height: 1.4;
  font-weight: 500;
  letter-spacing: 0.02em;
  color: var(--tag-color);
  background: var(--tag-bg);
  border: 1px solid var(--tag-border);
  border-radius: 2px;
  box-shadow: inset 2px 0 0 var(--tag-color);
  white-space: nowrap;
  user-select: none;
}

.twin-status-tag--compact {
  padding: 1px 7px 1px 6px;
  font-size: 11px;
  gap: 4px;
}

.twin-status-tag__dot-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 8px;
  height: 8px;
  flex-shrink: 0;
}

.twin-status-tag__dot {
  width: 6px;
  height: 6px;
  background: var(--tag-color);
  flex-shrink: 0;
}

.twin-status-tag--pulse .twin-status-tag__dot-wrap::after {
  content: '';
  position: absolute;
  inset: 1px;
  border: 1px solid var(--tag-color);
  animation: twinPulseRing 1.8s var(--twin-ease-hud) infinite;
}

@media (prefers-reduced-motion: reduce) {
  .twin-status-tag--pulse .twin-status-tag__dot-wrap::after {
    animation: none;
    display: none;
  }
}

[data-twin-motion='reduced'] .twin-status-tag--pulse .twin-status-tag__dot-wrap::after {
  animation: none;
  display: none;
}

.twin-status-tag__icon {
  flex-shrink: 0;
}

.twin-status-tag--normal {
  --tag-color: var(--twin-color-success);
  --tag-bg: rgba(34, 197, 94, 0.14);
  --tag-border: rgba(34, 197, 94, 0.5);
}

.twin-status-tag--warning {
  --tag-color: var(--twin-color-warning);
  --tag-bg: rgba(245, 158, 11, 0.15);
  --tag-border: rgba(245, 158, 11, 0.55);
}

.twin-status-tag--danger {
  --tag-color: var(--twin-color-danger);
  --tag-bg: rgba(239, 68, 68, 0.16);
  --tag-border: rgba(239, 68, 68, 0.58);
}

.twin-status-tag--offline,
.twin-status-tag--unknown {
  --tag-color: var(--twin-color-muted);
  --tag-bg: rgba(132, 146, 166, 0.15);
  --tag-border: rgba(132, 146, 166, 0.45);
}

.twin-status-tag--demo {
  --tag-color: var(--twin-color-accent);
  --tag-bg: var(--twin-color-accent-soft);
  --tag-border: var(--twin-color-border-strong);
}

.twin-status-tag--v-solid {
  color: var(--twin-color-on-accent);
  background: var(--tag-color);
  border-color: var(--tag-color);
  box-shadow: none;
  font-weight: 600;
}

.twin-status-tag--v-solid .twin-status-tag__dot {
  background: var(--twin-color-on-accent);
}

.twin-status-tag--v-outline {
  background: transparent;
  box-shadow: none;
}

.twin-status-tag--v-bevel {
  border-radius: 0;
  clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
}
</style>
