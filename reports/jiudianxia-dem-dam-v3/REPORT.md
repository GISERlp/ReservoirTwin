# 九甸峡 1:1 真实 DEM 枢纽山体与大气专项升级报告（v3 · 方案 A）

- **日期**：2026-12-06
- **目标**：完整保留 `v2` 已认可的大坝结构、左岸泄洪洞、右岸引洮取水塔群、300 MW 发电厂房与物理水体着色器，按**方案 A**对山体几何、近景崖壁、4 层完整 PBR 材质、高密度植被与物理天空盒进行专项大升级。
- **验证入口**：`/reservoir/jiudianxia?scene=virtual&terrain=real-dem`

## 1. v2 → v3 山体与大气升级对照

| 升级维度 | v2 状态 | v3 方案 A 升级结果 |
| --- | --- | --- |
| **核心地形几何精度** | 10 m 平滑插值网格（40,000 面），30 m 地形轮廓圆滑如面团 | 坝周核心区（±420 m）加密至 **4 m 网格（99,856 面）**，在严格锁定大坝/洞口/厂房/岸线高程的前提下叠加**脊状分形山脊 + 沿坡向各向异性雨水冲沟侵蚀 + 灰岩层状岩阶与垂直岩棱**（`delta_z ∈ [-13.55, +15.00] m`，`std = 3.98 m`） |
| **河滩与坡脚实体岩块** | 无 | 下游洮河卵石浅滩及两岸坡脚嵌入 34 组高细分剥理灰岩块石（`Terrain_HeroCliffs`），复用同一四层三平面岩石 PBR 着色器无缝融接 |
| **山体 PBR 材质体系** | 仅 2 张 CC0 Diffuse + 运行时简易 Sobel 法线，无 Roughness / AO / Height | 引入 **3 套完整 Poly Haven CC0 1.0 摄影测量扫描 PBR 贴图组**（`rock_face` + `rocky_terrain` + `aerial_grass_rock`，MD5 校验齐全，含官方 **Diffuse + 1K Normal GL + 重打包 AO/Roughness/Height**），叠加 **1024×1024 RGBA 地质 Splat 图**（R 曲率 / G 陡崖层理 / B 八方位烘焙峡谷 AO / A 消落带与河滩）实现**硬边界 Height-Blend 三平面渲染** |
| **植被系统** | 1,500 株低模多面体尖锥树，显得稀疏孤立 | 升级为 **10,000 株宽冠多叶簇 Alpha 交叉面片灌丛/松柏群**（136.7 KB 二进制 `jiudianxia-dem-v3-foliage.bin`，单次 `InstancedMesh` Draw Call），继承实景 Sentinel-2 绿色渐变、优先聚生于凹陷冲沟、保留凸出灰岩山脊裸露，并采用半球法线与 `DoubleSide` 背面法线修正消除暗缝，附带微风摇曳 |
| **物理天空与大气倒影** | 单一纯色背景 + 统一雾色 | 新增 **程序化物理高山天空穹顶（`AlpineSkyDome`）**：瑞利高原蓝天渐变 + 米氏太阳光晕 + 缓慢漂移的积云层（随晴/阴/雨/雾 4 工况联动），并由库区 `Reflector` 实时倒映出蓝天白云与青山 |

## 2. 新增资产与许可合规清单

| 资产路径 | 大小 | 来源与许可 |
| --- | ---: | --- |
| `frontend/public/models/jiudianxia-dem-v3.glb` | 7.41 MB (54 meshes) | FABDEM v1-2 (CC-BY 4.0) + 4 m 原创微地貌侵蚀 + Sentinel-2 L2A (Copernicus 开放许可) + 原创建模（gitignored，脚本可复现） |
| `frontend/public/reservoir-terrain/jiudianxia-dem-v3-meta.json` | 7.1 KB | 自研结构与数据路径清单 |
| `frontend/public/reservoir-terrain/jiudianxia-dem-v3-geo-splat.png` | 73.4 KB | 1024×1024 RGBA（曲率 / 崖壁层理 / 8 方位峡谷 AO / 消落带掩膜） |
| `frontend/public/reservoir-terrain/jiudianxia-dem-v3-water-data.png` | 68.6 KB | 512×512 RGB（水深 / 岸距 / 峡谷日照） |
| `frontend/public/reservoir-terrain/jiudianxia-dem-v3-foliage.bin` | 136.7 KB | 10,000 株 Sentinel-2 染色高山植被紧凑 Int16 二进制坐标 |
| `frontend/public/textures/virtual-terrain/*_{nor,arh}.jpg` + `aerial_grass_rock.jpg` | 9 文件合计 ~2.8 MB | Poly Haven 官方 **CC0 1.0**（MD5 校验记录见 `reports/jiudianxia-dem-dam-v3/cc0_pbr_manifest.json` 与 `ATTRIBUTION.md`） |

## 3. 可复现命令与实测结果

```powershell
# 1. 拉取并 MD5 校验 Poly Haven CC0 1.0 PBR 配套贴图
D:\ProgramData\anaconda3\python.exe reports\jiudianxia-dem-dam-v3\00_fetch_cc0_pbr_maps.py

# 2. 生成 4 m 微地貌侵蚀 DEM、1024px RGBA 地质 Splat/AO 图、水深图与 10,000 株植被二进制数据
$env:PATH = "D:\ProgramData\anaconda3\envs\py_tools;D:\ProgramData\anaconda3\envs\py_tools\Library\bin;D:\ProgramData\anaconda3\envs\py_tools\Scripts;" + $env:PATH
D:\ProgramData\anaconda3\envs\py_tools\python.exe reports\jiudianxia-dem-dam-v3\01_prepare_v3_mountain.py

# 3. Blender 5.1 构建 jiudianxia-dem-v3.glb 并渲染 3 张 Cycles 几何检视图
& "D:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python reports\jiudianxia-dem-dam-v3\02_build_jiudianxia_dem_v3.py

# 4. 前端构建、单元测试、许可审计与 Chrome WebGL2 实测
$nvmHome = Join-Path $env:LOCALAPPDATA 'Author Software\nvm'
$env:PATH = "D:\Program Files\nvm\.shim;$nvmHome;$env:PATH"
Set-Location frontend
npm run build
npm test
npm run audit:licenses
node tests/smoke/run-smoke-jiudianxia-dem-dam.mjs
node tests/smoke/run-smoke-jiudianxia-terrain.mjs
```

| 检查项 | 结果 | 实测指标 |
| --- | --- | --- |
| `npm run build` (`vue-tsc` + `vite build`) | **PASS** | 0 TS 错误，6,365 模块构建通过（19.04 s） |
| `npm test` (`vitest run`) | **PASS** | 9 文件 / **150 / 150 通过** |
| `npm run audit:licenses` | **PASS** | 255 依赖包，0 Copyleft / 0 未声明许可 |
| `run-smoke-jiudianxia-dem-dam.mjs` (Chrome WebGL2) | **PASS** | 0 控制台/Shader/页面错误；GLB (7.41 MB) + geo-splat + water-data + 10k foliage.bin 全加载；RTX 5070 Ti 20 帧采样 **median `6.9 ms` / p95 `7.1 ms`（~144 FPS）** |
| `run-smoke-jiudianxia-terrain.mjs` (旧 DSM 兼容回归) | **PASS** | 0 回归 |
