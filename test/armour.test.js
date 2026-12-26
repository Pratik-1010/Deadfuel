import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { createLights } from '../src/vehicle/lights.js'
import { createVehicle } from '../src/vehicle/model.js'

test('wreck cuts all lights and restores the preferred headlight setting on repair', () => {
  const body = new Group()
  const lights = createLights(body)
  const beams = body.children.filter(child => child.isSpotLight)
  for (const enabled of [true, false]) {
    lights.setWrecked(true)
    lights.setBrakeLights(true)
    lights.toggleHeadlights()
    assert.equal(lights.tail.emissiveIntensity, 0)
    assert.equal(lights.lamp.emissiveIntensity, 0)
    assert.ok(beams.every(beam => beam.intensity === 0))
    lights.setWrecked(false)
    assert.ok(lights.tail.emissiveIntensity > 0)
    assert.ok(beams.every(beam => (beam.intensity > 0) === enabled))
    lights.toggleHeadlights()
  }
})

test('impacts dent and darken panels, shed parts in stages, and fully repair', t => {
  const context = new Proxy({}, { get: () => () => context })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => { delete globalThis.document })
  const { model, setDamage, setPaint } = createVehicle()
  const meshes = []
  model.children[0].traverse(child => { if (child.isMesh) meshes.push(child) })
  const snapshot = () => meshes.map(({ geometry, material }) => ({
    positions: geometry.attributes.position.array.slice(),
    normals: geometry.attributes.normal.array.slice(),
    color: material.color.clone(),
    vertices: Math.min(geometry.drawRange.count, geometry.attributes.position.count),
  }))
  const count = () => snapshot().reduce((sum, part) => sum + part.vertices, 0)
  const intact = snapshot()
  const total = count()
  setDamage(54)
  const dented = snapshot()
  assert.ok(dented.some((part, i) => part.positions.some((v, j) => v !== intact[i].positions[j])))
  assert.ok(dented.some((part, i) => part.color.r < intact[i].color.r))
  const partial = count()
  assert.ok(partial < total)
  const textures = meshes.map(mesh => mesh.material.map)
  const visible = () => meshes.filter(mesh => mesh.material.visible).length
  const before = visible()
  setPaint(1, false)
  assert.equal(visible(), before - 1)
  assert.deepEqual(snapshot(), dented)
  setDamage(0)
  assert.ok(count() < partial)
  setDamage(54)
  assert.deepEqual(snapshot(), dented)
  setDamage(100)
  assert.deepEqual(snapshot(), intact)
  assert.equal(visible(), before - 1)
  setPaint(0, true)
  assert.equal(visible(), before)
  assert.ok(meshes.every((mesh, i) => mesh.material.map === textures[i]))
})
