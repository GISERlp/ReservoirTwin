<script setup lang="ts">
import { Info } from '@lucide/vue'
import { REVIEW_STATUS_META } from '@twin-ui'
import type { StudioComponentEntry } from '../catalog/types'

export interface ApiDocTableProps {
  entry: StudioComponentEntry
}

defineProps<ApiDocTableProps>()
</script>

<template>
  <div class="api-doc" data-testid="studio-api-doc">
    <!-- Metadata & Compatibility Strip -->
    <div class="api-meta-grid">
      <div class="api-meta-box">
        <span class="api-meta-label">导出组件</span>
        <code>{{ entry.component }}</code>
      </div>
      <div class="api-meta-box">
        <span class="api-meta-label">评审状态</span>
        <span class="api-status-pill" :class="`api-status-pill--${entry.reviewStatus.toLowerCase()}`">
          {{ REVIEW_STATUS_META[entry.reviewStatus].label }}
        </span>
      </div>
      <div class="api-meta-box">
        <span class="api-meta-label">兼容系列</span>
        <span>{{ entry.compatibleFamilies.map((f) => (f === 'scientific-pro' ? 'Scientific Pro' : 'Industrial HUD')).join(' / ') }}</span>
      </div>
      <div class="api-meta-box">
        <span class="api-meta-label">支持主题</span>
        <span>{{ Array.isArray(entry.compatibleThemes) ? entry.compatibleThemes.join(' / ') : entry.compatibleThemes }}</span>
      </div>
    </div>

    <!-- Props -->
    <section class="api-block">
      <h4>Props 参数</h4>
      <div class="api-table-wrap">
        <table class="api-table">
          <thead>
            <tr>
              <th style="width: 22%">属性名</th>
              <th style="width: 30%">类型</th>
              <th style="width: 15%">默认值</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="prop in entry.api.propsTable" :key="prop.name">
              <td><code>{{ prop.name }}</code></td>
              <td><code class="api-type">{{ prop.type }}</code></td>
              <td><code>{{ prop.defaultVal }}</code></td>
              <td>{{ prop.desc }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Events -->
    <section v-if="entry.api.eventsTable.length" class="api-block">
      <h4>Events 事件</h4>
      <div class="api-table-wrap">
        <table class="api-table">
          <thead>
            <tr>
              <th style="width: 26%">事件名</th>
              <th style="width: 30%">回调参数</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="ev in entry.api.eventsTable" :key="ev.name">
              <td><code>{{ ev.name }}</code></td>
              <td><code class="api-type">{{ ev.payload }}</code></td>
              <td>{{ ev.desc }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- Slots -->
    <section v-if="entry.api.slotsTable.length" class="api-block">
      <h4>Slots 插槽</h4>
      <div class="api-table-wrap">
        <table class="api-table">
          <thead>
            <tr>
              <th style="width: 26%">插槽名</th>
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="sl in entry.api.slotsTable" :key="sl.name">
              <td><code>#{{ sl.name }}</code></td>
              <td>{{ sl.desc }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- TypeScript Declarations -->
    <section v-if="entry.api.typeDecls.length" class="api-block">
      <h4>TypeScript 类型声明</h4>
      <pre class="api-types-pre"><code>{{ entry.api.typeDecls.join('\n') }}</code></pre>
    </section>

    <!-- Usage Restrictions & Notes -->
    <section v-if="entry.api.restrictions.length" class="api-block">
      <h4>使用注意与限制</h4>
      <ul class="api-notes">
        <li v-for="(note, idx) in entry.api.restrictions" :key="idx">
          <Info :size="14" aria-hidden="true" />
          <span>{{ note }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.api-doc {
  display: flex;
  flex-direction: column;
  gap: 18px;
  color: #0f172a;
}

.api-meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.api-meta-box {
  padding: 10px 12px;
  border-radius: 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12.5px;
}

.api-meta-label {
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
}

.api-meta-box code {
  font-family: var(--twin-font-mono);
  font-weight: 600;
  color: #245db5;
}

.api-status-pill {
  display: inline-flex;
  align-self: flex-start;
  padding: 1px 8px;
  border-radius: 4px;
  font-size: 11.5px;
  font-weight: 600;
}

.api-status-pill--approved {
  background: #e8f5ed;
  color: #16734a;
}

.api-status-pill--reviewing {
  background: #fff4db;
  color: #955b12;
}

.api-status-pill--candidate {
  background: #e8f0fc;
  color: #245db5;
}

.api-block h4 {
  margin: 0 0 8px;
  font-size: 13.5px;
  font-weight: 600;
  color: #0f172a;
}

.api-table-wrap {
  border: 1px solid #e2e8f0;
  border-radius: 6px;
  overflow-x: auto;
}

.api-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12.5px;
}

.api-table th,
.api-table td {
  padding: 8px 12px;
  text-align: left;
  border-bottom: 1px solid #eef2f6;
}

.api-table tr:last-child td {
  border-bottom: 0;
}

.api-table th {
  background: #f8fafc;
  color: #475569;
  font-weight: 600;
}

.api-table td {
  color: #334155;
}

.api-table code {
  font-family: var(--twin-font-mono);
  font-size: 11.5px;
  color: #245db5;
}

.api-table code.api-type {
  color: #0f766e;
}

.api-types-pre {
  margin: 0;
  padding: 12px 14px;
  border-radius: 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-family: var(--twin-font-mono);
  font-size: 12px;
  line-height: 1.55;
  color: #1e293b;
  overflow-x: auto;
}

.api-notes {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.api-notes li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 12.5px;
  color: #334155;
}

.api-notes svg {
  color: #245db5;
  margin-top: 2px;
  flex-shrink: 0;
}

@media (max-width: 1100px) {
  .api-meta-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
