import assert from 'node:assert/strict'
import test from 'node:test'
import { route } from '../src/environment/circuit.js'
import { groundAt, heightAt } from '../src/environment/elevation.js'
import { bridge } from '../src/environment/crossing.js'
import { surfaceAt } from '../src/environment/surfaces.js'
import { createPhysics } from '../src/physics/world.js'
import { IMPACT_LIMIT } from '../src/vehicle/damage.js'
import { drive } from '../src/vehicle/drive.js'
import { createNitro } from '../src/vehicle/nitro.js'

const { x, z, yaw } = bridge
const sin = Math.sin(yaw), cos = Math.cos(yaw)
const point = (side, along) => ({ x: x + cos * side + sin * along, z: z - sin * side + cos * along })

test('the steel span and the dry riverbed provide independent contact heights', async t => {
  const { car, world, grounded, resetCar, stepPhysics } = await createPhysics()
  t.after(() => world.free())
  resetCar(route[703], yaw)
  const bed = groundAt(x, z)
  assert.ok(bed < -12)
  assert.equal(heightAt(x, z), 0)
  assert.equal(surfaceAt(x, z).dust, 0)
  assert.equal(heightAt(x, z, bed), bed)
  assert.ok(surfaceAt(x, z, bed).sand > 0.9)
  car.setTranslation({ x, y: -4, z }, true)
  assert.equal(grounded(), false)
  for (let i = 0; i < 160; i++) stepPhysics(IMPACT_LIMIT)
  assert.ok(grounded() && Math.abs(car.translation().y - bed) < 0.05)
})

test('boosting up either riverbank cannot tunnel through the ceiling of the bridge', async t => {
  const { car, world, grounded, resetCar, stepPhysics } = await createPhysics()
  t.after(() => world.free())
  for (const sign of [-1, 1]) {
    for (const speed of [20, 24, 36, 50]) {
      resetCar({ x, z }, yaw + (sign < 0 ? Math.PI : 0))
      car.setTranslation({ x, y: groundAt(x, z), z }, true)
      car.setLinvel({ x: -speed * sign * sin, y: 0, z: -speed * sign * cos }, true)
      const nitro = createNitro()
      let peak = -Infinity
      for (let tick = 0; tick < 180; tick++) {
        const p = car.translation()
        peak = Math.max(peak, p.y)
        drive(car, 1, 0, false, grounded(), nitro, true, surfaceAt(p.x, p.z, p.y))
        stepPhysics(IMPACT_LIMIT)
      }
      assert.ok(peak > -3 && peak < -2.2, 'chassis floor at ' + peak + 'm')
    }
  }
})

test('the broken parallel span has solid uprights on both banks', async t => {
  const { car, world, resetCar, stepPhysics } = await createPhysics()
  t.after(() => world.free())
  for (const sign of [-1, 1]) {
    for (const offset of [-16, -22]) {
      resetCar(point(offset, 35 * sign), yaw + (sign < 0 ? Math.PI : 0))
      car.setLinvel({ x: -18 * sign * sin, y: 0, z: -18 * sign * cos }, true)
      let impact = 0
      for (let tick = 0; tick < 60; tick++) impact = Math.max(impact, stepPhysics(IMPACT_LIMIT))
      assert.ok(impact > IMPACT_LIMIT, 'missed post at ' + offset + ', ' + sign)
    }
  }
})

test('two cars can boost abreast over both joints without losing contact or taking damage', async t => {
  const physics = await createPhysics()
  t.after(() => physics.world.free())
  const drivers = [physics, physics.addCar(route[702])]
  for (const direction of [1, -1]) {
    const tanks = drivers.map(() => createNitro())
    drivers.forEach(({ resetCar, car }, i) => {
      resetCar(point(i ? 3 : -3, 32 * direction), yaw + (direction < 0 ? Math.PI : 0))
      car.setLinvel({ x: -50 * direction * sin, y: 0, z: -50 * direction * cos }, true)
    })
    for (let tick = 0; tick < 80; tick++) {
      drivers.forEach(({ grounded, car }, i) => {
        assert.ok(grounded(), 'joint at tick ' + tick)
        const p = car.translation()
        drive(car, 1, 0, false, grounded(), tanks[i], true, surfaceAt(p.x, p.z))
        assert.ok(tanks[i].active)
      })
      assert.equal(physics.stepPhysics(IMPACT_LIMIT), 0)
    }
    for (const { car } of drivers) {
      const p = car.translation()
      assert.ok(((p.x - x) * sin + (p.z - z) * cos) * direction < -30)
    }
  }
})

test('both bridge rails stop a sideways impact and register armour damage', async t => {
  const { car, world, resetCar, stepPhysics } = await createPhysics()
  t.after(() => world.free())
  for (const side of [-1, 1]) {
    resetCar({ x, z }, yaw)
    car.setLinvel({ x: 36 * side * cos, y: 0, z: -36 * side * sin }, true)
    let impact = 0, furthest = 0
    for (let i = 0; i < 45; i++) {
      impact = Math.max(impact, stepPhysics(IMPACT_LIMIT))
      const p = car.translation()
      furthest = Math.max(furthest, side * ((p.x - x) * cos - (p.z - z) * sin))
    }
    assert.ok(furthest > 6 && furthest < 7.5)
    assert.ok(impact > IMPACT_LIMIT)
  }
})
