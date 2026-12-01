<script setup lang="ts">
import { computed } from 'vue'
import { buildFullSfc } from '../catalog/codegen'
import type { StudioFamilyId } from '../catalog/types'
import CodeSnippetViewer from './CodeSnippetViewer.vue'

export interface GuidesViewProps {
  family: StudioFamilyId
}

const props = defineProps<GuidesViewProps>()

const isSp = computed(() => props.family === 'scientific-pro')

const quickSnippet = computed(() =>
  isSp.value
    ? `<TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
  <ScientificHeader title="流域水文与生态数字孪生工作台" variant="SP-H01" />
  <TwinPanel title="断面指标监测" frame-style="SP-P01" title-style="SP-T03" unit="m" updated-at="10:40">
    <TwinMetric label="示例断面水位" :value="2594.62" unit="m" demo />
  </TwinPanel>
</TwinStyleScope>`
    : `<TwinStyleScope theme="industrial-hud" family="industrial-hud">
  <TwinHeader title="黄河上游智慧水库数字孪生平台" variant="wing-armada" fx="full" />
  <TwinPanel title="枢纽态势监测" frame-style="P03" title-style="T05">
    <TwinMetric label="实时库水位" :value="2594.62" unit="m" display-style="ring" :progress="78.4" demo />
  </TwinPanel>
</TwinStyleScope>`,
)

const quickSfc = computed(() =>
  buildFullSfc({
    imports: [
      'TwinStyleScope',
      isSp.value ? 'ScientificHeader' : 'TwinHeader',
      'TwinPanel',
      'TwinMetric',
    ],
    template: `  ${quickSnippet.value.replace(/\n/g, '\n  ')}`,
  }),
)

const p2PatternSnippet = computed(() =>
  isSp.value
    ? `<TwinStyleScope theme="scientific-pro-blue" family="scientific-pro">
  <TwinLayout template="L01" v-model:left-collapsed="leftCollapsed" v-model:right-collapsed="rightCollapsed">
    <template #header>
      <ScientificHeader title="科研空间分析工作台（通用 DEMO）" variant="SP-H01" status="demo" status-label="DEMO" />
    </template>
    <template #left>
      <TwinPanel title="站点检索" frame-style="SP-P01" title-style="SP-T01">
        <TwinTable :columns="cols" :rows="rows" row-key="id" :selected-key="selectedId" @select="(k) => (selectedId = String(k))" />
      </TwinPanel>
    </template>
    <template #right>
      <TwinPanel title="选中测点详情" frame-style="SP-P04" title-style="SP-T03" unit="m" updated-at="10:40">
        <TwinMetric label="示例水位" :value="null" unit="m" quality="missing" />
      </TwinPanel>
    </template>
    <template #bottom>
      <TwinLayerControl :layers="layers" v-model:checked-keys="checkedKeys" layout="pills" />
    </template>
  </TwinLayout>
</TwinStyleScope>`
    : `<TwinStyleScope theme="industrial-hud" family="industrial-hud">
  <TwinLayout template="L01" v-model:left-collapsed="leftCollapsed" v-model:right-collapsed="rightCollapsed">
    <template #header>
      <TwinHeader title="数字孪生双侧悬浮 GIS 通用样板（DEMO）" variant="wing-armada" fx="subtle" status="demo" status-label="DEMO" />
    </template>
    <template #left>
      <TwinPanel title="测站检索列表" frame-style="P01" title-style="T01" collapsible>
        <TwinTable :columns="cols" :rows="rows" row-key="id" :selected-key="selectedId" @select="(k) => (selectedId = String(k))" />
      </TwinPanel>
    </template>
    <template #right>
      <TwinPanel title="当前选中对象详情" frame-style="P03" title-style="T01" badge="DEMO">
        <TwinMetric label="示例监测指标" :value="null" unit="m" quality="missing" />
        <TwinButton variant="armor" block @click="onOpenDetail">进入对象详情</TwinButton>
      </TwinPanel>
    </template>
    <template #toolbar>
      <TwinMapToolbar :actions="toolbarActions" @action="onToolbar" />
    </template>
    <template #bottom>
      <TwinLayerControl :layers="layers" v-model:checked-keys="checkedKeys" layout="pills" />
    </template>
  </TwinLayout>
</TwinStyleScope>`,
)

const p2PatternSfc = computed(() =>
  buildFullSfc({
    vueImports: ['ref'],
    imports: [
      'TwinStyleScope',
      'TwinLayout',
      isSp.value ? 'ScientificHeader' : 'TwinHeader',
      'TwinPanel',
      'TwinTable',
      'TwinMetric',
      'TwinLayerControl',
      ...(isSp.value ? [] : ['TwinButton', 'TwinMapToolbar']),
    ],
    scriptBody: `const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
const selectedId = ref('demo-site-01')
const checkedKeys = ref(['terrain', 'nodes'])
const cols = [
  { key: 'name', label: '名称' },
  { key: 'code', label: '编码', align: 'right' as const },
]
const rows = [
  { id: 'demo-site-01', name: '示例站点 A', code: 'S-01' },
  { id: 'demo-site-02', name: '示例站点 B', code: 'S-02' },
]
const layers = [
  { key: 'terrain', label: '地形底图' },
  { key: 'nodes', label: '监测点位' },
]
const toolbarActions = [
  { id: 'zoom-in', label: '放大' },
  { id: 'reset-view', label: '复位' },
]
function onToolbar() {}
function onOpenDetail() {}`,
    template: `  ${p2PatternSnippet.value.replace(/\n/g, '\n  ')}`,
  }),
)
</script>

