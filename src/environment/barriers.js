import {
  BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
} from 'three'
import { HALF_WIDTH, right, route } from './circuit.js'
import { heightAt } from './elevation.js'

// Apex samples for exposed bends. Keep the approaches to both jumps open.
const bends = [49, 83, 134, 200, 254, 321, 382, 426, 492, 552, 615, 668, 731, 803, 854, 944]

function verge(index, offset) {
  const point = route[index].clone().addScaledVector(right[index], offset)
  point.y = heightAt(point.x, point.z)
  return point
}

export function addBarriers(scene, wall) {
  const concrete = []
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
      const paint = (i - apex + 9) % 4 === 0 ? 0xcc4a16 : 0xe1bc89
      box(concrete, 0x645247, 0, 0.16, 0, length, 0.52, 0.8)
      box(concrete, paint, 0, 0.7, 0, length - 0.04, 0.68, 0.48)
      box(concrete, 0x392e29, 0, 0.56, 0, length, 0.14, 0.5)
    }

    for (const index of [apex - 6, apex, apex + 6]) {
      const base = verge(index, outside - turn * 0.5)
      const approach = route[index - 12]
      frame.position.copy(base)
      frame.rotation.set(0, Math.atan2(approach.x - base.x, approach.z - base.z), 0)
      box(concrete, 0x473730, 0, 1, 0, 0.15, 2.1, 0.15)
      box(concrete, 0x29201b, 0, 2.12, 0, 2.28, 1.56, 0.16)
      box(reflectors, 0xffab1d, 0, 2.12, 0.09, 2.16, 1.44, 0.03)
      for (const x of [-0.46, 0.46]) {
        for (const side of [-1, 1]) {
          box(reflectors, 0x211914, x, 2.12 + side * 0.22, 0.12,
            0.85, 0.26, 0.02, -turn * side * Math.PI / 4)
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
  addBatch(concrete, new MeshStandardMaterial(), true)
  addBatch(reflectors, new MeshBasicMaterial(), false)
}
