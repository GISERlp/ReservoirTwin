<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  Activity,
  ArrowRight,
  Box,
  Search,
  Video,
  X,
} from '@lucide/vue'
import {
  TwinButton,
  TwinFloatingInfoCard,
  TwinHeader,
  TwinLayerControl,
  TwinLayout,
  TwinLegend,
  TwinMapToolbar,
  TwinMetric,
  TwinMetricGrid,
  TwinPanel,
  TwinSegmented,
  TwinStatusTag,
  TwinStyleScope,
  TwinTable,
  type TwinLayerItem,
  type TwinLegendItem,
  type TwinMapAction,
  type TwinTableColumn,
} from '@reservoirtwin/twin-ui'
import BusinessSceneStage from '@/components/BusinessSceneStage.vue'
import TaoheFacilitiesOverview from './TaoheFacilitiesOverview.vue'
import { useAppShellStore, type OverviewFilterKind } from '@/stores/appShell'
import {
  DEMO_RESERVOIR_CATALOG,
  type BusinessMode,
  type SceneFeatureItem,
} from '@/types/contracts'

const router = useRouter()
const route = useRoute()
const UpperYellowWorkspace = defineAsyncComponent(() => import('./UpperYellowWorkspace.vue'))
const shellStore = useAppShellStore()

const sceneRef = ref<InstanceType<typeof BusinessSceneStage> | null>(null)

const BASIN_LAYERS: readonly TwinLayerItem[] = [
  { key: 'terrain', label: '地形边界（占位）', color: '#6EC8FF' },
  { key: 'river', label: '河网干流（占位）', color: '#00D8FF' },
  { key: 'reservoir', label: '水库工程（DEMO）', color: '#22C55E' },
  { key: 'station', label: '关联点位（占位）', color: '#F59E0B' },
]

const BASIN_LEGEND_ITEMS: readonly TwinLegendItem[] = [
  { id: 'res', label: '梯级水库（DEMO）', color: '#00D8FF', symbol: 'point' },
  { id: 'river', label: '干流脉络占位', color: '#00D8FF', symbol: 'line' },
  { id: 'cascade', label: '梯级流向示意', color: '#6EC8FF', symbol: 'dashed' },
  { id: 'bound', label: '流域边界占位', color: '#6EC8FF', symbol: 'fill' },
]

const basinMapActions: readonly TwinMapAction[] = [
  { id: 'zoom-in', label: '放大视图', icon: 'zoom-in' },
  { id: 'zoom-out', label: '缩小视图', icon: 'zoom-out' },
  { id: 'reset-view', label: '复位流域全景', icon: 'reset-view' },
  { id: 'focus', label: '定位当前选中水库', icon: 'compass' },
]

const filterOptions: { value: OverviewFilterKind; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: '上游段', label: '上游' },
  { value: '中游段', label: '中游' },
  { value: '空态样例', label: '空态' },
]

const reservoirColumns: readonly TwinTableColumn[] = [
  { key: 'name', label: '水库名称' },
  { key: 'regionTag', label: '区段', width: '56px', align: 'center' },
  { key: 'status', label: '状态', width: '64px', align: 'center' },
]

const coreCascadeReservoirs = computed(() =>
  DEMO_RESERVOIR_CATALOG.filter((r) => r.hasData).sort((a, b) => a.cascadeOrder - b.cascadeOrder),
)

const filteredReservoirs = computed(() => {
  const kw = shellStore.overviewSearch.trim().toLowerCase()
  const filter = shellStore.overviewFilter
  return DEMO_RESERVOIR_CATALOG.filter((item) => {
    if (filter !== 'all' && item.regionTag !== filter) return false
    if (!kw) return true
    return (
      item.name.toLowerCase().includes(kw) ||
      item.code.toLowerCase().includes(kw) ||
      item.id.toLowerCase().includes(kw)
    )
  }).map((item) => ({
    ...item,
  }))
})

const selectedReservoir = computed(
  () =>
    DEMO_RESERVOIR_CATALOG.find((item) => item.id === shellStore.selectedReservoirId) ??
    DEMO_RESERVOIR_CATALOG[0],
)

