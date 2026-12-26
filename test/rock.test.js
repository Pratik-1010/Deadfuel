import test from 'node:test'
import assert from 'node:assert/strict'
import { NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three'
import { createRock } from '../src/environment/rock.js'

test('sandstone fissures share their relief, dark mineral color and ambient occlusion', () => {
  const { geometry, material } = createRock()
  const { map, normalMap, aoMap } = material
  assert.equal(geometry.attributes.uv.count, geometry.attributes.position.count)
  assert.equal(map.colorSpace, SRGBColorSpace)
  for (const texture of [normalMap, aoMap]) {
    assert.equal(texture.colorSpace, NoColorSpace)
    assert.equal(texture.wrapS, RepeatWrapping)
    assert.equal(texture.generateMipmaps, true)
    assert.equal(texture.image.width, map.image.width)
    assert.equal(texture.image.height, map.image.height)
  }
  const ao = aoMap.image.data
  const normals = normalMap.image.data
  let cracks = 0
  let shaded = 0
  for (let i = 0; i < ao.length; i++) {
    if (ao[i] > 90) continue
    cracks++
    if (map.image.data[i * 4] < 200 && normals[i * 4 + 2] < 235) shaded++
  }
  assert.ok(cracks > 0 && shaded > cracks / 3)
})
