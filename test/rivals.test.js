import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { GRID } from '../src/environment/grid.js'
import { addBarriers } from '../src/environment/barriers.js'
import { CHECKPOINTS, roadAt, right, route, START } from '../src/environment/circuit.js'
import { heightAt } from '../src/environment/elevation.js'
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

test('a rival pushed past a gate rejoins behind it, avoids traffic and earns the crossing', async t => {
  const { rivals, car: player, step, resetCar } = await setup(t)
  const rival = rivals[1], { car, laps } = rival
  const gate = CHECKPOINTS[0]
  const index = () => roadAt(car.translation().x, car.translation().z).index
  for (let n = 0; n < 600 && index() < gate - 3; n++) step()
  assert.ok(laps.running && !laps.passed)
  const axis = right[gate]
  const p = route[gate].clone().addScaledVector(axis, 8.24)
  p.x -= axis.z * 0.09
  p.z += axis.x * 0.09
  p.y = heightAt(p.x, p.z)
  car.setTranslation(p, true)
  car.setLinvel({ x: axis.z * 25, y: 0, z: -axis.x * 25 }, true)
  step()
  assert.ok(laps.missed)
  // Force selection of a different rejoin point.
  resetCar(route[gate - 5].clone().addScaledVector(right[gate - 5], 3.2))
  for (let n = 0; n < 90 && !rival.recoveries; n++) step()
  assert.equal(rival.recoveries, 1)
  assert.ok(index() < gate && laps.missed && !laps.passed)
  const q = player.translation(), r = car.translation()
  assert.ok(Math.hypot(r.x - q.x, r.z - q.z) > 5.9)
  resetCar({ x: 70, z: 0 })
  for (let n = 0; n < 280 && !laps.passed; n++) step()
  assert.equal(laps.passed, 1)
  assert.equal(laps.missed, false)
  assert.equal(rival.recoveries, 1)
})

test('missing the starting posts does not strand a rival for a whole lap', async t => {
  const { rivals, step } = await setup(t)
  const rival = rivals[0]
  const p = route[START].clone().addScaledVector(right[START], -8.2)
  p.z += 0.09
  rival.car.setTranslation(p, true)
  rival.car.setLinvel({ x: 0, y: 0, z: -23 }, true)
  for (let n = 0; n < 240 && !rival.laps.running; n++) step()
  assert.equal(rival.recoveries, 1)
  assert.ok(rival.laps.running)
  assert.equal(rival.laps.lap, 1)
  assert.equal(rival.laps.passed, 0)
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
