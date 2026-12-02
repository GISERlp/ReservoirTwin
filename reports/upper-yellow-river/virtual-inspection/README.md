# 虚拟枢纽出流、视角与构件验收

## 出流与消能区

用半透明水幕表现闸口出流，沿泄槽增加不规则扰动。水幕在下游水面附近渐隐，泡沫从落水点散开。Chrome 实测二号闸启闭独立，其余三孔保持关闭。出流为视觉动画。启闭与房屋点选录像保存在本目录的本地文件 `gate-and-component-review.mp4`。 [放水截图](spillway-touchdown.png)

## 视角限制

保留枢纽、库区、下游三个预设。每个预设固定观察目标，禁用自由平移与鼠标指向缩放，支持小幅旋转，镜头距离限制在预设的 90% 至 112%。在 1920 × 900 宽屏对三个预设分别施加大幅缩放和拖拽，六张画面均未出现原截图中的悬空地形边缘。窄屏会裁切部分外围构件，可用构件列表查看。 [宽屏对照图，左至右为枢纽、库区、下游，上远下近](camera-extremes.jpg)

## 构件档案

可点选 13 个构件，包括管理房、坝顶交通平台、左右坝段、四孔闸门、四条泄槽和下游消能区。选中时模型描边高亮，原 TwinUI 右栏显示名称、类别与用途。闸门档案随演示开关更新。Chrome 验证了直接点击房屋和从列表选择闸门两条路径。模型和构件条目均为示意。 [管理房点选截图](service-house-inspection.png)

## 复验

Windows PowerShell

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-upper-yellow.mjs
```

构建、147 项单元测试和 Chrome 回归通过。Chrome 在本机 NVIDIA GPU 上采样 13 帧，帧间隔中位数为 7 ms。回归中的天气使用测试响应。跨浏览器、跨设备和长时段性能为 NOT_RUN。 [Chrome 回归记录](browser-verification.json)
