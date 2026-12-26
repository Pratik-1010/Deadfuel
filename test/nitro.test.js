import test from 'node:test'
import assert from 'node:assert/strict'
import { createPhysics, STEP } from '../src/physics/world.js'
import { createNitro } from '../src/vehicle/nitro.js'
import { drive, MAX_SPEED, speedKmh } from '../src/vehicle/drive.js'

test('boost reaches 180 km/h, empties after three seconds and recovers on release', async t => {
  const { car, world } = await createPhysics()
  t.after(() => world.free())
  const nitro = createNitro()
  function run(seconds, boost) {
    for (let i = 0; i < seconds / STEP; i++) {
      drive(car, 1, 0, false, true, nitro, boost)
      world.step()
    }
  }
  run(3, true)
  assert.equal(speedKmh(car), 180)
  assert.equal(nitro.percent, 0)
  run(2, true)
  assert.equal(nitro.active, false)
  assert.equal(nitro.percent, 0)
  assert.equal(speedKmh(car), Math.round(MAX_SPEED * 3.6))
  run(1, false)
  assert.equal(nitro.percent, 0)
  run(3, false)
  assert.equal(nitro.percent, 50)
  run(3, false)
  assert.equal(nitro.percent, 100)
})

test('boost requires forward acceleration and ground contact, and resets fully', async t => {
  const { car, world } = await createPhysics()
  t.after(() => world.free())
  const nitro = createNitro()
  for (const [throttle, brake, grounded] of [[0,false,true], [1,true,true], [1,false,false], [-1,false,true], [1,false,true]]) {
    drive(car, throttle, 0, brake, grounded, nitro, true)
    assert.equal(nitro.active, false)
  }
  for (let i = 0; i < 30; i++) drive(car, 1, 0, false, true, nitro, true)
  assert.ok(nitro.active && nitro.percent < 100)
  nitro.reset()
  assert.equal(nitro.percent, 100)
  assert.equal(nitro.active, false)
})
