<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Layers, MapPin, SlidersHorizontal } from '@lucide/vue'
import { TwinHeader, TwinPanel, TwinScreenLayout, TwinStatusTag } from '@twin-ui'
import DemoSceneCanvas from '@/components/DemoSceneCanvas.vue'
import { useAppShellStore } from '@/stores/appShell'
import { DEMO_RESERVOIR_CATALOG, type BusinessMode } from '@/types/contracts'

const router = useRouter()
const shellStore = useAppShellStore()
const devStudioPath = import.meta.env.DEV ? '/dev/twin-ui' : ''

const activeLayer = ref('terrain')
const layerOptions = [
  { id: 'terrain', label: '地形占位' },
  { id: 'river', label: '河网占位' },
  { id: 'reservoir', label: '水库点位' },
  { id: 'station', label: '监测点位' },
]

const selectedReservoir = computed(
  () =>
    DEMO_RESERVOIR_CATALOG.find((item) => item.id === shellStore.selectedReservoirId) ??
    DEMO_RESERVOIR_CATALOG[0],
)

const activeLayerLabel = computed(
  () => layerOptions.find((item) => item.id === activeLayer.value)?.label ?? 'DEMO 网格底板',
)

function enterSingleReservoir(mode: BusinessMode = 'monitor') {
  router.push({
    name: 'reservoir-twin',
    params: { reservoirId: selectedReservoir.value.id },
    query: { mode, scene: 'reservoir' },
  })
}
</script>

<template>
  <TwinScreenLayout
    v-model:left-collapsed="shellStore.leftCollapsed"
    v-model:right-collapsed="shellStore.rightCollapsed"
  >
    <template #header>
      <TwinHeader
        title="黄河上游智慧水库数字孪生平台"
        subtitle="流域综合态势 · P0 布局骨架"
        timestamp="2026.11.30 DEMO"
        status="demo"
        status-label="P0 框架验证"
      >
        <template v-if="devStudioPath" #actions>
          <RouterLink :to="devStudioPath" class="hud-link-btn twin-focus-ring">
            <SlidersHorizontal :size="14" aria-hidden="true" />
            <span>Studio 预览</span>
          </RouterLink>
        </template>
      </TwinHeader>
    </template>

    <template #scene>
      <DemoSceneCanvas
        scene-kind="basin"
        headline="流域综合态势空间画布（A01 布局验证）"
        engine-target="P4 Cesium 流域场景"
        :active-layer-label="activeLayerLabel"
      />
    </template>

    <template #left>
      <TwinPanel title="水库群概况" subtitle="A01 左上区位" variant="highlight" badge="DEMO">
        <div class="placeholder-grid">
          <div class="placeholder-stat">
            <span class="placeholder-stat__label">已接入水库</span>
            <strong class="placeholder-stat__value twin-tabular">—</strong>
            <span class="placeholder-stat__hint">待甲方名录确认</span>
          </div>
          <div class="placeholder-stat">
            <span class="placeholder-stat__label">实时测点口径</span>
            <strong class="placeholder-stat__value twin-tabular">—</strong>
            <span class="placeholder-stat__hint">P6 接入实测库</span>
          </div>
        </div>
      </TwinPanel>

      <TwinPanel title="水库列表 / 筛选" subtitle="单击选中，二次确认进入" variant="standard" collapsible>
        <ul class="demo-list" role="listbox" aria-label="DEMO 水库占位列表">
          <li v-for="item in DEMO_RESERVOIR_CATALOG" :key="item.id">
            <button
              type="button"
              class="demo-list__item twin-focus-ring"
              :class="{ 'demo-list__item--active': item.id === selectedReservoir.id }"
              :aria-selected="item.id === selectedReservoir.id"
              @click="shellStore.selectReservoir(item.id)"
            >
              <span class="demo-list__left">
                <MapPin :size="14" aria-hidden="true" />
                <span class="demo-list__name">{{ item.name }}</span>
              </span>
              <span class="demo-list__code twin-tabular">{{ item.code }}</span>
            </button>
          </li>
        </ul>
      </TwinPanel>

      <TwinPanel title="流域监测概览" subtitle="A01 左下区位" variant="structural" collapsible>
        <p class="placeholder-note">
          P0 阶段仅验证对称等高侧栏滚动与工业 HUD 面板容器，不虚构全流域单一水位或未经校验的统计指标。
        </p>
        <div class="placeholder-meta">
          <span>数据来源：DEMO 占位</span>
          <TwinStatusTag status="unknown" label="待接入" compact />
        </div>
      </TwinPanel>
    </template>

    <template #right>
      <TwinPanel title="当前选中水库" subtitle="A01 右上区位" variant="highlight">
        <template #extra>
          <TwinStatusTag status="demo" label="DEMO" compact />
        </template>
        <div class="selected-card">
          <div class="selected-card__title">{{ selectedReservoir.name }}</div>
          <div class="selected-card__id twin-tabular">ID: {{ selectedReservoir.id }}</div>
          <p class="placeholder-note">{{ selectedReservoir.note }}</p>
          <dl class="kv-list">
            <div class="kv-list__row">
              <dt>当前水位</dt>
              <dd class="twin-tabular">— / 待接入</dd>
            </div>
            <div class="kv-list__row">
              <dt>入出库流量</dt>
              <dd class="twin-tabular">— / 待接入</dd>
            </div>
            <div class="kv-list__row">
              <dt>工程状态</dt>
              <dd>未知（待接入）</dd>
            </div>
          </dl>
          <button
            type="button"
            class="hud-primary-btn twin-focus-ring"
            data-testid="enter-reservoir-btn"
            @click="enterSingleReservoir('monitor')"
          >
            <span>进入单体水库孪生</span>
            <ArrowRight :size="15" aria-hidden="true" />
          </button>
        </div>
      </TwinPanel>

      <TwinPanel title="单库模式快捷入口" subtitle="平级模式参数直达" variant="standard" collapsible>
        <div class="mode-entry-grid">
          <button type="button" class="hud-ghost-btn twin-focus-ring" @click="enterSingleReservoir('monitor')">
            运行监测
          </button>
          <button type="button" class="hud-ghost-btn twin-focus-ring" @click="enterSingleReservoir('video')">
            视频监控
          </button>
          <button type="button" class="hud-ghost-btn twin-focus-ring" @click="enterSingleReservoir('simulation')">
            虚拟仿真
          </button>
        </div>
      </TwinPanel>

      <TwinPanel title="图层与图例说明" subtitle="避免重复导航入口" variant="overlay">
        <p class="placeholder-note">
          地图图层切换统一收口至底部单一控制条（遵循 docs/02 去重规范），此处仅保留后续图例占位。
        </p>
      </TwinPanel>
    </template>

    <template #bottom>
      <nav class="bottom-dock" aria-label="流域底图图层占位">
        <span class="bottom-dock__label">
          <Layers :size="14" aria-hidden="true" />
          <span>图层</span>
        </span>
        <button
          v-for="layer in layerOptions"
          :key="layer.id"
          type="button"
          class="bottom-dock__btn twin-focus-ring"
          :class="{ 'bottom-dock__btn--active': activeLayer === layer.id }"
          :aria-pressed="activeLayer === layer.id"
          @click="activeLayer = layer.id"
        >
          {{ layer.label }}
        </button>
      </nav>
    </template>
  </TwinScreenLayout>
