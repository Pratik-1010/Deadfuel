import test from 'node:test'
import assert from 'node:assert/strict'
import { NoColorSpace, SRGBColorSpace } from 'three'
import { chrome, rust } from '../src/vehicle/metal.js'

test('the same patches control patina, occlusion and reflectivity', () => {
  for (const finish of [chrome, rust]) {
    const { map, roughnessMap, metalnessMap, aoMap } = finish
    assert.equal(map.colorSpace, SRGBColorSpace)
    assert.equal(roughnessMap.colorSpace, NoColorSpace)
    assert.equal(roughnessMap, metalnessMap)
    assert.equal(roughnessMap, aoMap)
    const surface = roughnessMap.image.data
    const color = map.image.data
    let corroded = 0
    let polished = 0
    let pits = 0
    for (let i = 0; i < surface.length; i += 4) {
      if (surface[i + 1] > 200) {
        corroded++
        assert.ok(surface[i + 2] < 90)
        assert.ok(color[i] > color[i + 2])
        if (surface[i] < 180) pits++
      }
      if (surface[i + 1] < 90) {
        polished++
        assert.ok(surface[i + 2] > 180)
      }
    }
    assert.ok(corroded && polished && pits)
    assert.equal(polished > corroded, finish === chrome)
  }
})
