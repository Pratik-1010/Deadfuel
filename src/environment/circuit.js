import { CatmullRomCurve3, Vector3 } from 'three'

export const HALF_WIDTH = 7
export const START = 10
export const CHECKPOINTS = [68, 146, 230, 322, 410, 495, 580, 665, 749, 828, 935]

// Cinder Pass starts on the northbound straight through the power line valley.
const controls = [
  [0, 0], [0, -40], [20, -94], [74, -137], [127, -233],
  [236, -287], [330, -240], [335, -121], [237, -28], [224, 44],
  [293, 168], [254, 273], [141, 297], [46, 236], [-83, 278],
  [-202, 228], [-194, 134], [-102, 106], [-20, 90], [0, 44],
]
const curve = new CatmullRomCurve3(controls.map(([x, z]) => new Vector3(x, 0, z)), true)
curve.arcLengthDivisions = 2000
export const route = curve.getSpacedPoints(Math.ceil(curve.getLength() / 2)).slice(0, -1)
export const right = route.map((_, i) => {
  const prev = route[(i + route.length - 1) % route.length]
  const next = route[(i + 1) % route.length]
  return new Vector3(prev.z - next.z, 0, next.x - prev.x).normalize()
})

// Index only segments that can influence the road and its shoulders.
const sectors = new Map()
const sector = (x, z) => Math.floor(x / 32) + 128 * Math.floor(z / 32)
route.forEach(({ x, z }, i) => {
  const next = route[(i + 1) % route.length]
  const dx = next.x - x, dz = next.z - z
  const segment = { x, z, dx, dz, length2: dx * dx + dz * dz, i }
  for (let a = -64; a <= 64; a += 32) {
    for (let b = -64; b <= 64; b += 32) {
      const key = sector(x + a, z + b)
      if (!sectors.has(key)) sectors.set(key, [])
      sectors.get(key).push(segment)
    }
  }
})

// Fractional sample and signed lateral metres. Beyond 48 m only desert remains.
export function roadAt(x, z) {
  const candidates = sectors.get(sector(x, z))
  if (!candidates) return null
  let best = 48 ** 2, index, side
  for (const s of candidates) {
    const u = x - s.x, v = z - s.z
    const t = Math.max(0, Math.min(1, (u * s.dx + v * s.dz) / s.length2))
    const d = (u - t * s.dx) ** 2 + (v - t * s.dz) ** 2
    if (d < best) {
      best = d
      index = (s.i + t) % route.length
      side = v * s.dx - u * s.dz
    }
  }
  return index === undefined ? null : { index, offset: Math.sqrt(best) * (side < 0 ? -1 : 1) }
}

// The extra metre covers the gaps between centreline samples.
export function nearCircuit(x, z, radius) {
  const limit = (HALF_WIDTH + 1 + radius) ** 2
  for (const p of route) {
    if ((x - p.x) ** 2 + (z - p.z) ** 2 < limit) return true
  }
  return false
}
