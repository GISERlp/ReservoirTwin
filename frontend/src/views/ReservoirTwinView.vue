<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Box,
  Cpu,
  Globe2,
  SlidersHorizontal,
  Video,
} from '@lucide/vue'
import { TwinHeader, TwinPanel, TwinScreenLayout, TwinStatusTag } from '@twin-ui'
import DemoSceneCanvas from '@/components/DemoSceneCanvas.vue'
import { useAppShellStore } from '@/stores/appShell'
import {
  DEMO_RESERVOIR_CATALOG,
  VALID_BUSINESS_MODES,
  VALID_SINGLE_SCENES,
  type BusinessMode,
  type SceneKind,
} from '@/types/contracts'

const route = useRoute()
const router = useRouter()
const shellStore = useAppShellStore()
const devStudioPath = import.meta.env.DEV ? '/dev/twin-ui' : ''

const reservoirId = computed(() => String(route.params.reservoirId ?? ''))

const reservoir = computed(() =>
  DEMO_RESERVOIR_CATALOG.find((item) => item.id === reservoirId.value) ?? null,
)

const activeMode = computed<BusinessMode>(() => {
  const raw = String(route.query.mode ?? 'monitor')
  return VALID_BUSINESS_MODES.includes(raw as BusinessMode) ? (raw as BusinessMode) : 'monitor'
})

const activeScene = computed<Exclude<SceneKind, 'basin'>>(() => {
  const raw = String(route.query.scene ?? 'reservoir')
  return VALID_SINGLE_SCENES.includes(raw as Exclude<SceneKind, 'basin'>)
    ? (raw as Exclude<SceneKind, 'basin'>)
    : 'reservoir'
})

watch(
  reservoir,
  (val) => {
    if (val) {
      shellStore.selectReservoir(val.id)
    }
  },
  { immediate: true },
)

const modeMeta: Record<BusinessMode, { label: string; leftTitle: string; rightTitle: string; note: string }> = {
  monitor: {
    label: '运行监测',
    leftTitle: '水库概况与水情占位',
    rightTitle: '工程设备与测点占位',
    note: '默认业务模式。P0 阶段不展示伪造监测数值，缺失状态统一标示“— / 待接入”。',
  },
  video: {
    label: '视频监控',
    leftTitle: '摄像头分组占位',
    rightTitle: '当前视频详情占位',
    note: '仅保留只读播放框架占位，不实现未确认的 AI 识别或云台控制功能。',
  },
  simulation: {
    label: '虚拟仿真',
    leftTitle: '虚拟参数快照占位',
    rightTitle: '可视化演示控制占位',
    note: '与真实监测状态完全隔离；仅用于视觉演示，不承诺水动力预测或真实控制。',
  },
}

function setMode(mode: BusinessMode) {
  router.replace({
    name: 'reservoir-twin',
    params: { reservoirId: reservoirId.value },
    query: { ...route.query, mode },
  })
}

function setScene(scene: Exclude<SceneKind, 'basin'>) {
  router.replace({
    name: 'reservoir-twin',
    params: { reservoirId: reservoirId.value },
    query: { ...route.query, mode: activeMode.value, scene },
  })
}

function handleSwitchReservoir(event: Event) {
  const nextId = (event.target as HTMLSelectElement).value
  router.push({
    name: 'reservoir-twin',
    params: { reservoirId: nextId },
    query: { mode: activeMode.value, scene: activeScene.value },
  })
}

function backToOverview() {
  router.push({ name: 'basin-overview' })
}
</script>