const basinFeatures = computed<SceneFeatureItem[]>(() =>
  DEMO_RESERVOIR_CATALOG.map((item) => ({
    id: item.id,
    label: item.name.replace('（DEMO 占位）', '').replace('（DEMO 空态验证）', ''),
    kind: item.hasData ? 'point' : 'anomaly',
    layerKey: item.hasData ? 'reservoir' : 'station',
    xPct: item.coordsPct.x,
    yPct: item.coordsPct.y,
    status: item.hasData ? 'demo' : 'unknown',
    value: item.code,
    subtitle: item.regionTag,
  })),
)

function selectReservoirOnly(id: string) {
  shellStore.selectReservoir(id)
}

function onTableSelect(key: string | number) {
  selectReservoirOnly(String(key))
}

function onMarkerSelect(featureId: string) {
  selectReservoirOnly(featureId)
}

function onCanvasPick(coords: { x: number; y: number }) {
  shellStore.overviewLastPick = coords
}

function onToolbarAction(id: string) {
  if (id === 'zoom-in') sceneRef.value?.dispatchCommand({ type: 'zoom', direction: 'in' })
  else if (id === 'zoom-out') sceneRef.value?.dispatchCommand({ type: 'zoom', direction: 'out' })
  else if (id === 'reset-view') sceneRef.value?.dispatchCommand({ type: 'reset-view' })
  else if (id === 'focus') {
    sceneRef.value?.dispatchCommand({ type: 'focus', featureId: selectedReservoir.value.id })
  }
}

function enterSingleReservoir(mode: BusinessMode = 'monitor') {
  router.push({
    name: 'reservoir-twin',
    params: { reservoirId: selectedReservoir.value.id },
    query: { mode, scene: 'reservoir' },
  })
}
</script>

