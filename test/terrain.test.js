import test from 'node:test'
import assert from 'node:assert/strict'
import RAPIER from '@dimforge/rapier3d-compat'
import { CHECKPOINTS, right, roadAt, route } from '../src/environment/circuit.js'
import { heightAt } from '../src/environment/elevation.js'
import { createPhysics } from '../src/physics/world.js'
import { yards } from '../src/environment/yards.js'

test('pumpjack sites are graded across the full machinery footprint', () => {
  for (const [x, z, , type] of yards) {
    if (type !== 'pumpjack') continue
    for (let dx = -6; dx <= 6; dx++) {
      for (let dz = -3; dz <= 3; dz++) {
        assert.ok(Math.abs(heightAt(x + dx, z + dz) - heightAt(x, z)) < 0.01)
      }
    }
  }
})

test('road projection preserves the sign and the closing seam on both shoulders', () => {
  for (const [i, p] of route.entries()) {
    for (const side of [-7, 0, 7]) {
      const at = p.clone().addScaledVector(right[i], side)
      const { index, offset } = roadAt(at.x, at.z)
      const delta = Math.abs(index - i)
      assert.ok(Math.min(delta, route.length - delta) < 0.2)
      assert.ok(Math.abs(offset - side) < 0.02)
    }
  }
  assert.equal(roadAt(420, 420), null)
})

test('the ridge drops into a basin below the grid without a hidden floor', async t => {
  const { car, world, grounded, resetCar } = await createPhysics()
  t.after(() => world.free())
  const [ridge, basin] = CHECKPOINTS.slice(4, 6).map(i => route[i])
  const low = heightAt(basin.x, basin.z)
  assert.ok(low < -4)
  assert.ok(heightAt(ridge.x, ridge.z) - low > 16)
  resetCar(basin)
  for (let i = 0; i < 60; i++) world.step()
  assert.ok(grounded())
  assert.ok(Math.abs(car.translation().y - low) < 0.05)
})

test('driving height agrees with Rapier across the racing lines and shoulders', async t => {
  const { world } = await createPhysics()
  t.after(() => world.free())
  world.step()
  for (let i = 0; i < route.length; i += 3) {
    for (const side of [-12, -3.2, 0, 3.2, 12]) {
      const p = route[i].clone().addScaledVector(right[i], side)
      const x = p.x + 0.127, z = p.z + 0.071
      const ray = new RAPIER.Ray({ x, y: 50, z }, { x: 0, y: -1, z: 0 })
      const hit = world.castRay(ray, 100, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC)
      assert.ok(hit && Math.abs(50 - hit.timeOfImpact - heightAt(x, z)) < 0.002, 'sample ' + i + ' offset ' + side)
    }
  }
})
