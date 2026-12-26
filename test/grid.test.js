import test from 'node:test'
import assert from 'node:assert/strict'
import { HALF_WIDTH, route, START } from '../src/environment/circuit.js'
import { heightAt } from '../src/environment/elevation.js'
import { GRID } from '../src/environment/grid.js'

test('four clear grid slots fit the flat straight before the start line', () => {
  assert.equal(GRID.length, 4)
  for (const [i, { x, z }] of GRID.entries()) {
    assert.ok(z - 3 > route[START].z)
    for (const dz of [-3, 3]) {
      const row = route.find(p => Math.abs(p.z - z - dz) < 1.1 && Math.abs(p.x) < HALF_WIDTH)
      assert.ok(row && Math.abs(row.x - x) + 2 < HALF_WIDTH)
      for (const dx of [-2, 2]) assert.equal(heightAt(x + dx, z + dz), 0)
    }
    for (const other of GRID.slice(0, i)) {
      assert.ok(Math.abs(other.x - x) > 4 || Math.abs(other.z - z) > 6)
    }
  }
})
