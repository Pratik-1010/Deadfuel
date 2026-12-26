import test from 'node:test'
import assert from 'node:assert/strict'
import { createVehicle } from '../src/vehicle/model.js'
import { paints } from '../src/vehicle/finishes.js'

test('rivals share geometry but retain independent numbers, paint and damage', t => {
  const lettering = []
  const colors = new Set()
  const context = new Proxy({
    fillText(text) { lettering.push(text) },
    fillRect() { colors.add(this.fillStyle) },
  }, { get: (target, key) => target[key] ?? (() => context) })
  globalThis.document = { createElement: () => ({ getContext: () => context }) }
  t.after(() => { delete globalThis.document })

  const cars = ['21', '35', '69'].map((number, i) => {
    colors.clear()
    const vehicle = createVehicle({ number, paint: i + 1 })
    assert.ok(colors.has(paints[i + 1].body))
    vehicle.model.traverse(part => assert.ok(!part.isSpotLight))
    return vehicle
  })
  assert.deepEqual(lettering, ['21', '35', '69'])
  const panels = cars.map(car => car.model.children[0].children[0])
  const original = panels[0].geometry
  const color = panels[1].material.color.clone()
  assert.ok(panels.every(mesh => mesh.geometry === original))
  cars[0].setDamage(0)
  assert.notEqual(panels[0].geometry, original)
  assert.equal(panels[1].geometry, original)
  assert.deepEqual(panels[1].material.color, color)
  assert.notDeepEqual(panels[0].material.color, color)
  cars[0].setDamage(100)
  assert.deepEqual(panels[0].geometry.attributes.position.array, original.attributes.position.array)
})
