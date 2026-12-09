# ReservoirTwin 静态资产管理与多站点三维逻辑架构评估报告

> **评估日期**：2026-12-09（结合海甸峡 1:1 实景建模落地同步完成架构审计与第一阶段解耦改造）

## 1. 总体结论

**原有架构在“单座示范水库（九甸峡）”阶段足够轻便，但在进入“多座真实水库批量建模（海甸峡 → 莲麓 → 古城 → 吉利 → 三甲 → 黄河干流梯级）”以及未来生产部署阶段时，存在明显的结构性瓶颈。**

本次已在**零破坏九甸峡既有 Gate 与 TwinUI 独立边界**的前提下，落地了**第一阶段核心解耦（元数据驱动多站点引擎 + 自包含场景目录 + 统一资产根 URL 解析器）**，并规划出第二阶段（外部静态托管与压缩流水线）的清晰演进路线。

---

## 2. 原有静态资产与三维场景架构的 6 大问题诊断

| # | 问题维度 | 原状表现 | 多站点扩展后的风险 |
| --- | --- | --- | --- |
| 1 | **引擎与单站点强耦合** | `jiudianxiaDemScene.ts`（1,711 行）把通用 PBR/水体/天空盒渲染引擎与九甸峡专属 URL、相机坐标、碰撞盒、构筑物、闸门写死在一起；`VirtualDamPreview.vue`、`SingleReservoirWorkspace.vue`、`basinCatalog.ts` 四处散布 `if (id === 'jiudianxia')` | 每增加一座真实建模水库就要复制上千行代码或打满 `if/else` 补丁，维护成本呈 $O(N)$ 爆炸 |
| 2 | **单库资产割裂存放且 Git 状态分裂** | 同一座九甸峡的 5 个绑定文件被拆散在 `public/models/`（`.glb`，被 `.gitignore` 忽略）与 `public/reservoir-terrain/`（`meta.json`/`geo-splat.png`/`water-data.png`/`foliage.bin`，被 Git 跟踪）两处 | ① 克隆仓库后 `meta.json` 存在但 `.glb` 缺失，运行即 404 回退且无清单校验；② 资产迁往对象存储/Nginx 时需跨多目录同步 |
| 3 | **前端打包目录 `public/` 与重型三维资产混放** | Vite `npm run build` 会无差别把整个 `public/` 复制进 `dist/`（当前已含 Cesium 静态文件 ~40 MB + 两座水库 GLB ~13.3 MB + 历史旧白模 3.78 MB + 贴图 3.9 MB ≈ **62 MB**） | 扩至 6～23 座水库（每座 6～12 MB）后，`dist/` 会膨胀至 **200–400 MB+**，每次前端微小改字重新部署都要重传数百 MB 不变的三维二进制 |
| 4 | **缺乏统一资产根路径抽象** | `import.meta.env.BASE_URL + '...'` 散落在 8 个业务与引擎文件中 | 未来按 `docs/CODEX_DELIVERY_AND_BACKEND_ARCHITECTURE.md` 切至独立 Nginx `/assets/*` 或 MinIO 对象存储时，需要全仓手工替换 |
| 5 | **历史过渡资产滞留生产目录** | `public/models/jiudianxia-current.glb`（3.78 MB 旧白模）与 `public/reservoir-terrain/jiudianxia.json`（127 KB 旧 DSM 试点）仍留在 `public/`，但正式业务路由已完全切换为 1:1 实景 DEM 模型，仅被早期回归烟测引用 | 长期占用构建与发布体积，且容易让后续开发者误用过时资产 |
| 6 | **缺少资产版本哈希与几何/纹理压缩** | `public/` 资产不经过 Vite 内容哈希；GLB 未启用 Draco/Meshopt 几何压缩与 KTX2/WebP 纹理压缩 | 同一文件名覆写更新时浏览器缓存易拿到“旧 Splat 配新 GLB”；公网或弱网切换站点首屏等待偏长（启用 Draco + WebP 通常可压缩 **60%–75%**） |

---

## 3. 已落地的第一阶段架构升级（本次已实施并通过全量验证）

为保证既有九甸峡验收脚本 100% 零回归，同时让海甸峡及后续全部站点走上干净、可扩展的新轨道，本次实施了 4 项低侵入高收益升级：

1. **统一静态资产解析器 `src/app/frontend/src/config/assetBase.ts`**：
   - 收口全部 8 处散落的资源请求（流域 GeoJSON、水库目录、CC0 共享 PBR 贴图、1:1 实景 GLB/Meta/Splat/Water/Foliage、旧 DSM）。
   - 默认走本地 Vite `BASE_URL`（零配置开箱即用）；生产或本地联调独立静态资产服务时，只需配置环境变量 `VITE_ASSET_BASE_URL=http://127.0.0.1:8089/assets/`（或生产 Nginx `/assets/`、MinIO CDN），**前端业务与引擎代码零修改**。
