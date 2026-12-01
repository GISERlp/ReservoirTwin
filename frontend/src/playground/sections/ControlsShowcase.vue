<script setup lang="ts">
import { ref } from 'vue'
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
  type TwinButtonSize,
  type TwinButtonTone,
  type TwinButtonVariant,
} from '@twin-ui'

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

const tones: { id: TwinButtonTone; label: string }[] = [
  { id: 'accent', label: '主题高亮' },
  { id: 'primary', label: '工程蓝' },
  { id: 'neutral', label: '中性灰' },
  { id: 'success', label: '正常绿' },
  { id: 'warning', label: '关注琥珀' },
  { id: 'danger', label: '告警红' },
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

function triggerDemoAction() {
  clickCount.value += 1
}
</script>

<template>
  <div class="controls-showcase" data-testid="section-ui05">
    <!-- 1. TwinButton 5 Industrial Variants + Interactive States -->
    <TwinPanel
      title="UI-05 · TwinButton 工业按钮体系（5 类造型 × 6 语义色 × 全交互状态）"
      subtitle="支持 Default / Hover / Active / Selected / Focus / Disabled / Loading 真实交互反馈"
      frame-style="P02"
      title-style="T01"
      badge="B01–B05"
    >
      <template #extra>
        <span class="click-counter twin-tabular" data-testid="btn-click-counter">
          已触发交互：{{ clickCount }} 次
        </span>
      </template>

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

            <TwinButton
              :variant="v.id"
              :tone="btnTone"
              :size="btnSize"
              loading
            >
              <template v-if="v.id !== 'icon-ring'">加载中</template>
            </TwinButton>

            <TwinButton
              :variant="v.id"
              :tone="btnTone"
              :size="btnSize"
              disabled
            >
              <template #icon><Power :size="14" /></template>
              <template v-if="v.id !== 'icon-ring'">禁用态</template>
            </TwinButton>
          </div>
        </div>
      </div>

      <TwinDivider divider-style="D01" label="交互参数与状态试玩" spacing="md" />

      <div class="interactive-bar">
        <div class="tone-group">
          <span class="group-lbl">语义色：</span>
          <TwinButton
            v-for="t in tones"
            :key="t.id"
            variant="wireframe"
            :tone="t.id"
            size="sm"
            :selected="btnTone === t.id"
            @click="btnTone = t.id"
          >
            {{ t.label }}
          </TwinButton>
        </div>

        <div class="tone-group">
          <span class="group-lbl">尺寸：</span>
          <TwinButton variant="wireframe" size="sm" :selected="btnSize === 'sm'" @click="btnSize = 'sm'">SM</TwinButton>
          <TwinButton variant="wireframe" size="sm" :selected="btnSize === 'md'" @click="btnSize = 'md'">MD</TwinButton>
          <TwinButton variant="wireframe" size="sm" :selected="btnSize === 'lg'" @click="btnSize = 'lg'">LG</TwinButton>
        </div>

        <div class="tone-group">
          <TwinSwitch v-model="btnSelected" label="Selected" size="sm" />
          <TwinSwitch v-model="btnLoading" label="Loading" size="sm" />
          <TwinSwitch v-model="btnDisabled" label="Disabled" size="sm" />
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
            实时受控按钮
          </TwinButton>
        </div>
      </div>
    </TwinPanel>

    <!-- 2. Navigation, Segmented & Form Controls Grid -->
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

    <!-- 3. Circular HUD Command Cluster Preview (Inspired by Tactical Controls Reference) -->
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
</template>

<style scoped>
.controls-showcase {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.click-counter {
  font-size: 11.5px;
  color: var(--twin-color-accent);
  padding: 2px 8px;
  border: 1px solid var(--twin-color-border-strong);
  background: var(--twin-color-accent-soft);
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

.interactive-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 14px;
}

.tone-group {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.group-lbl {
  font-size: 12px;
  color: var(--twin-color-muted);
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
