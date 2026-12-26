import { HALF_WIDTH, roadAt } from './circuit.js'
import { overRiver } from './crossing.js'
import { depositAt } from './hazards.js'

function fade(value) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

// Sediment and wind vary across the course. Use these weights for traction and for tyre ruts.
export function trackSurface(index, offset) {
  const edge = Math.abs(offset)
  const strip = (start, end) => fade((index - start) / 6) * fade((end - index) / 6)
  const baked = Math.max(fade((index - 939) / 8), fade((124 - index) / 8),
    strip(324, 503), strip(636, 779), strip(803, 853))
  const ripple = Math.sin(index * Math.PI / 16 + offset * 0.45) + 0.5 * Math.cos(index * Math.PI / 8 - offset)
  const patch = depositAt(index, offset)
  const drift = patch?.kind === 'drift' ? patch.amount : 0
  const scree = patch?.kind === 'scree' ? patch.amount : 0
  const sand = Math.max(drift, fade((edge - HALF_WIDTH + 1 + ripple * 0.71) / 4))
  const clay = (1 - sand) * baked * fade((HALF_WIDTH - edge + ripple * 0.8) / 2.5)
  const gravel = (1 - sand) * (1 - clay) * Math.max(strip(145, 264), strip(760, 856), fade((edge - 5) / 2))
  const ruts = patch?.kind === 'ruts' ? clay * patch.amount : 0
  return {
    clay, sand, gravel, ruts, scree,
    // Sand blows east out of the basin across the foot of the descent.
    wind: 1.35 * strip(453, 485) * fade((16 - edge) / 7),
    grip: 1 + 0.1 * clay - 0.14 * gravel - 0.37 * sand - 0.19 * ruts - 0.13 * scree,
    drag: 0.11 * gravel + 0.38 * sand + 0.14 * ruts + 0.13 * scree,
    dust: 1 - 0.36 * clay + 0.25 * gravel + 0.6 * sand + 0.32 * ruts + 0.23 * scree,
    roughness: gravel * 0.55 + ruts + sand * 0.43 + 0.45 * scree,
  }
}

const deepSand = trackSurface(0, HALF_WIDTH + 5)
const steel = { grip: 0.98, drag: 0, dust: 0, roughness: 0.23, clay: 0, sand: 0, gravel: 0, ruts: 0, scree: 0, wind: 0 }

export function surfaceAt(x, z, y = 0) {
  if (overRiver(x, z)) return y > -1 ? steel : deepSand
  const p = roadAt(x, z)
  return p ? trackSurface(p.index, p.offset) : deepSand
}
