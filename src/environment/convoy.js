import { route, right } from './circuit.js'
import { heightAt } from './elevation.js'
import { salvage } from './salvage.js'

const steel = 0x453833, soot = 0x231f1f, rust = 0x944424, brass = 0xb67c46
const bone = 0xd9b07c, enamel = 0x458284

function axle({ drum }, z, radius, gauge, bare = false) {
  drum(steel, 0, radius, z, radius * 0.24, gauge * 2, 'x')
  for (const side of [-1, 1]) {
    if (!bare || side < 0) drum(soot, side * gauge, radius, z, radius, radius * 0.66, 'x')
    drum(rust, side * gauge, radius, z, radius * 0.62, radius * 0.72, 'x')
    drum(steel, side * gauge, radius, z, radius * 0.37, radius * 0.75, 'x')
    drum(brass, side * gauge, radius, z, radius * 0.2, radius * 0.85, 'x')
  }
}

// Smashed roof, open windows and stripped wheel hubs. The bonnet is off its hinges.
function shell(kit, paint) {
  const { box, beam } = kit
  axle(kit, 1.66, 0.48, 1.04, true)
  axle(kit, -1.65, 0.48, 1.04)
  box(steel, 0, 0.44, 0, 2, 0.31, 5.1)
  box(paint, 0, 0.88, 0, 2.25, 0.58, 4.92)
  box(soot, 0, 1.19, 0, 1.99, 0.09, 4.58)
  box(paint, 0, 1.5, -1.94, 2.17, 0.12, 1.27, 0.07, 0.55)
  box(steel, 0, 0.79, -2.49, 1.21, 0.39, 0.1)
  box(paint, 0, 1.21, 1.96, 2.25, 0.14, 1.11)
  box(steel, 0, 0.58, 2.57, 2.36, 0.18, 0.19, -0.18)
  box(rust, 0, 1.98, 0.13, 1.94, 0.12, 1.88, 0.07, -0.08)
  for (const s of [-1, 1]) {
    beam(rust, [s, 1, -1.46], [0.92 * s, 1.93, -0.72], 0.09)
    beam(paint, [s, 1, 1.65], [0.92 * s, 2.04, 0.99], 0.12)
    box(0x8a2817, 0.83 * s, 1, 2.48, 0.45, 0.18, 0.06)
    box(bone, s * 1.13, 0.97, 0, 0.035, 0.13, 4.7)
    box(soot, s * 0.51, 1.32, 0.28, 0.65, 0.6, 0.23, 0.09, -0.21)
  }
}

function tanker(kit, paint) {
  const { box, beam, drum } = kit
  for (const z of [-6.15, -2.94, 3.75, 5.27]) axle(kit, z, 0.78, 1.28, z === 3.75)
  box(steel, 0, 1.08, 0, 2.18, 0.47, 13.5)
  box(soot, 0, 0.82, 6.8, 3.27, 0.32, 0.47)
  box(rust, 0, 1.85, -4.95, 2.98, 1.29, 3.53)
  box(paint, 0, 2.37, -4.42, 3.08, 0.75, 2.51)
  box(soot, 0, 2.9, -4.58, 2.56, 0.79, 1.74)
  box(paint, 0, 3.91, -4.49, 3.26, 0.22, 2.76, -0.055)
  box(steel, 0, 2.01, -6.76, 1.78, 1.25, 0.35)
  for (let i = 0; i < 7; i++) box(soot, 0, 1.6 + i * 0.15, -6.96, 1.53, 0.081, 0.05)
  box(steel, 0, 0.9, -7, 3.37, 0.58, 0.34, 0.06)
  for (const s of [-1, 1]) {
    box(steel, 1.36 * s, 3.17, -5.53, 0.14, 1.48, 0.16, 0, 0.24)
    box(paint, 1.38 * s, 3.17, -3.53, 0.16, 1.43, 0.36)
    box(soot, 1.4 * s, 1.67, -6.2, 0.59, 0.22, 1.9)
    drum(steel, 1.53 * s, 3, -3.05, 0.14, 4.86)
    drum(soot, 1.53 * s, 5.47, -3.05, 0.18, 0.18)
    for (let i = 0; i < 3; i++) {
      box(steel, 1.46 * s, 3 + i * 0.24, -4.5, 0.09, 0.08, 2.2, 0, -0.12)
    }
    box(steel, 1.36 * s, 1.32, 2.17, 0.27, 0.29, 9.26)
    beam(rust, [1.3 * s, 1.42, 2.95], [1.3 * s, 2.36, -0.28], 0.19)
  }
  drum(paint, 0, 2.83, 2.13, 1.62, 8.67, 'z', 20)
  for (const z of [-2.22, -1.89, 0.52, 3.85, 6.11, 6.47]) {
    drum(steel, 0, 2.83, z, 1.68, 0.13, 'z', 20)
  }
  drum(bone, 0, 2.83, 1.97, 1.632, 1.15, 'z', 20)
  drum(rust, 0, 2.83, 6.57, 1.46, 0.19, 'z', 20)
  drum(soot, 0, 2.83, 6.69, 0.61, 0.16, 'z')
  for (const z of [0, 3.5]) drum(steel, 0, 4.55, z, 0.55, 0.35)
  for (const x of [0.7, 1.26]) box(steel, x, 2.81, 6.86, 0.065, 3.44, 0.07)
  for (let i = 0; i < 9; i++) box(brass, 0.98, 1.25 + i * 0.39, 6.86, 0.59, 0.067, 0.075)
}

