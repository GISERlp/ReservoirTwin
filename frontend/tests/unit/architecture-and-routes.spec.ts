import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { createAppRoutes, createDevStudioRoute } from '@/app/router'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const twinUiRoot = path.resolve(__dirname, '../../src/twin-ui')

function walkFiles(dir: string): string[] {
  const result: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      result.push(...walkFiles(full))
    } else if (/\.(ts|tsx|vue|css)$/.test(entry.name)) {
      result.push(full)
    }
  }
  return result
}

describe('Architecture & Dependency Boundary', () => {
  it('enforces TwinUI independence: zero imports from business modules, stores, views, services, or 3D engines', () => {
    const files = walkFiles(twinUiRoot)
    expect(files.length).toBeGreaterThan(0)

    const forbiddenPatterns = [
      /from\s+['"]@\/(modules|stores|views|services|engines|playground)/,
      /from\s+['"]cesium['"]/,
      /from\s+['"]three['"]/,
    ]

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8')
      for (const pattern of forbiddenPatterns) {
        expect(content, `Forbidden import matched in ${file}`).not.toMatch(pattern)
      }
    }
  })
})

describe('Router Configuration (Two Main Routes + Dev-Only Studio)', () => {
  it('registers exactly the two main business routes and excludes /dev/twin-ui in production', () => {
    const prodRoutes = createAppRoutes()
    const paths = prodRoutes.map((r) => r.path)

    expect(paths).toContain('/overview')
    expect(paths).toContain('/reservoir/:reservoirId')
    expect(paths).not.toContain('/dev/twin-ui')
  })

  it('registers /dev/twin-ui only when explicitly enabled in dev mode', () => {
    const devRoutes = createAppRoutes([
      createDevStudioRoute(async () => ({ template: '<div />' })),
    ])
    const paths = devRoutes.map((r) => r.path)

    expect(paths).toContain('/overview')
    expect(paths).toContain('/reservoir/:reservoirId')
    expect(paths).toContain('/dev/twin-ui')
  })
})
