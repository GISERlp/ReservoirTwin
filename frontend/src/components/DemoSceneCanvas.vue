<script setup lang="ts">
import { ref } from 'vue'
import { Compass, Crosshair, Layers } from '@lucide/vue'
import type { SceneKind } from '@/types/contracts'

export interface DemoSceneCanvasProps {
  sceneKind: SceneKind
  headline: string
  engineTarget: string
  activeLayerLabel?: string
}

withDefaults(defineProps<DemoSceneCanvasProps>(), {
  activeLayerLabel: 'DEMO 网格底板',
})

const emit = defineEmits<{
  'canvas-pick': [coords: { x: number; y: number }]
}>()

const lastPick = ref<{ x: number; y: number } | null>(null)

function handleCanvasClick(event: MouseEvent) {
  const target = event.currentTarget as HTMLElement | null
  if (!target) return
  const rect = target.getBoundingClientRect()
  const coords = {
    x: Math.round(event.clientX - rect.left),
    y: Math.round(event.clientY - rect.top),
  }
  lastPick.value = coords
  emit('canvas-pick', coords)
}
</script>

<template>
  <div
    class="demo-scene"
    :class="`demo-scene--${sceneKind}`"
    data-testid="scene-canvas"
    @click="handleCanvasClick"
  >
    <!-- Pure procedural SVG engineering grid & topographic contour placeholder (NO screenshot backgrounds) -->
    <svg class="demo-scene__grid" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <pattern id="minorGrid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(110, 200, 255, 0.08)" stroke-width="1" />
        </pattern>
        <pattern id="majorGrid" width="200" height="200" patternUnits="userSpaceOnUse">
          <rect width="200" height="200" fill="url(#minorGrid)" />
          <path d="M 200 0 L 0 0 0 200" fill="none" stroke="rgba(0, 216, 255, 0.14)" stroke-width="1" />
        </pattern>
        <radialGradient id="sceneDepth" cx="50%" cy="50%" r="58%">
          <stop offset="0%" stop-color="#132944" stop-opacity="0.86" />
          <stop offset="65%" stop-color="#0D1B2E" stop-opacity="0.95" />
          <stop offset="100%" stop-color="#08101C" stop-opacity="1" />
        </radialGradient>
      </defs>

      <rect width="1920" height="1080" fill="url(#sceneDepth)" />
      <rect width="1920" height="1080" fill="url(#majorGrid)" />

      <!-- Procedural abstract basin/engineering geometric contour reference lines -->
      <g v-if="sceneKind === 'basin'" fill="none" stroke-linecap="square">
        <path
          d="M 520 500 C 660 440, 770 430, 890 480 C 1010 530, 1130 560, 1340 530"
          stroke="rgba(0, 216, 255, 0.42)"
          stroke-width="2.5"
          stroke-dasharray="10 6"
        />
        <polygon
          points="620,270 1110,220 1380,430 1280,760 760,810 530,560"
          stroke="rgba(110, 200, 255, 0.24)"
          stroke-width="1.5"
          fill="rgba(0, 216, 255, 0.03)"
        />
        <circle cx="710" cy="465" r="7" fill="#00D8FF" />
        <circle cx="885" cy="480" r="5" fill="#6EC8FF" />
        <circle cx="1075" cy="532" r="5" fill="#6EC8FF" />
        <circle cx="1265" cy="536" r="5" fill="#6EC8FF" />
      </g>

      <g v-else-if="sceneKind === 'engineering'" fill="none">
        <!-- Isometric wireframe structural placeholder for P4 Three.js engineering model -->
        <polygon
          points="720,420 1200,420 1260,590 660,590"
          stroke="rgba(0, 216, 255, 0.45)"
          stroke-width="1.5"
          fill="rgba(0, 216, 255, 0.05)"
        />
        <line x1="780" y1="420" x2="755" y2="590" stroke="rgba(110, 200, 255, 0.35)" stroke-width="1" />
        <line x1="900" y1="420" x2="890" y2="590" stroke="rgba(110, 200, 255, 0.35)" stroke-width="1" />
        <line x1="1020" y1="420" x2="1030" y2="590" stroke="rgba(110, 200, 255, 0.35)" stroke-width="1" />
        <line x1="1140" y1="420" x2="1165" y2="590" stroke="rgba(110, 200, 255, 0.35)" stroke-width="1" />
        <rect x="700" y="610" width="520" height="80" stroke="rgba(27, 167, 255, 0.3)" stroke-dasharray="6 4" />
      </g>

      <g v-else fill="none">
        <ellipse cx="960" cy="520" rx="340" ry="180" stroke="rgba(0, 216, 255, 0.28)" stroke-dasharray="8 6" />
        <ellipse cx="960" cy="520" rx="210" ry="105" stroke="rgba(110, 200, 255, 0.22)" />
        <line x1="960" y1="300" x2="960" y2="740" stroke="rgba(110, 200, 255, 0.16)" />
        <line x1="580" y1="520" x2="1340" y2="520" stroke="rgba(110, 200, 255, 0.16)" />
      </g>
    </svg>

    <!-- Center non-intrusive DEMO placeholder marker -->
    <div class="demo-scene__reticle">
      <div class="demo-scene__tag">
        <Layers :size="14" aria-hidden="true" />
        <span>DEMO 空间场景占位 · {{ engineTarget }}</span>
      </div>
      <div class="demo-scene__headline">{{ headline }}</div>
      <div class="demo-scene__subline">
        <span>当前图层：{{ activeLayerLabel }}</span>
        <span class="demo-scene__dot" aria-hidden="true">·</span>
        <span>非实景底图 / 非真实地理坐标（P4 接入双引擎适配器）</span>
      </div>
      <div class="demo-scene__pick twin-tabular" data-testid="scene-pick-readout">
        <Crosshair :size="13" aria-hidden="true" />
        <span v-if="lastPick">场景指针拾取正常：({{ lastPick.x }}px, {{ lastPick.y }}px)</span>
        <span v-else>点击中央空白画布验证空间拾取未被侧栏/装饰层拦截</span>
      </div>
    </div>

    <!-- Top-right HUD compass & scale placeholder (matches A01/A02 map utility area) -->
    <div class="demo-scene__compass" aria-hidden="true">
      <Compass :size="18" />
      <span class="twin-tabular">N · DEMO SCALE</span>
    </div>
  </div>
