import { roadAt } from './circuit.js'
import { yards } from './yards.js'
import { depositAt } from './hazards.js'
import { overRiver, riverCut } from './crossing.js'

// One continuous field, including the low ground below the crossing.
export const CELLS = 512
export const SPACING = 2
export const EXTENT = CELLS * SPACING / 2
const hills = [
  { x: 70, z: -132, radius: 58, height: 5 },
  { x: 344, z: -178, radius: 32, height: 4.5 },
  { x: 225, z: 10, radius: 152, height: 14 },
  { x: 306, z: 190, radius: 148, height: -6.5 },
  { x: 155, z: 298, radius: 72, height: 6 },
  { x: -115, z: 108, radius: 32, height: 4.5 },
]

function profile(x, z) {
  let y = 0
  for (const hill of hills) {
    const d2 = (x - hill.x) ** 2 + (z - hill.z) ** 2
    if (d2 < hill.radius ** 2) {
      y += hill.height * 0.5 * (1 + Math.cos(Math.PI * Math.sqrt(d2) / hill.radius))
    }
  }
  return y
}

const pads = yards.map(([x, z, , , radius]) => ({ x, z, radius, level: profile(x, z) }))

function relief(x, z) {
  // The grid, clearing under the pylons and the racing corridor stay graded.
  const y = profile(x, z)
  const course = roadAt(x, z)
  const distance = Math.abs(course?.offset ?? 48)
  const clearing = Math.max(Math.abs(x) - 22, z - 22)
  const t = Math.min(1, Math.max(0, Math.min(distance - 11, clearing) / 36))
  const wave = x * 0.039 + z * 0.058 + 1.5 * Math.sin(x * 0.031)
  const drift = Math.sin(wave + 0.33 * Math.sin(wave))
  const swell = Math.sin(z * 0.029 - x * 0.016) + Math.cos(x * 0.024)
  const basin = Math.max(0, Math.min(1, (z - 100) / 120, (x + 50) / 120))
  let terrain = y + t * t * (3 - 2 * t) * (2.8 * swell + 2.2 * drift + basin * (5.5 + 4.5 * drift))
  if (distance > 10) {
    for (const pad of pads) {
      const d2 = (x - pad.x) ** 2 + (z - pad.z) ** 2
      if (d2 > (pad.radius + 20) ** 2) continue
      const weight = Math.min(1, (distance - 10) / 6, (pad.radius + 20 - Math.sqrt(d2)) / 18)
      terrain += (pad.level - terrain) * weight * weight * (3 - 2 * weight)
    }
  }
  const patch = distance < 13 && depositAt(course.index, course.offset)
  return terrain + (patch ? patch.rise : 0) - riverCut(x, z)
}

const stride = CELLS + 1
export const heights = new Float32Array(stride * stride)
for (let x = 0; x <= CELLS; x++) {
  for (let z = 0; z <= CELLS; z++) {
    heights[x * stride + z] = relief(x * SPACING - EXTENT, z * SPACING - EXTENT)
  }
}

// Rapier stores columns in X, and splits each cell along the same diagonal as the sand mesh.
export function groundAt(x, z) {
  const col = (x + EXTENT) / SPACING, row = (z + EXTENT) / SPACING
  if (col < 0 || row < 0 || col > CELLS || row > CELLS) return relief(x, z)
  const i = Math.min(CELLS - 1, Math.floor(col)), j = Math.min(CELLS - 1, Math.floor(row))
  const u = col - i, v = row - j
  const a = i * stride + j, b = a + stride + 1
  if (u + v <= 1) return heights[a] * (1 - u - v) + heights[a + stride] * u + heights[a + 1] * v
  return heights[b] * (u + v - 1) + heights[a + 1] * (1 - u) + heights[a + stride] * (1 - v)
}

// Spawns and roadside props use the upper surface. Cars in the wash follow the riverbed.
export function heightAt(x, z, y = 0) {
  return y > -1 && overRiver(x, z) ? 0 : groundAt(x, z)
}
