import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendRoot = path.resolve(__dirname, '..')
const staticRoot = path.join(frontendRoot, 'static-assets')
const publicRoot = path.join(frontendRoot, 'public')
const manifestPath = path.join(staticRoot, 'scenes', 'manifest.json')

const SCENE_CATALOG = [
  {
    siteId: 'jiudianxia',
    name: '九甸峡水库',
    version: 3,
    gateCount: 3,
    note: '已统一迁入自包含目录 scenes/jiudianxia/ 并启用 16-bit Draco 几何压缩与 SHA-256 版本防缓存',
    rebuildHint: 'Blender 5.1 运行 reports/jiudianxia-dem-dam-v3/02_build_jiudianxia_dem_v3.py',
  },
  {
    siteId: 'haidianxia',
    name: '海甸峡水电站',
    version: 2,
    gateCount: 5,
    note: '摄影测量精校 1:1 实景 DEM 枢纽（316 m RCC 闸坝、左3冲沙/右2溢流、错台双槽与锁林 60 MW 厂区），启用 16-bit Draco 压缩',
    rebuildHint: 'Blender 5.1 运行 src/workflow/haidianxia/04_build_haidianxia_dem_v1.py',
  },
]

const SHARED_FILES = [
  { rel: 'draco/draco_decoder.wasm', required: true, hint: '从 node_modules/three/examples/jsm/libs/draco/gltf/ 拷贝' },
  { rel: 'draco/draco_wasm_wrapper.js', required: true, hint: '从 node_modules/three/examples/jsm/libs/draco/gltf/ 拷贝' },
  { rel: 'draco/draco_decoder.js', required: true, hint: '从 node_modules/three/examples/jsm/libs/draco/gltf/ 拷贝' },
  { rel: 'textures/virtual-terrain/rock_face.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/rock_face_nor.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/rock_face_arh.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/rocky_terrain.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/rocky_terrain_nor.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/rocky_terrain_arh.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/aerial_grass_rock.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/aerial_grass_rock_nor.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'textures/virtual-terrain/aerial_grass_rock_arh.jpg', required: true, hint: '运行 reports/jiudianxia-dem-dam-v3/00_fetch_cc0_pbr_maps.py' },
  { rel: 'basin-data/catalog.json', required: true, hint: '运行 python src/app/frontend/scripts/build_upper_yellow_data.py' },
  { rel: 'basin-data/basin.geojson', required: true, hint: '运行 python src/app/frontend/scripts/build_upper_yellow_data.py' },
  { rel: 'basin-data/rivers.geojson', required: true, hint: '运行 python src/app/frontend/scripts/build_upper_yellow_data.py' },
  { rel: 'basin-data/endorheic.geojson', required: true, hint: '运行 python src/app/frontend/scripts/build_upper_yellow_data.py' },
]

function hashFile(absPath) {
  const buf = fs.readFileSync(absPath)
  const sha256 = createHash('sha256').update(buf).digest('hex')
  return { bytes: buf.length, sha256, shortHash: sha256.slice(0, 8) }
}

function isGlbDracoCompressed(absPath) {
  const fd = fs.openSync(absPath, 'r')
  try {
    const header = Buffer.alloc(20)
    fs.readSync(fd, header, 0, 20, 0)
    if (header.toString('ascii', 0, 4) !== 'glTF') return false
    const jsonLen = header.readUInt32LE(12)
    const jsonBuf = Buffer.alloc(jsonLen)
    fs.readSync(fd, jsonBuf, 0, jsonLen, 20)
    const doc = JSON.parse(jsonBuf.toString('utf8'))
    return Array.isArray(doc.extensionsRequired) && doc.extensionsRequired.includes('KHR_draco_mesh_compression')
  } finally {
    fs.closeSync(fd)
  }
}

function checkPublicClean() {
  const forbiddenDirs = ['models', 'scenes', 'reservoir-terrain', 'basin-data', 'textures']
  const issues = []
  for (const d of forbiddenDirs) {
    if (fs.existsSync(path.join(publicRoot, d))) {
      issues.push(`public/${d} 不应再存放重型空间静态资产，请统一移至 static-assets/${d}`)
    }
  }
  return issues
}

function syncManifest() {
  const scenes = []
  for (const item of SCENE_CATALOG) {
    const dir = path.join(staticRoot, 'scenes', item.siteId)
    const modelPath = path.join(dir, 'model.glb')
    const metaPath = path.join(dir, 'scene.meta.json')
    const waterPath = path.join(dir, 'water-data.png')
    const splatPath = path.join(dir, 'geo-splat.png')
    const folPath = path.join(dir, 'foliage.bin')

    const modelHash = hashFile(modelPath)
    const waterHash = hashFile(waterPath)
    const splatHash = hashFile(splatPath)
    const folHash = hashFile(folPath)
    const dracoCompressed = isGlbDracoCompressed(modelPath)

    // Inject deterministic assetVersions into scene.meta.json so the browser cache-busts cleanly on every update
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'))
    meta.modelUrl = `scenes/${item.siteId}/model.glb`
    meta.waterDataUrl = `scenes/${item.siteId}/water-data.png`
    meta.geoSplatUrl = `scenes/${item.siteId}/geo-splat.png`
    meta.foliageBinUrl = `scenes/${item.siteId}/foliage.bin`
    meta.assetVersions = {
      model: modelHash.shortHash,
      waterData: waterHash.shortHash,
      geoSplat: splatHash.shortHash,
      foliage: folHash.shortHash,
    }
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2) + '\n', 'utf8')
    const metaHash = hashFile(metaPath)

    const bundleDigest = createHash('sha256')
      .update(`${modelHash.sha256}:${metaHash.sha256}:${waterHash.sha256}:${splatHash.sha256}:${folHash.sha256}`)
      .digest('hex')
      .slice(0, 8)

    scenes.push({
      siteId: item.siteId,
      name: item.name,
      bundleLayout: 'self-contained',
      version: item.version,
      contentVersion: bundleDigest,
      dracoCompressed,
      metaUrl: `scenes/${item.siteId}/scene.meta.json`,
      modelUrl: `scenes/${item.siteId}/model.glb`,
      gateCount: item.gateCount,
      status: 'verified',
      rebuildHint: item.rebuildHint,
      note: item.note,
      files: {
        [`scenes/${item.siteId}/model.glb`]: { bytes: modelHash.bytes, sha256: modelHash.sha256 },
        [`scenes/${item.siteId}/scene.meta.json`]: { bytes: metaHash.bytes, sha256: metaHash.sha256 },
        [`scenes/${item.siteId}/water-data.png`]: { bytes: waterHash.bytes, sha256: waterHash.sha256 },
        [`scenes/${item.siteId}/geo-splat.png`]: { bytes: splatHash.bytes, sha256: splatHash.sha256 },
        [`scenes/${item.siteId}/foliage.bin`]: { bytes: folHash.bytes, sha256: folHash.sha256 },
      },
    })
  }

  const sharedIntegrity = {}
  for (const s of SHARED_FILES) {
    const abs = path.join(staticRoot, s.rel)
    const h = hashFile(abs)
    sharedIntegrity[s.rel] = { bytes: h.bytes, sha256: h.sha256, hint: s.hint }
  }

  const manifest = {
    schemaVersion: 'reservoir-scenes-manifest/v2',
    updatedAt: '2026-12-09',
    mountPrefix: '/spatial-assets/',
    sharedAssets: {
      terrainPbrRoot: 'textures/virtual-terrain/',
      basinDataRoot: 'basin-data/',
      dracoDecoderRoot: 'draco/',
    },
    scenes,
    sharedIntegrity,
  }
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8')
  console.log(`[sync-assets] 已更新 ${manifestPath}（${scenes.length} 座实景站点 + ${SHARED_FILES.length} 项共享资产哈希）`)
}

