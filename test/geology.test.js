import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { addScenery } from '../src/environment/landscape.js'
import { roadAt } from '../src/environment/circuit.js'
import { heightAt } from '../src/environment/elevation.js'
import { LIMIT } from '../src/physics/world.js'

test('Cinder Pass has reproducible cliffs, a clear arch and a distant skyline', () => {
  function course() {
    const scene = new Scene()
    addScenery(scene, () => {})
    return scene
  }
  const scene = course()
  const arch = scene.getObjectByName('Split Mountain')
  assert.ok(arch)
  assert.deepEqual(arch.geometry.attributes.position.array,
    course().getObjectByName('Split Mountain').geometry.attributes.position.array)
  const rim = scene.getObjectByName('Basin rim').geometry.attributes.position
  let highest = 0, spans = 0
  for (let i = 0; i < rim.count; i++) {
    assert.ok(Math.max(Math.abs(rim.getX(i)), Math.abs(rim.getZ(i))) > LIMIT)
    highest = Math.max(highest, rim.getY(i))
  }
  for (const mesh of scene.children.filter(m => m === arch || m.name === 'Sandstone')) {
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = p.getY(i)
      highest = Math.max(highest, y)
      const road = roadAt(x, z)
      if (road && Math.abs(road.offset) < 9) {
        assert.ok(y - heightAt(x, z) > 9 && mesh === arch)
        spans++
      }
    }
  }
  assert.ok(spans > 5 && highest > 100)
})
