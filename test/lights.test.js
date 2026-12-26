import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { createLights } from '../src/vehicle/lights.js'

test('headlights stay aimed with the vehicle and switch independently of the brakes', () => {
  const body = new Group()
  const lights = createLights(body)
  const beams = body.children.filter(child => child.isSpotLight)
  assert.equal(beams.length, 2)
  body.rotation.y = Math.PI / 2
  body.updateMatrixWorld()
  for (const beam of beams) {
    const direction = beam.target.getWorldPosition(new Vector3()).sub(beam.getWorldPosition(new Vector3()))
    assert.ok(direction.x < 0 && direction.y < 0)
    assert.equal(beam.castShadow, false)
  }
  const running = lights.tail.emissiveIntensity
  lights.setBrakeLights(true)
  lights.toggleHeadlights()
  assert.ok(beams.every(beam => beam.intensity === 0))
  assert.ok(lights.tail.emissiveIntensity > running)
  lights.toggleHeadlights()
  lights.setBrakeLights(false)
  assert.ok(beams.every(beam => beam.intensity > 0))
  assert.equal(lights.tail.emissiveIntensity, running)
})
