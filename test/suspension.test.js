import test from 'node:test'
import assert from 'node:assert/strict'
import { createSuspension } from '../src/vehicle/suspension.js'
import { STEP } from '../src/physics/world.js'

test('body lifts under acceleration, dives under braking and settles at steady speed', () => {
  const body = { rotation: { x: 0, z: 0 } }
  const { suspend } = createSuspension(body)
  for (let i = 1; i <= 60; i++) suspend(i * 0.15, 0, STEP)
  assert.ok(body.rotation.x > 0.01 && body.rotation.x < 0.03)
  for (let i = 1; i <= 30; i++) suspend(9 - i * 0.25, 0, STEP)
  assert.ok(body.rotation.x < -0.01 && body.rotation.x > -0.03)
  for (let i = 0; i < 120; i++) suspend(1.5, 0, STEP)
  assert.ok(Math.abs(body.rotation.x) < 0.0001)
  assert.equal(body.rotation.z, 0)
})

test('roll leans outward through turns in both directions and clears on reset', () => {
  const body = { rotation: { x: 0, z: 0 } }
  const { suspend, resetSuspension } = createSuspension(body)
  for (let i = 0; i < 60; i++) suspend(24, -1, STEP)
  assert.ok(body.rotation.z > 0.02 && body.rotation.z < 0.04)
  for (let i = 0; i < 60; i++) suspend(24, 1, STEP)
  assert.ok(body.rotation.z < -0.02)
  resetSuspension()
  suspend(0, 0, STEP)
  assert.deepEqual(body.rotation, { x: 0, z: 0 })
})
