import test from 'node:test'
import assert from 'node:assert/strict'
import { createPhysics, STEP } from '../src/physics/world.js'
import { drive, speedKmh, steerToward, MAX_SPEED } from '../src/vehicle/drive.js'
import { followCamera } from '../src/camera/follow.js'

test('steering eases in, limits fast corrections and recenters quickly', () => {
  const slow = steerToward(0, 1, 5)
  const fast = steerToward(0, 1, MAX_SPEED)
  assert.ok(fast > 0 && fast < slow && slow < 1)
  assert.equal(steerToward(0, -1, -5), -slow)
  let steering = 0
  for (let i = 0; i < 60; i++) steering = steerToward(steering, 1, MAX_SPEED)
  assert.ok(steering > 0.6 && steering < 0.85)
  assert.ok(steerToward(steering, 1, MAX_SPEED, true) > steering)
  for (let i = 0; i < 10; i++) steering = steerToward(steering, 0, MAX_SPEED)
  assert.equal(steering, 0)
})

test('handbrake increases sliding, restores grip on release and holds at rest', async () => {
  const { world, car, resetCar } = await createPhysics()
  let steering = 0
  function run(frames, throttle, steer, handbrake) {
    for (let i = 0; i < frames; i++) {
      const { x, z } = car.linvel()
      steering = steerToward(steering, steer, Math.hypot(x, z), handbrake)
      drive(car, throttle, steering, handbrake)
      world.step()
    }
    const { x, z } = car.linvel()
    const { y, w } = car.rotation()
    return Math.abs(x * (1 - 2 * y * y) - z * 2 * w * y)
  }
  run(150, 1, 0, false)
  const normal = run(30, 1, 1, false)
  resetCar()
  steering = 0
  run(150, 1, 0, false)
  const slide = run(30, 1, 1, true)
  assert.ok(slide > normal * 2)
  assert.ok(run(30, 1, 0, false) < 0.2)
  run(180, 1, 0, true)
  assert.equal(speedKmh(car), 0)
  run(60, -1, 1, true)
  assert.equal(speedKmh(car), 0)
  world.free()
})

test('camera eases out at speed and back to its original distance at rest', () => {
  const { camera, update } = followCamera()
  const vehicle = { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 } }
  function distance(speed, frames = 1) {
    for (let i = 0; i < frames; i++) update(vehicle, speed, STEP)
    return Math.hypot(camera.position.x, camera.position.z)
  }

  const rest = distance(0)
  const first = distance(60)
  const cruising = distance(60, 120)
  const fast = distance(130, 120)
  assert.ok(rest < first && first < cruising && cruising < fast)
  assert.ok(fast - rest <= 1.5)
  const slowing = distance(0)
  assert.ok(slowing < fast && slowing > cruising)
  assert.ok(Math.abs(distance(0, 120) - rest) < 0.001)
})

test('reset restores the spawn pose, stops motion and eases back to the parked view', async () => {
  const { world, car, resetCar } = await createPhysics()
  const start = car.translation()
  const heading = car.rotation()
  const follow = followCamera()
  const vehicle = { position: start, rotation: { y: 0 } }
  follow.update(vehicle, 0, STEP)
  const parked = follow.camera.position.clone()

  for (let i = 0; i < 60; i++) {
    drive(car, 1, 1)
    world.step()
  }
  assert.ok(speedKmh(car) > 0 && car.angvel().y !== 0)
  vehicle.rotation.y = -1
  follow.update(vehicle, speedKmh(car), 0.5)
  resetCar()
  assert.deepEqual(car.translation(), start)
  assert.deepEqual(car.rotation(), heading)
  assert.equal(speedKmh(car), 0)
  assert.equal(car.linvel().y, 0)
  assert.equal(car.angvel().y, 0)
  world.free()

  vehicle.rotation.y = 0
  follow.park()
  follow.update(vehicle, 0, STEP)
  assert.ok(follow.camera.position.distanceTo(parked) > 0.1)
  for (let i = 0; i < 120; i++) follow.update(vehicle, 0, STEP)
  assert.ok(follow.camera.position.distanceTo(parked) < 0.001)
})

test('gravity, resting contact, acceleration, turning, braking and reverse', async () => {
  const { world, car } = await createPhysics()
  const start = car.translation().y
  function run(seconds, throttle = 0, steer = 0) {
    for (let i = 0; i < seconds / STEP; i++) {
      drive(car, throttle, steer)
      world.step()
    }
  }

  run(1)
  assert.ok(car.translation().y < start)
  assert.ok(Math.abs(car.translation().y) < 0.01)
  assert.equal(speedKmh(car), 0)
  run(2, 1)
  assert.ok(car.translation().z < -10 && speedKmh(car) > 40)
  run(0.5, 1, 1)
  assert.ok(car.translation().x > 0.5)
  const speed = speedKmh(car)
  run(0.5, -1)
  assert.ok(speedKmh(car) < speed)
  run(2, -1)
  assert.ok(car.linvel().z > 0)
  run(5)
  assert.equal(speedKmh(car), 0)
  assert.ok(Math.abs(car.translation().y) < 0.01)
  world.free()
})

test('a solid obstacle stops the car at full speed and allows backing out', async () => {
  const { world, car, obstacle } = await createPhysics()
  obstacle(0, -100, 2)
  for (let i = 0; i < 6 / STEP; i++) {
    drive(car, 1, 0)
    world.step()
  }
  assert.ok(Math.abs(car.translation().z + 95.65) < 0.1)
  assert.equal(speedKmh(car), 0)
  for (let i = 0; i < 1 / STEP; i++) {
    drive(car, -1, 0)
    world.step()
  }
  assert.ok(car.translation().z > -93)
  world.free()
})
