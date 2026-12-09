import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const pkgPath = path.join(rootDir, 'package.json')
const lockPath = path.join(rootDir, 'package-lock.json')

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'))
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'))

const directDeps = {
  ...Object.fromEntries(Object.entries(pkg.dependencies ?? {}).map(([k, v]) => [k, { range: v, scope: 'prod' }])),
  ...Object.fromEntries(Object.entries(pkg.devDependencies ?? {}).map(([k, v]) => [k, { range: v, scope: 'dev' }])),
}

const directSummary = []
for (const [name, meta] of Object.entries(directDeps)) {
  const modPkgPath = path.join(rootDir, 'node_modules', name, 'package.json')
  const modPkg = JSON.parse(fs.readFileSync(modPkgPath, 'utf8'))
  const license = typeof modPkg.license === 'string' ? modPkg.license : JSON.stringify(modPkg.license ?? 'UNKNOWN')
  const repoUrl =
    typeof modPkg.repository === 'string'
      ? modPkg.repository
      : modPkg.repository?.url ?? modPkg.homepage ?? 'N/A'
  directSummary.push({
    name,
    scope: meta.scope,
    range: meta.range,
    version: modPkg.version,
    license,
    repository: repoUrl.replace(/^git\+/, '').replace(/\.git$/, ''),
  })
}

const copyleftPattern = /\b(AGPL|GPL|LGPL|SSPL|BUSL|CPAL|EUPL)\b/i
const flaggedTransitive = []
const licenseCounts = new Map()
let totalPackages = 0

for (const [pkgKey, entry] of Object.entries(lock.packages ?? {})) {
  if (!pkgKey) continue
  totalPackages += 1
  const lic = typeof entry.license === 'string' ? entry.license : 'UNSPECIFIED'
  licenseCounts.set(lic, (licenseCounts.get(lic) ?? 0) + 1)
  if (copyleftPattern.test(lic) || lic === 'UNSPECIFIED') {
    const cleanName = pkgKey.replace(/^.*node_modules\//, '')
    flaggedTransitive.push({
      package: cleanName,
      version: entry.version ?? 'unknown',
      license: lic,
      dev: Boolean(entry.dev),
    })
  }
}

console.log('=== Direct Dependencies License Audit ===')
console.table(directSummary)
console.log(`\nTotal resolved packages in package-lock.json: ${totalPackages}`)
console.log('=== License Distribution (All Resolved Packages) ===')
for (const [lic, count] of [...licenseCounts.entries()].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${lic}: ${count}`)
}

if (flaggedTransitive.length > 0) {
  console.log('\n=== Flagged (Copyleft / Unspecified) Packages ===')
  console.table(flaggedTransitive)
  const hasStrongCopyleft = flaggedTransitive.some((p) => copyleftPattern.test(p.license))
  if (hasStrongCopyleft) {
    console.error('ERROR: Strong copyleft dependency detected!')
    process.exit(1)
  }
} else {
  console.log('\nNo copyleft or unspecified-license packages detected.')
}
