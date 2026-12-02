import { describe, expect, it } from 'vitest'
import { chuteEnd, chuteStart, downstreamLevel, gateSill, gateZ, spillSection } from '../../src/engines/three/spillProfile'

describe('visible spillway surface', () => {
  it('starts upstream of the gate and merges level with the downstream surface', () => {
    const inlet = spillSection(0)
    const outlet = spillSection(1)
    expect(inlet.z).toBeLessThan(gateZ - .425)
    expect(inlet.y).toBeGreaterThan(gateSill)
    expect(outlet.z).toBeGreaterThan(chuteEnd)
    expect(outlet.y - downstreamLevel).toBeCloseTo(.09)
  })

  it('descends continuously above concrete and receiving water', () => {
    let previous = spillSection(0)
    for (let row = 1; row <= 64; row++) {
      const next = spillSection(row / 64)
      expect(next.z).toBeGreaterThan(previous.z)
      expect(next.y).toBeLessThanOrEqual(previous.y)
      expect(previous.y - next.y).toBeLessThan(.55)
      const concrete = gateSill * (1 - Math.max(0, (next.z - chuteStart) / (chuteEnd - chuteStart)))
      expect(next.y).toBeGreaterThan(Math.max(concrete, downstreamLevel))
      previous = next
    }
  })
})
