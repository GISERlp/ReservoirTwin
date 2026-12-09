/**
 * Centralized static asset URL resolver.
 *
 * Development and standalone builds default to Vite `BASE_URL` (`public/`).
 * Production deployments can point `VITE_ASSET_BASE_URL` to a dedicated static
 * asset server (e.g. Nginx `/assets/` or MinIO object storage) without changing
 * any view, engine, or metadata consumer.
 */

const configuredBase = (import.meta.env.VITE_ASSET_BASE_URL as string | undefined)?.trim()

function normalizeBase(base: string): string {
  return base.endsWith('/') ? base : `${base}/`
}

export function getAssetBaseUrl(): string {
  return normalizeBase(configuredBase || import.meta.env.BASE_URL || '/')
}

export function resolveAssetUrl(relativePath: string): string {
  if (/^https?:\/\//i.test(relativePath)) {
    return relativePath
  }
  const clean = relativePath.replace(/^\/+/, '')
  return `${getAssetBaseUrl()}${clean}`
}

export function resolveAssetHref(relativePath: string): string {
  const url = resolveAssetUrl(relativePath)
  if (typeof location === 'undefined') return url
  return new URL(url, location.href).href
}
