import { route } from './circuit.js'

const a = route[691], b = route[716]
export const bridge = {
  x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, yaw: Math.atan2(a.x - b.x, a.z - b.z),
  halfLength: 25, halfWidth: 9, rail: 8.4,
}
const sin = Math.sin(bridge.yaw), cos = Math.cos(bridge.yaw)

// The fallen girders are accessible from both banks and the bottom of the
// wash. Describe their boxes once in bridge space for rendering and contact.
export const wreckage = []
function strut(x, y1, z1, y2, z2, size) {
  wreckage.push({
    x, y: (y1 + y2) / 2, z: (z1 + z2) / 2, width: size, height: size,
    depth: Math.hypot(y2 - y1, z2 - z1), pitch: Math.atan2(y1 - y2, z2 - z1), roll: 0,
  })
}
for (const s of [-1, 1]) {
  for (const x of [-22, -16]) {
    strut(x, -0.5, s * 22, -7, s * 5, 0.73)
    strut(x, 3.9, s * 23, -4.2, s * 9, 0.37)
    strut(x, -0.5, s * 22, 3.9, s * 23, 0.45)
  }
  wreckage.push({ x: -19, y: -3.7, z: s * 14, width: 6.4, height: 0.48, depth: 17,
    roll: 0.1 * s, pitch: -0.39 * s })
}

export function overRiver(x, z, inset = 0) {
  const dx = x - bridge.x, dz = z - bridge.z
  return Math.abs(dx * cos - dz * sin) <= bridge.halfWidth &&
    Math.abs(dx * sin + dz * cos) <= bridge.halfLength - inset
}

export function riverCut(x, z) {
  const dx = x - bridge.x, dz = z - bridge.z
  if (Math.abs(dx) > 130 || Math.abs(dz) > 130) return 0
  const across = dx * cos - dz * sin
  const channel = dx * sin + dz * cos + Math.sin(across * 0.09) * Math.max(0, Math.abs(across) - 12) * 0.18
  const bank = Math.max(0, Math.min(1, (20 - Math.abs(channel)) / 12))
  const wash = Math.max(0, Math.min(1, (111 - Math.abs(across)) / 55))
  return 16 * bank * bank * (3 - 2 * bank) * wash * wash * (3 - 2 * wash)
}
