<script setup lang="ts">
import { computed } from 'vue'
import { ElOption, ElSelect } from 'element-plus'
import { useTwinScope } from '../themes/useTwinTheme'

export interface TwinSelectOption {
  value: string | number
  label: string
  disabled?: boolean
  badge?: string
}

export interface TwinSelectProps {
  modelValue: string | number | null
  options: readonly TwinSelectOption[]
  placeholder?: string
  disabled?: boolean
  clearable?: boolean
  filterable?: boolean
  size?: 'small' | 'default' | 'large'
}

withDefaults(defineProps<TwinSelectProps>(), {
  placeholder: '请选择…',
  disabled: false,
  clearable: false,
  filterable: false,
  size: 'default',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | null]
  change: [value: string | number | null]
}>()

const scope = useTwinScope()
const popperClassName = computed(() =>
  scope.family.value === 'scientific-pro'
    ? 'twin-select-popper twin-sp-popper'
    : 'twin-select-popper',
)

function onUpdate(val: string | number | undefined) {
  const normalized = val === undefined ? null : val
  emit('update:modelValue', normalized)
  emit('change', normalized)
}
</script>

<template>
  <div class="twin-select" :class="{ 'twin-select--disabled': disabled }">
    <ElSelect
      :model-value="modelValue ?? undefined"
      :placeholder="placeholder"
      :disabled="disabled"
      :clearable="clearable"
      :filterable="filterable"
      :size="size"
      :popper-class="popperClassName"
      @update:model-value="onUpdate"
    >
      <ElOption
        v-for="opt in options"
        :key="String(opt.value)"
        :label="opt.label"
        :value="opt.value"
        :disabled="opt.disabled"
      >
        <div class="twin-select__opt">
          <span>{{ opt.label }}</span>
          <span v-if="opt.badge" class="twin-select__badge twin-tabular">{{ opt.badge }}</span>
        </div>
      </ElOption>
    </ElSelect>
  </div>
</template>

<style scoped>
.twin-select {
  width: 100%;
  min-width: 140px;
}

.twin-select :deep(.el-select__wrapper) {
  background-color: rgba(var(--twin-color-canvas-rgb), 0.85);
  border-radius: 0;
  box-shadow: 0 0 0 1px var(--twin-color-border-subtle) inset;
  transition: box-shadow var(--twin-motion-hover) var(--twin-ease-hud);
}

.twin-select :deep(.el-select__wrapper:hover),
.twin-select :deep(.el-select__wrapper.is-focused) {
  box-shadow: 0 0 0 1px var(--twin-color-accent) inset;
}

.twin-select :deep(.el-select__selected-item) {
  color: var(--twin-color-text);
  font-size: 12.5px;
}

.twin-select__opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.twin-select__badge {
  padding: 0 5px;
  font-size: 10.5px;
  color: var(--twin-color-accent);
  border: 1px solid var(--twin-color-border-strong);
}
</style>
