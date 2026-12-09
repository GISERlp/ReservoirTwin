<script setup lang="ts">
import { computed } from 'vue'
import {
  TwinButton,
  TwinMetric,
  TwinPanel,
  TwinStatusTag,
  TwinStyleScope,
  TwinThemeCustomizer,
  useReducedMotion,
  useTwinTheme,
} from '@twin-ui'
import { findComponentEntry } from '../catalog/registry'
import type { StudioFamilyId } from '../catalog/types'
import ApiDocTable from './ApiDocTable.vue'

export interface ThemeWorkshopViewProps {
  family: StudioFamilyId
}

const props = defineProps<ThemeWorkshopViewProps>()

const industrialTheme = useTwinTheme('industrial-hud')
const scientificTheme = useTwinTheme('scientific-pro')
const { isReducedMotion, motionMode } = useReducedMotion()

const isSp = computed(() => props.family === 'scientific-pro')
const familyStore = computed(() => (isSp.value ? scientificTheme : industrialTheme))

const previewTheme = computed(() => familyStore.value.themeName.value)
const previewDensity = computed(() => familyStore.value.density.value)
const previewOverrides = computed(() => familyStore.value.overrides.value)
const tokens = computed(() => familyStore.value.tokens.value)

const colorEntries = computed(() =>
  Object.entries(tokens.value.colors).map(([key, value]) => ({ key, value })),
)

const themeJson = computed(() => familyStore.value.exportConfigJson())
const entry = computed(() => findComponentEntry(props.family, 'themes', 'twin-theme-customizer')!)
</script>

<template>
  <div class="theme-workshop" data-testid="section-tokens">
    <header class="tw-head">
      <h1>
        主题工坊 ·
        {{ isSp ? 'Scientific Pro 科研浅色独立主题' : 'Industrial HUD 工业深色独立主题' }}
      </h1>
      <p>
        {{
          isSp
            ? 'Scientific Pro 拥有完全独立的科研浅色主题状态与 WCAG AA 对比度校验；本页面控件固定网站白色风格，修改仅作用于下方实时预览与导出 JSON。'
            : 'Industrial HUD 拥有完全独立的 4 套工业深色主题与高亮派生状态（不含浅色实景）；本页面控件固定网站白色风格，修改仅作用于下方实时预览与导出 JSON。'
        }}
      </p>
    </header>

    <!-- Pure White Website Theme Configurator (NEVER switches with preview theme!) -->
    <section class="tw-card tw-card--pad" data-testid="theme-workshop-controls">
      <TwinThemeCustomizer :family="family" appearance="docs-light" />
    </section>

    <!-- Synchronized Live Preview (ONLY this inner TwinStyleScope switches with theme!) -->
    <section class="tw-card">
      <div class="tw-card__bar">
        <strong>实时同步预览区（仅此区域随主题切换，与下方导出 JSON 100% 一致）</strong>
        <span class="tw-card__meta">
          family={{ family }} · theme={{ previewTheme }} · density={{ previewDensity }} · accent={{ tokens.colors.accent }}
        </span>
      </div>
      <div class="tw-preview-stage" :class="isSp ? 'tw-preview-stage--light' : 'tw-preview-stage--dark'">
        <TwinStyleScope
          :theme="previewTheme"
          :family="family"
          :density="previewDensity"
          :overrides="previewOverrides"
          class="tw-live-preview"
          data-testid="theme-workshop-live-preview"
        >
          <TwinPanel
            title="主题联动验证面板"
            :frame-style="isSp ? 'SP-P01' : 'P03'"
            :title-style="isSp ? 'SP-T03' : 'T01'"
            unit="m"
            updated-at="10:40"
            status="normal"
            status-label="正常"
          >
            <div class="tw-preview-inner">
              <TwinMetric label="示例断面水位" :value="2594.62" unit="m" :trend="0.34" demo />
              <div class="tw-preview-actions">
                <TwinButton :variant="isSp ? 'sp-solid' : 'armor'" size="sm" data-testid="theme-live-primary-btn">
                  主操作按钮
                </TwinButton>
                <TwinButton :variant="isSp ? 'sp-outline' : 'wireframe'" size="sm">
                  次操作按钮
                </TwinButton>
                <TwinStatusTag status="demo" label="LIVE PREVIEW" compact />
              </div>
            </div>
          </TwinPanel>
        </TwinStyleScope>
      </div>
    </section>

    <!-- Live Tokens + Exported JSON -->
    <div class="tw-two-col">
      <section class="tw-card">
        <div class="tw-card__bar">
          <strong>当前系列生效的 Design Tokens</strong>
          <span class="tw-card__meta">模式：{{ tokens.mode.toUpperCase() }} · 动效：{{ motionMode }} (reduced={{ isReducedMotion }})</span>
        </div>
        <div class="tw-tokens-grid">
          <div v-for="c in colorEntries" :key="c.key" class="tw-token">
            <span class="tw-token__chip" :style="{ background: c.value }" />
            <div class="tw-token__info">
              <strong>{{ c.key }}</strong>
              <span>{{ c.value }}</span>
            </div>
          </div>
        </div>
      </section>

      <section class="tw-card">
        <div class="tw-card__bar">
          <strong>导出当前系列主题 JSON（实时与预览同步）</strong>
        </div>
        <pre class="tw-json" data-testid="theme-export-json-preview"><code>{{ themeJson }}</code></pre>
      </section>
    </div>

    <section class="tw-card tw-card--pad">
      <ApiDocTable :entry="entry" />
    </section>
  </div>
</template>

<style scoped>
.theme-workshop {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: #0f172a;
}

.tw-head h1 {
  margin: 0;
  font-size: 22px;
  line-height: 30px;
  font-weight: 700;
}

.tw-head p {
  margin: 4px 0 0;
  font-size: 13.5px;
  line-height: 21px;
  color: #475569;
}

.tw-card {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  overflow: hidden;
}

.tw-card--pad {
  padding: 16px;
}

.tw-card__bar {
  padding: 10px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}

.tw-card__meta {
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  color: #64748b;
}

.tw-preview-stage {
  padding: 20px;
}

.tw-preview-stage--light {
  background: #f5f6f8;
}

.tw-preview-stage--dark {
  background: #0b1220;
}

.tw-live-preview {
  max-width: 520px;
}

.tw-preview-inner {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.tw-preview-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.tw-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.tw-tokens-grid {
  padding: 14px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
  gap: 8px;
}

.tw-token {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.tw-token__chip {
  width: 22px;
  height: 22px;
  border-radius: 4px;
  border: 1px solid rgba(15, 23, 42, 0.16);
  flex-shrink: 0;
}

.tw-token__info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  font-size: 11px;
}

.tw-token__info strong {
  color: #0f172a;
}

.tw-token__info span {
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tw-json {
  margin: 0;
  padding: 14px 16px;
  max-height: 360px;
  overflow: auto;
  background: #0f172a;
  color: #e2e8f0;
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  line-height: 1.55;
}

@media (max-width: 1180px) {
  .tw-two-col {
    grid-template-columns: 1fr;
  }
}
</style>
