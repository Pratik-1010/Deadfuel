import assert from 'node:assert/strict'
import test from 'node:test'
import { heightAt } from '../src/environment/elevation.js'
import { createPhysics, STEP } from '../src/physics/world.js'
import { drive } from '../src/vehicle/drive.js'

test('the west crest is driveable slowly and launches a fast car that lands under gravity', async () => {
  const { car, world, grounded, resetCar } = await createPhysics()
  for (const speed of [8, 30]) {
    resetCar()
    car.setTranslation({ x: -160, y: 0, z: 108 }, true)
    car.setRotation({ x: 0, y: -Math.SQRT1_2, z: 0, w: Math.SQRT1_2 }, true)
    let air = 0
    let peak = 0
    for (let i = 0; i < 16 / STEP && car.translation().x < -60; i++) {
      if (grounded()) car.setLinvel({ x: speed, y: car.linvel().y, z: 0 }, true)
      else {
        air += STEP
        const before = car.linvel()
        drive(car, -1, 1, true, false)
        assert.deepEqual(car.linvel(), before)
      }
      world.step()
      const { x, y, z } = car.translation()
      peak = Math.max(peak, y)
      assert.ok(y >= heightAt(x, z) - 0.08)
    }
    assert.ok(car.translation().x >= -60)
    assert.ok(peak > 4)
    assert.ok(speed === 8 ? air === 0 : air > 0.3, 'air time ' + air)
    assert.ok(grounded())
  }
  world.free()
})
