/**
 * Centralized static spatial-asset URL resolver (Phase 2 decoupled architecture).
 *
 * Heavy 3D models, DEM splat/water maps, CC0 terrain PBR sets, offline Draco WASM
 * decoders, and basin GeoJSON live outside `public/` in `static-assets/` so Vite
 * `dist/` stays lightweight (JS/CSS shell only).
 *
 * - Local dev / preview: defaults to `/spatial-assets/` (served directly from
 *   `static-assets/` by Vite middleware, or proxied/redirected to Nginx :8089).
 * - External static server / production: set `VITE_ASSET_BASE_URL` (e.g.
 *   `http://127.0.0.1:8089/spatial-assets/` or `/spatial-assets/` behind Nginx/MinIO)
 *   without touching any Vue component, Three.js engine, or scene metadata.
 */

const configuredBase = (import.meta.env.VITE_ASSET_BASE_URL as string | undefined)?.trim()

function normalizeBase(base: string): string {
  return base.endsWith('/') ? base : `${base}/`
}

export function getAssetBaseUrl(): string {
  if (configuredBase) {
    return normalizeBase(configuredBase)
  }
  const appBase = normalizeBase(import.meta.env.BASE_URL || '/')
  return `${appBase}spatial-assets/`
}

export function resolveAssetUrl(relativePath: string, versionTag?: string): string {
  const baseUrl = /^https?:\/\//i.test(relativePath)
    ? relativePath
    : `${getAssetBaseUrl()}${relativePath.replace(/^\/+/, '')}`
  if (!versionTag) return baseUrl
  const sep = baseUrl.includes('?') ? '&' : '?'
  return `${baseUrl}${sep}v=${encodeURIComponent(versionTag)}`
}

export function resolveAssetHref(relativePath: string, versionTag?: string): string {
  const url = resolveAssetUrl(relativePath, versionTag)
  if (typeof location === 'undefined') return url
  return new URL(url, location.href).href
}
