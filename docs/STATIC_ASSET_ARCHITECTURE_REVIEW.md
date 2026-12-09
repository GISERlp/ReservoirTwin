# ReservoirTwin 静态资产管理与多站点三维逻辑架构评估与落地报告

> **评估与改造日期**：2026-12-09（已完成第一阶段逻辑解耦 + 第二阶段静态资产物理分离、九甸峡目录统一、Draco 压缩、SHA-256 版本防缓存与本机 Nginx `:8089` 托管，全链路验证 **PASS**）

## 1. 总体结论

原有架构在“单座示范水库（九甸峡）”阶段足够轻便，但在多座真实水库批量建模（海甸峡 → 莲麓 → 古城 → 吉利 → 三甲 → 黄河干流梯级）与生产部署阶段存在 6 大结构性瓶颈。

目前已在**零破坏九甸峡/海甸峡既有 Gate 与 TwinUI 独立公共层边界**的前提下，**完整落地第一阶段 + 第二阶段架构升级**，实现：
- **前端构建产物 `dist/` 与重型三维空间资产彻底物理分离**（`dist/` 体积由 `36.82 MB` 降至 `14.39 MB`，应用壳仅 `7.62 MB`，`.glb` 残留数 `0`，后续哪怕新增 50 座水库，`dist/` 体积恒定不变）；
- **两座 1:1 实景模型全部统一自包含目录并启用 16-bit Draco 压缩**（九甸峡 `7.41 MB → 1.74 MB` `-76.5%`，海甸峡 `5.98 MB → 1.20 MB` `-79.9%`，双库合计 `13.39 MB → 2.94 MB` `-78.0%`，目视零失真）；
- **本机独立 Nginx `:8089` 静态资产服务正式上线**（支持 `immutable` 长期强缓存 + `?v=<sha256前8位>` 自动破缓存 + `CORS *` + 离线 Apache-2.0 Draco WASM），并通过 Chrome WebGL2 跨源实测。

---

## 2. 原有 6 大架构问题与解决状态总览

| # | 原有问题 | 改造后现态 | 实测效果 |
| --- | --- | --- | --- |
| 1 | 引擎与单站点强耦合（`jiudianxiaDemScene.ts` 1,711 行 + 多处 `if (id === 'jiudianxia')`） | 已升级为元数据驱动的通用引擎 `realDemDamScene.ts` + 声明式注册表 `realSceneRegistry.ts`（含 `loadScenesManifest()` 后端异步预留钩子） | 新增第 3 座水库只需放入 `static-assets/scenes/<siteId>/` 并在注册表/清单各加 1 条记录，Vue 与 Three.js 零改动 |
| 2 | 九甸峡资产拆散在 `public/models/` 与 `public/reservoir-terrain/` | 已全部统一迁入自包含目录 `static-assets/scenes/jiudianxia/`，与 `scenes/haidianxia/` 格式 100% 一致 | 单站点 5 文件同目录自包含，打包/同步零漏文件 |
| 3 | 重型资产混放 `public/` 导致 Vite `dist/` 随水库数线性膨胀 | 全部迁出至 `src/app/frontend/static-assets/`（脱离 `publicDir`），Vite 开发/预览零拷贝直出 `/spatial-assets/`，生产走 Nginx `:8089` / MinIO | `dist/` 从 `36.82 MB` 降至 `14.39 MB`（`-60.9%`），`dist/` 中 `.glb` 数量 = `0` |
| 4 | 资源路径 `BASE_URL + '...'` 散落 8 处 | 全部收口至 `src/config/assetBase.ts`（默认 `/spatial-assets/`，支持 `VITE_ASSET_BASE_URL` 一键切 Nginx/MinIO，见 `.env.example`） | 实测 `VITE_ASSET_BASE_URL=http://127.0.0.1:8089/spatial-assets/` 跨源加载 34 个文件 0 错误 |
| 5 | 历史过渡资产 `jiudianxia-current.glb`（3.70 MB）与 `jiudianxia.json`（124.5 KB）滞留生产目录 | 已按 `AGENTS.md` §8 移入 `runtime/rubish/20261209_phase2_legacy_assets/` 登记暂存；`jiudianxiaScene.ts` 改用统一 Draco `scenes/jiudianxia/model.glb` | 彻底消除 3.82 MB 死资产与误用风险 |
| 6 | 无压缩、无版本哈希、缺完整性自检 | Blender 5.1 启用 16-bit Draco 压缩 + `static-assets/draco/` 离线 Apache-2.0 WASM 解码器 + `npm run sync:assets-manifest` / `npm run verify:assets` SHA-256 校验与 `?v=<hash8>` 强缓存 | GLB 体积压降 **-78.0%**，Nginx `?v=` 命中 `max-age=31536000, immutable` 且更新零脏读 |

---

## 3. 现行静态资产目录拓扑与运行链路

```text
src/app/frontend/
├── public/                        # 仅保留空壳 .gitkeep（Vite build 零重型资产拷贝）
├── static-assets/                 # 独立空间静态资产根目录（Nginx :8089 与 Vite 中间件直出 /spatial-assets/）
│   ├── basin-data/                # 流域矢量与工程名录（脚本生成，Git 忽略）
│   ├── draco/                     # Three.js 官方 Apache-2.0 离线 Draco glTF WASM 解码器（Git 跟踪）
│   ├── textures/virtual-terrain/  # Poly Haven CC0 1.0 共享山体 PBR 贴图组（Git 跟踪，全库复用）
│   └── scenes/
│       ├── manifest.json          # reservoir-scenes-manifest/v2（含 26 项 SHA-256、字节数、Draco 标志与重建指令）
│       ├── jiudianxia/            # 九甸峡自包含包（model.glb 1.74 MB + scene.meta.json + splat/water/foliage）
│       └── haidianxia/            # 海甸峡自包含包（model.glb 1.20 MB + scene.meta.json + splat/water/foliage）
└── .env.example                   # VITE_ASSET_BASE_URL 配置示例（Nginx :8089 / 生产反代 / MinIO）
```

- **Nginx 参考配置**：[docs/nginx-spatial-assets.conf.example](nginx-spatial-assets.conf.example)（已部署至本机 `E:\software\Nginx\nginx-1.28.0\conf\nginx.conf`，监听 `127.0.0.1:8089`，原配置已备份至 `runtime/backup/external/nginx.conf`）。
- **常用运维与校验命令（Windows PowerShell，`src/app/frontend/` 下执行）**：
  - `npm run sync:assets-manifest`：重算全部 26 项资产 SHA-256，更新 `manifest.json` 并向各站点 `scene.meta.json` 写入 `assetVersions`；
  - `npm run verify:assets`：启动/发版前一键核验文件完整性、SHA-256、Draco 标志及 `public/` 洁净度；
  - `npm run test:smoke:nginx-assets`：实测 Chrome WebGL2 跨源直连 `http://127.0.0.1:8089/spatial-assets/` 加载两座水库全部资产。

---

## 4. 后续对接后端（T3/T4 阶段预留）

当前前端已具备无缝接入后端空间资产目录接口（`catalog.dim_spatial_asset` / `GET /api/v1/reservoirs/{id}/assets/3d`）的条件：未来只需在应用初始化时把 `realSceneRegistry.ts` 中 `loadScenesManifest(signal, '/api/v1/reservoirs/scenes-manifest')` 的返回值合并入站点描述符（离线时自动回退本地静态清单），所有视图组件与 Three.js 渲染引擎均无需再次重构。
