<script setup lang="ts">
import {
  ExternalLink,
  Layers,
  Palette,
  Search,
  Sparkles,
  SunMoon,
} from '@lucide/vue'
import type { StudioCategoryId, StudioFamilyId } from '../catalog/types'

const isStandaloneStudio = __APP_RUNTIME_TARGET__ === 'studio'

export interface StudioTopNavProps {
  family: StudioFamilyId
  activeCategory: StudioCategoryId
  themeDrawerOpen: boolean
  isReducedMotion: boolean
  backdropLabel: string
  themeLabel: string
}

defineProps<StudioTopNavProps>()

const emit = defineEmits<{
  'switch-family': [family: StudioFamilyId]
  navigate: [category: StudioCategoryId]
  'open-search': []
  'toggle-theme-drawer': []
  'toggle-motion': []
  'cycle-backdrop': []
}>()

const topLinks: { id: StudioCategoryId; label: string; match: (cat: StudioCategoryId) => boolean }[] = [
  { id: 'guides', label: '开发指南', match: (c) => c === 'guides' },
  {
    id: 'overview',
    label: '组件中心',
    match: (c) => c !== 'guides' && c !== 'charts' && c !== 'layouts' && c !== 'themes',
  },
  { id: 'charts', label: '图表案例', match: (c) => c === 'charts' },
  { id: 'layouts', label: '应用模板', match: (c) => c === 'layouts' },
  { id: 'themes', label: '主题工坊', match: (c) => c === 'themes' },
]
</script>

<template>
  <header class="docs-nav" data-testid="studio-top-nav">
    <div class="docs-nav__left">
      <button
        type="button"
        class="docs-brand"
        @click="emit('navigate', 'overview')"
      >
        <span class="docs-brand__mark" aria-hidden="true">
          <Layers :size="16" />
        </span>
        <span class="docs-brand__title">TwinUI Studio</span>
        <span class="docs-brand__tag">DEV</span>
      </button>

      <nav class="docs-links" aria-label="站点主导航">
        <button
          v-for="link in topLinks"
          :key="link.id"
          type="button"
          class="docs-link"
          :class="{ 'docs-link--active': link.match(activeCategory) }"
          :data-testid="`studio-top-link-${link.id}`"
          @click="emit('navigate', link.id)"
        >
          {{ link.label }}
        </button>
      </nav>
    </div>

    <div class="docs-nav__right">
      <!-- Global Search Trigger -->
      <button
        type="button"
        class="docs-search-btn"
        data-testid="studio-search-trigger"
        @click="emit('open-search')"
      >
        <Search :size="14" aria-hidden="true" />
        <span class="docs-search-btn__text">搜索组件、样式、编号…</span>
        <kbd>Ctrl K</kbd>
      </button>

      <!-- Equal Dual-Family Switcher -->
      <div class="docs-family-switch" role="tablist" aria-label="切换设计系列" data-testid="studio-family-switcher">
        <button
          type="button"
          role="tab"
          class="docs-family-btn"
          :class="{ 'docs-family-btn--active-hud': family === 'industrial-hud' }"
          :aria-selected="family === 'industrial-hud'"
          data-testid="studio-family-industrial-hud"
          @click="emit('switch-family', 'industrial-hud')"
        >
          <span class="docs-family-dot docs-family-dot--hud" aria-hidden="true" />
          <span>Industrial HUD</span>
          <small>工业科技</small>
        </button>

        <button
          type="button"
          role="tab"
          class="docs-family-btn"
          :class="{ 'docs-family-btn--active-sp': family === 'scientific-pro' }"
          :aria-selected="family === 'scientific-pro'"
          data-testid="studio-family-scientific-pro"
          @click="emit('switch-family', 'scientific-pro')"
        >
          <span class="docs-family-dot docs-family-dot--sp" aria-hidden="true" />
          <span>Scientific Pro</span>
          <small>科研专业</small>
        </button>
      </div>

      <!-- Studio Preview Utility Tools -->
      <div class="docs-tools">
        <button
          type="button"
          class="docs-tool-btn"
          :class="{ 'docs-tool-btn--active': themeDrawerOpen }"
          data-testid="studio-theme-drawer-btn"
          :title="`当前预览主题：${themeLabel}`"
          @click="emit('toggle-theme-drawer')"
        >
          <Palette :size="14" aria-hidden="true" />
          <span class="docs-tool-btn__label">主题</span>
        </button>

        <button
          type="button"
          class="docs-tool-btn"
          data-testid="studio-motion-toggle"
          :title="isReducedMotion ? '动效已降级' : '完整动效'"
          @click="emit('toggle-motion')"
        >
          <Sparkles :size="14" aria-hidden="true" />
          <span class="docs-tool-btn__label">{{ isReducedMotion ? '降级' : '动效' }}</span>
        </button>

        <button
          type="button"
          class="docs-tool-btn"
          data-testid="studio-backdrop-toggle"
          :title="`预览底板：${backdropLabel}`"
          @click="emit('cycle-backdrop')"
        >
          <SunMoon :size="14" aria-hidden="true" />
          <span class="docs-tool-btn__label">{{ backdropLabel }}</span>
        </button>

        <a
          v-if="isStandaloneStudio"
          href="http://127.0.0.1:5173/overview"
          target="_blank"
          rel="noopener"
          class="docs-tool-btn docs-tool-btn--link"
          data-testid="studio-overview-link"
          title="在新窗口打开 ReservoirTwin 独立业务服务 (:5173)"
        >
          <ExternalLink :size="14" aria-hidden="true" />
          <span>业务端 :5173</span>
        </a>
        <RouterLink
          v-else
          to="/overview"
          class="docs-tool-btn docs-tool-btn--link"
          data-testid="studio-overview-link"
          title="返回 ReservoirTwin 正式业务路由（自动还原正式业务主题）"
        >
          <ExternalLink :size="14" aria-hidden="true" />
          <span>/overview</span>
        </RouterLink>
      </div>
    </div>
  </header>
