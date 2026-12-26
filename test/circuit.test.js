import test from 'node:test'
import assert from 'node:assert/strict'
import { Line3, Scene, Vector3 } from 'three'
import { HALF_WIDTH, route } from '../src/environment/circuit.js'
import { addScenery } from '../src/environment/landscape.js'
import { LIMIT } from '../src/physics/world.js'

const segments = route.map((point, i) => new Line3(point, route[(i + 1) % route.length]))

test('the circuit starts facing down the road and closes inside the world bounds', () => {
  assert.ok(route[0].length() < 0.01)
  assert.ok(route[1].z < 0 && Math.abs(route[1].x) < 0.1)
  for (const segment of segments) {
    const { x, z } = segment.start
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) + HALF_WIDTH < LIMIT)
    assert.ok(segment.distance() > 0 && segment.distance() < HALF_WIDTH)
  }
})

test('scenery colliders leave the full road width clear, including the closing segment', () => {
  const closest = new Vector3()
  let checked = 0
  addScenery(new Scene(), (x, z, radius) => {
    checked++
    const center = new Vector3(x, 0, z)
    const blocked = segments.some(segment => {
      segment.closestPointToPoint(center, true, closest)
      return center.distanceToSquared(closest) < (HALF_WIDTH + radius) ** 2
    })
    assert.ok(!blocked, `Obstacle at (${x}, ${z}) intrudes on the circuit`)
  })
  assert.ok(checked > 0, 'Expected scenery to register colliders')
})