</template>

<style scoped>
.demo-scene {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  cursor: crosshair;
  user-select: none;
}

.demo-scene__grid {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.demo-scene__reticle {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 16px 24px;
  background: rgba(11, 18, 32, 0.72);
  border: 1px solid rgba(0, 216, 255, 0.34);
  text-align: center;
  max-width: min(560px, 46vw);
  pointer-events: none;
}

.demo-scene__tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 10px;
  font-size: 12px;
  letter-spacing: 0.06em;
  color: var(--twin-color-accent);
  border: 1px solid rgba(0, 216, 255, 0.45);
  background: rgba(0, 216, 255, 0.1);
}

.demo-scene__headline {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: var(--twin-color-text);
}

.demo-scene__subline {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  font-size: 12px;
  color: var(--twin-color-muted);
}

.demo-scene__dot {
  color: var(--twin-color-structure);
}

.demo-scene__pick {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
  padding: 4px 10px;
  font-size: 12px;
  color: var(--twin-color-highlight);
  background: rgba(27, 39, 56, 0.78);
  border: 1px solid rgba(110, 200, 255, 0.25);
}

.demo-scene__compass {
  position: absolute;
  top: calc(var(--twin-header-height) + 20px);
  right: calc(var(--twin-sidebar-width) + 46px);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  font-size: 12px;
  color: var(--twin-color-muted);
  background: rgba(11, 18, 32, 0.62);
  border: 1px solid rgba(110, 200, 255, 0.22);
  pointer-events: none;
}

@media (max-width: 1440px) {
  .demo-scene__compass {
    display: none;
  }
}
</style>
