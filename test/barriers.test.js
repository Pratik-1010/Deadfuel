import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { addBarriers } from '../src/environment/barriers.js'
import { HALF_WIDTH, route } from '../src/environment/circuit.js'
import { createPhysics } from '../src/physics/world.js'
import { drive } from '../src/vehicle/drive.js'

test('a rotated barrier stops the car across its full width', async () => {
  const { world, car, wall } = await createPhysics()
  wall(4, -18, Math.PI / 2, 12, 0.8, 1.05)
  car.setTranslation({ x: -14, y: 0, z: -14 }, true)
  car.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true)
  for (let i = 0; i < 180; i++) {
    drive(car, 1, 0)
    world.step()
  }
  assert.ok(Math.abs(car.translation().x - (4 - 0.4 - 2.35)) < 0.1)
  world.free()
})

test('bend barriers stay outside both lanes and leave the straights open', () => {
  const scene = new Scene()
  let coverage = 0
  addBarriers(scene, (x, z, yaw, width, depth) => {
    coverage += width
    const sin = Math.sin(yaw)
    const cos = Math.cos(yaw)
    for (const p of route) {
      const dx = p.x - x
      const dz = p.z - z
      if (dx * dx + dz * dz > 225) continue
      const u = Math.max(0, Math.abs(dx * cos - dz * sin) - width / 2)
      const v = Math.max(0, Math.abs(dx * sin + dz * cos) - depth / 2)
      // An extra metre covers the gap between successive route samples.
      assert.ok(Math.hypot(u, v) > HALF_WIDTH + 1, `Wall intrudes at ${x}, ${z}`)
    }
  })
  assert.ok(coverage > 0 && coverage < route.length * 2)
})
