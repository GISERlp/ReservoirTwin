<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  TwinButton,
  TwinCalloutLabel,
  TwinFloatingInfoCard,
  TwinSpatialMarker,
} from '@twin-ui'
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

const selectedNode = ref('node-dam')
const showPopover = ref(true)
const enablePulse = ref(true)

const demoNodes: Record<
  string,
  { title: string; subtitle: string; status: 'normal' | 'warning' | 'danger' | 'demo'; statusLabel: string; rows: { label: string; value: string | number | null; unit?: string }[] }
> = {
  'node-dam': {
    title: '示例枢纽坝段 #01',
    subtitle: 'SP-01 · 二维测试画布坐标（DEMO）',
    status: 'normal',
    statusLabel: '在线',
    rows: [
      { label: '示例水位读数', value: 2598.42, unit: 'm' },
      { label: '示例过孔开度', value: 64, unit: '%' },
      { label: '实时流量', value: null, unit: 'm³/s' },
    ],
  },
  'node-gate': {
    title: '示例闸门设备 #02',
    subtitle: 'SP-02 · 设备状态标识（DEMO）',
    status: 'warning',
    statusLabel: '关注',
    rows: [
      { label: '当前开度', value: 82.0, unit: '%' },
      { label: '供电回路', value: '主备双路' },
      { label: '最后心跳', value: '12:00:08 DEMO' },
    ],
  },
  'node-anomaly': {
    title: '示例异常测点 #03',
    subtitle: 'SP-03 · 监测越界标识（DEMO）',
    status: 'danger',
    statusLabel: '异常告警',
    rows: [
      { label: '渗压读数', value: 184.6, unit: 'kPa' },
      { label: '状态判定', value: '超过示例阈值' },
      { label: '处理状态', value: '待核查' },
    ],
  },
}

const activeCard = computed(() => demoNodes[selectedNode.value] ?? demoNodes['node-dam'])

function pickNode(id: string) {
  selectedNode.value = id
  showPopover.value = true
}
</script>

<template>
  <div data-testid="section-spatial">
    <ComponentDetailLayout
      :entry="entry"
      :backdrop="backdrop ?? 'deep-console'"
      @navigate-overview="emit('navigate-overview')"
    >
      <!-- Pure White Website-Level Controls (OUTSIDE live preview!) -->
      <template #controls>
        <div class="docs-ctrl-row docs-ctrl-row--between">
          <div class="docs-ctrl-field">
            <span>选中测点</span>
            <DocsSegmented
              :model-value="selectedNode"
              :options="[
                { value: 'node-dam', label: '枢纽坝段 #01' },
                { value: 'node-gate', label: '闸门设备 #02' },
                { value: 'node-anomaly', label: '异常测点 #03' },
              ]"
              aria-label="选择空间测试点位"
              @update:model-value="(v) => pickNode(String(v))"
            />
          </div>
          <div class="docs-ctrl-row" style="width: auto">
            <DocsSwitch v-model="enablePulse" label="信标脉冲" />
            <DocsSwitch v-model="showPopover" label="显示详情浮窗" />
          </div>
        </div>
      </template>

      <!-- Pure Industrial HUD 2D Spatial Canvas Preview ONLY -->
      <div class="spatial-canvas" data-testid="spatial-test-canvas">
        <div class="spatial-canvas__coord twin-tabular">2D SPATIAL OVERLAY TEST CANVAS · DEMO GRID</div>

        <div class="pin-pos" style="left: 14%; top: 24%">
          <TwinSpatialMarker
            label="示例点位 A"
            kind="point"
            status="demo"
            :selected="selectedNode === 'node-dam'"
            :pulse="enablePulse"
            @select="pickNode('node-dam')"
          />
        </div>

        <div class="pin-pos" style="left: 40%; top: 62%">
          <TwinSpatialMarker
            label="示例闸门 #02"
            kind="equipment"
            :value="82"
            unit="%"
            status="warning"
            :selected="selectedNode === 'node-gate'"
            :pulse="enablePulse"
            @select="pickNode('node-gate')"
          />
        </div>

        <div class="pin-pos" style="left: 22%; top: 68%">
          <TwinSpatialMarker
            label="示例测点 #03"
            kind="anomaly"
            value="越界"
            status="danger"
            :selected="selectedNode === 'node-anomaly'"
            :pulse="enablePulse"
            @select="pickNode('node-anomaly')"
          />
        </div>

        <div class="pin-pos" style="left: 34%; top: 16%">
          <TwinCalloutLabel
            title="示例水位指标气泡"
            subtitle="引导线标注 · top-right"
            :value="2598.42"
            unit="m"
            status="normal"
            status-label="正常"
            direction="top-right"
            :selected="selectedNode === 'node-dam'"
            @select="pickNode('node-dam')"
          />
        </div>

        <div class="pin-pos" style="left: 56%; top: 58%">
          <TwinCalloutLabel
            title="示例下泄断面"
            subtitle="引导线标注 · top-left"
            :value="1780"
            unit="m³/s"
            status="demo"
            status-label="DEMO"
            direction="top-left"
            @select="pickNode('node-gate')"
          />
        </div>

        <div v-if="showPopover" class="popover-pos">
          <TwinFloatingInfoCard
            :title="activeCard.title"
            :subtitle="activeCard.subtitle"
            :status="activeCard.status"
            :status-label="activeCard.statusLabel"
            :rows="activeCard.rows"
            @close="showPopover = false"
          >
            <template #actions>
              <TwinButton variant="chamfer" size="sm" block @click="pickNode('node-dam')">
                定位示例对象
              </TwinButton>
              <TwinButton variant="wireframe" size="sm" @click="showPopover = false">
                收起
              </TwinButton>
            </template>
          </TwinFloatingInfoCard>
        </div>
      </div>
    </ComponentDetailLayout>
  </div>
</template>

<style scoped>
.spatial-canvas {
  position: relative;
  width: 100%;
  height: 410px;
  overflow: hidden;
  border: 1px solid var(--twin-color-border-strong);
  background:
    radial-gradient(circle at 42% 48%, rgba(var(--twin-color-accent-rgb), 0.14), transparent 52%),
    linear-gradient(rgba(var(--twin-color-accent-rgb), 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(var(--twin-color-accent-rgb), 0.08) 1px, transparent 1px),
    var(--twin-color-canvas);
  background-size: 100% 100%, 32px 32px, 32px 32px, 100% 100%;
}

.spatial-canvas__coord {
  position: absolute;
  left: 12px;
  bottom: 10px;
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: var(--twin-color-muted);
  pointer-events: none;
}

.pin-pos {
  position: absolute;
  z-index: 3;
}

.popover-pos {
  position: absolute;
  right: 18px;
  top: 18px;
  z-index: 6;
}
</style>