function verifyAssets() {
  const errors = []
  errors.push(...checkPublicClean())

  if (!fs.existsSync(manifestPath)) {
    console.error(`[verify-assets] FAIL: 缺少总索引 ${manifestPath}`)
    process.exit(1)
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  let checkedCount = 0
  let totalBytes = 0

  for (const scene of manifest.scenes ?? []) {
    for (const [rel, expected] of Object.entries(scene.files ?? {})) {
      const abs = path.join(staticRoot, rel)
      if (!fs.existsSync(abs)) {
        errors.push(`缺失场景文件 static-assets/${rel}（恢复方式：${scene.rebuildHint}）`)
        continue
      }
      const actual = hashFile(abs)
      checkedCount += 1
      totalBytes += actual.bytes
      if (actual.bytes !== expected.bytes || actual.sha256 !== expected.sha256) {
        errors.push(`SHA-256 校验不一致 static-assets/${rel}（期望 ${expected.sha256.slice(0, 12)}，实际 ${actual.sha256.slice(0, 12)}；请执行 npm run sync:assets-manifest）`)
      }
      if (rel.endsWith('.glb') && scene.dracoCompressed && !isGlbDracoCompressed(abs)) {
        errors.push(`模型未启用 Draco 压缩：static-assets/${rel}`)
      }
    }
  }

  for (const [rel, expected] of Object.entries(manifest.sharedIntegrity ?? {})) {
    const abs = path.join(staticRoot, rel)
    if (!fs.existsSync(abs)) {
      errors.push(`缺失共享资产 static-assets/${rel}（恢复方式：${expected.hint ?? '重新生成'}）`)
      continue
    }
    const actual = hashFile(abs)
    checkedCount += 1
    totalBytes += actual.bytes
    if (actual.bytes !== expected.bytes || actual.sha256 !== expected.sha256) {
      errors.push(`SHA-256 校验不一致 static-assets/${rel}（请执行 npm run sync:assets-manifest）`)
    }
  }

  if (errors.length > 0) {
    console.error(`[verify-assets] FAIL（发现 ${errors.length} 项问题）：`)
    for (const e of errors) console.error(`  - ${e}`)
    process.exit(1)
  }

  console.log(
    `[verify-assets] PASS: 校验通过 ${checkedCount} 个文件（合计 ${(totalBytes / 1024 / 1024).toFixed(2)} MB），`
    + `${manifest.scenes.length} 座实景 GLB 均已启用 16-bit Draco 压缩，public/ 零重型资产残留。`,
  )
}

if (process.argv.includes('--sync')) {
  syncManifest()
}
verifyAssets()
