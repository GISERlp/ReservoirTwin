# P4 — Cesium / Three.js 双引擎验证（须 P3 Gate）

安装兼容 Cesium/Three，记录版本与许可，使用合法小型测试资源（如 ellipsoid + 程序化几何），无需真实坝模型。完成 SceneHost、Cesium/Three adapters、真实容器尺寸 resize、选中/图层语义事件、飞行/复位和场景切换。WebGPU单独试验，检测实际backend（含fallback），WebGL2可靠运行才是最低要求。禁止同屏深度融合、未经许可下载地形/商用模型、把占位场景当实景。

切换采用可中断任务、目标 ready 交接、失败回退、来源相机状态保存、资源销毁；同一时刻只允许必要渲染。视角匹配以未来实际地理锚点为前置条件。连续切换至少20次并采集控制台/内存/RAF/资源释放证据；本机真实GPU复测。截图/录像及引擎接口文档，通过 Gate 后 STOP。
