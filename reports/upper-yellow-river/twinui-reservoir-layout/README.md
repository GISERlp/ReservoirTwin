# 九甸峡三维页 TwinUI 布局验收

三维页沿用 TwinUI L01 大屏。左栏依次为水库设施查询、场景控制和闸门控制。场景控制集中管理三个定位视角、视角复位及晴、阴、雨、雾。桌面页眉右侧显示库区气象，窄屏可在右栏查看。右栏保留工程档案，下方为径流监测与历史水位。两项水文序列待接入，现由 `TwinChart` 显示空状态。 [雨天全屏](rain-scene.png)

设施查询按名称和类别筛选本库已有的 16 个示意构件。选择列表项时镜头定位到构件，点击画面中的真实网格也可打开同一个 `TwinFloatingInfoCard`。浮窗沿构件三维定位点跟随相机，在窄屏和侧栏边界自动调整位置。 [搜索定位浮窗](facility-search-popover.png) · [直接点选浮窗](house-popover.png) · [窄屏浮窗](house-popover-mobile.png)

Windows PowerShell 复验

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-upper-yellow.mjs
```

生产构建、150 项单元测试和 Chrome 回归通过。1672 × 941 视口逐项测试了 16 个设施定位，390 × 844 视口验证了搜索、定位、浮窗和一键全关。自动回归的库区天气使用测试响应。GPU 短采样 13 帧，帧间隔中位数 6.9 ms。跨设备性能为 NOT_RUN。操作录像保存在本目录的本地文件 `twinui-layout-review.mp4`。 [Chrome 回归记录](browser-verification.json)