</template>

<style scoped>
.hud-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  font-size: 13px;
  color: var(--twin-color-accent);
  text-decoration: none;
  background: rgba(0, 216, 255, 0.1);
  border: 1px solid rgba(0, 216, 255, 0.5);
  transition: background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.hud-link-btn:hover {
  background: rgba(0, 216, 255, 0.22);
}

.placeholder-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.placeholder-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px;
  background: rgba(11, 18, 32, 0.56);
  border: 1px solid rgba(110, 200, 255, 0.18);
}

.placeholder-stat__label {
  font-size: 12px;
  color: var(--twin-color-muted);
}

.placeholder-stat__value {
  font-size: 24px;
  color: var(--twin-color-text);
  line-height: 1.2;
}

.placeholder-stat__hint {
  font-size: 11px;
  color: var(--twin-color-offline);
}

.demo-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.demo-list__item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  background: rgba(11, 18, 32, 0.5);
  border: 1px solid rgba(110, 200, 255, 0.18);
  color: var(--twin-color-text);
  cursor: pointer;
  text-align: left;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.demo-list__item:hover {
  border-color: rgba(0, 216, 255, 0.55);
  background: rgba(0, 216, 255, 0.08);
}

.demo-list__item--active {
  border-color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.16);
}

.demo-list__left {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.demo-list__name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.demo-list__code {
  font-size: 11px;
  color: var(--twin-color-highlight);
  flex-shrink: 0;
}

.placeholder-note {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--twin-color-muted);
}

.placeholder-meta {
  margin-top: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.selected-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.selected-card__title {
  font-size: 18px;
  font-weight: 600;
  color: var(--twin-color-text);
}

.selected-card__id {
  font-size: 12px;
  color: var(--twin-color-highlight);
}

.kv-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kv-list__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 8px;
  background: rgba(11, 18, 32, 0.5);
  border: 1px solid rgba(42, 58, 79, 0.9);
  font-size: 12.5px;
}

.kv-list__row dt {
  color: var(--twin-color-muted);
}

.kv-list__row dd {
  margin: 0;
  color: var(--twin-color-text);
}

.hud-primary-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 10px 14px;
  font-size: 14px;
  font-weight: 600;
  color: #061322;
  background: linear-gradient(90deg, var(--twin-color-accent), var(--twin-color-primary));
  border: 1px solid var(--twin-color-accent);
  clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  cursor: pointer;
}

.hud-primary-btn:hover {
  filter: brightness(1.08);
}

.mode-entry-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.hud-ghost-btn {
  padding: 8px 6px;
  font-size: 12.5px;
  color: var(--twin-color-text);
  background: rgba(11, 18, 32, 0.62);
  border: 1px solid rgba(110, 200, 255, 0.34);
  cursor: pointer;
  transition:
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.hud-ghost-btn:hover {
  border-color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.14);
}

.bottom-dock {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  background: rgba(11, 18, 32, 0.88);
  border: 1px solid rgba(110, 200, 255, 0.38);
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%, 0 10px);
}

.bottom-dock__label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0 8px 0 4px;
  font-size: 12px;
  color: var(--twin-color-muted);
  border-right: 1px solid var(--twin-color-structure);
}

.bottom-dock__btn {
  padding: 6px 12px;
  font-size: 13px;
  color: var(--twin-color-muted);
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    color var(--twin-motion-hover) var(--twin-ease-hud),
    border-color var(--twin-motion-hover) var(--twin-ease-hud),
    background-color var(--twin-motion-hover) var(--twin-ease-hud);
}

.bottom-dock__btn:hover {
  color: var(--twin-color-text);
  border-color: rgba(110, 200, 255, 0.35);
}

.bottom-dock__btn--active {
  color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.15);
  border-color: var(--twin-color-accent);
}
</style>
