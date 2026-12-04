# 虚拟枢纽自由观察验收

枢纽、库区、下游预设可直接跳转。「复位」回到最近选择的预设。鼠标左键拖动可完整环绕并改变俯仰，右键拖动可水平平移，滚轮可缩放。触屏支持单指环视、双指平移和捏合缩放。短按仍可点选模型构件，拖动会保留已选构件。

三个预设共用同一观察范围。相机围绕观察中心的距离为 76 至 730 个场景单位。平移受坝区范围约束。接近地表、水面或坝顶时，实际镜头平滑抬升。外围以更粗的三角网延续地形和水道，远景统一融入雾色。低角度斜看时近处山体仍会自然遮挡坝身，可抬高俯仰或点复位。

Chrome 回归验证了右键平移、左键环视、构件选择保留、预设复位和放水。在 1600 × 960 静态场景测试中，中央取景区域有 75% 的采样像素在平移后明显变化，环视后为 88%，复位后恢复原画面。本机 GPU 短采样 13 帧，间隔中位数 6.9 ms。天气使用测试响应。 [回归结果](browser-verification.json) · [环视截图](free-orbit.png) · [拉远截图](wide-view.png)

独立验证用 1920 × 900 与 2280 × 900 多次拉远、横移及转向，两种宽屏均未看到上一版本的悬空地形边缘或直切水道。390 × 844 触摸仿真确认单指环视和双指平移。真机触屏、跨浏览器与长时间性能为 NOT_RUN。 [桌面与触屏对照](desktop-and-touch.jpg) · [超宽屏取景](ultrawide-orbit.jpg)

Windows PowerShell 复验

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
if ($LASTEXITCODE -ne 0) { throw '构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-upper-yellow.mjs
```

构建、148 项单元测试及浏览器回归通过。操作录像保存在本目录的本地文件 `free-camera-review.mp4`。
