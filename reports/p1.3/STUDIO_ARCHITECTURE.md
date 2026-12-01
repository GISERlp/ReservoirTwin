# TwinUI P1.3 · Studio 双系列开发者中心信息架构文档

- **基线提交**：`9294f1f`（`feature/p1.2-scientific-pro`）
- **开发分支**：`feature/p1.3-studio-architecture`
- **架构目标**：将内部组件验收展厅重构为「一个组件库，两大平级设计系列」的开源开发者组件资源中心，同时零修改 `twin-ui` 底层组件交互逻辑与视觉设计，零影响 ReservoirTwin 正式业务路由与生产构建。

---

## 1. 产品信息架构（平级双系列 × 文档壳层解耦）

```mermaid
flowchart TD
  Root["TwinUI Studio (/dev/twin-ui)"] --> Shell["文档网站壳层 (StudioTopNav + StudioSidebar + StudioSearchModal)"]
  Shell --> HUD["Industrial HUD 工业科技系列<br/>/dev/twin-ui/industrial-hud/:category/:component?"]
  Shell --> SP["Scientific Pro 现代科研系列<br/>/dev/twin-ui/scientific-pro/:category/:component?"]
  HUD --> Shared["共享开发者中心基座<br/>ComponentDetailLayout / CodeSnippetViewer / ApiDocTable / ChartGalleryView / SeriesOverviewView / ThemeWorkshopView / GuidesView"]
  SP --> Shared
  Shared --> Registry["统一组件注册表 Single Source of Truth<br/>catalog/registry.ts + catalog/apiDocs.ts + catalog/codegen.ts"]
  Registry --> TwinUI["@twin-ui 公共组件库（零复制底层逻辑）"]
```

---

## 2. 路由规划与生产隔离机制

