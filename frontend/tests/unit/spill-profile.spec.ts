import { describe, expect, it } from 'vitest'
import { chuteEnd, chuteStart, downstreamLevel, gateSill, gateZ, spillEnd, spillSection, spillStart, upstreamLevel } from '../../src/engines/three/spillProfile'

const atZ = (z: number) => spillSection((z - spillStart) / (spillEnd - spillStart))

describe('visible spillway surface', () => {
  it('joins both water surfaces and carries a continuous depth under the gate', () => {
    const inlet = spillSection(0)
    const throat = atZ(gateZ)
    const outlet = spillSection(1)
    expect(inlet.z).toBeLessThan(-8)
    expect(inlet.y).toBeGreaterThan(gateSill)
    expect(inlet.y + inlet.depth).toBeCloseTo(upstreamLevel)
    expect(throat.depth).toBeCloseTo(3.6)
    expect(throat.spread).toBeLessThan(atZ(chuteEnd).spread)
    expect(outlet.z).toBeGreaterThan(chuteEnd)
    expect(outlet.y).toBeCloseTo(downstreamLevel)
    expect(outlet.depth).toBeCloseTo(0)
  })

  it('descends continuously above concrete and receiving water', () => {
    let previous = spillSection(0)
    for (let row = 1; row <= 128; row++) {
      const next = spillSection(row / 128)
      expect(next.z).toBeGreaterThan(previous.z)
      expect(next.y).toBeLessThanOrEqual(previous.y)
      expect(next.y + next.depth).toBeLessThanOrEqual(previous.y + previous.depth + 1e-8)
      const concrete = gateSill * (1 - Math.max(0, (next.z - chuteStart) / (chuteEnd - chuteStart)))
      expect(next.y).toBeGreaterThanOrEqual(Math.max(concrete, downstreamLevel))
      previous = next
    }
  })

  it('blends the longitudinal slope at the crest lip and toe', () => {
    function top(z: number) {
      const { y, depth } = atZ(z)
      return y + depth
    }
    const contacts = [chuteStart, chuteStart + (chuteEnd - chuteStart) * (1 - downstreamLevel / gateSill)]
    const step = .025
    for (const z of contacts) {
      const upstreamSlope = (top(z) - top(z - step)) / step
      const downstreamSlope = (top(z + step) - top(z)) / step
      expect(Math.abs(upstreamSlope - downstreamSlope)).toBeLessThan(.02)
    }
  })
})
