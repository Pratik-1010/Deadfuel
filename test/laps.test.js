import test from 'node:test'
import assert from 'node:assert/strict'
import { route, right, START, CHECKPOINTS } from '../src/environment/circuit.js'
import { createLaps, formatTime } from '../src/race/laps.js'

function cross(laps, index, offset = 0, direction = 1) {
  const p = route[index]
  const r = right[index]
  const point = d => ({
    x: p.x + offset * r.x + d * r.z,
    z: p.z + offset * r.z - d * r.x,
  })
  laps.step(point(-direction), point(direction), 1)
}

test('only forward crossings inside the gate count, in order', () => {
  const laps = createLaps()
  cross(laps, START, 0, -1)
  cross(laps, START, 10)
  assert.equal(laps.running, false)
  cross(laps, START)
  assert.equal(laps.elapsed, 0.5)
  cross(laps, CHECKPOINTS[1])
  cross(laps, CHECKPOINTS[0], 0, -1)
  cross(laps, CHECKPOINTS[0], 9)
  assert.equal(laps.passed, 0)
  assert.equal(laps.missed, true)
  cross(laps, CHECKPOINTS[0])
  cross(laps, CHECKPOINTS[0])
  assert.equal(laps.passed, 1)
  assert.equal(laps.missed, false)
  cross(laps, START)
  assert.equal(laps.last, null)
  assert.equal(laps.passed, 0)
})

test('continuous laps keep best and last times across a reset', () => {
  const laps = createLaps()
  const run = seconds => {
    for (let i = 0; i < route.length; i++) {
      const j = (START + i) % route.length
      laps.step(route[j], route[(j + 1) % route.length], seconds / route.length)
    }
  }
  cross(laps, START)
  run(78)
  assert.equal(laps.lap, 2)
  assert.equal(formatTime(laps.last), '01:18.50')
  run(92)
  assert.equal(formatTime(laps.last), '01:32.00')
  assert.equal(formatTime(laps.best), '01:18.50')
  cross(laps, CHECKPOINTS[0])
  laps.reset()
  assert.equal(laps.running, false)
  assert.equal(laps.passed, 0)
  assert.equal(laps.elapsed, 0)
  assert.equal(laps.lap, 3)
  assert.equal(formatTime(laps.best), '01:18.50')
})
