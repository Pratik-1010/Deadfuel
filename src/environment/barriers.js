import {
  BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, Object3D,
} from 'three'
import { HALF_WIDTH, right, route } from './circuit.js'
import { heightAt } from './elevation.js'
import { weatheredIron } from './patina.js'

// Apex samples for exposed bends. Keep the approaches to both jumps open.
const bends = [49, 83, 134, 200, 254, 321, 382, 426, 492, 552, 615, 668, 731, 803, 854, 944]

function verge(index, offset) {
  const point = route[index].clone().addScaledVector(right[index], offset)
  point.y = heightAt(point.x, point.z)
  return point
}

export function addBarriers(scene, wall) {
  const scrap = []
  const reflectors = []
  const frame = new Object3D()
  const part = new Object3D()
  frame.add(part)
  const cube = new BoxGeometry()

  function box(batch, color, x, y, z, w, h, d, angle = 0) {
    part.position.set(x, y, z)
    part.scale.set(w, h, d)
    part.rotation.z = angle
    frame.updateMatrixWorld()
    batch.push({ matrix: part.matrixWorld.clone(), color: new Color(color) })
  }

  for (const apex of bends) {
    // Positive turn is right, so the guard blocks go to the driver's left.
    const turn = Math.sign(route[apex + 8].clone().sub(route[apex]).dot(right[apex]))
    const outside = -turn * (HALF_WIDTH + 1.9)
    for (let i = apex - 9; i < apex + 9; i += 2) {
      const a = verge(i, outside)
      const b = verge(i + 2, outside)
      const span = Math.hypot(b.x - a.x, b.z - a.z)
      const yaw = Math.atan2(a.z - b.z, b.x - a.x)
      frame.position.lerpVectors(a, b, 0.5)
      frame.rotation.set(0, yaw, Math.atan2(b.y - a.y, span), 'YXZ')
      const { x, z } = frame.position
      wall(x, z, yaw, span + 0.06, 0.8, 1.05)

      const length = a.distanceTo(b)
      const paint = [0x944729, 0x693526, 0x9b6040, 0x735446][i % 4]
      box(scrap, 0x412d26, 0, 0.14, 0, length, 0.48, 0.8)
      box(scrap, paint, 0, 0.62, 0, length - 0.04, 0.78, 0.44, 0.056 * Math.sin(i))
      box(scrap, 0x382622, 0, 0.77, 0, length, 0.09, 0.52)
      box(scrap, 0x513e31, 1.7, 0.57, 0, 0.22, 1.35, 0.68, 0.14 * Math.cos(i))
    }

    for (const index of [apex - 6, apex, apex + 6]) {
      const base = verge(index, outside - turn * 0.5)
      const approach = route[index - 12]
      frame.position.copy(base)
      frame.rotation.set(0, Math.atan2(approach.x - base.x, approach.z - base.z), Math.sin(index) * 0.1, 'YXZ')
      box(scrap, 0x473730, 0, 1, 0, 0.15, 2.1, 0.15)
      // Three mismatched strips of sheet iron, bolted to the same upright.
      for (let j = -1; j <= 1; j++) {
        const shift = 0.09 * Math.sin(index * 7 + j)
        box(scrap, j ? 0x8b4226 : 0x5d4032, shift, 2.12 + 0.51 * j, 0, 2.31, 0.5, 0.16)
        box(reflectors, j ? 0x3e271d : 0x30211e, shift, 2.12 + 0.51 * j, 0.09, 2.16, 0.465, 0.03)
        for (const s of [-1, 1]) {
          box(scrap, 0xb49569, s * 0.96 + shift, 2.12 + 0.51 * j, 0.11, 0.075, 0.073, 0.05)
        }
      }
      for (const x of [-0.46, 0.46]) {
        for (const side of [-1, 1]) {
          box(reflectors, 0xffbf59, x, 2.12 + side * 0.22, 0.12,
            0.87, 0.29, 0.02, -turn * side * Math.PI / 4 + 0.05 * Math.sin(index + x * 4))
        }
      }
    }
  }

  function addBatch(parts, material, shadows) {
    const mesh = new InstancedMesh(cube, material, parts.length)
    parts.forEach(({ matrix, color }, i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = mesh.receiveShadow = shadows
    scene.add(mesh)
  }
  const iron = weatheredIron().clone()
  iron.vertexColors = false // The tint comes from the instances.
  addBatch(scrap, iron, true)
  addBatch(reflectors, new MeshBasicMaterial({ map: iron.map }), false)
}