<template>
  <TwinScreenLayout
    v-model:left-collapsed="shellStore.leftCollapsed"
    v-model:right-collapsed="shellStore.rightCollapsed"
    :show-left="Boolean(reservoir)"
    :show-right="Boolean(reservoir)"
  >
    <template #header>
      <TwinHeader
        title="黄河上游智慧水库数字孪生平台"
        :subtitle="reservoir ? `${reservoir.name} · ${modeMeta[activeMode].label}` : '无效水库标识'"
        timestamp="2026.11.30 DEMO"
        :status="reservoir ? 'demo' : 'danger'"
        :status-label="reservoir ? '单库壳层验证' : '路由参数异常'"
      >
        <template #left>
          <button
            type="button"
            class="header-nav-btn twin-focus-ring"
            data-testid="back-to-overview-btn"
            @click="backToOverview"
          >
            <ArrowLeft :size="14" aria-hidden="true" />
            <span>返回流域</span>
          </button>

          <select
            v-if="reservoir"
            class="header-select twin-focus-ring"
            aria-label="切换水库"
            :value="reservoir.id"
            @change="handleSwitchReservoir"
          >
            <option v-for="item in DEMO_RESERVOIR_CATALOG" :key="item.id" :value="item.id">
              {{ item.name }}
            </option>
          </select>
        </template>

        <template v-if="devStudioPath" #actions>
          <RouterLink :to="devStudioPath" class="header-nav-btn twin-focus-ring">
            <SlidersHorizontal :size="14" aria-hidden="true" />
            <span>Studio</span>
          </RouterLink>
        </template>
      </TwinHeader>
    </template>

    <template #scene>
      <div v-if="!reservoir" class="invalid-id-shell" data-testid="invalid-reservoir-state">
        <TwinPanel title="未找到目标水库标识" variant="highlight" class="invalid-id-card">
          <template #icon>
            <AlertTriangle :size="16" color="#F59E0B" aria-hidden="true" />
          </template>
          <p class="invalid-id-text">
            路由参数 <code class="twin-tabular">{{ reservoirId }}</code> 不在当前可用目录中。按工程规范，系统不会擅自回退渲染另一座水库的数据。
          </p>
          <button type="button" class="recover-btn twin-focus-ring" @click="backToOverview">
            <ArrowLeft :size="14" aria-hidden="true" />
            <span>返回流域综合态势</span>
          </button>
        </TwinPanel>
      </div>

      <DemoSceneCanvas
        v-else
        :scene-kind="activeScene"
        :headline="`${reservoir.name} · ${activeScene === 'reservoir' ? '库区空间视图' : '枢纽精细视图'}`"
        :engine-target="activeScene === 'reservoir' ? 'P4 Cesium 库区场景' : 'P4 Three.js 枢纽场景'"
        :active-layer-label="`业务模式：${modeMeta[activeMode].label}`"
      />
    </template>

    <template v-if="reservoir" #left>
      <TwinPanel :title="modeMeta[activeMode].leftTitle" subtitle="A02 左侧面板占位" variant="highlight" badge="DEMO">
        <p class="shell-note">{{ modeMeta[activeMode].note }}</p>
        <div class="shell-kv">
          <span>当前水库</span>
          <strong>{{ reservoir.name }}</strong>
        </div>
        <div class="shell-kv">
          <span>业务模式</span>
          <strong class="twin-tabular">{{ activeMode }}</strong>
        </div>
        <div class="shell-kv">
          <span>空间视图</span>
          <strong class="twin-tabular">{{ activeScene }}</strong>
        </div>
      </TwinPanel>

      <TwinPanel title="时序与状态占位" subtitle="待 P1 图表与 P6 实测接入" variant="structural" collapsible>
        <div class="empty-metric-row">
          <span>当前水位</span>
          <span class="twin-tabular">— / 待接入</span>
        </div>
        <div class="empty-metric-row">
          <span>数据质量状态</span>
          <TwinStatusTag status="unknown" label="未知" compact />
        </div>
      </TwinPanel>
    </template>

    <template v-if="reservoir" #right>
      <TwinPanel title="平级业务模式切换" subtitle="切换业务不重建空间场景" variant="standard">
        <div class="mode-switcher" role="tablist" aria-label="单库业务模式">
          <button
            type="button"
            role="tab"
            class="mode-btn twin-focus-ring"
            :class="{ 'mode-btn--active': activeMode === 'monitor' }"
            :aria-selected="activeMode === 'monitor'"
            data-testid="mode-tab-monitor"
            @click="setMode('monitor')"
          >
            <Activity :size="15" aria-hidden="true" />
            <span>运行监测</span>
          </button>
          <button
            type="button"
            role="tab"
            class="mode-btn twin-focus-ring"
            :class="{ 'mode-btn--active': activeMode === 'video' }"
            :aria-selected="activeMode === 'video'"
            data-testid="mode-tab-video"
            @click="setMode('video')"
          >
            <Video :size="15" aria-hidden="true" />
            <span>视频监控</span>
          </button>
          <button
            type="button"
            role="tab"
            class="mode-btn twin-focus-ring"
            :class="{ 'mode-btn--active': activeMode === 'simulation' }"
            :aria-selected="activeMode === 'simulation'"
            data-testid="mode-tab-simulation"
            @click="setMode('simulation')"
          >
            <Box :size="15" aria-hidden="true" />
            <span>虚拟仿真</span>
          </button>
        </div>
      </TwinPanel>

      <TwinPanel :title="modeMeta[activeMode].rightTitle" subtitle="A02 右侧面板占位" variant="standard" collapsible>
        <p class="shell-note">
          当前为 P0 路由与独立状态壳层。切换空间视图（库区 ↔ 枢纽）不会重置业务模式，切换业务模式也不会卸载空间画布。
        </p>
      </TwinPanel>
    </template>

    <template v-if="reservoir" #bottom>
      <nav class="scene-dock" aria-label="单库空间场景切换">
        <button
          type="button"
          class="scene-dock__btn twin-focus-ring"
          :class="{ 'scene-dock__btn--active': activeScene === 'reservoir' }"
          :aria-pressed="activeScene === 'reservoir'"
          data-testid="scene-btn-reservoir"
          @click="setScene('reservoir')"
        >
          <Globe2 :size="15" aria-hidden="true" />
          <span>库区场景（Cesium 占位）</span>
        </button>
        <button
          type="button"
          class="scene-dock__btn twin-focus-ring"
          :class="{ 'scene-dock__btn--active': activeScene === 'engineering' }"
          :aria-pressed="activeScene === 'engineering'"
          data-testid="scene-btn-engineering"
          @click="setScene('engineering')"
        >
          <Cpu :size="15" aria-hidden="true" />
          <span>枢纽场景（Three.js 占位）</span>
        </button>
      </nav>
    </template>
  </TwinScreenLayout>