<template>
  <article class="guide-page" data-testid="studio-guides-view">
    <header class="guide-head">
      <h1>TwinUI 开发指南 · {{ isSp ? 'Scientific Pro 现代科研系列' : 'Industrial HUD 工业科技系列' }}</h1>
      <p>
        TwinUI 采用「一个组件库，两大平级设计系列」架构：<strong>Industrial HUD</strong> 面向深色大屏与工业控制台，<strong>Scientific Pro</strong> 面向浅色科研 GIS 与专业数据分析工作台，两者共享 Vue 3 交互逻辑、ECharts 6 图表引擎与引擎无关 GIS 事件契约。
      </p>
    </header>

    <section class="guide-card">
      <h2>1. 按需导入与作用域隔离</h2>
      <p>
        所有公共组件、主题函数和类型均通过 <code>@twin-ui</code> 统一导出，禁止导入业务 Store、Cesium 或 Three.js。推荐使用 <code>&lt;TwinStyleScope&gt;</code> 声明局部设计系列与主题，避免全局样式互相污染：
      </p>
      <CodeSnippetViewer :snippet="quickSnippet" :full-sfc="quickSfc" />
    </section>

    <section class="guide-card">
      <h2>2. 两大设计系列完全隔离说明</h2>
      <div class="guide-grid">
        <div class="guide-box">
          <h3>Industrial HUD（工业科技系列）</h3>
          <ul>
            <li>独立深色工业主题存储，包含 4 套专属预设：<code>industrial-hud</code>、<code>emerald-hydro</code>、<code>tactical-amber</code>、<code>dark-glass</code>（不含浅色实景主题）。</li>
            <li>顶栏使用 <code>TwinHeader</code>（13 款一体式 SVG + 三档光效 + 单向/对称脉冲）。</li>
            <li>面板使用 <code>TwinPanel</code> 边框 <code>P01–P10</code> × 标题 <code>T01–T08</code> 完全解耦组合。</li>
          </ul>
        </div>
        <div class="guide-box">
          <h3>Scientific Pro（现代科研系列）</h3>
          <ul>
            <li>独立浅色设计语言与独立主题存储；中性浅灰画布 <code>#F5F6F8</code> + 纯白纸面 <code>#FFFFFF</code> + 科研蓝 <code>#245DB5</code>（对比度 6.35:1）。</li>
            <li>顶栏使用纯 DOM/CSS 的 <code>ScientificHeader</code>（<code>SP-H01 / SP-H02 / SP-H03</code>）。</li>
            <li>面板使用 <code>SP-P01..P04</code>（自动跳过工业 SVG），强调色修改实时执行 WCAG AA ≥ 4.5:1 校验。</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="guide-card">
      <h2>3. 来自 P2 实战的通用双栏 GIS 业务组合样板（独立 DEMO）</h2>
      <p>
        标准双侧悬浮 GIS 工作台推荐结构：外层采用 <code>TwinLayout (L01)</code> 托管等高折叠侧栏与无遮挡中心画布，底部收口唯一 <code>TwinLayerControl</code>，列表选中与地图空间标牌共享状态。以下示例代码使用完全独立的 DEMO 骨架，不包含特定项目业务数据：
      </p>
      <CodeSnippetViewer :snippet="p2PatternSnippet" :full-sfc="p2PatternSfc" />
    </section>

    <section class="guide-card">
      <h2>4. 生产构建与开发预览隔离</h2>
      <p>
        当前组件资源中心（<code>/dev/twin-ui/*</code>）仅在 Vite 开发环境（<code>import.meta.env.DEV</code>）注册；执行 <code>npm run build</code> 时 Rollup 会自动 Tree-shake 排除全部 Studio 与示例资源，不影响 ReservoirTwin 正式业务路由（<code>/overview</code>、<code>/reservoir/:reservoirId</code>），且在 Studio 中切换主题不会污染正式业务页面状态。
      </p>
    </section>
  </article>
</template>

<style scoped>
.guide-page {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: #0f172a;
}

.guide-head h1 {
  margin: 0;
  font-size: 22px;
  line-height: 30px;
  font-weight: 700;
}

.guide-head p {
  margin: 6px 0 0;
  font-size: 14px;
  line-height: 22px;
  color: #475569;
}

.guide-card {
  padding: 18px 20px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.guide-card h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 700;
}

.guide-card p {
  margin: 0;
  font-size: 13.5px;
  line-height: 21px;
  color: #475569;
}

.guide-card code {
  padding: 1px 5px;
  border-radius: 4px;
  background: #f1f5f9;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  color: #245db5;
}

.guide-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.guide-box {
  padding: 14px 16px;
  border-radius: 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.guide-box h3 {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 700;
}

.guide-box ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  line-height: 20px;
  color: #334155;
}

@media (max-width: 1024px) {
  .guide-grid {
    grid-template-columns: 1fr;
  }
}
</style>
