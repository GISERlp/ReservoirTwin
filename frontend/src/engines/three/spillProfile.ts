export const gateSill = 18
export const downstreamLevel = 2.4
export const gateZ = 7.4
export const chuteStart = 8.4
export const chuteEnd = 44
export const spillStart = gateZ - .65
export const spillEnd = 66

/** Sample a continuous wetted strip from inside the gate to the tailwater. */
export function spillSection(t: number) {
  const z = spillStart + (spillEnd - spillStart) * t
  const rampHeight = gateSill * (1 - Math.max(0, (z - chuteStart) / (chuteEnd - chuteStart)))
  // Keep the sheet above its concrete support or just above receiving water.
  return { z, y: Math.max(downstreamLevel + .09, rampHeight + .17), spread: .96 + .54 * Math.max(0, (z - 37) / (spillEnd - 37)) }
}
