# 九甸峡 1:1 真实 DEM 大坝与水山材质微调报告（v2）

- **日期**：2026-12-06
- **目标**：根据本地私有目视参考资料（`rubish/jiudianxia_ref/` 中现场照片与卫星近景，仅作目视校准，未复制或嵌入任何受版权保护像素）对九甸峡 `v1` 原型进行结构纠偏、山体材质升级与实时水体仿真升级。
- **验证入口**：`/reservoir/jiudianxia?scene=virtual&terrain=real-dem`（单库「三维调度演示 → 1:1 实景大坝」）

## 1. v1 → v2 核心改进对照

| 维度 | v1 原型 | v2 实景微调版（本版） |
| --- | --- | --- |
| **大坝与泄洪布置** | 左岸坝体开挖 3 孔露天溢洪陡槽（与实景不符） | **全断面跨谷混凝土面板堆石坝**（无切槽割裂坝面），按实景改为**左岸陡峻灰岩山体泄洪洞出口群**（2 孔高程拱形泄洪洞 + 1 孔下层放空排沙底孔） |
| **下游坝面与护坡** | 较暗噪点堆石 + 2 层简化马道 | 浅灰黄灰岩堆石纹理 + **四折之字形混凝土检修马道** + 坝脚环形平台 + 2 条水平排水监测条带 + 右坝肩/厂房背坡贴坡式**格构梁护坡** |
| **右岸取水设施** | 单座灰白矩形取水塔 | **右岸上游 3 塔取水群**（发电进水塔 + 标志性**引洮总干渠取水塔**及配套塔）：多墩式水中塔身、**蓝白竖条女儿墙**、**橙色门机**、蓝色外挂检修梯、跨岸栈桥与沿岩壁库岸公路 |
| **右岸 300 MW 厂房** | 灰混凝土简易长方体 | 实景特征还原：白色主厂房 + **蓝白竖条顶部女儿墙** + 竖向多格窗列 + **蓝色尾水门机** + **6 孔风化混凝土尾水墩**入水 + 米黄 5 层副厂房与竖蓝标识带 + 室外开关站构架 |
| **库岸地标细节** | 无 | 左岸库边检修步道、左坝角小型白色巡逻艇、左岸高崖 7 块贴坡地标牌 |
| **山体与地形材质** | 10 m Sentinel-2 贴图 + 简单亮度乘法（近看偏软） | **世界空间三平面（Triplanar）PBR + 实时 Sobel 法线贴图**（陡崖斜向灰岩层理凹凸 + 缓坡碎石起伏）、**标志性浅灰白灰岩消落带**与湿润毛细水线带、下游卵石浅滩、**1,500 株 3D 实例化高山针叶林/灌丛**（1 次 Draw Call） |
| **水体实时仿真** | 基础 Planar Reflector 正弦波纹 | **物理级高山水库水体着色器**：512×512 真实水深/岸距/峡谷阴影烘焙图 + **Beer-Lambert 光学深度吸收**（近岸浅翡翠绿 → 峡谷深松石青）+ **3 层无缝周期波浪法线贴图** + **Schlick Fresnel 实时平面镜面反射**（1024×640）+ **GGX 日光闪烁高光** + **真实岸线/坝面拍岸微沫**；下游洮河含流速法线与闸门联动白水尾迹；3 孔泄洪洞闸门开启触发**物理抛物线挑流水舌 + 落水雾化水花** |

## 2. 资产与许可合规清单

