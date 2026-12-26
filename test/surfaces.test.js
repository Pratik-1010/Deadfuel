import assert from 'node:assert/strict'
import test from 'node:test'
import { right, route } from '../src/environment/circuit.js'
import { surfaceAt } from '../src/environment/surfaces.js'
import { heightAt } from '../src/environment/elevation.js'
import { createPhysics, STEP } from '../src/physics/world.js'
import { drive, groundSpeed } from '../src/vehicle/drive.js'

function sample(i, side = 0) {
  const p = route[i].clone().addScaledVector(right[i], side)
  return surfaceAt(p.x, p.z)
}

test('sunbaked clay, hardpack, gravel and sand progressively increase stopping distance and slip', async t => {
  const { car, world, resetCar } = await createPhysics()
  t.after(() => world.free())
  let metres = 0, slip = 0, acceleration = Infinity
  for (const surface of [sample(20), sample(565), sample(210), sample(565, 14)]) {
    resetCar()
    car.setLinvel({ x: 5, y: 0, z: -25 }, true)
    drive(car, -1, 0, false, true, undefined, false, surface)
    assert.ok(car.linvel().x > slip)
    slip = car.linvel().x
    resetCar()
    car.setLinvel({ x: 0, y: 0, z: -25 }, true)
    for (let i = 0; i < 4 / STEP && car.linvel().z < 0; i++) {
      drive(car, -1, 0, false, true, undefined, false, surface)
      world.step()
    }
    assert.ok(car.linvel().z >= 0)
    assert.ok(-car.translation().z > metres + 0.5)
    metres = -car.translation().z
    resetCar()
    for (let i = 0; i < 60; i++) {
      drive(car, 1, 0, false, true, undefined, false, surface)
      world.step()
    }
    assert.ok(groundSpeed(car) <= acceleration + 0.01)
    acceleration = groundSpeed(car)
  }
  assert.ok(acceleration < 7)
})

test('both shoulders blend smoothly and the finish seam has no grip discontinuity', () => {
  for (const side of [-1, 1]) {
    let previous = sample(20)
    for (let i = 1; i <= 130; i++) {
      const next = sample(20, side * i / 10)
      assert.ok(Math.abs(previous.grip - next.grip) < 0.06)
      previous = next
    }
  }
  assert.equal(sample(0).grip, sample(route.length - 1).grip)
})

test('coasting downhill carries more speed without dropping wheel contact', async t => {
  const { car, world, resetCar, grounded } = await createPhysics()
  t.after(() => world.free())
  const i = 440
  function coast(sign) {
    const yaw = Math.atan2(-right[i].z, right[i].x) + (sign < 0 ? Math.PI : 0)
    resetCar(route[i], yaw)
    const y = j => heightAt(route[j].x, route[j].z)
    const grade = (y(i + 1) - y(i - 1)) / route[i + 1].distanceTo(route[i - 1])
    car.setLinvel({ x: -20 * Math.sin(yaw), y: 20 * sign * grade, z: -20 * Math.cos(yaw) }, true)
    for (let tick = 0; tick < 60; tick++) {
      const p = car.translation()
      assert.ok(grounded())
      drive(car, 0, 0, false, true, undefined, false, surfaceAt(p.x, p.z))
      world.step()
    }
    return groundSpeed(car)
  }
  assert.ok(coast(1) > coast(-1) + 1.5)
})
