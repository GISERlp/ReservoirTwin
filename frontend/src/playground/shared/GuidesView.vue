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
      <h2>2. 两大设计系列与 Light Glass 边界说明</h2>
      <div class="guide-grid">
        <div class="guide-box">
          <h3>Industrial HUD（工业科技系列）</h3>
          <ul>
            <li>包含 5 套预设：<code>industrial-hud</code>、<code>emerald-hydro</code>、<code>tactical-amber</code>、<code>dark-glass</code> 与浅色兼容主题 <code>light-glass</code>。</li>
            <li>顶栏使用 <code>TwinHeader</code>（13 款一体式 SVG + 三档光效 + 单向/对称脉冲）。</li>
            <li>面板使用 <code>TwinPanel</code> 边框 <code>P01–P10</code> × 标题 <code>T01–T08</code> 完全解耦组合。</li>
          </ul>
        </div>
        <div class="guide-box">
          <h3>Scientific Pro（现代科研系列）</h3>
          <ul>
            <li>独立浅色设计语言，并非工业风换白；中性浅灰画布 <code>#F5F6F8</code> + 纯白纸面 <code>#FFFFFF</code> + 科研蓝 <code>#245DB5</code>（对比度 6.35:1）。</li>
            <li>顶栏使用纯 DOM/CSS 的 <code>ScientificHeader</code>（<code>SP-H01 / SP-H02 / SP-H03</code>）。</li>
            <li>面板使用 <code>SP-P01..P04</code>（自动跳过工业 SVG），强调色修改实时执行 WCAG AA ≥ 4.5:1 校验。</li>
          </ul>
        </div>
      </div>
    </section>

    <section class="guide-card">
      <h2>3. 生产构建与开发预览隔离</h2>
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