在 [index.ts](file:///D:/a_lp/ReservoirTwin/frontend/src/app/router/index.ts) 中新增 `createDevStudioRoutes`（保留原有 `createDevStudioRoute` 向下兼容），严格受 `import.meta.env.DEV` 静态保护：

| 路由模式 | 作用 | 示例地址 |
| :--- | :--- | :--- |
| `/dev/twin-ui` | 自动规范跳转至默认系列总览 | `/dev/twin-ui/industrial-hud/overview` |
| `/dev/twin-ui/:family` | 进入指定系列总览 | `/dev/twin-ui/scientific-pro/overview` |
| `/dev/twin-ui/:family/:category` | 进入指定系列的语义化分类页 | `/dev/twin-ui/scientific-pro/panels` |
| `/dev/twin-ui/:family/:category/:component` | 直达单个组件详情页或单个图表案例页 | `/dev/twin-ui/scientific-pro/panels/twin-panel`<br>`/dev/twin-ui/scientific-pro/charts/C10` |

- **刷新 / 直达 / 前进后退**：`TwinUiStudioView.vue` 将 `route.params` 作为唯一事实源，与 `router.push` 和浏览器历史记录双向同步。
- **跨系列切换策略**（`resolveFamilySwitchTarget`）：
  1. 优先保持相同分类与对等组件（例如 `TwinHeader` ↔ `ScientificHeader`、`TwinPanel` ↔ `TwinPanel`、图表 `C10` ↔ `C10`）。
  2. 目标系列不支持的独立组件（如 `TwinModuleSwitcher`）自动回退至目标系列 `overview`，并弹出可关闭的明确提示条（`data-testid="studio-fallback-notice"`）。
- **生产构建排除**：`npm run build` 产出的 11 个 `dist/assets` 文件中 0 个 Studio/playground 代码块，生产预览访问 `/dev/twin-ui*` 自动重定向回 `/overview`。

---

## 3. 四层主题与预览状态严格解耦

| 层级 | 职责 | 实现机制 |
| :--- | :--- | :--- |
| **1. Studio 文档网站壳层外观** | 顶栏、搜索框、左侧语义目录、API 表格 | 固定干净浅灰/纯白文档站样式，不随预览主题改变 |
| **2. 当前浏览的设计系列** | `industrial-hud` 或 `scientific-pro` | 由 URL `:family` 驱动并与顶部平级切换器双向联动 |
| **3. 组件实时预览主题** | 预设主题、强调色、切角、不透明度、密度 | 复用 `useTwinTheme()` + `<TwinStyleScope>`，所有展区与主题工坊导出 JSON 100% 同步 |
| **4. 预览测试底板** | 浅灰工作区 / 纯白纸面 / 浅色地图 / 深色地图 / 深空控制台 | `ComponentDetailLayout` 内置 5 档底板切换，独立于组件自身主题 |

**正式业务页面零污染保障**：[TwinUiStudioView.vue](file:///D:/a_lp/ReservoirTwin/frontend/src/playground/TwinUiStudioView.vue) 在 `setup()` 同步阶段调用 `enterIsolatedThemeSession()`（暂停向正式 `localStorage` 写入并快照进入前正式主题），在 `onBeforeUnmount()` 中调用 `exitIsolatedThemeSession()` 完整恢复。实测在 Studio 将 Scientific Pro 改为 `#0F6A68` 后点击 `/overview`，正式业务页面仍保持深色 `industrial-hud`（`#0B1220` / `#00D8FF`）。

---

## 4. 模块化代码目录（重构后）

```text
frontend/src/playground/
├── TwinUiStudioView.vue                 # 285 行轻量路由/会话编排器（原 795 行）
├── catalog/
│   ├── types.ts                         # 统一类型契约
│   ├── categories.ts                    # 15 个双系列共享语义分类与路由构造器
│   ├── registry.ts                      # 55 项组件注册表 + 跨系列切换解析 + 全局搜索索引
│   ├── apiDocs.ts                       # 26 个底层组件的颗粒度独立 API 工厂
│   └── codegen.ts                       # 实时参数同步的调用片段 & 完整可编译 SFC 生成器
├── shell/
│   ├── StudioTopNav.vue                 # 简洁文档顶栏 + 全局搜索入口 + 双系列平级切换
│   ├── StudioSidebar.vue                # 注册表驱动的语义侧栏 + 多组件二级子菜单
│   └── StudioSearchModal.vue            # Ctrl+K 全局搜索（中文名/组件名/样式名/编号）
├── shared/
│   ├── ComponentDetailLayout.vue        # 通用组件详情框架（面包屑/预览/参数栏/代码/API）
│   ├── CodeSnippetViewer.vue            # 调用片段 / 完整 SFC / 扩展代码三态切换与复制
│   ├── ApiDocTable.vue                  # Props / Events / Slots / TypeScript / 兼容与限制
│   ├── SeriesOverviewView.vue           # 系列总览着陆页
│   ├── ChartGalleryView.vue             # ECharts 风格缩略图总览 + 单图详情（三维度正交）
│   ├── GuidesView.vue                   # 接入与作用域隔离开发指南
│   └── ThemeWorkshopView.vue            # 主题工坊 + 实时同步预览 + Token + JSON 导出
├── families/
│   ├── industrial-hud/
│   │   └── IndustrialCategoryView.vue   # 工业系列详情路由分发（100% 保留既有 10 套 Showcase）
│   └── scientific-pro/                  # 彻底拆分原 1501 行 ScientificProShowcase.vue
│       ├── scientificFixtures.ts
│       ├── ScientificCategoryView.vue
│       ├── ScientificWorkbenchesView.vue
│       ├── ScientificHeadersView.vue
│       ├── ScientificPanelsView.vue
│       ├── ScientificDecorationsView.vue
│       ├── ScientificControlsView.vue
│       ├── ScientificMetricsView.vue
│       ├── ScientificTablesView.vue
│       ├── ScientificGisView.vue
│       ├── ScientificTimelineView.vue
│       ├── ScientificSpatialView.vue
│       └── ScientificMotionView.vue
└── sections/                            # 保留 ScientificMapCanvas 与既有工业 HUD 展区
```
