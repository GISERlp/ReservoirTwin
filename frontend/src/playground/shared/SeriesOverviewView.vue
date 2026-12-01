<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, BookOpen, LayoutTemplate, LineChart, Palette } from '@lucide/vue'
import { REVIEW_STATUS_META } from '@twin-ui'
import { STUDIO_CATEGORIES, STUDIO_FAMILIES } from '../catalog/categories'
import { getCategoryComponents, getFamilyComponents } from '../catalog/registry'
import type { StudioCategoryId, StudioComponentCategoryId, StudioFamilyId } from '../catalog/types'

export interface SeriesOverviewViewProps {
  family: StudioFamilyId
}

const props = defineProps<SeriesOverviewViewProps>()

const emit = defineEmits<{
  navigate: [category: StudioCategoryId, componentSlug?: string]
  'switch-family': [family: StudioFamilyId]
}>()

const meta = computed(() => STUDIO_FAMILIES[props.family])
const components = computed(() => getFamilyComponents(props.family))

const totalVariants = computed(() =>
  components.value.reduce((acc, c) => acc + c.variants.length, 0),
)

const categoryGroups = computed(() =>
  STUDIO_CATEGORIES.filter(
    (c): c is (typeof STUDIO_CATEGORIES)[number] & { id: StudioComponentCategoryId } =>
      c.id !== 'overview' && c.id !== 'guides',
  ).map((cat) => ({
    cat,
    items: getCategoryComponents(props.family, cat.id),
  })),
)
</script>

<template>
  <div class="series-overview" :data-testid="`series-overview-${family}`">
    <!-- Hero Banner -->
    <section class="overview-hero" :class="`overview-hero--${family}`">
      <div class="overview-hero__main">
        <div class="overview-hero__eyebrow">
          <span>{{ meta.name }}</span>
          <span>·</span>
          <span>{{ meta.cnLabel }}</span>
        </div>
        <h1>{{ meta.tagline }}</h1>
        <p>{{ meta.description }}</p>

        <div class="overview-hero__scenarios">
          <span v-for="s in meta.scenarios" :key="s" class="scenario-pill">{{ s }}</span>
        </div>

        <div class="overview-hero__actions">
          <button
            type="button"
            class="hero-btn hero-btn--primary"
            @click="emit('navigate', 'layouts')"
          >
            <LayoutTemplate :size="15" />
            <span>查看布局与工作台</span>
          </button>
          <button
            type="button"
            class="hero-btn hero-btn--secondary"
            @click="emit('navigate', 'charts')"
          >
            <LineChart :size="15" />
            <span>浏览图表案例库</span>
          </button>
          <button
            type="button"
            class="hero-btn hero-btn--secondary"
            @click="emit('navigate', 'guides')"
          >
            <BookOpen :size="15" />
            <span>开发接入指南</span>
          </button>
          <button
            type="button"
            class="hero-btn hero-btn--secondary"
            @click="emit('navigate', 'themes')"
          >
            <Palette :size="15" />
            <span>进入主题工坊</span>
          </button>
        </div>
      </div>

      <div class="overview-hero__stats">
        <div class="stat-card">
          <strong>{{ components.length }}</strong>
          <span>独立组件页</span>
        </div>
        <div class="stat-card">
          <strong>{{ totalVariants }}</strong>
          <span>已登记样式与预设</span>
        </div>
        <div class="stat-card">
          <strong>{{ family === 'scientific-pro' ? '3 + 13' : '16 × 3' }}</strong>
          <span>{{ family === 'scientific-pro' ? '重点/实验图表' : '图表×视觉方案' }}</span>
        </div>
        <button
          type="button"
          class="switch-sibling-btn"
          @click="emit('switch-family', family === 'scientific-pro' ? 'industrial-hud' : 'scientific-pro')"
        >
          <span>切换到平级系列：{{ family === 'scientific-pro' ? 'Industrial HUD 工业科技' : 'Scientific Pro 科研专业' }}</span>
          <ArrowRight :size="14" />
        </button>
      </div>
    </section>

    <!-- Categorized Component Resource Directory -->
    <section class="overview-catalog">
      <div v-for="group in categoryGroups" :key="group.cat.id" class="cat-section">
        <div class="cat-section__head">
          <div>
            <h2>{{ group.cat.label }}</h2>
            <p>{{ group.cat.shortDesc[family] }}</p>
          </div>
          <button
            type="button"
            class="cat-more-btn"
            @click="emit('navigate', group.cat.id)"
          >
            <span>进入分类</span>
            <ArrowRight :size="13" />
          </button>
        </div>

        <div class="comp-cards">
          <button
            v-for="item in group.items"
            :key="item.slug"
            type="button"
            class="comp-card"
            :data-testid="`overview-card-${family}-${item.slug}`"
            @click="emit('navigate', item.category, item.slug)"
          >
            <div class="comp-card__top">
              <strong>{{ item.name }}</strong>
              <span class="comp-card__status" :class="`comp-card__status--${item.reviewStatus.toLowerCase()}`">
                {{ REVIEW_STATUS_META[item.reviewStatus].label }}
              </span>
            </div>
            <code class="comp-card__symbol">{{ item.component }}</code>
            <p class="comp-card__desc">{{ item.summary }}</p>
            <div class="comp-card__foot">
              <span>{{ item.variants.length }} 种样式/预设</span>
              <span class="comp-card__go">详情与代码 →</span>
            </div>
          </button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.series-overview {
  display: flex;
  flex-direction: column;
  gap: 24px;
  color: #0f172a;
}

