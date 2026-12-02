# 黄河上游数字孪生工作台

本地验收首页为 `http://127.0.0.1:5180/overview`。进入页面后，OpenLayers 显示从河源至河口镇近邻出口推导的地形汇水区、主干与支流。点地图或名录可定位工程、查看来源和天气。选择「进入三维演示」后才创建 Three.js 场景，返回地图时保留工程选择。

二维和三维复用项目已有的 Industrial HUD 与 TwinUI L01。页面由 TwinStyleScope、TwinLayout、TwinHeader、TwinPanel、TwinMapToolbar 和 TwinSegmented 组成，地图与虚拟坝分别作为场景插槽内容。窄屏使用 L01 自带的可折叠侧栏。

三维场景为原创虚拟峡谷坝。四孔闸门可独立开关，水流与泡沫随闸门变化。相机提供枢纽、库区和下游三个预设，各视角允许小幅旋转与缩放。坝顶管理房、坝段、闸门、泄槽等构件可点选，在右栏查看档案。这套动画用于交互演示，现场遥测、水动力计算和设备控制待接入。

新入口使用 OpenLayers 10.6.1（BSD-2-Clause）；虚拟坝使用项目已有的 Three.js 0.180.0（MIT）。Open-Meteo 当前天气属于气象模型输出，选址以点位或资料范围中心为参照，界面展示北京时间与来源。非商业接口有请求限制，网络或服务不可用时界面允许重试。[Open-Meteo 文档](https://open-meteo.com/en/docs) · [使用条款](https://open-meteo.com/en/terms)

设计参考公开水库态势页面的地图、工程目录、资料来源和视角切换。附图所示的现场设备数值、状态与画面仅作设计参照。[公开同类系统与独立验收](reference-audit.md)

本地 SQLite 包含 619 个子流域、18,218 个河段和 164 条 GDW 候选记录。网页加载同批生成的 GeoJSON 与名录，首批展示 4,802 个河段和 23 处工程。新克隆需在构建前重建，SQLite 生成在 `data-local/upper-yellow-river.sqlite3`。[数据来源与重建命令](data-sources.md)

在 Windows PowerShell 验证本地构建：

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm ci
npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-upper-yellow.mjs
# 需要在浏览器打开时，保持以下预览进程运行
npm run preview -- --host 127.0.0.1 --port 5180 --strictPort
```

浏览器验证覆盖二维延迟加载、名录定位、天气失败恢复、独立开闸与侧栏状态、返回所选设施及手机侧栏。回归截图中的天气来自测试响应。参考核验子代理另外实测 Open-Meteo 回包、地图与三维前进后退、全关及相机预设。界面已按独立审查修复比例尺对比，并增加天气的 15 分钟可见页刷新与失败状态。操作长录像与持续性能采样为 NOT_RUN。

[三维开闸截图](virtual-inspection/spillway-touchdown.png) · [构件验收与浏览器回归](virtual-inspection/README.md)
