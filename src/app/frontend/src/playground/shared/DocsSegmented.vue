<script setup lang="ts">
export interface DocsSegmentedOption {
  value: string | number
  label: string
  badge?: string
  disabled?: boolean
}

export interface DocsSegmentedProps {
  modelValue: string | number
  options: readonly DocsSegmentedOption[]
  ariaLabel?: string
}

withDefaults(defineProps<DocsSegmentedProps>(), {
  ariaLabel: '参数选择',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
}>()
</script>

<template>
  <div class="docs-seg" role="radiogroup" :aria-label="ariaLabel">
    <button
      v-for="opt in options"
      :key="String(opt.value)"
      type="button"
      role="radio"
      class="docs-seg__btn"
      :class="{ 'docs-seg__btn--active': modelValue === opt.value }"
      :aria-checked="modelValue === opt.value"
      :data-value="String(opt.value)"
      :disabled="opt.disabled"
      @click="emit('update:modelValue', opt.value)"
    >
      <span>{{ opt.label }}</span>
      <span v-if="opt.badge" class="docs-seg__badge">{{ opt.badge }}</span>
    </button>
  </div>
</template>

<style scoped>
.docs-seg {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px;
  padding: 2px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 7px;
}

.docs-seg__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: transparent;
  color: #475569;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease, border-color 120ms ease;
}

.docs-seg__btn:hover:not(:disabled) {
  color: #0f172a;
  background: rgba(255, 255, 255, 0.7);
}

.docs-seg__btn--active {
  background: #ffffff;
  border-color: #cbd5e1;
  color: #245db5;
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
}

.docs-seg__btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.docs-seg__badge {
  padding: 0 5px;
  font-size: 10px;
  line-height: 15px;
  border-radius: 4px;
  background: #e2e8f0;
  color: #475569;
  font-weight: 600;
}

.docs-seg__btn--active .docs-seg__badge {
  background: #dbeafe;
  color: #1d4ed8;
}
</style>
