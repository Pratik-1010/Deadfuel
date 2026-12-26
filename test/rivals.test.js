import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { GRID } from '../src/environment/grid.js'
import { addBarriers } from '../src/environment/barriers.js'
import { createPhysics } from '../src/physics/world.js'
import { createRivals } from '../src/race/rivals.js'
import { IMPACT_LIMIT } from '../src/vehicle/damage.js'

async function setup(t) {
  const physics = await createPhysics(GRID[3])
  t.after(() => physics.world.free())
  const rivals = createRivals(physics.addCar, physics.car)
  function step() {
    for (const rival of rivals) rival.beforeStep()
    const impact = physics.stepPhysics(IMPACT_LIMIT)
    for (const rival of rivals) rival.afterStep()
    return impact
  }
  return { ...physics, rivals, step }
}

test('all rivals pass the gates in order and restart on their own grid marks', async t => {
  const { rivals, car, step, wall } = await setup(t)
  addBarriers(new Scene(), wall)
  car.setTranslation({ x: 6, y: 0, z: 5 }, true)
  for (let i = 0; i < 5400; i++) step()
  assert.equal(rivals.length, 3)
  assert.equal(new Set(rivals.map(r => r.number)).size, 3)
  rivals.forEach((rival, i) => {
    assert.equal(rival.laps.lap, 2)
    assert.equal(rival.recoveries, 0)
    rival.reset()
    const p = rival.car.translation()
    assert.ok(Math.hypot(p.x - GRID[i].x, p.z - GRID[i].z) < 0.001)
    assert.equal(rival.car.linvel().z, 0)
    assert.equal(rival.laps.passed, 0)
    assert.equal(rival.laps.running, false)
  })
})

test('a rear-end collision transfers momentum and registers a player impact', async t => {
  const { rivals, car, step } = await setup(t)
  car.setLinvel({ x: 0, y: 0, z: -32 }, true)
  let impact = 0
  for (let i = 0; i < 15; i++) impact = Math.max(impact, step())
  assert.ok(impact > IMPACT_LIMIT)
  assert.ok(rivals[1].car.linvel().z < -10)
})

test('a stranded car rejoins behind its last waypoint without gaining checkpoints', async t => {
  const { rivals, step } = await setup(t)
  const rival = rivals[0]
  rival.car.setTranslation({ x: 52, y: 0, z: -30 }, true)
  for (let i = 0; i < 90; i++) step()
  assert.equal(rival.recoveries, 1)
  assert.ok(Math.abs(rival.car.translation().x) < 6)
  assert.equal(rival.laps.passed, 0)
  assert.ok(rival.car.linvel().z < 0)
})

test('a rival stalled against a wall detects the blockage and recovers', async t => {
  const { rivals, step, wall } = await setup(t)
  wall(2.6, -13, 0, 4, 0.6, 1.2)
  const rival = rivals[1]
  for (let i = 0; i < 150; i++) step()
  assert.ok(rival.car.translation().z > -11)
  for (let i = 0; i < 120; i++) step()
  assert.equal(rival.recoveries, 1)
  for (let i = 0; i < 180; i++) step()
  assert.ok(rival.car.translation().z < -25)
  assert.equal(rival.recoveries, 1)
})
