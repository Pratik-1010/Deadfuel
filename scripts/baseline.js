// Run with node scripts/baseline.js from a checkout with dependencies installed.
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { addBarriers } from '../src/environment/barriers.js'
import { HALF_WIDTH, START, right, route } from '../src/environment/circuit.js'
import { addScenery } from '../src/environment/landscape.js'
import { createPhysics, STEP } from '../src/physics/world.js'
import { createRivals } from '../src/race/rivals.js'
import { IMPACT_LIMIT } from '../src/vehicle/damage.js'
import { BOOST_SPEED, MAX_SPEED, drive, groundSpeed, steerToward } from '../src/vehicle/drive.js'
import { createNitro } from '../src/vehicle/nitro.js'

const round = value => Number(value.toFixed(3))
const seconds = ticks => round(ticks * STEP)

function handling({ car, resetCar, grounded, world }) {
  function accelerate(boost) {
    resetCar()
    const nitro = createNitro()
    let to100Seconds, kmhAt3s
    for (let tick = 1; tick <= 4 / STEP; tick++) {
      drive(car, 1, 0, false, grounded(), nitro, boost)
      world.step()
      const kmh = groundSpeed(car) * 3.6
      if (kmh >= 100) to100Seconds ??= seconds(tick)
      if (tick === 3 / STEP) kmhAt3s = round(kmh)
    }
    assert.ok(to100Seconds && kmhAt3s > 0)
    return { boost, to100Seconds, kmhAt3s, kmhAt4s: round(groundSpeed(car) * 3.6) }
  }

  function brake(speed) {
    resetCar()
    car.setLinvel({ x: 0, y: 0, z: -speed }, true)
    for (let tick = 1; tick <= 5 / STEP; tick++) {
      drive(car, -1, 0, false, grounded())
      world.step()
      if (car.linvel().z >= 0) {
        return { kmh: round(speed * 3.6), seconds: seconds(tick), metres: round(-car.translation().z) }
      }
    }
    assert.fail(`Failed to stop from ${speed} m/s`)
  }

  function turn() {
    resetCar()
    car.setLinvel({ x: 0, y: 0, z: -100 / 3.6 }, true)
    let steer = 0
    for (let tick = 0; tick < 1 / STEP; tick++) {
      steer = steerToward(steer, 1, groundSpeed(car))
      drive(car, 1, steer, false, grounded())
      world.step()
    }
    const { x, z } = car.translation()
    assert.ok(x > 0 && z < 0)
    return { rightMetres: round(x), forwardMetres: round(-z) }
  }

  // Hold approach speed only on contact, as in the west crest regression test.
  function crest(axis, start, yaw, speed) {
    resetCar(start, yaw)
    let air = 0
    for (let tick = 0; tick < 100 / speed / STEP; tick++) {
      if (grounded()) car.setLinvel({ x: 0, y: car.linvel().y, z: 0, [axis]: speed }, true)
      else air++
      world.step()
    }
    assert.ok(car.translation()[axis] - start[axis] > 85 && grounded(), `Failed to land at ${speed} m/s`)
    assert.ok(speed === 8 ? air === 0 : seconds(air) > 0.3, `Unexpected airtime at ${speed} m/s`)
    return seconds(air)
  }

  return {
    acceleration: [false, true].map(accelerate),
    braking: [100 / 3.6, MAX_SPEED, BOOST_SPEED].map(brake),
    fullRightFrom100KmhAfter1s: turn(),
    airSeconds: [8, 30].map(mps => ({
      mps,
      east: crest('z', { x: 344, z: -223 }, Math.PI, mps),
      west: crest('x', { x: -160, z: 108 }, -Math.PI / 2, mps),
    })),
  }
}

function race({ car, resetCar, addCar, obstacle, wall, stepPhysics }) {
  const scene = new Scene()
  addScenery(scene, obstacle)
  // The start sign needs a browser canvas. Mirror its two post colliders here.
  for (const side of [-1, 1]) {
    const post = route[START].clone().addScaledVector(right[START], side * (HALF_WIDTH + 1.5))
    obstacle(post.x, post.z, 0.8, 7.5)
  }
  addBarriers(scene, wall)
  const rivals = createRivals(addCar, car)
  assert.equal(rivals.length, 3)
  resetCar({ x: 6, z: 5 })
  const runs = rivals.map(r => ({ driver: r.number, lapSeconds: [] }))
  for (let tick = 1; tick <= 300 / STEP; tick++) {
    for (const rival of rivals) rival.beforeStep()
    stepPhysics(IMPACT_LIMIT)
    for (const [i, rival] of rivals.entries()) {
      const { laps, number } = rival
      const previousLap = laps.lap
      rival.afterStep()
      assert.equal(laps.missed, false, `Driver ${number} missed gate ${laps.passed + 1}`)
      assert.equal(rival.recoveries, 0, `Driver ${number} needed recovery at ${seconds(tick)}s`)
      if (laps.lap > previousLap && previousLap <= 3) {
        runs[i].lapSeconds.push(round(laps.last))
        if (previousLap === 3) {
          runs[i].finishSeconds = seconds(tick)
          runs[i].recoveries = rival.recoveries
        }
      }
    }
    if (runs.every(run => run.lapSeconds.length === 3)) return runs
  }
  assert.fail(`Three clean laps required within 300s: ${JSON.stringify(runs)}`)
}

const physics = await createPhysics()
try {
  const measurements = handling(physics)
  console.log(JSON.stringify({ tickHz: 1 / STEP, ...measurements, rivals: race(physics) }))
} finally {
  physics.world.free()
}
