import test from 'node:test'
import assert from 'node:assert/strict'
import { createRaceStart } from '../src/race/start.js'
import { createPhysics, STEP } from '../src/physics/world.js'
import { GRID } from '../src/environment/grid.js'
import { drive } from '../src/vehicle/drive.js'
import { followCamera } from '../src/camera/follow.js'

test('red lights lock the grid until the first timed physics step', async t => {
  const race = createRaceStart()
  const { world, car, grounded } = await createPhysics(GRID[3])
  t.after(() => world.free())
  assert.ok(grounded())
  const start = car.translation()
  assert.ok(Math.abs(start.x - GRID[3].x) < 0.001)
  assert.equal(start.z, GRID[3].z)
  for (let tick = 0; tick < 180; tick++) {
    assert.equal(race.signal, String(3 - Math.floor(tick / 60)))
    assert.equal(race.elapsed, 0)
    assert.ok(race.locked)
    if (race.step()) {
      drive(car, 1, 0)
      world.step()
    }
  }
  assert.equal(race.signal, 'GO!')
  assert.equal(race.elapsed, STEP)
  assert.ok(!race.locked && car.translation().z < start.z)
  for (let i = 0; i < 60; i++) race.step()
  assert.equal(race.signal, '')
  assert.equal(race.elapsed, 61 * STEP)
  race.reset()
  assert.equal(race.elapsed, 0)
  assert.equal(race.signal, '3')
})

test('overhead grid camera settles into the chase view without a cut', () => {
  const { camera, update, previewGrid } = followCamera()
  const vehicle = { position: { ...GRID[3], y: 0 }, rotation: { y: 0 } }
  previewGrid(vehicle, 0)
  assert.ok(camera.position.y > 10)
  previewGrid(vehicle, 0.99)
  const position = camera.position.clone()
  const rotation = camera.quaternion.clone()
  update(vehicle, 0, STEP)
  assert.deepEqual(camera.position, position)
  for (const axis of ['x', 'y', 'z', 'w']) assert.equal(camera.quaternion[axis], rotation[axis])
})