export function addConvoy(scene, obstacle) {
  function wreck(index, offset, turn, roll, build, paint) {
    const center = route[index].clone().addScaledVector(right[index], offset)
    const yaw = Math.atan2(-right[index].z, right[index].x) + turn
    const half = build === tanker ? 6.05 : 1.84
    const radius = build === tanker ? 1.63 : 1.13
    const along = (v, u = 0) => [
      center.x + v * Math.sin(yaw) + u * Math.cos(yaw),
      center.z + v * Math.cos(yaw) - u * Math.sin(yaw),
    ]
    const front = heightAt(...along(-half)), back = heightAt(...along(half))
    const kit = salvage()
    build(kit, paint)
    const y = (front + back) / 2 - 0.33
    const mesh = kit.bake(scene, build === tanker ? 'Fuel hauler' : 'Stripped shell', center.x, y, center.z, yaw)
    // Roll around the middle of the load, then bed the chassis into the local incline.
    if (Math.abs(roll) > 1) mesh.geometry.translate(0, -2.62, 0).rotateZ(roll).translate(0, 1.6, 0)
    else mesh.geometry.rotateZ(roll)
    mesh.rotation.set(Math.atan2(front - back, 2 * half), yaw, 0, 'YXZ')
    const steps = Math.ceil(half / (radius * 0.56))
    for (let i = 0; i <= steps; i++) {
      obstacle(...along(half * (2 * i / steps - 1)), radius, build === tanker ? 3.25 : 1.39)
    }
    if (Math.abs(roll) > 1) {
      // The wheel axles and broken stacks are horizontal on the two overturned rigs.
      for (const v of [-6.15, -2.94, 3.75, 5.27]) obstacle(...along(v, Math.sign(roll) * 1.84), 0.74, 2.1)
      obstacle(...along(-3.05, -Math.sign(roll) * 2.31), 0.53, 0.66)
    }
  }

  // A dry loading yard, a burnt-out downhill runaway and the convoy that never crossed.
  wreck(28, 10.85, -0.13, 0.09, tanker, enamel)
  wreck(34, -11, -1.14, -0.22, shell, brass)
  wreck(59, 10.1, 0.51, 0.24, shell, rust)
  wreck(116, -11.7, 1.49, 0.14, shell, enamel)
  wreck(447, -13, 0.38, 1.48, tanker, brass)
  wreck(453, -10.9, 1.1, 0.15, shell, rust)
  wreck(510, 11.5, -0.9, -0.13, shell, bone)
  wreck(755, -12.5, -0.29, -0.16, tanker, rust)
  wreck(763, 10.6, 0.82, 0.12, shell, bone)
  wreck(772, -11.5, -1.14, 0.08, shell, enamel)
  wreck(779, 13.2, 2.62, -1.6, tanker, enamel)
  wreck(784, 11, -0.41, -0.23, shell, soot)
  wreck(814, -12.8, 3.55, -0.1, tanker, bone)
  wreck(823, -12, -1.28, 0.06, shell, rust)
  wreck(824, -15.9, -0.25, -0.25, shell, brass)
}
