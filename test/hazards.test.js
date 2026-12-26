import test from 'node:test'
import assert from 'node:assert/strict'
import { CHECKPOINTS, right, route } from '../src/environment/circuit.js'
import { surfaceAt, trackSurface } from '../src/environment/surfaces.js'
import { heightAt } from '../src/environment/elevation.js'
import { createPhysics, STEP } from '../src/physics/world.js'
import { drive } from '../src/vehicle/drive.js'
import { IMPACT_LIMIT } from '../src/vehicle/damage.js'

function point(index, offset) {
  return route[index].clone().addScaledVector(right[index], offset)
}

test('drifts, scree and ruts have a dry passing line on the opposite side', () => {
  for (const [i, side, kind] of [[101, 1, 'sand'], [179, 1, 'gravel'], [364, -1, 'ruts'],
    [469, -1, 'sand'], [599, 1, 'sand'], [643, -1, 'sand'], [787, -1, 'gravel'], [840, 1, 'ruts']]) {
    const entry = point(i, 3.4 * side), exit = point(i, -3.4 * side)
    const soft = surfaceAt(entry.x, entry.z), firm = surfaceAt(exit.x, exit.z)
    assert.ok(soft[kind] > 0.83, 'missing ' + kind + ' near ' + i)
    assert.ok(soft.grip < firm.grip - 0.06 && soft.drag > firm.drag + 0.04, 'no choice at ' + i)
    assert.ok(soft.roughness > firm.roughness && soft.dust > firm.dust)
    for (let n = i - 23; n < i + 23; n += 0.25) {
      const surface = trackSurface(n, side * 3.4)
      assert.ok(surface.grip > 0.53 && surface.drag < 0.48)
      assert.ok(Math.abs(surface.grip - trackSurface(n + 0.25, side * 3.4).grip) < 0.035)
    }
  }
  for (const gate of CHECKPOINTS) {
    for (const side of [-4, 0, 4]) assert.ok(trackSurface(gate, side).grip >= 0.85)
  }
})

test('taking the windward line costs speed and rises above the hardpack without an impact', async t => {
  const { car, world, stepPhysics, resetCar, grounded } = await createPhysics()
  t.after(() => world.free())
  // This section was level before the drift. Launch identical cars down the two lines.
  const high = point(643, -3.4), low = point(643, 3.4)
  assert.ok(heightAt(high.x, high.z) > heightAt(low.x, low.z) + 0.16)
  function cross(offset) {
    const start = point(632, offset), end = point(654, offset)
    const yaw = Math.atan2(start.x - end.x, start.z - end.z)
    resetCar(start, yaw)
    car.setLinvel({ x: -36 * Math.sin(yaw), y: 0, z: -36 * Math.cos(yaw) }, true)
    for (let i = 0; i < 1.15 / STEP; i++) {
      const p = car.translation()
      drive(car, 1, 0, false, grounded(), undefined, false, surfaceAt(p.x, p.z, p.y))
      assert.equal(stepPhysics(IMPACT_LIMIT), 0)
    }
    return start.distanceTo(car.translation())
  }
  assert.ok(cross(3.4) > cross(-3.4) + 0.4)
})

test('basin crosswind nudges a sliding car east, leaves parked cars still and ends before the gate', async t => {
  const { car, world, resetCar } = await createPhysics()
  t.after(() => world.free())
  const surface = trackSurface(469, -3.4)
  assert.equal(trackSurface(495, -3.4).wind, 0)
  function drift(speed, brake) {
    resetCar()
    car.setLinvel({ x: 0, y: 0, z: -speed }, true)
    for (let i = 0; i < 60; i++) {
      drive(car, speed ? 1 : 0, 0, brake, true, undefined, false, surface)
      world.step()
    }
    return car.translation().x
  }
  assert.equal(drift(0, false), 0)
  const straight = drift(25, false)
  const sliding = drift(25, true)
  assert.ok(straight > 0.08 && straight < 0.25)
  assert.ok(sliding > straight && sliding < 0.6)
})
