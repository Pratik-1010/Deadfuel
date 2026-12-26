import { Quaternion, Vector3 } from 'three'
import { createScene } from './scene.js'
import { createDesert } from './environment/landscape.js'
import { GRID } from './environment/grid.js'
import { surfaceAt } from './environment/surfaces.js'
import { createRaceStart } from './race/start.js'
import { createRivals } from './race/rivals.js'
import { createRivalView } from './race/rivalView.js'
import { createPhysics, STEP } from './physics/world.js'
import { keyboard } from './input/keyboard.js'
import { followCamera } from './camera/follow.js'
import { createVehicle } from './vehicle/model.js'
import { createMenu } from './menu.js'
import { createDust } from './vehicle/dust.js'
import { createDamage, IMPACT_LIMIT } from './vehicle/damage.js'
import { createSmoke } from './vehicle/smoke.js'
import { createNitro } from './vehicle/nitro.js'
import { createTracks } from './vehicle/tracks.js'
import { createEngine } from './vehicle/engine.js'
import { alignToTerrain } from './vehicle/terrain.js'
import { createLaps } from './race/laps.js'
import { lapDisplay } from './race/hud.js'
import { drive, groundSpeed, speedKmh, steerToward, BOOST_SPEED } from './vehicle/drive.js'

async function start() {
  const { stepPhysics, car, addCar, obstacle, wall, resetCar, grounded } = await createPhysics(GRID[3])
  const { camera, update, park, previewGrid } = followCamera()
  const { scene, render } = createScene(camera)
  await document.fonts.load('146px Anton').catch(() => {}) // Canvas sign falls back to system type.
  const updateDesert = createDesert(scene, obstacle, wall)
  // Build Rapier's static contact index during loading, before the timed start.
  stepPhysics(IMPACT_LIMIT)
  resetCar()
  const laps = createLaps()
  const race = createRaceStart()
  const displayLap = lapDisplay()
  const { model, shadow, roll, setBrakeLights, toggleHeadlights, suspend,
    resetSuspension, setDamage, setBoost, setPaint } = createVehicle()
  const menu = createMenu(setPaint)
  model.rotation.order = 'YXZ'
  const rivals = createRivals(addCar, car)
  const dust = createDust(rivals)
  const smoke = createSmoke()
  const damage = createDamage()
  const nitro = createNitro()
  const gauge = document.querySelector('#nitro')
  const tracks = createTracks()
  const engine = createEngine(menu)
  scene.add(model, dust.mesh, tracks.mesh, smoke.mesh)
  const health = document.querySelector('#health')
  const wreck = document.querySelector('#wreck')
  const speed = document.querySelector('#speed')
  const ticks = document.querySelector('.ticks')
  const lastPosition = new Vector3().copy(car.translation())
  const lastRotation = new Quaternion().copy(car.rotation())
  const rotation = new Quaternion()
  const rivalViews = rivals.map(rival => createRivalView(scene, rival))
  let steering = 0
  const input = keyboard(() => {
    if (race.locked) return
    respawn()
    for (const rival of rivals) rival.reset()
    for (const view of rivalViews) view.reset()
    laps.lap = 1
    race.reset()
  }, toggleHeadlights, menu)

  function showDamage() {
    setDamage(damage.health)
    health.textContent = damage.health + '%'
    health.parentElement.style.setProperty('--health', damage.health + '%')
    health.parentElement.classList.toggle('critical', damage.health < 40)
    wreck.hidden = !damage.destroyed
  }

  function respawn() {
    resetCar()
    damage.reset()
    nitro.reset()
    showDamage()
    smoke.clear()
    laps.reset()
    steering = 0
    dust.clear()
    tracks.clear()
    resetSuspension()
    // Never interpolate across the jump back to spawn.
    lastPosition.copy(car.translation())
    lastRotation.copy(car.rotation())
    roll(0, 0)
    park()
  }

  let previous = performance.now()
  let accumulator = 0
  let weatherTime = 0
  function frame(now) {
    const elapsed = Math.max(0, Math.min(0.1, (now - previous) / 1000))
    const dt = menu.paused ? 0 : elapsed
    previous = now
    accumulator += dt
    while (accumulator >= STEP) {
      accumulator -= STEP
      if (!race.step()) continue
      lastPosition.copy(car.translation())
      lastRotation.copy(car.rotation())
      const previousHealth = damage.health
      const surface = surfaceAt(lastPosition.x, lastPosition.z, lastPosition.y)
      let forward = 0
      if (!damage.destroyed) {
        steering = steerToward(steering, input.steer, groundSpeed(car), input.handbrake)
        forward = drive(car, input.throttle, steering, input.handbrake, grounded(), nitro, input.boost, surface)
      }
      for (const rival of rivals) rival.beforeStep()
      for (const view of rivalViews) view.step()
      const impact = stepPhysics(IMPACT_LIMIT)
      for (const rival of rivals) rival.afterStep()
      if (damage.step(impact, STEP)) {
        respawn()
        continue
      }
      if (damage.health !== previousHealth) showDamage()
      const position = car.translation()
      const orientation = car.rotation()
      const contact = grounded()
      tracks.step(position, orientation, STEP, contact)
      dust.step(position, orientation, groundSpeed(car), STEP, contact)
      smoke.step(position, orientation, damage.health, STEP)
      if (damage.destroyed) {
        const message = 'WRECKED · RESPAWN IN ' + Math.ceil(damage.remaining)
        if (wreck.textContent !== message) wreck.textContent = message
        continue
      }
      laps.step(lastPosition, position, STEP)
      suspend(forward, car.angvel().y, STEP, contact ? surface.roughness : 0)
      roll(forward * STEP, steering, input.handbrake)
    }

    const blend = accumulator / STEP
    for (const view of rivalViews) view.render(blend, menu.started)
    model.position.copy(lastPosition).lerp(car.translation(), blend)
    rotation.copy(car.rotation())
    model.quaternion.slerpQuaternions(lastRotation, rotation, blend)
    alignToTerrain(model, shadow, car.linvel())
    const kmh = speedKmh(car)
    const boosting = nitro.active && !damage.destroyed
    const charge = nitro.percent + '%'
    if (gauge.textContent !== charge) {
      gauge.textContent = charge
      gauge.parentElement.style.setProperty('--charge', charge)
    }
    gauge.parentElement.classList.toggle('active', boosting)
    setBoost(boosting)
    engine.update(kmh, race.locked ? 0 : input.throttle, damage.destroyed || menu.paused)
    const value = String(kmh).padStart(3, '0')
    if (speed.textContent !== value) {
      speed.textContent = value
      ticks.style.setProperty('--fill', Math.max(5, kmh / (BOOST_SPEED * 3.6) * 100) + '%')
    }
    setBrakeLights(!race.locked && (input.brake || input.handbrake))
    displayLap(laps, race)
    if (menu.started && race.locked) previewGrid(model, race.progress)
    else update(model, kmh, dt, boosting)
    weatherTime += menu.started ? dt : elapsed
    updateDesert(camera.position, weatherTime)
    render(weatherTime)
    requestAnimationFrame(frame)
  }
  // Submit the first menu frame before removing the course illustration.
  frame(previous)
  document.querySelector('#loading').remove()
}

start().catch(error => {
  document.querySelector('#loading p').textContent = 'Unable to load Cinder Pass'
  throw error
})
