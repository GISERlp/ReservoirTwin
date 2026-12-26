#!/usr/bin/env node
/**
 * 拉取 EOxCloudless Sentinel-2 2025 (CC-BY 4.0 开源卫星影像) 瓦片并拼接为 Web Mercator 镶嵌图，
 * 供 01_prepare_basin_meshes.py 精确重投影至局部旋转流域网格。
 * 瓦片缓存于 runtime/tmp/s2_tile_cache/，支持重复运行零网络开销。
 */
import fs from 'node:fs'
import path from 'node:path'

const TILE_URL =
  'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2025_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg'
const CACHE_ROOT = 'D:\\a_lp\\ReservoirTwin\\runtime\\tmp\\s2_tile_cache'

function lonLatToTile(lon, lat, z) {
  const n = 2 ** z
  const x = Math.floor(((lon + 180) / 360) * n)
  const rad = (lat * Math.PI) / 180
  const y = Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n)
  return { x, y }
}

function tileToMercBounds(x, y, z) {
  const halfWorld = 20037508.342789244
  const n = 2 ** z
  const step = (2 * halfWorld) / n
  const minX = -halfWorld + x * step
  const maxX = minX + step
  const maxY = halfWorld - y * step
  const minY = maxY - step
  return { minX, minY, maxX, maxY }
}

async function fetchOne(z, x, y) {
  const dir = path.join(CACHE_ROOT, String(z), String(x))
  const file = path.join(dir, `${y}.jpg`)
  if (fs.existsSync(file) && fs.statSync(file).size > 500) {
    return file
  }
  fs.mkdirSync(dir, { recursive: true })
  const url = TILE_URL.replace('{z}', z).replace('{x}', x).replace('{y}', y)
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'ReservoirTwin/1.0' } })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      fs.writeFileSync(file, buf)
      return file
    } catch (e) {
      if (attempt === 3) throw e
      await new Promise((r) => setTimeout(r, 350 * attempt))
    }
  }
}

async function fetchBbox(label, bbox, z, outMetaPath) {
  const [minLon, minLat, maxLon, maxLat] = bbox
  const tl = lonLatToTile(minLon, maxLat, z)
  const br = lonLatToTile(maxLon, minLat, z)
  const tasks = []
  for (let y = tl.y; y <= br.y; y++) {
    for (let x = tl.x; x <= br.x; x++) {
      tasks.push({ z, x, y })
    }
  }
  const t0 = Date.now()
  const CONCURRENCY = 16
  let done = 0
  let cursor = 0
  const tiles = []

  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor++
      const t = tasks[idx]
      const file = await fetchOne(t.z, t.x, t.y)
      tiles.push({ ...t, file })
      done++
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))

  const bTL = tileToMercBounds(tl.x, tl.y, z)
  const bBR = tileToMercBounds(br.x, br.y, z)
  const meta = {
    label,
    source: 'EOxCloudless Sentinel-2 2025 (CC-BY 4.0)',
    z,
    xMin: tl.x,
    xMax: br.x,
    yMin: tl.y,
    yMax: br.y,
    cols: br.x - tl.x + 1,
    rows: br.y - tl.y + 1,
    mercBounds: [bTL.minX, bBR.minY, bBR.maxX, bTL.maxY],
    cacheRoot: CACHE_ROOT,
  }
  fs.writeFileSync(outMetaPath, JSON.stringify(meta, null, 2))
  console.log(
    `[S2-2025] ${label}: z=${z}, ${meta.cols}x${meta.rows}=${done} tiles (${meta.cols * 256}x${meta.rows * 256} px) in ${((Date.now() - t0) / 1000).toFixed(2)}s`,
  )
}

function parseArgs(argv) {
  const res = {
    outDir: 'D:\\a_lp\\ReservoirTwin\\runtime\\runs\\20261225_lyx_basin_benchmark',
    midBbox: [100.12, 35.55, 101.22, 36.32],
    outerBbox: [95.85, 32.12, 103.45, 36.60],
    midZ: 12,
    outerZ: 9,
  }
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--out-dir' && argv[i + 1]) res.outDir = argv[++i]
    else if (a === '--mid-bbox' && argv[i + 1]) res.midBbox = argv[++i].split(',').map(Number)
    else if (a === '--outer-bbox' && argv[i + 1]) res.outerBbox = argv[++i].split(',').map(Number)
    else if (a === '--mid-z' && argv[i + 1]) res.midZ = Number(argv[++i])
    else if (a === '--outer-z' && argv[i + 1]) res.outerZ = Number(argv[++i])
    else if (!a.startsWith('--') && i === 2) res.outDir = a
  }
  return res
}

const cfg = parseArgs(process.argv)
fs.mkdirSync(cfg.outDir, { recursive: true })

await fetchBbox('mid_reservoir', cfg.midBbox, cfg.midZ, path.join(cfg.outDir, 's2_mid_tiles.json'))
await fetchBbox('outer_basin', cfg.outerBbox, cfg.outerZ, path.join(cfg.outDir, 's2_outer_tiles.json'))