</template>

<style scoped>
.header-nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  font-size: 12.5px;
  color: var(--twin-color-accent);
  text-decoration: none;
  background: rgba(0, 216, 255, 0.1);
  border: 1px solid rgba(0, 216, 255, 0.45);
  cursor: pointer;
}

.header-nav-btn:hover {
  background: rgba(0, 216, 255, 0.2);
}

.header-select {
  padding: 5px 10px;
  font-size: 12.5px;
  color: var(--twin-color-text);
  background: rgba(15, 26, 43, 0.92);
  border: 1px solid rgba(110, 200, 255, 0.36);
}

.shell-note {
  margin: 0 0 10px;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--twin-color-muted);
}

.shell-kv,
.empty-metric-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 7px 9px;
  margin-top: 6px;
  font-size: 12.5px;
  background: rgba(11, 18, 32, 0.5);
  border: 1px solid rgba(42, 58, 79, 0.9);
}

.mode-switcher {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.mode-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 6px;
  font-size: 12.5px;
  color: var(--twin-color-muted);
  background: rgba(11, 18, 32, 0.6);
  border: 1px solid rgba(110, 200, 255, 0.28);
  cursor: pointer;
}

.mode-btn:hover {
  color: var(--twin-color-text);
  border-color: rgba(0, 216, 255, 0.55);
}

.mode-btn--active {
  color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.16);
  border-color: var(--twin-color-accent);
}

.scene-dock {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  background: rgba(11, 18, 32, 0.88);
  border: 1px solid rgba(110, 200, 255, 0.42);
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%, 0 10px);
}

.scene-dock__btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  font-size: 13px;
  color: var(--twin-color-muted);
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
}

.scene-dock__btn--active {
  color: var(--twin-color-accent);
  background: rgba(0, 216, 255, 0.16);
  border-color: var(--twin-color-accent);
}

.invalid-id-shell {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: radial-gradient(circle at center, #132238 0%, #0b1220 75%);
}

.invalid-id-card {
  width: min(480px, 92vw);
}

.invalid-id-text {
  margin: 0 0 14px;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--twin-color-muted);
}

.recover-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #061322;
  background: var(--twin-color-accent);
  border: 1px solid var(--twin-color-accent);
  cursor: pointer;
}
</style>
