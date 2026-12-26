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

// The extra metre covers the gaps between centreline samples.
export function nearCircuit(x, z, radius) {
  const limit = (HALF_WIDTH + 1 + radius) ** 2
  for (const p of route) {
    if ((x - p.x) ** 2 + (z - p.z) ** 2 < limit) return true
  }
  return false
}
