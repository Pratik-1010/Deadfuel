import test from 'node:test'
import assert from 'node:assert/strict'
import { createDust } from '../src/vehicle/dust.js'
import { bridge } from '../src/environment/crossing.js'
import { STEP } from '../src/physics/world.js'

test('rivals share a pool and stop throwing sand while airborne, distant or on steel', () => {
  const position = { x: 0, y: 0, z: 0 }
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  let rivalPosition = { x: 3, y: 0, z: -8 }
  let contact = true
  const rival = { speed: 25, grounded: () => contact,
    car: { translation: () => rivalPosition, rotation: () => rotation } }
  const dust = createDust([rival])
  const geometry = dust.mesh.geometry
  const step = (p, speed = 0) => {
    for (let i = 0; i < 88; i++) dust.step(p, rotation, speed, STEP, true)
    return geometry.instanceCount
  }
  assert.ok(step(position) > 0)
  contact = false
  assert.equal(step(position), 0)
  contact = true
  rivalPosition = { x: 250, y: 0, z: -210 }
  assert.equal(step(position), 0)
  rivalPosition = { x: bridge.x, y: 0, z: bridge.z }
  assert.equal(step(rivalPosition, 30), 0)
  rivalPosition = position
  assert.ok(step(position, 35) > 120)
  assert.ok(geometry.instanceCount <= geometry.attributes.puff.count)
  dust.clear()
  assert.equal(geometry.instanceCount, 0)
})

test('dust fades during flight and resumes only after landing', () => {
  const dust = createDust()
  const { geometry } = dust.mesh
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  const step = grounded => dust.step({ x: 0, y: grounded ? 0 : 2, z: 0 }, rotation, 36, STEP, grounded)
  step(true)
  assert.equal(geometry.instanceCount, 2)
  step(false)
  assert.equal(geometry.instanceCount, 2)
  for (let i = 0; i < 65; i++) step(false)
  assert.equal(geometry.instanceCount, 0)
  step(true)
  assert.equal(geometry.instanceCount, 2)
  dust.clear()
  step(false)
  assert.equal(geometry.instanceCount, 0)
})

test('rear tyre dust is bounded, fades at rest and clears on reset', () => {
  const dust = createDust()
  const { geometry } = dust.mesh
  const position = { x: 0, y: 0, z: 0 }
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  function run(speed, steps) {
    for (let i = 0; i < steps; i++) {
      position.z -= speed * STEP
      dust.step(position, rotation, speed, STEP)
    }
    return geometry.instanceCount
  }
  assert.equal(run(0, 60), 0)
  const slow = run(5, 90)
  assert.ok(slow > 0)
  const fast = run(36, 240)
  assert.ok(fast > slow && fast <= 128)
  assert.ok(run(0, 1) > 0)
  assert.equal(run(0, 90), 0)
  assert.ok(run(-8, 30) > 0)
  dust.clear()
  assert.equal(geometry.instanceCount, 0)
})