| 交付文件 | 大小 | 来源与许可 | Git 状态 |
| --- | ---: | --- | --- |
| `frontend/public/models/jiudianxia-dem-v2.glb` | 3.46 MB (53 meshes) | FABDEM v1-2 (CC-BY 4.0) + Sentinel-2 L2A 2026-08-13 (Copernicus 开放许可) + 自研程序化 PBR | gitignored（可由脚本 100% 复现） |
| `frontend/public/reservoir-terrain/jiudianxia-dem-v2-meta.json` | 128.3 KB | 自研结构锚点、洞口喷射矢量与 1,500 植被实例坐标 | 可纳入仓库 |
| `frontend/public/reservoir-terrain/jiudianxia-dem-v2-water-data.png` | 50.7 KB | 基于 FABDEM + Sentinel-2 10 m 水体掩膜计算的 R(水深)/G(岸距)/B(峡谷日照) 数据图 | 可纳入仓库 |
| `frontend/public/textures/virtual-terrain/{rock_face,rocky_terrain}.jpg` | 既有资产 | Poly Haven CC0 1.0（运行时实时生成 Sobel 凹凸法线贴图） | 已纳入仓库 |
| `rubish/jiudianxia_ref/*` | 25 文件 | 仅本地私有目视参考，**未复制/投影/嵌入**至项目代码或资产 | gitignored |

## 3. 可复现构建与验证命令

```powershell
# 1. 生成 v2 地形、2048px 纹理、512px 水深/岸距/阴影数据图与 1,500 植被实例
$env:PATH = "D:\ProgramData\anaconda3\envs\py_tools;D:\ProgramData\anaconda3\envs\py_tools\Library\bin;D:\ProgramData\anaconda3\envs\py_tools\Scripts;" + $env:PATH
D:\ProgramData\anaconda3\envs\py_tools\python.exe reports\jiudianxia-dem-dam-v2\01_prepare_v2_terrain.py

# 2. Blender 5.1 构建 1:1 语义 GLB（jiudianxia-dem-v2.glb）并输出 5 张 Cycles 检视图
& "D:\Program Files\Blender Foundation\Blender 5.1\blender.exe" --background --python reports\jiudianxia-dem-dam-v2\02_build_jiudianxia_dem_v2.py

# 3. 前端类型检查、生产构建、单元测试、依赖许可审计与 Chrome WebGL2 实测
$nvmHome = Join-Path $env:LOCALAPPDATA 'Author Software\nvm'
$env:PATH = "D:\Program Files\nvm\.shim;$nvmHome;$env:PATH"
Set-Location frontend
npm run build
npm test
npm run audit:licenses
node tests/smoke/run-smoke-jiudianxia-dem-dam.mjs
node tests/smoke/run-smoke-jiudianxia-terrain.mjs
```

## 4. 实测验证结果

| 检查项 | 结果 | 实测指标 |
| --- | --- | --- |
| `npm run build` (`vue-tsc` + `vite build`) | **PASS** | 0 TS 错误，6,365 模块打包成功（17.09 s） |
| `npm test` (`vitest run`) | **PASS** | 9 个测试文件 / **150 / 150 通过** |
| `npm run audit:licenses` | **PASS** | 255 个依赖包，0 Copyleft / 0 未声明许可 |
| `run-smoke-jiudianxia-dem-dam.mjs` (Chrome WebGL2) | **PASS** | 0 控制台/页面错误；GLB 3.46 MB + meta + water-data 加载成功；3 孔洞口闸门启闭、挑流喷射、锚定浮窗、晴/雨天气切换通过；RTX 5070 Ti 20 帧采样 **median `7.0 ms` / p95 `7.0 ms` (~144 FPS)** |
| `run-smoke-jiudianxia-terrain.mjs` (旧 DSM 兼容回归) | **PASS** | 0 回归，原有示意地形与 DSM 试点切换完整保留 |

## 5. 已知局限与后续可选微调方向

1. **左岸泄洪洞挑流形态**：当前 3 条抛物线水舌已完整具备洞口启闭、物理抛物线弹道与落水雾化水花；如需更逼真的雾气扩散，后续可追加落水点体积扩散波纹环贴花。
2. **远景天空穹顶**：当前天气系统使用 `FogExp2` 统一天际背景色，尚未加入程序化高山渐变天空盒与飘动积云层（如需仿照 `JD_GSRB_2025` 蓝天白云倒影效果，可在下一轮加装轻量程序化 SkyDome）。
3. **其余 5 座设施**：海甸峡、莲麓一级、古城、吉利、三甲的参考资料已在 `rubish/` 就绪；当前先在九甸峡 `v2` Gate 停下等待人工验收，通过后再决定继续打磨九甸峡或推进「路线 A」与其余站点。
