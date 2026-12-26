import { CHECKPOINTS, HALF_WIDTH, right, route, START } from '../environment/circuit.js'
import { GRID } from '../environment/grid.js'
import { surfaceAt } from '../environment/surfaces.js'
import { STEP } from '../physics/world.js'
import { drive, groundSpeed } from '../vehicle/drive.js'
import { createLaps } from './laps.js'

const drivers = [
  { number: '21', lane: -3.2, pace: 26 },
  { number: '48', lane: 3.2, pace: 25 },
  { number: '63', lane: 0, pace: 24 },
]
const wrap = i => (i + route.length) % route.length

// Stay on the current stretch of road, even if an impact puts another bend closer.
function nearest(position, index) {
  let best = index
  let distance = Infinity
  for (let i = index - 5; i <= index + 5; i++) {
    const p = route[wrap(i)]
    const d = (p.x - position.x) ** 2 + (p.z - position.z) ** 2
    if (d < distance) {
      distance = d
      best = i
    }
  }
  return { index: best, distance }
}

function driver({ car, resetCar, grounded }, { lane, pace, number }, paint, cars) {
  const laps = createLaps()
  let index, furthest, stalled, previous, rejoinUntil, rejoinLane
  const rival = { car, laps, number, paint, reset, grounded, beforeStep, afterStep, speed: 0, steer: 0, recoveries: 0 }

  function reset() {
    resetCar()
    previous = car.translation()
    index = furthest = nearest(previous, 0).index
    rejoinUntil = index
    rejoinLane = lane
    stalled = rival.recoveries = rival.speed = rival.steer = 0
    laps.reset()
    laps.lap = 1
  }

  function recover(offTrack, anchor = furthest) {
    // Rejoin behind the last valid waypoint without landing on another chassis.
    const offset = offTrack ? lane : (lane >= 0 ? -3.5 : 3.5)
    for (let i = anchor - 1; i >= anchor - 16; i -= 3) {
      const j = wrap(i)
      const p = route[j].clone().addScaledVector(right[j], offset)
      if (cars.some(other => {
        if (other === car) return false
        const q = other.translation()
        return Math.hypot(q.x - p.x, q.z - p.z) < 6
      })) continue
      resetCar(p, Math.atan2(-right[j].z, right[j].x))
      // Stay clear of a persistent blockage before steering back to the usual line.
      rejoinUntil = anchor + 8
      rejoinLane = offset
      index = furthest = i
      stalled = 0
      rival.recoveries++
      return
    }
  }

  function beforeStep() {
    const position = car.translation()
    const closest = nearest(position, index)
    const offTrack = closest.distance > (HALF_WIDTH + 3) ** 2
    if (!offTrack) index = closest.index
    if (index > furthest && !offTrack) {
      furthest = index
      stalled = 0
    } else stalled += STEP
    // A wide slide can clear the posts without registering a crossing. Stay
    // on this lap and actually drive through the missed gate, including start.
    const next = laps.running ? (CHECKPOINTS[laps.passed] ?? START) : START
    const past = wrap(index - next)
    if (past >= 3 && past < route.length / 2) recover(true, index - past - 4)
    else if (stalled >= (offTrack ? 1.25 : 3)) recover(offTrack)

    previous = car.translation()
    const speed = groundSpeed(car)
    const ahead = wrap(index + Math.round(4 + speed * 0.14))
    const offset = lane + (rejoinLane - lane) * Math.min(1, Math.max(0, (rejoinUntil - index) / 5))
    const dx = route[ahead].x + right[ahead].x * offset - previous.x
    const dz = route[ahead].z + right[ahead].z * offset - previous.z
    const { y, w } = car.rotation()
    const heading = 2 * Math.atan2(y, w)
    const error = Math.atan2(dx, -dz) + heading
    rival.steer = Math.max(-1, Math.min(1, 3.4 * Math.atan2(Math.sin(error), Math.cos(error))))
    const surface = surfaceAt(previous.x, previous.z, previous.y)
    const contact = grounded()
    rival.roughness = contact ? surface.roughness : 0
    rival.speed = drive(car, speed < pace ? 1 : 0, rival.steer, false, contact, undefined, false, surface)
  }

  function afterStep() {
    laps.step(previous, car.translation(), STEP)
  }
  reset()
  return rival
}

export function createRivals(addCar, player) {
  const bodies = drivers.map((_, i) => addCar(GRID[i]))
  const cars = [player, ...bodies.map(body => body.car)]
  return drivers.map((config, i) => driver(bodies[i], config, i + 1, cars))
}
