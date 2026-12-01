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
  type TwinThemeName,
} from '@twin-ui'
import { findComponentEntry } from '../catalog/registry'
import type { StudioFamilyId } from '../catalog/types'
import ApiDocTable from './ApiDocTable.vue'

export interface ThemeWorkshopViewProps {
  family: StudioFamilyId
}

const props = defineProps<ThemeWorkshopViewProps>()

const { family: activeThemeFamily, themeName, density, overrides, tokens, exportConfigJson } = useTwinTheme()
const { isReducedMotion, motionMode } = useReducedMotion()

const isSp = computed(() => props.family === 'scientific-pro')

const previewTheme = computed<TwinThemeName>(() => {
  if (isSp.value) {
    return themeName.value === 'scientific-pro-blue' ? themeName.value : 'scientific-pro-blue'
  }
  return themeName.value === 'scientific-pro-blue' ? 'industrial-hud' : themeName.value
})

const colorEntries = computed(() =>
  Object.entries(tokens.value.colors).map(([key, value]) => ({ key, value })),
)

const themeJson = computed(() => exportConfigJson())
const entry = computed(() => findComponentEntry(props.family, 'themes', 'twin-theme-customizer')!)
</script>

<template>
  <div class="theme-workshop" data-testid="section-tokens">
    <header class="tw-head">
      <h1>主题工坊 · {{ isSp ? 'Scientific Pro 科研配色与对比度校验' : 'Industrial HUD 多套工业换肤与色彩派生' }}</h1>
      <p>
        在 Studio 隔离会话中修改主题预设、强调色、切角风格或面板不透明度，实时同步到下方预览区与导出 JSON；离开 Studio 返回正式业务页面（<code>/overview</code>）时自动恢复原有正式主题。
      </p>
    </header>

    <!-- Customizer Control Panel -->
    <section class="tw-card">
      <TwinStyleScope
        :theme="previewTheme"
        :family="family"
        :density="density"
        :overrides="overrides"
        class="tw-customizer-scope"
        :class="isSp ? 'tw-customizer-scope--light' : 'tw-customizer-scope--dark'"
      >
        <TwinThemeCustomizer />
      </TwinStyleScope>
    </section>

    <!-- Synchronized Live Preview -->
    <section class="tw-card">
      <div class="tw-card__bar">
        <strong>实时同步预览区（与主题工坊及下方导出 JSON 100% 一致）</strong>
        <span class="tw-card__meta">
          family={{ activeThemeFamily }} · theme={{ themeName }} · density={{ density }} · accent={{ tokens.colors.accent }}
        </span>
      </div>
      <div class="tw-preview-stage" :class="isSp ? 'tw-preview-stage--light' : 'tw-preview-stage--dark'">
        <TwinStyleScope
          :theme="previewTheme"
          :family="family"
          :density="density"
          :overrides="overrides"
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
          <strong>当前生效的 Design Tokens</strong>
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
          <strong>导出主题配置 JSON（实时与预览同步）</strong>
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

.tw-head code {
  padding: 1px 5px;
  border-radius: 4px;
  background: #f1f5f9;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  color: #245db5;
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

.tw-customizer-scope {
  padding: 16px;
}

.tw-customizer-scope--dark {
  background: #0d1626;
}

.tw-customizer-scope--light {
  background: #ffffff;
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
