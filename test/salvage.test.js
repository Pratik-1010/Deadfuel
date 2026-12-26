import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { HALF_WIDTH, right, roadAt, route } from '../src/environment/circuit.js'
import { addConvoy } from '../src/environment/convoy.js'
import { addOutpost } from '../src/environment/outpost.js'
import { heightAt } from '../src/environment/elevation.js'
import { createPhysics } from '../src/physics/world.js'
import { IMPACT_LIMIT } from '../src/vehicle/damage.js'

test('salvage is embedded in the sand and clears the entire course at car height', () => {
  const scene = new Scene()
  addConvoy(scene, () => {})
  addOutpost(scene, () => {})
  scene.updateMatrixWorld()
  const point = new Vector3()
  for (const mesh of scene.children) {
    const positions = mesh.geometry.attributes.position
    let bottom = Infinity, top = -Infinity
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
      const y = point.y - heightAt(point.x, point.z)
      bottom = Math.min(y, bottom)
      top = Math.max(y, top)
      if (y < 3) assert.ok(Math.abs(roadAt(point.x, point.z)?.offset ?? Infinity) > HALF_WIDTH, mesh.name)
    }
    assert.ok(bottom < 0 && top > 1, mesh.name)
  }
})

test('running wide into upright and overturned haulers produces a real impact', async t => {
  const { car, world, obstacle, resetCar, stepPhysics } = await createPhysics()
  t.after(() => world.free())
  addConvoy(new Scene(), obstacle)
  for (const [i, side] of [[28, 1], [447, -1], [779, 1], [814, -1]]) {
    resetCar(route[i], Math.atan2(-right[i].z, right[i].x) - side * Math.PI / 2)
    car.setLinvel(right[i].clone().multiplyScalar(side * 32), true)
    let impact = 0
    for (let j = 0; j < 30; j++) impact = Math.max(impact, stepPhysics(IMPACT_LIMIT))
    assert.ok(impact > IMPACT_LIMIT, 'No contact near ' + i)
    assert.ok(new Vector3().copy(car.translation()).sub(route[i]).dot(right[i]) * side < 12)
  }
})
