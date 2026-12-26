import test from 'node:test'
import assert from 'node:assert/strict'
import { NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three'
import { weatheredIron } from '../src/environment/patina.js'

test('salvage shares tileable iron with duller, less reflective rust patches', () => {
  const iron = weatheredIron()
  const { map, roughnessMap } = iron
  assert.equal(iron, weatheredIron())
  assert.ok(iron.vertexColors)
  assert.equal(map.colorSpace, SRGBColorSpace)
  assert.equal(roughnessMap.colorSpace, NoColorSpace)
  assert.equal(roughnessMap, iron.metalnessMap)
  for (const tile of [map, roughnessMap]) {
    assert.equal(tile.wrapS, RepeatWrapping)
    assert.equal(tile.wrapT, RepeatWrapping)
    assert.ok(tile.generateMipmaps)
  }
  const tint = map.image.data, surface = roughnessMap.image.data
  let clean = 0, rust = 0
  for (let i = 0; i < tint.length; i += 4) {
    if (tint[i + 2] > 215) clean++
    if (tint[i] - tint[i + 2] > 60) {
      assert.ok(surface[i + 1] > 215 && surface[i + 2] < 55)
      rust++
    }
  }
  assert.ok(clean > tint.length / 8 && rust > tint.length / 128)
})
