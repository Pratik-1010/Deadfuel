import { salvage } from './salvage.js'
import { heightAt } from './elevation.js'
import { yards } from './yards.js'

const steel = 0x403737
const rust = 0x98472c
const oxide = 0x663728
const chalk = 0xd7ba8a
const faded = 0xa77a52

// Bake each yard separately so distant yards outside the camera can be culled.
export function addIndustry(scene, obstacle) {
  function yard(x, z, yaw, build) {
    const { box, drum, bake } = salvage()
    function solid(u, v, radius, height) {
      obstacle(x + u * Math.cos(yaw) + v * Math.sin(yaw),
        z - u * Math.sin(yaw) + v * Math.cos(yaw), radius, height)
    }
    build({ box, drum, solid })
    bake(scene, build.name, x, heightAt(x, z), z, yaw)
  }

  const builders = { refinery, pumpjack, silos }
  for (const [x, z, yaw, type] of yards) yard(x, z, yaw, builders[type])
}

function tank({ box, drum, solid }, x, z, r, h, color) {
  solid(x, z, r, h)
  drum(color, x, h / 2, z, r, h)
  drum(oxide, x, h + 0.35, z, r + 0.13, 0.7, 'y', 20, r * 0.45)
  drum(steel, x, h + 0.87, z, 0.45, 0.4)
  drum(chalk, x, h * 0.73, z, r + 0.03, 0.82)
  for (const y of [0.35, h * 0.35, h * 0.54, h]) {
    drum(steel, x, y, z, r + 0.075, 0.13)
  }
  // A broken ladder and drainpipe down the exposed side.
  for (const side of [-1, 1]) box(steel, x + side * 0.32, h * 0.6, z + r + 0.13, 0.07, h, 0.08)
  for (let y = 1.7; y < h; y += 0.5) box(steel, x, y, z + r + 0.13, 0.64, 0.06, 0.08)
  drum(oxide, x - r, h / 2, z + 0.6, 0.16, h + 1)
}

function refinery(parts) {
  const { box, drum, solid } = parts
  tank(parts, 0, 0, 4.4, 7, faded)
  tank(parts, -2, -9, 3.1, 5.5, oxide)
  for (const [x, z, h] of [[6, -8, 15], [9, -11, 11]]) {
    solid(x, z, 1.65, h)
    drum(oxide, x, 1.2, z, 1.7, 2.4)
    drum(rust, x, h / 2, z, 1.24, h, 'y', 20, 0.79)
    for (const y of [h - 1.7, h - 4.25]) drum(chalk, x, y, z, 1.24 - 0.45 * y / h + 0.04, 1.2)
    drum(steel, x, h, z, 0.91, 0.4)
  }
  box(steel, 2, 4.7, -8, 8, 0.55, 1.45)
  for (let i = 0; i < 7; i++) box(steel, i, 5.4, -7.32, 0.08, 1, 0.08)
  box(oxide, 3, 5.88, -7.32, 6, 0.08, 0.08)
}

function silos(parts) {
  const { box } = parts
  for (const [x, h, color] of [[-6, 12, oxide], [0, 15, faded], [6, 9, rust]]) {
    tank(parts, x, 0, 2.8, h, color)
  }
  box(steel, 2.5, 15.4, 0, 16, 0.85, 1.3, -0.21)
  for (const x of [-5, 6]) {
    for (const z of [-0.52, 0.52]) box(oxide, x, x < 0 ? 14.7 : 12, z, 0.24, 4.9, 0.23)
  }
  box(oxide, 9, 12.2, 0, 0.56, 3.8, 0.8)
}

function pumpjack({ box, drum, solid }) {
  for (const x of [-4, 0, 4]) solid(x, 0, 2.1, 2)
  box(oxide, 0, 0.5, 0, 12, 1, 3.6)
  box(steel, -4, 2, 0, 3, 2.1, 2.8)
  for (const z of [-1.2, 1.2]) {
    for (const s of [-1, 1]) box(steel, s, 4, z, 0.42, 6.6, 0.4, s * 0.31)
    box(oxide, -4, 4.35, z, 0.18, 3.3, 0.18, 0.23)
    box(rust, -3.25, 2.75, z, 1.6, 1.25, 0.36, -0.4)
  }
  box(steel, 0, 6.9, 0, 1.4, 0.8, 3.1)
  box(rust, 0, 7.3, 0, 12, 0.75, 1.15, 0.25)
  box(faded, 5.55, 8.2, 0, 1.55, 3.25, 1.55, -0.17)
  drum(steel, 5.25, 4, 0, 0.08, 6)
  drum(oxide, 5.25, 1.72, 0, 0.48, 1.45)
}
