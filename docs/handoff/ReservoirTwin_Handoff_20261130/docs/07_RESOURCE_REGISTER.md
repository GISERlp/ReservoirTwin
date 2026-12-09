# 07 技术与设计资源登记（供核查，不是采购/授权结论）

下列为本轮讨论提到的入口或常用官方入口。这里没有重新逐站验证当前可用性、发布版本、许可证变更，也不将官网截图视为可复制的资源包。Antigravity 在 P0 通过实际依赖和官方 LICENSE/文档核验，记录日期、commit/tag及版本。优先自绘 CSS/SVG 和使用有清晰许可的代码。外部设计图片仅限内部评审，不直接商用发布。

| 资源 | URL | 用途 |
|---|---|---|
| Vue | https://vuejs.org/ | 框架 |
| Vite | https://vite.dev/ | 构建 |
| Pinia | https://pinia.vuejs.org/ | 状态 |
| Element Plus | https://element-plus.org/zh-CN/ | 通用控件、暗色主题 |
| DataV Vue3 社区候选 | https://github.com/vaemusic/datav-vue3 | SVG边框装饰，核对实际npm包与源码对应 |
| DataV 社区文档 | https://datav-vue3.netlify.app/ | 组件示例 |
| GoView | https://github.com/dromara/go-view | 大屏布局/组件参考，不作为底座 |
| Naive UI | https://www.naiveui.com/ | 备选通用UI，不与Element Plus混用 |
| ECharts 官方案例 | https://echarts.apache.org/examples/zh/index.html | 真实图表配置参考 |
| ECharts 样式 | https://echarts.apache.org/handbook/zh/concepts/style/ | 样式与主题 |
| Vue ECharts | https://github.com/ecomfe/vue-echarts | Vue封装，核对版本 |
| Grafana | https://play.grafana.org/ | 工业监测图表视觉参考，不复制源码/品牌 |
| Lucide | https://lucide.dev/icons/ | 图标参考 |
| GSAP | https://gsap.com/ | 动画与时间线，核对实际适用许可 |
| CesiumJS | https://cesium.com/platform/cesiumjs/ | GIS引擎，底图/地形服务许可另核 |
| Three.js | https://threejs.org/ | 精细场景、WebGPU/TSL能力验证 |
| VueUse | https://vueuse.org/ | 通用 hooks |
| Storybook | https://storybook.js.org/ | 可选组件开发文档 |
| EasyV | https://easyv.cloud/ | 国内大屏风格参考 |
| shadcn-vue | https://www.shadcn-vue.com/ | 现代交互视觉参考 |
| Kepler.gl | https://kepler.gl/ | GIS交互参考 |
| 即时设计 | https://js.design/ | 大屏元素灵感 |
| Dribbble | https://dribbble.com/search/digital-twin-dashboard | 数字孪生视觉作品 |
| Behance | https://www.behance.net/ | 完整UI案例 |

R01–R05 是用户在对话中选择并重新上传的参考图，实际图像已随包提供；仅凭截图不能确认全部原始网页/作者/许可证。R02 明确展示 `dv-border-box-11`，R05 为 Grafana 风格监测截图，R03 为 Vue3 可视化大屏图（带来源水印）；不得擅自清除水印、复制专有设计文件或宣称商用授权。对任何外部代码/素材的实际使用填写 `reports/ASSET_LICENSE_TEMPLATE.md`。

既有项目可参考 `GISERlp/anybasin`、`GISERlp/ecotwin-wetland`。此前对其仓库检查涉及不同分支与依赖，不能假定当前 default branch 含历史所有模块；需在实际工作环境再核实。AGPL 风险的 OpenFloodLab vendor 不进入当前交付代码。
