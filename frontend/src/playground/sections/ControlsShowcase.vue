<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Activity,
  Box,
  Compass,
  Play,
  Power,
  Radar,
  RefreshCw,
  Shield,
  Sliders,
  Video,
  Zap,
} from '@lucide/vue'
import {
  TwinButton,
  TwinCheckbox,
  TwinDivider,
  TwinModuleSwitcher,
  TwinPanel,
  TwinSegmented,
  TwinSelect,
  TwinSlider,
  TwinSwitch,
  useTwinTheme,
  type TwinButtonSize,
  type TwinButtonTone,
  type TwinButtonVariant,
} from '@twin-ui'
import { generateButtonCode } from '../catalog/codegen'
import type { StudioComponentEntry, StudioPreviewBackdrop } from '../catalog/types'
import ComponentDetailLayout from '../shared/ComponentDetailLayout.vue'
import DocsSegmented from '../shared/DocsSegmented.vue'
import DocsSwitch from '../shared/DocsSwitch.vue'

defineProps<{
  entry: StudioComponentEntry
  backdrop?: StudioPreviewBackdrop
}>()

const emit = defineEmits<{
  'navigate-overview': []
}>()

const industrialTheme = useTwinTheme('industrial-hud')

const btnVariant = ref<TwinButtonVariant>('chamfer')
const btnTone = ref<TwinButtonTone>('accent')
const btnSize = ref<TwinButtonSize>('md')
const btnLoading = ref(false)
const btnDisabled = ref(false)
const btnSelected = ref(false)
const clickCount = ref(0)

const segVal = ref('realtime')
const activeMode = ref('monitor')
const switchA = ref(true)
const switchB = ref(false)
const sliderGate = ref(64)
const sliderAlpha = ref(88)
const checkTerrain = ref(true)
const checkRiver = ref(true)
const checkSensor = ref(false)
const checkMixed = ref(false)
const selectPreset = ref<string | number | null>('basin-all')

const buttonVariants: { id: TwinButtonVariant; code: string; name: string }[] = [
  { id: 'chamfer', code: 'B01', name: '斜切工业按钮' },
  { id: 'armor', code: 'B02', name: '机械装甲按钮' },
  { id: 'energy-rail', code: 'B03', name: '能量轨道按钮' },
  { id: 'wireframe', code: 'B04', name: '简约线框按钮' },
  { id: 'icon-ring', code: 'B05', name: '环形雷达图标钮' },
]

const tones: { value: TwinButtonTone; label: string }[] = [
  { value: 'accent', label: '主题高亮' },
  { value: 'primary', label: '工程蓝' },
  { value: 'neutral', label: '中性灰' },
  { value: 'success', label: '正常绿' },
  { value: 'warning', label: '关注琥珀' },
  { value: 'danger', label: '告警红' },
]

const segmentedOpts = [
  { value: 'realtime', label: '实时监测' },
  { value: 'history', label: '历史回溯' },
  { value: 'compare', label: '多期对比', badge: 'DEMO' },
  { value: 'locked', label: '只读锁定', disabled: true },
]

const modeOptions = [
  { value: 'monitor', label: '运行监测', description: '实时水情与测点', icon: Activity },
  { value: 'video', label: '视频监控', description: '只读多路画面', icon: Video },
  { value: 'simulation', label: '虚拟仿真', description: '独立可视化演示', icon: Box, badge: '隔离' },
]

const selectOptions = [
  { value: 'basin-all', label: '全部流域测区（DEMO）', badge: '24' },
  { value: 'upper-reach', label: '上游高海拔河段（DEMO）', badge: '10' },
  { value: 'dam-zone', label: '枢纽坝区核心测点（DEMO）', badge: '8' },
  { value: 'maintenance', label: '检修维护通道（禁用）', disabled: true },
]

const liveBtnCode = computed(() =>
  generateButtonCode({
    family: 'industrial-hud',
    theme: industrialTheme.themeName.value,
    variant: btnVariant.value,
    tone: btnTone.value,
    size: btnSize.value,
    selected: btnSelected.value,
    disabled: btnDisabled.value,
    loading: btnLoading.value,
    label: '实时受控按钮',
  }),
)

function triggerDemoAction() {
  clickCount.value += 1
}

function handleVariantSelect(code: string) {
  const found = buttonVariants.find((v) => v.code === code || v.id === code)
  if (found) btnVariant.value = found.id
}
</script>

