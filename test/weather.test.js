import test from 'node:test'
import assert from 'node:assert/strict'
import { Color, RepeatWrapping, Scene, Vector3 } from 'three'
import { createFront, createWind } from '../src/environment/wind.js'
import { createSky } from '../src/environment/sky.js'
import { turbulence } from '../src/environment/turbulence.js'
import { salvage, raisePennants } from '../src/environment/salvage.js'
import { LIMIT } from '../src/physics/world.js'

test('sky, refinery smoke and sand share one clock and one tile of turbulence', () => {
  const clock = { value: 0 }
  const sky = createSky(new Vector3(1, 1, 1).normalize(), new Color(0xf49843), clock)
  const plumes = createWind(clock)
  const front = createFront(clock, new Color(0xf49843))
  const edge = front.geometry.attributes.position
  for (let i = 0; i < edge.count; i++) {
    assert.ok(Math.max(Math.abs(edge.getX(i)), Math.abs(edge.getZ(i))) > LIMIT)
  }
  const { origin, flow } = plumes.geometry.attributes
  assert.equal(origin.count, flow.count)
  assert.equal(origin.count, plumes.geometry.instanceCount)
  assert.ok(origin.count < 256)
  let smoke = 0
  for (let i = 0; i < flow.count; i++) {
    assert.ok(flow.getX(i) > 0 && flow.getY(i) > 0 && flow.getW(i) > 0)
    assert.ok(Math.abs(flow.getZ(i)) < 1)
    if (flow.getZ(i) < 0) smoke++
  }
  assert.ok(smoke > 0 && smoke < flow.count)
  clock.value = 7.5
  for (const mesh of [sky, plumes, front]) {
    assert.equal(mesh.material.uniforms.clock.value, 7.5)
    assert.equal(mesh.material.uniforms.wind.value, turbulence())
    assert.equal(mesh.material.depthWrite, false)
  }
  assert.equal(turbulence().wrapT, RepeatWrapping)
  assert.equal(turbulence().wrapS, RepeatWrapping)
})

test('pennants stay tied to rotated posts, flutter downwind and freeze on pause', () => {
  const scene = new Scene()
  const { box, bake, pennant } = salvage()
  box(0x654321, 1, 2, 0, 0.1, 4, 0.1)
  pennant(1, 4, 0, 2)
  bake(scene, 'Marker', 8, -2, 10, Math.PI / 2)
  const wave = raisePennants(scene)
  const { position, uv } = scene.getObjectByName('Wind pennants').geometry.attributes
  wave(0)
  const original = position.array.slice()
  wave(0.5)
  assert.notDeepEqual(original, position.array)
  const version = position.version
  wave(0.5)
  assert.equal(position.version, version)
  for (let i = 0; i < position.count; i++) {
    if (uv.getX(i) === 0) {
      assert.equal(position.getX(i), 8)
      assert.equal(position.getZ(i), 9)
    } else assert.ok(position.getX(i) > 8)
  }
  wave(0)
  assert.deepEqual(original, position.array)
})
