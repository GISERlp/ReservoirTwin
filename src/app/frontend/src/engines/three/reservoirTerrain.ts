import { resolveAssetUrl } from '@/config/assetBase'

export interface TerrainChannelRow {
  z: number
  center: number
  halfWidth: number
}

export interface ReservoirTerrain {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  sample(x: number, z: number): number
  channelAt(z: number): TerrainChannelRow | undefined
  upstreamHeight: number
  downstreamHeight: number
}

type Asset = {
  version: number
  siteId: string
  width: number
  height: number
  minX: number
  minZ: number
  step: number
  heights: number[]
  reference: { upstreamHeight: number; downstreamHeight: number }
  channel?: TerrainChannelRow[]
}

export async function loadReservoirTerrain(siteId: string, signal: AbortSignal): Promise<ReservoirTerrain> {
  const response = await fetch(resolveAssetUrl(`reservoir-terrain/${encodeURIComponent(siteId)}.json`), { signal })
  if (!response.ok) throw new Error('Reservoir terrain is unavailable')
  const asset = await response.json() as Partial<Asset> | null
  if (!asset || asset.version !== 1 || asset.siteId !== siteId) throw new Error('Unexpected reservoir terrain format')
  const { width = 0, height = 0, minX = NaN, minZ = NaN, step = 0, heights, reference, channel } = asset
  const { upstreamHeight = NaN, downstreamHeight = NaN } = reference ?? {}
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2 || width * height > 500_000
    || ![minX, minZ, step, upstreamHeight, downstreamHeight].every(Number.isFinite) || step <= 0
    || upstreamHeight - downstreamHeight < 1 || !Array.isArray(heights) || heights.length !== width * height
    || !heights.every(Number.isFinite)) throw new Error('Invalid reservoir terrain grid')

  const rows = channel ?? []
  const maxX = minX + step * (width - 1)
  const maxZ = minZ + step * (height - 1)
  if (minX >= -535 || maxX <= 535 || minZ >= -1000 || maxZ <= 470) throw new Error('Terrain crop does not cover the scene')
  if (!Array.isArray(rows) || rows.some((row, i) => !row || ![row.z, row.center, row.halfWidth].every(Number.isFinite)
    || row.halfWidth <= 0 || (i > 0 && row.z <= rows[i - 1].z))) throw new Error('Invalid reservoir water corridor')

  return {
    minX, maxX, minZ, maxZ,
    upstreamHeight, downstreamHeight,
    sample(x, z) {
      const gx = Math.max(0, Math.min(width - 1, (x - minX) / step))
      const gz = Math.max(0, Math.min(height - 1, (z - minZ) / step))
      const column = Math.min(width - 2, Math.floor(gx))
      const row = Math.min(height - 2, Math.floor(gz))
      const u = gx - column
      const v = gz - row
      const i = row * width + column
      const first = heights[i] + u * (heights[i + 1] - heights[i])
      const second = heights[i + width] + u * (heights[i + width + 1] - heights[i + width])
      return first + v * (second - first)
    },
    channelAt(z) {
      if (rows.length < 2 || z < rows[0].z || z > rows[rows.length - 1].z) return undefined
      let start = 0
      let end = rows.length - 1
      while (end - start > 1) {
        const i = (start + end) >>> 1
        if (rows[i].z <= z) start = i
        else end = i
      }
      const a = rows[start]
      const b = rows[end]
      const t = (z - a.z) / (b.z - a.z)
      return { z, center: a.center + t * (b.center - a.center), halfWidth: a.halfWidth + t * (b.halfWidth - a.halfWidth) }
    },
  }
}
