# 九甸峡 Three.js 接入

入口为 `/overview?map=taohe&model=jiudianxia`。也可在洮河设施地图选中九甸峡，从资料栏进入模型。查看器使用滚轮缩放、拖动旋转和两个预设视角。视图采用本地坐标，现场地理配准待核。关闭模型视图时释放其 WebGL 资源。

Web 资产使用材质第二版 `material_refined/jiudianxia_material_refined.blend`。颜色烘焙到 GLB 内嵌贴图，粗糙度以常量导出。Blender 程序凹凸和灯光尚未烘焙，浏览器效果为近似呈现。地形沿用授权的 Copernicus GLO-30 DSM，参考截图仅作目视对照，未进入贴图。新增 Three.js 0.180.0 和 TypeScript 类型 0.180.0，均为 MIT。

前端只有一个发布模型 `frontend/public/models/jiudianxia-current.glb`，大小 3.78 MB。Git 忽略生成的 GLB。旧的自动保存备份已移至阶段目录下的 `_process_backups`，文件名前缀 `initial`、`review_v2` 和 `review_v3` 对应原来的目录。各阶段工程源文件及其复现记录留在原处。

从仓库根目录在 Windows PowerShell 复现。

```powershell
& 'D:\Program Files\Blender Foundation\Blender 5.1\blender.exe' -b --python-exit-code 1 -P frontend/scripts/export-jiudianxia.py
if ($LASTEXITCODE -ne 0) { throw '模型生成失败' }
Set-Location frontend
npm ci
npm run build
if ($LASTEXITCODE -ne 0) { throw '构建失败' }
node tests/smoke/run-smoke-jiudianxia.mjs
```

浏览器回归输出 `three-smoke.json` 以及两个视角截图。交互性能录像与长时 FPS 采样为 NOT_RUN。
