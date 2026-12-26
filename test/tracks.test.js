import test from 'node:test'
import assert from 'node:assert/strict'
import { route } from '../src/environment/circuit.js'
import { heightAt } from '../src/environment/elevation.js'
import { createTracks } from '../src/vehicle/tracks.js'
import { HALF_TRACK, AXLE } from '../src/vehicle/model.js'

test('each tyre edge follows elevated sand', () => {
  const tracks = createTracks()
  const hill = route.find(p => heightAt(p.x, p.z) > 1)
  assert.ok(hill)
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  for (const z of [hill.z, hill.z - 0.5]) {
    tracks.step({ x: hill.x, z, y: heightAt(hill.x, z) }, rotation, 1 / 60)
  }
  const { geometry } = tracks.mesh
  assert.equal(geometry.drawRange.count, 12)
  const points = geometry.attributes.position
  for (let i = 0; i < 8; i++) {
    const ground = heightAt(points.getX(i), points.getZ(i))
    assert.ok(Math.abs(points.getY(i) - ground - 0.022) < 0.001)
  }
})

test('an airborne gap breaks the tyre marks even just above the road', () => {
  const tracks = createTracks()
  const { geometry } = tracks.mesh
  const rotation = { x: 0, y: 0, z: 0, w: 1 }
  const step = (z, grounded) => tracks.step({ x: 0, y: 0, z }, rotation, 1 / 60, grounded)
  step(0, true)
  step(-1, true)
  step(-2, false)
  step(-12, true)
  assert.equal(geometry.drawRange.count, 12)
  step(-13, true)
  assert.equal(geometry.drawRange.count, 24)
  assert.ok(Math.abs(geometry.attributes.position.getZ(8) - (-12 + AXLE)) < 0.001)
})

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