2. **元数据驱动的通用实景引擎 `src/app/frontend/src/engines/three/realDemDamScene.ts`**：
   - 将九甸峡 1,711 行渲染内核升级为站点无关的通用引擎：相机预设、构筑物聚焦视角、轨道半径、防穿模碰撞包络、水体参数、山体 PBR 色调混合系数全部由各站 `scene.meta.json` 驱动。
   - 同时支持两种泄洪物理视觉模式：`tunnel-jet`（九甸峡左岸泄洪洞抛物线挑流）与 `spillway-chute`（海甸峡 5 孔泄洪/冲沙闸充气白水泄槽瀑布）。
   - 保留 `jiudianxiaDemScene.ts` 作为薄封装向后兼容层，零破坏既有单测与烟测。
3. **声明式多站点注册表 `src/data/realSceneRegistry.ts` + 清单 `public/scenes/manifest.json`**：
   - 彻底消除 `VirtualDamPreview.vue`、`SingleReservoirWorkspace.vue`、`UpperYellowWorkspace.vue` 与 `basinCatalog.ts` 中的 `if (id === 'jiudianxia')` 硬编码。
   - 后续新增第 3 座水库（如莲麓一级）只需：**① 放入自包含目录 `scenes/lianlu/`；② 在 `realSceneRegistry.ts` 与 `scenes/manifest.json` 各登记 1 条记录**，无需改动任何视图组件或三维引擎。
4. **自包含站点资产包规范 `public/scenes/<siteId>/`（海甸峡率先落地）**：
   ```text
   public/ (未来可直接整目录同步至独立 Nginx :8089 或 MinIO bucket)
   ├── basin-data/                # 流域级矢量与工程名录
   ├── textures/virtual-terrain/  # 跨站点共享 CC0 PBR 贴图包（仅存一份，全库复用）
   └── scenes/
       ├── manifest.json          # 全局实景资产总索引（含版本、路径、闸孔数与状态）
       └── haidianxia/            # 单站点完全自包含目录
           ├── scene.meta.json
           ├── model.glb
           ├── geo-splat.png
           ├── water-data.png
           └── foliage.bin
   ```

---

## 4. 推荐的第二阶段演进路线（待接入第 3+ 座站点或启动后端 T1 时实施）

1. **彻底分离“前端代码包”与“重型空间静态资产源”（强烈建议在接入第 3–4 座水库前完成）**：
   - 参照本机 EcoTwin Wetland（Nginx `:8088` 托管 `/models/` `/dem/`）及 `docs/CODEX_DELIVERY_AND_BACKEND_ARCHITECTURE.md` 规划，在仓库外或独立 `assets-store/` 目录由本地 **Nginx（建议端口 `8089`，严格避让已占用 `80` / `8080–8088`）** 或 **MinIO** 托管 `scenes/`、`basin-data/` 与 `textures/`。
   - 前端构建产物 `dist/` 从此仅保留 JS/CSS 与轻量壳层（< 8 MB，含需按需配置的 Cesium 静态文件），不再夹带任何几十～几百 MB 的 `.glb` 模型与地形数据；通过 `.env.production` 中的 `VITE_ASSET_BASE_URL=/assets/` 经 Nginx 同域反代即可零跨域访问。
2. **统一九甸峡目录与清理历史死资产**：
   - 将九甸峡 v3 从旧拆分路径（`models/jiudianxia-dem-v3.glb` + `reservoir-terrain/jiudianxia-dem-v3-*`）迁入统一的 `scenes/jiudianxia/`，同步更新 `run-smoke-jiudianxia-dem-dam.mjs`。
   - 确认不再需要旧白模与旧 DSM 烟测后，移除 `models/jiudianxia-current.glb`（3.78 MB）、`jiudianxiaScene.ts` 与 `reservoir-terrain/jiudianxia.json`，消除冗余资产。
3. **资产版本号与压缩流水线（Draco + WebP/KTX2 + SHA-256 校验脚本）**：
   - 在 Blender 导出或 `gltf-transform` 后处理阶段开启 **Draco 网格压缩**（Blender 5.1 已内置 `extern_draco.dll`！前端仅需给 `GLTFLoader` 挂载本地托管的 `DRACOLoader` WASM 解码器），预期可将 `jiudianxia`（7.77 MB）与 `haidianxia`（5.54 MB）直接压至 **1.8–2.6 MB**，加载速度提升 3 倍。
   - 在 `scenes/manifest.json` 与 `scene.meta.json` 中为每个二进制文件附带 `version` / `sha256` 校验与查询串（如 `model.glb?v=20261209`），实现 Nginx 长期强缓存（`Cache-Control: public, max-age=31536000, immutable`）且更新零脏读；同时提供一个 `npm run verify:assets` 启动前自检脚本，缺失 `.glb` 时立即提示对应重建命令。
4. **资产目录动态化（对接后端 `T3/T4`）**：
   - 当后端 `catalog.dim_spatial_asset` 与 `GET /api/v1/reservoirs/{id}/assets/3d` 就绪后，仅需把 `realSceneRegistry.ts` 的数据源替换为后端 API 响应（保留本地静态清单作离线 fallback），整套前端 Three.js 引擎与 UI 无需二次重构。
