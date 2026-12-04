# 卫星底图与虚拟坝放水验收

OpenLayers 使用 EOxCloudless 的 Sentinel-2 2025 无云合成影像。流域以半透明填充和描边高亮，工程点继续可选，河网默认关闭。已核验瓦片网络拒绝时的矢量降级和恢复重试。当前接入为本地非商业用途，需遵守署名和许可。[影像访问文档](https://cloudless.eox.at/documentation/usage) · [影像许可](https://cloudless.eox.at/documentation/license)

虚拟峡谷的起伏、岩面、植被和树干接地均更新。地表与岩壁的照片来自 Poly Haven CC0 材质。两片水面各用平面反射，摄像机移动或闸门到位时更新反射，细波纹按时间推进。反射与水面着色在本项目实现，反射渲染复用 Three.js MIT 组件。[地形贴图来源](../../../frontend/public/textures/virtual-terrain/ATTRIBUTION.md) · [Three.js 水面示例](https://threejs.org/examples/#webgl_shaders_ocean) · [Three.js Reflector](https://threejs.org/docs/pages/Reflector.html)

上一版闸叶后的实心暗面遮住闸口，泄槽上的水带又从闸门前方起头。本轮用入流面取代实心暗面。水带起于闸叶后侧，沿泄槽保持在混凝土面以上，到下游水面附近继续延伸并渐隐。四孔仍独立启闭，截图示范只开二号闸。水体与坝体均属虚拟演示模型。

Windows PowerShell 复验：

```powershell
Set-Location 'D:\a_lp\ReservoirTwin\frontend'
npm run build
if ($LASTEXITCODE -ne 0) { throw '前端构建失败' }
npm test
if ($LASTEXITCODE -ne 0) { throw '单元测试失败' }
node tests/smoke/run-smoke-upper-yellow.mjs
```

截图采用天气测试响应。浏览器的帧间隔采样是本机短样本，长时段录制与多设备性能比较为 NOT_RUN。

[全流域卫星图](upper-yellow-overview.png) · [下游放水近景](spillway-touchdown.png) · [库区水面](reflective-reservoir.png) · [Chrome 回归记录](browser-verification.json)