.overview-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(260px, 0.85fr);
  gap: 20px;
  padding: 24px 26px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
}

.overview-hero--industrial-hud {
  background: linear-gradient(135deg, #0b1220 0%, #132238 100%);
  border-color: #1e293b;
  color: #f8fafc;
}

.overview-hero--scientific-pro {
  background: linear-gradient(135deg, #ffffff 0%, #f1f6fd 100%);
  border-color: #dbeafe;
  color: #0f172a;
}

.overview-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #245db5;
}

.overview-hero--industrial-hud .overview-hero__eyebrow {
  color: #38bdf8;
}

.overview-hero h1 {
  margin: 8px 0 8px;
  font-size: 24px;
  line-height: 32px;
  font-weight: 700;
}

.overview-hero p {
  margin: 0;
  font-size: 13.5px;
  line-height: 22px;
  opacity: 0.86;
}

.overview-hero__scenarios {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}

.scenario-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  background: rgba(36, 93, 181, 0.08);
  color: #1e3a8a;
}

.overview-hero--industrial-hud .scenario-pill {
  background: rgba(56, 189, 248, 0.14);
  color: #bae6fd;
}

.overview-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 18px;
}

.hero-btn {
  height: 34px;
  padding: 0 13px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
}

.hero-btn--primary {
  background: #245db5;
  border: 1px solid #245db5;
  color: #ffffff;
}

.hero-btn--primary:hover {
  background: #1e4d97;
}

.hero-btn--secondary {
  background: #ffffff;
  border: 1px solid #cbd5e1;
  color: #1e293b;
}

.overview-hero--industrial-hud .hero-btn--secondary {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(148, 163, 184, 0.35);
  color: #f8fafc;
}

.hero-btn--secondary:hover {
  border-color: #245db5;
}

.overview-hero__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  align-content: start;
}

.stat-card {
  padding: 12px 10px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.85);
  border: 1px solid #dbeafe;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.overview-hero--industrial-hud .stat-card {
  background: rgba(15, 23, 42, 0.65);
  border-color: #334155;
}

.stat-card strong {
  font-size: 20px;
  line-height: 26px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.stat-card span {
  font-size: 11px;
  opacity: 0.78;
}

.switch-sibling-btn {
  grid-column: 1 / -1;
  padding: 10px 12px;
  border-radius: 7px;
  border: 1px dashed #94a3b8;
  background: transparent;
  color: inherit;
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
}

.switch-sibling-btn:hover {
  border-style: solid;
  border-color: #245db5;
}

.overview-catalog {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.cat-section {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.cat-section__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 6px;
  border-bottom: 1px solid #e2e8f0;
}

.cat-section__head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
  color: #0f172a;
}

.cat-section__head p {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: #64748b;
}

.cat-more-btn {
  border: 0;
  background: transparent;
  color: #245db5;
  font-size: 12.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  flex-shrink: 0;
}

.comp-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.comp-card {
  padding: 14px 16px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

.comp-card:hover {
  border-color: #245db5;
  box-shadow: 0 4px 14px rgba(15, 23, 42, 0.06);
}

.comp-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.comp-card__top strong {
  font-size: 14px;
  color: #0f172a;
}

.comp-card__status {
  padding: 1px 6px;
  border-radius: 4px;
  font-size: 10.5px;
  font-weight: 600;
  flex-shrink: 0;
}

.comp-card__status--approved {
  background: #e8f5ed;
  color: #16734a;
}

.comp-card__status--reviewing {
  background: #fff4db;
  color: #955b12;
}

.comp-card__status--candidate {
  background: #e8f0fc;
  color: #245db5;
}

.comp-card__symbol {
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  color: #245db5;
}

.comp-card__desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 18px;
  color: #475569;
  flex: 1 1 auto;
}

.comp-card__foot {
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px solid #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
  color: #64748b;
}

.comp-card__go {
  color: #245db5;
  font-weight: 600;
}

@media (max-width: 1100px) {
  .overview-hero {
    grid-template-columns: 1fr;
  }
}
</style>
