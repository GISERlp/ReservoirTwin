# 三维场景布局、设施与天气验收

## 左下角闸门控制

现有 TwinUI L01 左栏底部用 `TwinPanel` 管理四孔闸门。各孔状态随按钮更新，「全关」可一次关闭。画面中央集中显示预设视角。窄屏先展开左侧面板，控制区下方留出底部导航空间。

## 构件浮窗

点选场景中的构件时，在点选位置旁显示名称、用途和演示状态。定位使用构件上的三维点，转动相机或闸叶时随之移动。点空处、关闭按钮或按 Esc 可收起。右侧工程档案和库区天气继续独立显示。 [管理房浮窗](house-popover.png) · [闸门浮窗](gate-popover-open.png) · [窄屏浮窗](house-popover-mobile.png)

## 坝体与周边设施

虚拟坝顶由 36 提到 44 个场景单位，坝顶至下游水面的高度约增加 24%。调整了闸门、门槛、上游水面和坡脚衔接。新增三处可点选示意设施，包括库侧取水塔与检修栈桥、下游水文监测站、生态补水出口。 [取水塔浮窗](intake-popover.png) · [新坝开闸](spillway-touchdown.png)

## 手动天气

左栏「场景天气」支持晴天、阴天、雨天和雾天。切换会改变三维光照、天空、能见度和水面反射，雨天显示雨线。右侧库区天气仍使用其数据源，浏览器回归对天气网络请求使用测试响应。 [雨天截图](rain-scene.png) · [雾天截图](fog-scene.png)

## 复验

在 Windows PowerShell 执行。

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-upper-yellow.mjs
```

生产构建、150 项单元测试和 Chrome 回归通过。回归在 390 × 844 视口验证浮窗可读、单孔开闸及「全关」。桌面验证切换三种天气后回到晴天，三维画面恢复。短采样 13 帧，帧间隔中位数为 6.9 ms。跨浏览器与长时间性能为 NOT_RUN。操作录像保存在本目录的本地文件 `scene-controls-review.mp4`。 [Chrome 回归记录](browser-verification.json) · [窄屏控制区](mobile-scene-controls.png)
