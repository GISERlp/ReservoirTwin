export const gateSill = 22
export const upstreamLevel = 32
export const downstreamLevel = 2.4
export const gateZ = 7.4
export const chuteStart = 8.4
export const chuteEnd = 44
export const spillStart = -9
export const spillEnd = 73

const clearance = .06
const grade = gateSill / (chuteEnd - chuteStart)

function smoothstep(value: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)))
  return t * t * (3 - 2 * t)
}

/** Cross-section of the continuous demonstration flow. The free surface is y + depth. */
export function spillSection(t: number) {
  const z = spillStart + (spillEnd - spillStart) * t
  const fromLip = Math.max(0, z - chuteStart)
  const roundover = Math.min(1, fromLip / 3.4)
  const bed = gateSill + clearance - grade * fromLip * roundover * (2 - roundover)
  // Round the transition onto the receiving surface while staying above both supports.
  const toeBlend = 1.2
  const overlap = Math.max(0, toeBlend - Math.abs(bed - downstreamLevel))
  const y = Math.max(bed, downstreamLevel) + overlap * overlap / (4 * toeBlend)

  const headwater = 1 - smoothstep(z, spillStart, gateZ - .5)
  const approachDepth = upstreamLevel - gateSill - clearance
  const throatDepth = 3.6
  const drawdown = (approachDepth - throatDepth) * headwater
  const chuteThinning = (throatDepth - 1.3) * smoothstep(z, chuteStart, 30)
  const depth = (throatDepth + drawdown - chuteThinning) * (1 - smoothstep(z, 40, spillEnd))
  const contracted = smoothstep(z, -3, gateZ) * (1 - smoothstep(z, 12, 34))
  const spread = .98 - .09 * contracted + .48 * smoothstep(z, 39, 69)
  return { z, y, spread, depth, headwater }
}
