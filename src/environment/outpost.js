import { route, right } from './circuit.js'
import { heightAt } from './elevation.js'
import { salvage, stencil } from './salvage.js'

const steel = 0x3a3031, oxide = 0x7f3622, rust = 0xb15127
const bone = 0xd7b78d, ochre = 0xb77832, blue = 0x3e6566

// Four rickety legs over an empty cistern. The wheel is seized and missing blades.
function windpump({ beam, box, drum, solid, pennant }) {
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const post = h => [s * (3 - h * 0.089), h, t * (3 - h * 0.089)]
      beam(steel, post(-2), post(12), 0.33)
      solid(s * 2.96, t * 2.96, 0.34, 10)
      for (let h = 0; h < 12; h += 4) {
        const [x, , z] = post(h + 4)
        beam(oxide, post(h), [-x, h + 4, z], 0.14)
        beam(oxide, post(h), [x, h + 4, -z], 0.14)
        box(steel, 0, h + 4, z, Math.abs(x * 2), 0.27, 0.23)
      }
    }
    box(steel, s * 3.14, 12.7, 0, 0.09, 0.1, 6.3)
    box(steel, 0, 12.7, s * 3.14, 6.36, 0.1, 0.09)
    for (let j = -3; j <= 3; j += 2) {
      box(oxide, j, 12.1, s * 3.14, 0.1, 1.3, 0.1)
      box(steel, s * 3.14, 12.1, j, 0.1, 1.3, 0.1)
    }
  }
  solid(0, 0, 1.96, 2.74)
  drum(blue, 0, 1, 0, 1.96, 3.5)
  drum(steel, 0, 7, 0, 0.28, 10)
  box(steel, 0, 11.5, 0, 6.5, 0.53, 6.5)
  drum(rust, 0, 14.62, 0, 2.58, 5.8, 'y', 24)
  drum(bone, 0, 14.95, 0, 2.6, 1.7, 'y', 24)
  for (const y of [12, 13.77, 16.1, 17.5]) drum(steel, 0, y, 0, 2.67, 0.18, 'y', 24)
  drum(oxide, 0, 18.18, 0, 2.92, 1.37, 'y', 24, 0.78)
  drum(steel, 0, 20.5, 0, 0.21, 5.4)
  drum(steel, 0, 23, 0, 0.52, 4.5, 'z')
  box(blue, 0, 23.3, -2.95, 0.16, 2.7, 2.02, 0, -0.24)
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8
    const point = (r, angle) => [r * Math.cos(angle), 23 + r * Math.sin(angle), 2]
    beam(steel, point(0, a), point(3.5, a), 0.07)
    beam(oxide, point(3.5, a), point(3.5, a + Math.PI / 8), 0.11)
    if (![1, 5, 6, 12].includes(i)) {
      box(i % 3 ? bone : rust, ...point(3.83, a), 2.37, 0.95, 0.15, a, 0, 0.12)
    }
  }
  box(steel, -3, 15, 3, 0.15, 7, 0.15)
  pennant(-3, 18.35, 3, 2.31)
}

