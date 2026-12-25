import test from 'node:test'
import assert from 'node:assert/strict'
import { createTracks } from '../src/vehicle/tracks.js'
import { HALF_TRACK, AXLE } from '../src/vehicle/model.js'

test('tracks follow both rear wheels, reuse storage and break at reset', () => {
  const tracks = createTracks()
  const { geometry } = tracks.mesh
  const points = geometry.attributes.position
  const step = (z, angle = 0) => tracks.step({ x: 0, y: 0, z }, {
    x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2),
  }, 1 / 60)
  step(0)
  step(0)
  assert.equal(geometry.drawRange.count, 0)
  step(-1)
  assert.equal(geometry.drawRange.count, 12)
  for (const i of [0, 4]) {
    const center = (points.getX(i) + points.getX(i + 1)) / 2
    assert.ok(Math.abs(center - (i ? HALF_TRACK : -HALF_TRACK)) < 0.001)
    assert.ok(Math.abs(points.getZ(i) - AXLE) < 0.001)
  }
  step(-2, 0.2)
  assert.ok(points.getX(10) > points.getX(8))
  for (let i = 3; i < 1500; i++) step(-i)
  assert.equal(geometry.attributes.position, points)
  assert.equal(geometry.drawRange.count, geometry.index.count)
  tracks.clear()
  step(0)
  assert.equal(geometry.drawRange.count, 0)
  step(1)
  assert.equal(geometry.drawRange.count, 12)
  for (let i = 0; i < 720; i++) step(1)
  assert.equal(geometry.drawRange.count, 0)
})