<template>
  <TaoheFacilitiesOverview v-if="route.query.map === 'taohe'" />
  <UpperYellowWorkspace v-else-if="route.query.demo !== '1'" />
  <TwinStyleScope v-else theme="industrial-hud" family="industrial-hud" density="comfortable" class="biz-scope-root">
    <TwinLayout
      template="L01"
      entrance
      v-model:left-collapsed="shellStore.leftCollapsed"
      v-model:right-collapsed="shellStore.rightCollapsed"
    >
      <!-- Global Industrial HUD Header (H-11 telemetry-circuit + full fx + symmetric pulse) -->
      <template #header>
        <TwinHeader
          title="水库流域数字孪生系统"
          subtitle="流域综合态势 · A01 双侧悬浮空间态势"
          variant="telemetry-circuit"
          fx="full"
          pulse-mode="symmetric"
          timestamp="2026.12.02 DEMO"
          status="demo"
          status-label="P2 业务框架"
        >
          <template #left>
            <RouterLink class="basin-taohe-link twin-focus-ring" :to="{ name: 'basin-overview', query: { map: 'taohe' } }">洮河设施地图</RouterLink>
          </template>
        </TwinHeader>
      </template>

    <!-- Full-Bleed Business Scene Stage (Zero Studio Dependencies) -->
    <template #scene>
      <BusinessSceneStage
        ref="sceneRef"
        scene-kind="basin"
        headline="流域综合态势空间画布（DEMO 梯级点位联动）"
        engine-target="P4 Cesium 流域场景"
        :visible-layers="shellStore.overviewVisibleLayers"
        :features="basinFeatures"
        :selected-feature-id="shellStore.selectedReservoirId"
        v-model:viewport="shellStore.overviewViewport"
        :initial-pick="shellStore.overviewLastPick"
        :show-cascade-arrows="shellStore.overviewVisibleLayers.includes('river')"
        @canvas-pick="onCanvasPick"
        @select-feature="onMarkerSelect"
      />
    </template>

    <!-- Non-blocking Quick Feature Inspect Card (bottom-left clear of center pick & markers) -->
    <template #scene-overlay>
      <div
        v-if="shellStore.overviewPopoverOpen"
        class="overview-quick-popover"
        data-testid="overview-feature-popover"
      >
        <TwinFloatingInfoCard
          :title="selectedReservoir.name"
          :subtitle="`${selectedReservoir.code} · ${selectedReservoir.regionTag} · 单击不跳转`"
          :status="selectedReservoir.hasData ? 'demo' : 'unknown'"
          :status-label="selectedReservoir.hasData ? '已选中' : '空态'"
          width="268px"
          :rows="[
            { label: '工程类型', value: selectedReservoir.engineeringMeta.projectType },
            { label: '当前水位', value: null, unit: 'm' },
          ]"
          @close="shellStore.overviewPopoverOpen = false"
        >
          <template #actions>
            <TwinButton
              variant="chamfer"
              size="sm"
              block
              @click="enterSingleReservoir('monitor')"
            >
              进入单体水库
            </TwinButton>
          </template>
        </TwinFloatingInfoCard>
      </div>
    </template>

    <!-- Floating Semantic Map Toolbar -->
    <template #toolbar>
      <TwinMapToolbar
        :actions="basinMapActions"
        @action="onToolbarAction"
      />
    </template>

    <!-- Left Equal-Height Collapsible Scrollable Rail (A01 Left Zone) -->
    <template #left>
      <TwinPanel
        title="水库群概况"
        subtitle="目录结构骨架（非实测统计）"
        variant="highlight"
        badge="DEMO"
      >
        <TwinMetricGrid :columns="1" :gap="8">
          <TwinMetric
            label="梯级目录数"
            :value="coreCascadeReservoirs.length"
            unit="座"
            :precision="0"
            variant="compact"
            demo
          />
          <TwinMetric
            label="实测接入数"
            :value="null"
            unit="座"
            quality="missing"
            variant="compact"
            observed-at="待 P6 接入"
          />
        </TwinMetricGrid>
        <div class="scope-tags">
          <TwinStatusTag status="unknown" label="待接入实测数据" compact />
          <TwinStatusTag status="demo" label="仅结构与联动占位" compact />
        </div>
      </TwinPanel>

      <TwinPanel
        title="水库搜索与筛选"
        subtitle="单击选择联动点位与详情，不直接跳转"
        variant="standard"
      >
        <div class="search-stack">
          <div class="search-input-wrap">
            <Search :size="13" class="search-icon" aria-hidden="true" />
            <input
              v-model="shellStore.overviewSearch"
              type="text"
              class="hud-search-input twin-focus-ring"
              placeholder="输入水库名称或 DEMO 编码…"
              aria-label="搜索水库列表"
              data-testid="basin-search-input"
            />
            <button
              v-if="shellStore.overviewSearch"
              type="button"
              class="search-clear"
              aria-label="清空搜索"
              @click="shellStore.overviewSearch = ''"
            >
              <X :size="12" />
            </button>
          </div>

          <TwinSegmented
            v-model="shellStore.overviewFilter"
            :options="filterOptions"
            size="sm"
            aria-label="按区段筛选水库"
            data-testid="basin-filter-segmented"
          />

          <TwinTable
            :columns="reservoirColumns"
            :rows="filteredReservoirs"
            row-key="id"
            variant="segmented"
            :selected-key="shellStore.selectedReservoirId"
            max-height="220px"
            empty-text="未匹配到符合条件的水库（请调整搜索或筛选）"
            data-testid="basin-reservoir-table"
            @select="onTableSelect"
          >
            <template #cell-name="{ value }">
              <span>{{ String(value).replace('（DEMO 占位）', '').replace('（DEMO 空态验证）', ' (空态)') }}</span>
            </template>
            <template #cell-status="{ value }">
              <TwinStatusTag
                :status="value === 'demo' ? 'demo' : 'unknown'"
                :label="value === 'demo' ? 'DEMO' : '空态'"
                compact
              />
            </template>
          </TwinTable>
        </div>
      </TwinPanel>

      <TwinPanel
        title="流域口径说明与图例"
        subtitle="严格数据边界声明"
        variant="structural"
      >
        <p class="scope-note">
          依工程规范：不汇总未经核定口径的全流域平均水位、梯级累计入出流或上游影响百分比；实测数据接入前统一标示“— / 待接入”。
        </p>
        <div class="legend-box">
          <TwinLegend
            title="流域要素图例（DEMO）"
            :items="BASIN_LEGEND_ITEMS"
            :columns="2"
            compact
          />
        </div>
      </TwinPanel>
    </template>

    <!-- Right Equal-Height Collapsible Scrollable Rail (A01 Right Zone) -->
    <template #right>
      <TwinPanel
        title="当前选中水库详情"
        subtitle="列表 / 点位 / 详情共享同一选中状态"
        variant="highlight"
        data-testid="selected-reservoir-panel"
      >
        <template #extra>
          <TwinStatusTag
            :status="selectedReservoir.hasData ? 'demo' : 'unknown'"
            :label="selectedReservoir.code"
            compact
          />
        </template>

        <div class="selected-card">
          <div class="selected-card__head">
            <strong class="selected-card__title">{{ selectedReservoir.name }}</strong>
            <span class="selected-card__id twin-tabular">ID: {{ selectedReservoir.id }} · {{ selectedReservoir.regionTag }}</span>
          </div>

          <p class="scope-note">{{ selectedReservoir.note }}</p>

          <div
            v-if="!selectedReservoir.hasData"
            class="empty-reservoir-box"
            data-testid="basin-empty-reservoir-state"
          >
            <TwinStatusTag status="unknown" label="暂无接入数据" compact />
            <p class="scope-note">
              当前选中站点无可用监测或工程记录，严格不以零值或他库数据替代；可进入单库查看空状态页面。
            </p>
          </div>

          <template v-else>
            <dl class="kv-list">
              <div class="kv-list__row">
                <dt>工程类型</dt>
                <dd>{{ selectedReservoir.engineeringMeta.projectType }}</dd>
              </div>
              <div class="kv-list__row">
                <dt>大坝类型</dt>
                <dd>{{ selectedReservoir.engineeringMeta.damType }}</dd>
              </div>
              <div class="kv-list__row">
                <dt>正常蓄水位</dt>
                <dd class="twin-tabular">{{ selectedReservoir.engineeringMeta.normalLevelLabel }}</dd>
              </div>
            </dl>

            <TwinMetricGrid :columns="1" :gap="8">
              <TwinMetric
                label="当前水位"
                :value="null"
                unit="m"
                quality="missing"
                variant="compact"
              />
              <TwinMetric
                label="入/出库流量"
                :value="null"
                unit="m³/s"
                quality="missing"
                variant="compact"
              />
            </TwinMetricGrid>
          </template>

          <TwinButton
            :variant="selectedReservoir.hasData ? 'armor' : 'wireframe'"
            block
            data-testid="enter-reservoir-btn"
            @click="enterSingleReservoir('monitor')"
          >
            <span>进入单体水库孪生</span>
            <ArrowRight :size="15" aria-hidden="true" />
          </TwinButton>
        </div>
      </TwinPanel>

      <TwinPanel
        title="梯级关系骨架"
        subtitle="上游 → 下游拓扑序列（点击切换选中）"
        variant="standard"
        data-testid="cascade-chain-panel"
      >
        <div class="cascade-chain">
          <button
            v-for="node in coreCascadeReservoirs"
            :key="node.id"
            type="button"
            class="cascade-node twin-focus-ring"
            :class="{ 'cascade-node--active': node.id === selectedReservoir.id }"
            @click="selectReservoirOnly(node.id)"
          >
            <span class="cascade-node__step twin-tabular">#{{ node.cascadeOrder }}</span>
            <span class="cascade-node__name">{{ node.name.replace('（DEMO 占位）', '') }}</span>
          </button>
        </div>
        <p class="scope-note" style="margin-top: 8px">
          仅展示梯级上下游位置顺序，不虚构未校验的上下游水量影响百分比。
        </p>
      </TwinPanel>

      <TwinPanel
        title="单库模式快捷入口"
        subtitle="按指定业务模式直达单库（平级切换）"
        variant="structural"
      >
        <div class="mode-entry-grid">
          <TwinButton variant="chamfer" size="sm" @click="enterSingleReservoir('monitor')">
            <template #icon><Activity :size="13" /></template>
            运行监测
          </TwinButton>
          <TwinButton variant="wireframe" size="sm" @click="enterSingleReservoir('video')">
            <template #icon><Video :size="13" /></template>
            视频监控
          </TwinButton>
          <TwinButton variant="wireframe" size="sm" @click="enterSingleReservoir('simulation')">
            <template #icon><Box :size="13" /></template>
            虚拟仿真
          </TwinButton>
        </div>
      </TwinPanel>
    </template>

    <!-- Single Unified Layer Management Entry at Bottom Center -->
    <template #bottom>
      <div class="basin-layer-dock" data-testid="basin-layer-dock">
        <TwinLayerControl
          :layers="BASIN_LAYERS"
          layout="pills"
          :show-select-all="false"
          v-model:checked-keys="shellStore.overviewVisibleLayers"
        />
      </div>
    </template>
  </TwinLayout>
  </TwinStyleScope>
