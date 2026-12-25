import './style.css'
import { Quaternion, Vector3 } from 'three'
import { createScene } from './scene.js'
import { createDesert } from './environment/landscape.js'
import { createPhysics, STEP } from './physics/world.js'
import { keyboard } from './input/keyboard.js'
import { followCamera } from './camera/follow.js'
import { createVehicle } from './vehicle/model.js'
import { createDust } from './vehicle/dust.js'
import { createTracks } from './vehicle/tracks.js'
import { createEngine } from './vehicle/engine.js'
import { drive, groundSpeed, speedKmh, steerToward, MAX_SPEED } from './vehicle/drive.js'

async function start() {
  const { world, car, obstacle, resetCar } = await createPhysics()
  const { camera, update, park } = followCamera()
  const { scene, render } = createScene(camera)
  createDesert(scene, obstacle)
  const { model, roll, setBrakeLights, suspend, resetSuspension } = createVehicle()
  model.rotation.order = 'YXZ'
  const dust = createDust()
  const tracks = createTracks()
  const engine = createEngine()
  scene.add(model, dust.mesh, tracks.mesh)
  const speed = document.querySelector('#speed')
  const ticks = document.querySelector('.ticks')
  const lastPosition = new Vector3().copy(car.translation())
  const lastRotation = new Quaternion().copy(car.rotation())
  const rotation = new Quaternion()
  let steering = 0
  const input = keyboard(() => {
    resetCar()
    steering = 0
    dust.clear()
    tracks.clear()
    resetSuspension()
    // Never interpolate across the jump back to spawn.
    lastPosition.copy(car.translation())
    lastRotation.copy(car.rotation())
    roll(0, 0)
    park()
  })

  let previous = performance.now()
  let accumulator = 0
  function frame(now) {
    const dt = Math.min(0.1, (now - previous) / 1000)
    previous = now
    accumulator += dt
    while (accumulator >= STEP) {
      lastPosition.copy(car.translation())
      lastRotation.copy(car.rotation())
      steering = steerToward(steering, input.steer, groundSpeed(car), input.handbrake)
      const forward = drive(car, input.throttle, steering, input.handbrake)
      world.step()
      const position = car.translation()
      const orientation = car.rotation()
      tracks.step(position, orientation, STEP)
      dust.step(position, orientation, groundSpeed(car), STEP)
      suspend(forward, car.angvel().y, STEP)
      roll(forward * STEP, steering, input.handbrake)
      accumulator -= STEP
    }

    const blend = accumulator / STEP
    model.position.copy(lastPosition).lerp(car.translation(), blend)
    rotation.copy(car.rotation())
    model.quaternion.slerpQuaternions(lastRotation, rotation, blend)
    const kmh = speedKmh(car)
    engine.update(kmh, input.throttle)
    const value = String(kmh).padStart(3, '0')
    if (speed.textContent !== value) {
      speed.textContent = value
      ticks.style.setProperty('--fill', Math.max(5, kmh / (MAX_SPEED * 3.6) * 100) + '%')
    }
    setBrakeLights(input.brake || input.handbrake)
    update(model, kmh, dt)
    render(model.position)
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}

start()
