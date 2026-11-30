# 04 前端技术与工程架构

## 1. 技术栈（选型已讨论，版本待 P0 实测）

| 层 | 技术 | 决策 |
|---|---|---|
| 基础 | Vue 3、TypeScript、Vite、Vue Router、Pinia | 核心 |
| UI | TwinUI（自研公共层）、Element Plus | 通用交互采用成熟控件；统一工业HUD主题 |
| 大屏装饰 | DataV Vue3 社区版 `@kjgl77/datav-vue3` 候选、自定义 CSS/SVG | 按需验证；只在适配层使用，可替换；不依赖整个GoView |
| 图表 | Apache ECharts、vue-echarts | 单一图表引擎；主题和 preset 封装；版本组合 P0 检查 |
| 动效 | CSS、Vue Transition、GSAP（许可/版本待核） | 简单 CSS 优先；GSAP 用于复杂时间线，不重复造引擎 |
| 图标 | lucide-vue-next / 自绘水利 SVG | 线性工业图标；遵守许可 |
| GIS | CesiumJS（WebGL2） | 流域及库区，GIS坐标与数据底板 |
| 精细三维 | Three.js（WebGL2基础，WebGPU/TSL可选试验） | 大坝、设施、闸门、水体与泄洪视觉效果 |
| 工具 | VueUse、proj4、Turf.js | 按需，不必一开始引入 |
| 实时 | REST API + SSE或WebSocket，Fetch/Axios封装 | P6真实接入，先定义契约 |
| 视频 | WebRTC / HLS（hls.js） | 视甲方源协议/网关能力，RTSP通常需服务端转码/转封装；不在浏览器直接读RTSP |
| 后端 | Spring Boot 3、Java21、PostgreSQL/PostGIS、Nginx | 后续阶段；不先搭微服务 |
| 测试 | Vitest、Playwright、vue-tsc、Vite build | 必须有真实结果 |

不强制同时使用 Naive UI；不直接嵌入 GoView 编辑器，不引入 UE5。初期不为 WebGPU 阻塞开发；检测实际 backend，不能把 fallback 误报为 WebGPU。ECharts 6 / Vue ECharts 8 是之前讨论的候选组合而非锁定版本，先验证 peer deps。若 CSS/SVG 足以还原边框则无需安装 DataV。若项目当前已有不同且兼容的依赖版本，不做无理由升级。

## 2. 目录建议

```text
ReservoirTwin/
  frontend/
    src/
      app/router/             # 两条正式业务路由，开发入口可选
      views/                  # BasinOverview, ReservoirTwin
      twin-ui/                # 不含任何具体水库业务
        components/           # panel/header/metric/table/tag/controls...
        layouts/              # slots-driven layout templates
        charts/               # echarts presets, themes, wrapper
        themes/               # tokens, CSS variables
        animations/           # UI-only motions, lifecycle
        icons/                # licensed icons and originals
        gis/                  # engine-agnostic map controls
        composables/
        index.ts
      playground/             # TwinUI Studio / animation lab
      modules/                # basin, reservoir, monitoring, video, simulation
      engines/cesium/
      engines/three/
      core/scene/             # scene controller, adapters, transitions
      core/coordinates/
      core/realtime/
      stores/                 # page, selection, monitoring, simulation
      services/               # mock and future API, media adapters
      types/
      styles/
    tests/
    public/                   # only approved small demo assets
  experiments/                # optional isolated GPU trials
  docs/
  AGENTS.md
  README.md
```

Backend、datasets、pipelines、deploy、tools 等实际需要再创建。避免生成几十个没有内容的目录和空壳业务组件。TwinUI 首先是 `frontend/src/twin-ui` 内部库，公共导出通过 `index.ts`。稳定后再抽取独立 repo `GISERlp/TwinUI`、私有 npm/workspace 包（暂定名 @giserlp/twin-ui；未注册/发布）。不强制迁移 AnyBasin/EcoTwin。Studio 与真实页面共用源码，禁止复制两套不同组件。

## 3. 依赖方向与可测试边界

```mermaid
flowchart TD
 V[业务页面 / 路由] --> M[业务模块]
 M --> UI[TwinUI 公共组件]
 M --> API[API services / Pinia domain state]
 V --> SC[SceneHost / SceneController]
 M --> SC
 UI --> BASE[CSS/SVG / Element Plus / ECharts / motion]
 SC --> CA[Cesium adapter]
 SC --> TA[Three adapter]
 ST[Studio] --> UI
```

TwinUI 只能从 Props 接受数据和状态，Slots 放内容，Emit 表达意图；不直接读业务 store / reservoir API / 引擎实例。引擎不导入业务页面；协调层消费标准接口，处理地图点击、定位、选中状态等。Charts wrapper 统一初始化、resize、setOption与dispose，单组件不创建第二套全局图表状态。业务模式、空间场景、时间模式独立管理；不要全局 event bus 泛滥。`schemas/contracts.example.ts` 是接口草案，按 P0/P4 实际验证调整。

## 4. 场景切换与坐标

Cesium 运行地理场景；Three.js 使用局部工程坐标，模型需提供锚点、单位、轴向、高程基准（真实资产接入时验证）。不得凭效果图猜测 WGS84/ENU 变换。SceneHost 默认同一时刻一个主动渲染场景；切换流程：记录来源相机/选择状态→取消旧加载→准备目标资源→标记真实就绪→执行遮罩/淡入与相机匹配→释放旧场景资源或按有限缓存策略保留→失败回退。避免双全速 render loop；显式销毁 Cesium Viewer、Three renderer/geometry/material/texture、事件及 rAF。对照实际场景截图及内存采样验证。

全局坐标转换只在 adapters/core 处理，公共地图工具发出如 zoomIn、resetView、toggleLayer、selectFeature 等语义事件，不直接引用 Cesium API。UI 转场可复用，真实飞行由引擎负责。视角匹配仅在坐标和资产验证后才承诺。

## 5. 数据边界

数据来源、观测时刻、接收时刻、单位、质量标记、设备/水库 ID 明确。DEMO 与真实数据分开 adapter，线上不默认启用 mock。历史查询、实时订阅和虚拟仿真分离。实时缺失不补0，不将缓存冒充实时；真实数据不写入仿真或反向覆盖，只有显式初始化快照。未来后端接口及权限另行设计，当前用 mock data fixtures 实现可复现 UI，不用随机伪造实时观测。视频 demo 使用经授权本地媒体或纯占位。