</template>

<style scoped>
.basin-taohe-link {
  display: inline-flex;
  padding: 5px 9px;
  color: var(--twin-color-text);
  border: 1px solid var(--twin-color-border-subtle);
  text-decoration: none;
}

.biz-scope-root {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
}

:deep(.twin-metric__head) {
  flex-wrap: wrap;
  row-gap: 3px;
}

.overview-quick-popover {
  position: absolute;
  left: calc(var(--twin-gap) + var(--twin-sidebar-width) + 18px);
  bottom: calc(var(--twin-gap) + 60px);
  pointer-events: auto;
}

.scope-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}

.search-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 9px;
  color: var(--twin-color-muted);
  pointer-events: none;
}

.hud-search-input {
  width: 100%;
  height: 30px;
  padding: 0 26px 0 28px;
  font-size: 12px;
  color: var(--twin-color-text);
  background: rgba(var(--twin-color-canvas-rgb), 0.84);
  border: 1px solid var(--twin-color-structure);
}

.hud-search-input::placeholder {
  color: var(--twin-color-muted);
}

.search-clear {
  position: absolute;
  right: 6px;
  padding: 2px;
  border: 0;
  background: transparent;
  color: var(--twin-color-muted);
  cursor: pointer;
}

.scope-note {
  margin: 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--twin-color-muted);
}