// Shelters made from dismantled freight boxes. The barricade facing the course is open.
function shack({ box, beam, drum, canopy, pennant, solid }, paint, floors) {
  for (const s of [-1, 1]) {
    solid(s * 2.66, 0, 1.94, 2.9 * floors)
    for (const t of [-1, 1]) box(steel, s * 4.41, 0.5, t * 1.56, 0.34, 4.8, 0.32)
    box(steel, s * 4.39, 1.1, 5.88, 0.13, 4.7, 0.13)
    solid(s * 4.39, 5.88, 0.14, 3.41)
  }
  solid(0, 0, 1.91, 3.3)
  box(oxide, 0, 0.08, 0, 8.96, 2.76, 3.63)
  box(steel, 0, 1.42, 0, 9.14, 0.28, 3.84)
  for (let j = 0; j < floors; j++) {
    const y = 2.7 + j * 2.78, x = -j * 0.72
    const color = j ? blue : paint
    box(steel, x, y, 0, 8.82, 2.62, 3.3)
    for (let i = -12; i <= 12; i++) {
      if (j && i > 4 || !j && i >= -6 && i < 0) continue
      box(color, x + 0.35 * i, y, 1.7, 0.35, 2.65, i % 2 ? 0.23 : 0.11)
    }
    box(oxide, x, y + 1.34, 0.53, 9.73, 0.17, 4.99, 0.02, -0.05)
    for (const s of [-1, 1]) {
      box(color, x + s * 4.45, y, 0, 0.12, 2.71, 3.53)
      box(steel, x + s * 4.45, y, 1.84, 0.16, 2.73, 0.15)
      beam(steel, [x + s * 4.42, y + 0.24, 1.62], [x + s * 4.42, y + 1.34, 2.92], 0.11)
    }
  }
  canopy(paint === rust ? ochre : 0x922513, 0, 4.23, 4, 8.8, 3.8, 1.15)
  box(steel, 0, 3.09, 5.87, 9.2, 0.14, 0.14)
  for (let i = 0; i < 6; i++) {
    drum(i % 2 ? oxide : blue, -4 + 1.43 * i, 0.56, 3.33 + Math.sin(i), 0.48, 1.78)
    solid(-4 + 1.43 * i, 3.33 + Math.sin(i), 0.46, 1.4)
  }
  const h = 5 + 2.78 * floors
  box(steel, -3.48, h - 2.08, -0.41, 0.14, 4.22, 0.14)
  pennant(-3.48, h, -0.41, 1.42)
  for (let i = 0; i < 8; i++) box(steel, 3.5, i * 0.39, 1.99, 1, 0.08, 0.11)
  for (const x of [3, 4]) box(steel, x, 1.25, 1.99, 0.08, 3.54, 0.11)
}

function hoist({ box, beam, drum, solid, pennant }) {
  for (const i of [-2.7, 0, 2.7]) solid(i, 0, 1.7, 3)
  box(oxide, 0, 0.9, 0, 8.4, 3.2, 3.8)
  box(steel, -1.7, 4.15, 0, 4.39, 3.36, 3.56)
  box(ochre, -1.7, 3.48, 0, 4.49, 1.98, 3.68)
  box(rust, -1.7, 5.92, 0, 4.8, 0.21, 4.28, -0.09)
  for (const s of [-1, 1]) {
    const z = s * 0.81
    beam(steel, [-3, 3, z], [-1, 10, z], 0.27)
    beam(steel, [-1, 10, z], [2.7, 3, z], 0.27)
    beam(steel, [-1, 10, z], [11, 15, z], 0.079)
    for (const k of [0, 1]) beam(ochre, [1 + k, 3, z], [10 + k, 15, z], 0.22)
    for (let i = 0; i < 12; i++) {
      const x = i * 0.75 + 1, y = 3 + i
      beam(oxide, [x + i % 2, y, z], [x + 1.75 - i % 2, y + 1, z], 0.12)
    }
  }
  drum(rust, 10.58, 15.1, 0, 0.62, 2.2, 'z')
  for (const x of [10.15, 11]) beam(steel, [x, 15, 0], [x, 8.43, 0], 0.063)
  drum(steel, 10.56, 7.76, 0, 0.53, 1.38, 'y', 6, 0.95)
  pennant(10.56, 7.71, 0.53, 1.92)
}

export function addOutpost(scene, obstacle) {
  function site(index, offset, turn, build, ...args) {
    const { x, z } = route[index].clone().addScaledVector(right[index], offset)
    const yaw = Math.atan2(-right[index].z, right[index].x) + turn
    const kit = salvage()
    function solid(u, v, r, h) {
      obstacle(x + u * Math.cos(yaw) + v * Math.sin(yaw), z - u * Math.sin(yaw) + v * Math.cos(yaw), r, h)
    }
    build({ ...kit, solid }, ...args)
    return kit.bake(scene, build.name, x, heightAt(x, z), z, yaw)
  }

  site(128, -19, 0.19, hoist)
  site(522, 18.5, -1.42, shack, rust, 1)
  site(531, 15.5, -0.42, windpump)
  const shelter = site(540, 18.9, -1.51, shack, ochre, 2)
  stencil(shelter, 'WATER', 2, 2.74, 1.84, 4.23, 1.14)
  site(550, 23, -1.06, shack, blue, 1)
  site(543, -18.75, 1.28, shack, blue, 2)
  site(793, -20.4, 0.39, hoist)
}
