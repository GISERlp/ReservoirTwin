<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check, Code2, Copy } from '@lucide/vue'

export interface CodeSnippetViewerProps {
  snippet: string
  fullSfc: string
  extraTabLabel?: string
  extraTabCode?: string
  defaultMode?: 'snippet' | 'sfc'
}

const props = withDefaults(defineProps<CodeSnippetViewerProps>(), {
  extraTabLabel: '',
  extraTabCode: '',
  defaultMode: 'snippet',
})

const mode = ref<'snippet' | 'sfc' | 'extra'>(props.defaultMode)
const copied = ref(false)

const activeCode = computed(() => {
  if (mode.value === 'sfc') return props.fullSfc
  if (mode.value === 'extra' && props.extraTabCode) return props.extraTabCode
  return props.snippet
})

async function copyActive() {
  try {
    await navigator.clipboard.writeText(activeCode.value)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <div class="code-viewer" data-testid="studio-code-viewer">
    <div class="code-viewer__bar">
      <div class="code-viewer__tabs" role="tablist">
        <button
          type="button"
          role="tab"
          class="code-tab"
          :class="{ 'code-tab--active': mode === 'snippet' }"
          :aria-selected="mode === 'snippet'"
          data-testid="code-tab-snippet"
          @click="mode = 'snippet'"
        >
          <Code2 :size="13" aria-hidden="true" />
          <span>调用片段</span>
        </button>
        <button
          type="button"
          role="tab"
          class="code-tab"
          :class="{ 'code-tab--active': mode === 'sfc' }"
          :aria-selected="mode === 'sfc'"
          data-testid="code-tab-sfc"
          @click="mode = 'sfc'"
        >
          <span>完整 SFC（可直接运行）</span>
        </button>
        <button
          v-if="extraTabLabel && extraTabCode"
          type="button"
          role="tab"
          class="code-tab"
          :class="{ 'code-tab--active': mode === 'extra' }"
          :aria-selected="mode === 'extra'"
          data-testid="code-tab-extra"
          @click="mode = 'extra'"
        >
          <span>{{ extraTabLabel }}</span>
        </button>
      </div>

      <button
        type="button"
        class="code-copy-btn"
        data-testid="code-copy-btn"
        @click="copyActive"
      >
        <Check v-if="copied" :size="13" />
        <Copy v-else :size="13" />
        <span>{{ copied ? '已复制' : '复制代码' }}</span>
      </button>
    </div>

    <pre class="code-viewer__pre" data-testid="studio-code-content"><code>{{ activeCode }}</code></pre>
  </div>
</template>

<style scoped>
.code-viewer {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  overflow: hidden;
  background: #0f172a;
}

.code-viewer__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  background: #1e293b;
  border-bottom: 1px solid #334155;
}

.code-viewer__tabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.code-tab {
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.code-tab:hover {
  color: #f8fafc;
}

.code-tab--active {
  background: #334155;
  color: #ffffff;
}

.code-copy-btn {
  height: 26px;
  padding: 0 10px;
  border: 1px solid #475569;
  border-radius: 5px;
  background: #0f172a;
  color: #e2e8f0;
  font-size: 11.5px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
}

.code-copy-btn:hover {
  border-color: #60a5fa;
  color: #ffffff;
}

.code-viewer__pre {
  margin: 0;
  padding: 14px 16px;
  max-height: 360px;
  overflow: auto;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  line-height: 1.6;
  color: #e2e8f0;
}
</style>