.legend-box {
  margin-top: 8px;
}

.selected-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.selected-card__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.selected-card__title {
  font-size: 16px;
  font-weight: 700;
  color: var(--twin-color-text);
}

.selected-card__id {
  font-size: 11.5px;
  color: var(--twin-color-highlight);
}

.empty-reservoir-box {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 10px;
  background: rgba(var(--twin-color-canvas-rgb), 0.72);
  border: 1px dashed var(--twin-color-border-subtle);
}

.kv-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.kv-list__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 8px;
  background: rgba(var(--twin-color-canvas-rgb), 0.56);
  border: 1px solid rgba(var(--twin-color-structure-rgb), 0.9);
  font-size: 12px;
}

.kv-list__row dt {
  color: var(--twin-color-muted);
}

.kv-list__row dd {
  margin: 0;
  color: var(--twin-color-text);
  font-weight: 500;
}

.cascade-chain {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.cascade-node {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  background: rgba(var(--twin-color-canvas-rgb), 0.65);
  border: 1px solid var(--twin-color-border-subtle);
  color: var(--twin-color-text);
  font-size: 12px;
  cursor: pointer;
  text-align: left;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.cascade-node:hover {
  border-color: var(--twin-color-border-strong);
}

.cascade-node--active {
  border-color: var(--twin-color-accent);
  background: var(--twin-color-accent-soft);
}

.cascade-node__step {
  padding: 0 4px;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--twin-color-on-accent);
  background: var(--twin-color-accent);
}

.cascade-node__name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mode-entry-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.basin-layer-dock {
  padding: 6px 10px;
  background: rgba(var(--twin-color-bg-rgb), 0.9);
  border: 1px solid var(--twin-color-border-strong);
  backdrop-filter: blur(10px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

@media (max-width: 1440px) {
  .overview-quick-popover {
    display: none;
  }
}
</style>