</template>

<style scoped>
.docs-nav {
  height: 56px;
  min-height: 56px;
  padding: 0 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  color: #0f172a;
  font-family: var(--twin-font-sans);
  z-index: 40;
}

.docs-nav__left,
.docs-nav__right {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.docs-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px 4px 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  color: #0f172a;
  flex-shrink: 0;
}

.docs-brand__mark {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: #245db5;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.docs-brand__title {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.01em;
  color: #0f172a;
}

.docs-brand__tag {
  padding: 1px 6px;
  font-size: 10.5px;
  font-weight: 600;
  border-radius: 4px;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #475569;
}

.docs-links {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.docs-link {
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #475569;
  font-size: 13.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease;
}

.docs-link:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.docs-link--active {
  background: #e8f0fc;
  color: #245db5;
  font-weight: 600;
}

.docs-search-btn {
  height: 32px;
  padding: 0 10px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #f8fafc;
  color: #64748b;
  font-size: 12.5px;
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}

.docs-search-btn:hover {
  border-color: #94a3b8;
  background: #ffffff;
  color: #334155;
}

.docs-search-btn kbd {
  padding: 1px 5px;
  font-family: var(--twin-font-mono);
  font-size: 10.5px;
  border-radius: 4px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #475569;
}

.docs-family-switch {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  gap: 2px;
}

.docs-family-btn {
  height: 30px;
  padding: 0 10px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease, box-shadow 120ms ease;
}

.docs-family-btn small {
  font-size: 11px;
  font-weight: 500;
  opacity: 0.78;
}

.docs-family-btn:hover {
  color: #0f172a;
}

.docs-family-btn--active-hud {
  background: #ffffff;
  color: #0369a1;
  border-color: #7dd3fc;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.docs-family-btn--active-hud:hover {
  color: #0369a1;
}

.docs-family-btn--active-sp {
  background: #ffffff;
  color: #245db5;
  border-color: #bfdbfe;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
}

.docs-family-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
}

.docs-family-dot--hud {
  background: #00d8ff;
}

.docs-family-dot--sp {
  background: #245db5;
}

.docs-tools {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.docs-tool-btn {
  height: 32px;
  padding: 0 9px;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 500;
  text-decoration: none;
  cursor: pointer;
  white-space: nowrap;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
}

.docs-tool-btn:hover {
  background: #f8fafc;
  border-color: #94a3b8;
  color: #0f172a;
}

.docs-tool-btn--active {
  background: #e8f0fc;
  border-color: #245db5;
  color: #245db5;
}

@media (max-width: 1440px) {
  .docs-search-btn__text,
  .docs-family-btn small {
    display: none;
  }
}

@media (max-width: 1180px) {
  .docs-links {
    display: none;
  }
}
</style>
