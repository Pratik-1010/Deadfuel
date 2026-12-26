import test from 'node:test'
import assert from 'node:assert/strict'
import { MathUtils, Scene, SRGBColorSpace } from 'three'
import { addSand } from '../src/environment/sand.js'

test('dunes, hills and racing strip share aligned granular colour and normal maps', () => {
  const scene = new Scene()
  MathUtils.seededRandom(37)
  // The origin is on four tile boundaries at every level of subdivision.
  addSand(scene, MathUtils.seededRandom, [{ x: 0, z: 0, r: 3 }])
  const { map, normalMap } = scene.children[0].material
  assert.equal(map.colorSpace, SRGBColorSpace)
  assert.notEqual(normalMap.colorSpace, SRGBColorSpace)
  assert.ok(map.generateMipmaps && normalMap.generateMipmaps)
  assert.deepEqual(map.repeat, normalMap.repeat)
  const normals = normalMap.image.data
  let tilted = 0
  for (let i = 0; i < normals.length; i += 4 * 251) {
    const x = normals[i] - 128
    const y = normals[i + 1] - 128
    const z = normals[i + 2] - 128
    assert.ok(z > 0 && Math.abs(Math.hypot(x, y, z) - 127) < 2)
    if (Math.abs(y) > 15) tilted++
  }
  assert.ok(tilted > 100)
  const corners = []
  for (const { material, geometry } of scene.children) {
    assert.equal(material.map, map)
    assert.equal(material.normalMap, normalMap)
    const { position, uv } = geometry.attributes
    if (geometry.attributes.color.itemSize === 3) {
      for (let i = 0; i < position.count; i++) {
        if (position.getX(i) === 0 && position.getZ(i) === 0) corners.push(geometry.attributes.color.getX(i))
      }
    }
    for (let i = 0; i < position.count; i += 347) {
      assert.ok(Math.abs(uv.getX(i) - (position.getX(i) / 1600 + 0.5)) < 1e-6)
      assert.ok(Math.abs(uv.getY(i) - (0.5 - position.getZ(i) / 1600)) < 1e-6)
    }
  }
  assert.equal(corners.length, 4)
  assert.ok(corners.every(tint => tint === corners[0] && tint > 0 && tint < 0.3))
})
