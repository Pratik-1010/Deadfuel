import { bridge, wreckage } from './crossing.js'
import { salvage, stencil } from './salvage.js'

const oxide = 0x873e27, rust = 0xa45730, dark = 0x3d302b, safety = 0xe89d38
const girder = 0x663723, iron = 0x665953

export function addBridge(scene) {
  const { box, beam, drum, bake } = salvage()
  const { x, z, yaw, halfLength, halfWidth, rail } = bridge
  const length = halfLength * 2

  // Riveted deck plates with two worn wheel paths, expansion joints and patched shoulders.
  box(dark, 0, -0.45, 0, halfWidth * 2, 0.84, length)
  for (let i = 0; i < 25; i++) {
    const at = i * 2 - 24
    for (const side of [-1, 1]) {
      const patch = [iron, 0x74645a, 0x635a54, 0x736258, 0x5a504c][(i * 3 + side + 2) % 5]
      box(patch, side * 4.1, -0.05, at, 8.17, 0.11, 1.96)
      for (const u of [0.2, 5.84, 7.9]) box(dark, side * u, 0.012, at + 0.84, 0.07, 0.018, 0.07)
      if (i % 4 === 2) box(0x473632, side * 6, 0.012, at, 2.3, 0.012, 0.53, 0, 0, 0.14 * side)
    }
    if (i % 5 === 0) box(dark, 0, 0.009, at - 0.86, 16.4, 0.011, 0.15)
  }
  for (const side of [-1, 1]) {
    const u = side * rail
    for (const at of [-14, 14]) {
      box(0x756052, side * 6, -9, at, 2.6, 16, 3)
      box(0x483b36, side * 6, -1.45, at, 3.2, 1.1, 3.9)
    }
    box(girder, u, -0.75, 0, 0.6, 1.5, length + 1)
    box(oxide, u, 8.5, 0, 0.56, 0.82, length)
    box(dark, u, 8.07, 0, 0.77, 0.12, length)
    box(0x776456, u, 0.33, 0, 0.64, 0.7, length + 2)
    for (const h of [0.75, 1.45]) box(rust, u, h, 0, 0.52, 0.18, length + 2)
    for (let i = 0; i < 9; i++) {
      const at = -halfLength + i * length / 8
      box(oxide, u, 4.1, at, 0.47, 8.2, 0.56)
      box(dark, u, 1.22, at, 0.81, 2.4, 0.64)
      box(rust, u, 7.92, at, 0.65, 1.32, 0.98)
      if (i < 8) {
        const next = at + length / 8
        beam(i % 3 ? oxide : girder, [u, i % 2 ? 8 : 0.9, at], [u, i % 2 ? 0.9 : 8, next], 0.38, 0.54)
        beam(girder, [u, 8.5, at], [-u, 8.5, next], 0.17)
        for (let j = 0; j < 3; j++) {
          const pos = at + (j + 0.5) * length / 24
          box(dark, u, 1.06, pos, 0.17, 0.85, 0.18)
          box(i % 2 ? 0xcbb284 : safety, u - 0.33 * side, 0.4, pos, 0.04, 0.16, 1.5)
        }
      }
      beam(girder, [u, 5, at], [side * 5.3, 8.4, at], 0.22)
      if (side > 0) box(girder, 0, 8.32, at, 17, 0.52, 0.42)
    }
    for (const at of [-halfLength, halfLength]) {
      box(0x26201e, u, 2.1, at, 0.78, 4.2, 0.83)
      for (let j = 0; j < 6; j++) box(safety, u, 0.32 + j * 0.65, at, 0.84, 0.25, 0.87, -0.44 * side)
    }
  }

  // One pipeline still hangs from the stanchions. The neighbouring span broke into the wash.
  drum(rust, 9, 2.16, 0, 0.31, 52, 'z')
  for (let i = -24; i <= 24; i += 6) drum(dark, 9, 2.16, i, 0.39, 0.21, 'z')
  for (const { x, y, z, width, height, depth, roll, pitch } of wreckage) {
    box(roll ? girder : oxide, x, y, z, width, height, depth, roll, pitch)
  }
  box(dark, 0, 7.32, halfLength, 10.2, 1.67, 0.41)
  const span = bake(scene, 'Rustwater Crossing', x, 0, z, yaw)
  stencil(span, 'RUSTWATER   //   09', 0, 7.32, halfLength + 0.22, 9.7, 1.3)
}
