import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createAppRoutes } from '@/app/router'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendSrcRoot = path.resolve(__dirname, '../../src')
const twinUiPkgDist = path.resolve(__dirname, '../../node_modules/@reservoirtwin/twin-ui/dist')

describe('Architecture & Single-Site Dependency Boundary', () => {
  it('consumes TwinUI as an external package with no embedded src/twin-ui or src/playground', () => {
    expect(fs.existsSync(path.join(frontendSrcRoot, 'twin-ui'))).toBe(false)
    expect(fs.existsSync(path.join(frontendSrcRoot, 'playground'))).toBe(false)
    expect(fs.existsSync(path.join(twinUiPkgDist, 'index.js'))).toBe(true)

    const bundle = fs.readFileSync(path.join(twinUiPkgDist, 'index.js'), 'utf8')
    expect(bundle).not.toMatch(/from\s+['"]cesium['"]/)
    expect(bundle).not.toMatch(/from\s+['"]three['"]/)
    expect(bundle).not.toMatch(/from\s+['"]ol(\/|['"])/)
  })
})

describe('Router Configuration (Pure Business Single-Site Routes)', () => {
  it('registers ONLY the two formal business routes and never exposes /dev/twin-ui', () => {
    const routes = createAppRoutes()
    const paths = routes.map((r) => r.path)

    expect(paths).toContain('/overview')
    expect(paths).toContain('/reservoir/:reservoirId')
    expect(paths.some((p) => p.includes('twin-ui') || p.includes('studio'))).toBe(false)
  })
})
