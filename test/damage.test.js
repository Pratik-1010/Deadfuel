import test from 'node:test'
import assert from 'node:assert/strict'
import { createPhysics, STEP } from '../src/physics/world.js'
import { createDamage, IMPACT_LIMIT } from '../src/vehicle/damage.js'
import { drive } from '../src/vehicle/drive.js'
import { createSmoke } from '../src/vehicle/smoke.js'

test('engine smoke starts below 40%, stays bounded and clears on repair', () => {
  const smoke = createSmoke()
  const position = { x: 0, y: 0, z: 0 }
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  function simulate(health) {
    for (let i = 0; i < 180; i++) smoke.step(position, rotation, health, STEP)
    return smoke.mesh.geometry.instanceCount
  }
  assert.equal(simulate(40), 0)
  const damaged = simulate(39)
  const wrecked = simulate(0)
  assert.ok(damaged > 0 && wrecked > damaged && wrecked <= 32)
  smoke.clear()
  assert.equal(smoke.mesh.geometry.instanceCount, 0)
})

test('minor bumps are safe and successive contact points count as one crash', () => {
  const damage = createDamage()
  damage.step(6, STEP)
  assert.equal(damage.health, 100)
  damage.step(16, STEP)
  damage.step(20, STEP)
  assert.equal(damage.health, 65)
  damage.reset()
  damage.step(26, STEP)
  assert.equal(damage.health, 30)
})

test('a wall impact damages once even under sustained throttle', async t => {
  const { world, car, wall, stepPhysics } = await createPhysics()
  t.after(() => world.free())
  wall(0, -25, 0, 10, 0.8, 1.05)
  const damage = createDamage()
  function accelerate() {
    drive(car, 1, 0)
    damage.step(stepPhysics(IMPACT_LIMIT), STEP)
  }
  for (let i = 0; i < 180; i++) accelerate()
  const health = damage.health
  assert.ok(health > 0 && health < 100)
  for (let i = 0; i < 300; i++) accelerate()
  assert.equal(damage.health, health)
})

test('a landing is safe, a full-speed rock collision wrecks the car for three seconds', async t => {
  const { world, car, obstacle, stepPhysics } = await createPhysics()
  t.after(() => world.free())
  obstacle(0, -100, 2)
  const damage = createDamage()
  car.setTranslation({ x: 0, y: 6, z: 0 }, true)
  for (let i = 0; i < 100; i++) damage.step(stepPhysics(IMPACT_LIMIT), STEP)
  assert.equal(damage.health, 100)
  for (let i = 0; i < 360 && !damage.destroyed; i++) {
    drive(car, 1, 0)
    damage.step(stepPhysics(IMPACT_LIMIT), STEP)
  }
  assert.equal(damage.health, 0)
  for (let i = 1; i < 180; i++) assert.equal(damage.step(36, STEP), false)
  assert.equal(damage.step(0, STEP), true)
  damage.reset()
  assert.equal(damage.health, 100)
  assert.equal(damage.remaining, 0)
})