<template>
  <div data-testid="section-ui05">
    <ComponentDetailLayout
      :entry="entry"
      :snippet="entry.slug === 'twin-button' ? liveBtnCode.snippet : undefined"
      :full-sfc="entry.slug === 'twin-button' ? liveBtnCode.fullSfc : undefined"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
      @select-variant="handleVariantSelect"
    >
      <!-- Pure White Website-Level Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-stack">
          <div class="docs-ctrl-row">
            <div class="docs-ctrl-field">
              <span>按钮造型</span>
              <DocsSegmented
                :model-value="btnVariant"
                :options="buttonVariants.map((v) => ({ value: v.id, label: `${v.code} ${v.name}` }))"
                aria-label="选择工业按钮造型"
                @update:model-value="(v) => (btnVariant = v as TwinButtonVariant)"
              />
            </div>

            <div class="docs-ctrl-field">
              <span>尺寸</span>
              <DocsSegmented
                :model-value="btnSize"
                :options="[
                  { value: 'sm', label: 'SM' },
                  { value: 'md', label: 'MD' },
                  { value: 'lg', label: 'LG' },
                ]"
                aria-label="选择按钮尺寸"
                @update:model-value="(v) => (btnSize = v as TwinButtonSize)"
              />
            </div>
          </div>

          <div class="docs-ctrl-row docs-ctrl-row--between">
            <div class="docs-ctrl-row" style="width: auto">
              <div class="docs-ctrl-field">
                <span>语义色</span>
                <DocsSegmented
                  :model-value="btnTone"
                  :options="tones"
                  aria-label="选择按钮语义色"
                  @update:model-value="(v) => (btnTone = v as TwinButtonTone)"
                />
              </div>
              <DocsSwitch v-model="btnSelected" label="Selected" />
              <DocsSwitch v-model="btnLoading" label="Loading" />
              <DocsSwitch v-model="btnDisabled" label="Disabled" />
            </div>

            <span class="docs-ctrl-tag" data-testid="btn-click-counter">
              已触发交互：{{ clickCount }} 次
            </span>
          </div>
        </div>
      </template>

      <!-- Pure Industrial HUD Controls Preview ONLY -->
      <div class="controls-showcase">
        <div class="hero-btn-bar">
          <span class="sub-label" style="margin: 0">实时受控按钮（跟随上方参数）：</span>
          <TwinButton
            :variant="btnVariant"
            :tone="btnTone"
            :size="btnSize"
            :selected="btnSelected"
            :loading="btnLoading"
            :disabled="btnDisabled"
            @click="triggerDemoAction"
          >
            <template #icon><Play :size="14" /></template>
            <template v-if="btnVariant !== 'icon-ring'">实时受控按钮</template>
          </TwinButton>
        </div>

        <div class="btn-matrix">
          <div v-for="v in buttonVariants" :key="v.id" class="btn-row">
            <div class="btn-row__meta">
              <strong class="twin-tabular">{{ v.code }}</strong>
              <span>{{ v.name }}</span>
            </div>
            <div class="btn-row__samples">
              <TwinButton
                :variant="v.id"
                :tone="btnTone"
                :size="btnSize"
                :data-testid="`demo-btn-${v.id}`"
                @click="triggerDemoAction"
              >
                <template #icon><Zap :size="14" /></template>
                <template v-if="v.id !== 'icon-ring'">默认态</template>
              </TwinButton>

              <TwinButton
                :variant="v.id"
                :tone="btnTone"
                :size="btnSize"
                selected
                @click="triggerDemoAction"
              >
                <template #icon><Radar :size="14" /></template>
                <template v-if="v.id !== 'icon-ring'">选中态</template>
              </TwinButton>

              <TwinButton :variant="v.id" :tone="btnTone" :size="btnSize" loading>
                <template v-if="v.id !== 'icon-ring'">加载中</template>
              </TwinButton>

              <TwinButton :variant="v.id" :tone="btnTone" :size="btnSize" disabled>
                <template #icon><Power :size="14" /></template>
                <template v-if="v.id !== 'icon-ring'">禁用态</template>
              </TwinButton>
            </div>
          </div>
        </div>

        <div class="two-col">
          <TwinPanel title="工业导航、标签页与分段选择器" frame-style="P04" title-style="T05" badge="NAV">
            <div class="ctrl-stack">
              <div>
                <div class="sub-label">TwinSegmented 斜切分段选择器（支持方向键）</div>
                <TwinSegmented v-model="segVal" :options="segmentedOpts" />
              </div>
              <div>
                <div class="sub-label">TwinModuleSwitcher · Tabs / Dock / Cards</div>
                <TwinModuleSwitcher v-model="activeMode" :options="modeOptions" variant="tabs" />
              </div>
              <div>
                <TwinModuleSwitcher v-model="activeMode" :options="modeOptions" variant="dock" />
              </div>
              <div>
                <TwinModuleSwitcher v-model="activeMode" :options="modeOptions" variant="cards" />
              </div>
            </div>
            <template #footer>
              <span class="twin-tabular">分段：{{ segVal }} · 导航模式：{{ activeMode }}</span>
            </template>
          </TwinPanel>

          <TwinPanel title="开关、工业滑块、下拉选择器与复选框" frame-style="P05" title-style="T04" badge="FORM">
            <div class="ctrl-stack">
              <div class="sub-label">TwinSwitch 机械拨片开关（role="switch"）</div>
              <div class="inline-wrap">
                <TwinSwitch v-model="switchA" label="联动高亮" active-text="ON" inactive-text="OFF" />
                <TwinSwitch v-model="switchB" label="静态模式" active-text="开" inactive-text="关" />
                <TwinSwitch :model-value="true" label="锁定态" disabled />
              </div>

              <TwinDivider divider-style="D02" spacing="sm" />

              <div class="sub-label">TwinSlider 精密工业刻度滑块</div>
              <TwinSlider v-model="sliderGate" label="示例开度参数（DEMO）" unit="%" :min="0" :max="100" :step="2" />
              <TwinSlider v-model="sliderAlpha" label="图层透明度（DEMO）" unit="%" :min="20" :max="100" :step="5" />

              <TwinDivider divider-style="D01" spacing="sm" />

              <div class="sub-label">TwinSelect（复用 Element Plus 下拉交互 + 工业换肤）</div>
              <TwinSelect v-model="selectPreset" :options="selectOptions" clearable filterable />

              <div class="sub-label">TwinCheckbox 工业斜切复选框（含半选与禁用）</div>
              <div class="inline-wrap">
                <TwinCheckbox v-model="checkTerrain" label="地形底图" color="#1BA7FF" badge="BASE" />
                <TwinCheckbox v-model="checkRiver" label="河网水系" color="#00D8FF" />
                <TwinCheckbox v-model="checkSensor" label="感知测点" color="#22C55E" badge="24" />
                <TwinCheckbox v-model="checkMixed" label="部分勾选" indeterminate />
                <TwinCheckbox :model-value="false" label="未授权图层" disabled />
              </div>
            </div>
          </TwinPanel>
        </div>

        <TwinPanel title="环形指挥图标工具簇（Icon-Ring 工具钮实战组合）" frame-style="P09" title-style="T06" badge="HUD RING">
          <div class="ring-cluster">
            <TwinButton variant="icon-ring" size="lg" selected aria-label="视角校准" @click="triggerDemoAction">
              <template #icon><Compass :size="20" /></template>
            </TwinButton>
            <TwinButton variant="icon-ring" size="md" aria-label="刷新遥测" @click="triggerDemoAction">
              <template #icon><RefreshCw :size="16" /></template>
            </TwinButton>
            <TwinButton variant="icon-ring" size="md" tone="success" aria-label="启动演示" @click="triggerDemoAction">
              <template #icon><Play :size="16" /></template>
            </TwinButton>
            <TwinButton variant="icon-ring" size="md" tone="warning" aria-label="参数微调" @click="triggerDemoAction">
              <template #icon><Sliders :size="16" /></template>
            </TwinButton>
            <TwinButton variant="icon-ring" size="md" tone="danger" aria-label="安全锁定" @click="triggerDemoAction">
              <template #icon><Shield :size="16" /></template>
            </TwinButton>
            <span class="ring-hint">悬停环形按钮可观察外环雷达刻度旋转（M05 微反馈，自动遵守降级动效）。</span>
          </div>
        </TwinPanel>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.controls-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.hero-btn-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid var(--twin-color-border-subtle);
}

.btn-matrix {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.btn-row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  background: rgba(var(--twin-color-canvas-rgb), 0.48);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.72);
}

.btn-row__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
}

.btn-row__meta strong {
  padding: 1px 6px;
  font-size: 11px;
  color: var(--twin-color-on-accent);
  background: var(--twin-color-accent);
}

.btn-row__samples {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.ctrl-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sub-label {
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--twin-color-highlight);
}

.inline-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.ring-cluster {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.ring-hint {
  font-size: 12px;
  color: var(--twin-color-muted);
}

@media (max-width: 1200px) {
  .two-col,
  .btn-row {
    grid-template-columns: 1fr;
  }
}
</style>
